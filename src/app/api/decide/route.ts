import { NextRequest, NextResponse } from 'next/server';
import { propagateImpact, evaluateRecovery, validateConstraints, cloneGraph } from '@/lib/reasoning/engine';
import { WORKFLOW_PROFILES } from '@/lib/reasoning/workflow-adapters';
import { explainDecisionImpact } from '@/lib/ai/provider';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

// Zod schemas for input sanitation & validation
const changeSchema = z.object({
  type: z.enum(['DELAY_ACTIVITY', 'CAPACITY_REDUCTION', 'RESOURCE_UNAVAILABLE']),
  targetId: z.string().min(1),
  value: z.number()
});

const activitySchema = z.object({
  id: z.string(),
  name: z.string(),
  duration: z.number(),
  startOffset: z.number(),
  dependencies: z.array(z.string()),
  assignedResources: z.array(z.string()),
  status: z.string(),
  deadline: z.number().optional(),
  metadata: z.record(z.string(), z.any()).optional()
});

const resourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  capacity: z.number(),
  consumed: z.number(),
  unit: z.string(),
  metadata: z.record(z.string(), z.any()).optional()
});

const graphSchema = z.object({
  activities: z.record(z.string(), activitySchema),
  resources: z.record(z.string(), resourceSchema),
  lineage: z.record(z.string(), z.any()).optional()
});

const decideBodySchema = z.object({
  action: z.enum(['initialize', 'propagate', 'recovery', 'explain', 'save_report']),
  profileId: z.string().optional(),
  projectId: z.string().uuid().nullable().optional(),
  graph: graphSchema.optional(),
  change: changeSchema.optional(),
  selectedCandidateId: z.string().optional(),
  changeDescription: z.string().optional(),
  scoreBefore: z.number().optional(),
  scoreAfter: z.number().optional(),
  violations: z.array(z.object({
    name: z.string(),
    message: z.string(),
    severity: z.string()
  })).optional(),
  options: z.array(z.object({
    name: z.string(),
    description: z.string(),
    score: z.number().optional()
  })).optional(),
  selectedOptionName: z.string().optional(),
  report: z.any().optional()
});

// Graceful Supabase Client Initialization
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
const supabase = (supabaseUrl && supabaseAnonKey) 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : null;

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.json();
    const parsed = decideBodySchema.safeParse(rawBody);
    
    if (!parsed.success) {
      return NextResponse.json({ 
        error: 'Invalid input schema validation failed', 
        details: parsed.error.format() 
      }, { status: 400 });
    }

    const body = parsed.data;
    const { action } = body;

    switch (action) {
      case 'initialize': {
        const { profileId } = body;
        const profile = WORKFLOW_PROFILES[profileId || 'healthcare'];
        if (!profile) {
          return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
        }

        // Optional database log
        let projectId = null;
        if (supabase) {
          try {
            const { data, error } = await supabase
              .from('projects')
              .insert({ name: `Demo ${profile.name}`, profile: profileId })
              .select('id')
              .single();
            if (!error && data) {
              projectId = data.id;
              
              // Insert initial graph
              await supabase
                .from('graphs')
                .insert({
                  project_id: projectId,
                  activities: profile.initialGraph.activities,
                  resources: profile.initialGraph.resources,
                });
            }
          } catch (dbErr) {
            console.warn('Supabase logging skipped or failed:', dbErr);
          }
        }

        return NextResponse.json({
          projectId,
          graph: profile.initialGraph,
          profileId,
          demoChange: profile.demoChange,
          constraints: profile.constraints.map(c => ({ id: c.id, name: c.name, priority: c.priority, severity: c.severity, repair_strategy: c.repair_strategy }))
        });
      }

      case 'propagate': {
        const { graph, change, profileId } = body;
        const profile = WORKFLOW_PROFILES[profileId || 'healthcare'];
        if (!graph || !change) {
          return NextResponse.json({ error: 'Graph and change parameters are required' }, { status: 400 });
        }

        const constraints = profile?.constraints || [];
        const result = propagateImpact(graph as any, change as any, constraints);

        // Optional db run insert
        if (supabase && body.projectId) {
          try {
            await supabase
              .from('propagation_runs')
              .insert({
                project_id: body.projectId,
                operational_change: change,
                impact_tree: result.impactTree,
                score: result.score
              });
          } catch (dbErr) {
            console.warn('Supabase run insertion skipped or failed:', dbErr);
          }
        }

        return NextResponse.json({
          mutatedGraph: result.mutatedGraph,
          impactTree: result.impactTree,
          score: result.score
        });
      }

      case 'recovery': {
        const { graph, change, profileId } = body;
        const profile = WORKFLOW_PROFILES[profileId || 'healthcare'];
        if (!graph || !change) {
          return NextResponse.json({ error: 'Graph and change parameters are required' }, { status: 400 });
        }

        const constraints = profile?.constraints || [];
        const strategies = profile?.recoveryStrategies(graph as any, change.targetId) || [];
        const rankedCandidates = evaluateRecovery(graph as any, change as any, strategies, constraints);

        return NextResponse.json({
          candidates: rankedCandidates.map(c => ({
            id: c.id,
            name: c.name,
            description: c.description,
            recalculatedScore: c.recalculatedScore,
            rank: c.rank,
            traceability: c.traceability
          }))
        });
      }

      case 'explain': {
        const { profileId, changeDescription, scoreBefore, scoreAfter, violations, options, selectedOptionName } = body;
        
        const explanationReport = await explainDecisionImpact(
          profileId || 'Healthcare Operations',
          changeDescription || 'Operational change event',
          scoreBefore || 0,
          scoreAfter || 0,
          violations || [],
          options || [],
          selectedOptionName
        );

        return NextResponse.json(explanationReport);
      }

      case 'save_report': {
        const { projectId, report } = body;
        
        let reportId = null;
        if (supabase && projectId) {
          try {
            const { data, error } = await supabase
              .from('decision_reports')
              .insert({
                project_id: projectId,
                operational_change: report.change,
                impact_summary: report.impactSummary,
                affected_resources: report.affectedResources,
                triggered_constraints: report.triggeredConstraints,
                recovery_options: report.recoveryOptions,
                selected_option_id: report.selectedOptionId,
                trade_offs: report.tradeOffs,
                confidence: report.confidence,
                final_decision: report.finalDecision || 'APPROVED'
              })
              .select('id')
              .single();
            if (!error && data) {
              reportId = data.id;
            }
          } catch (dbErr) {
            console.warn('Supabase report save failed:', dbErr);
          }
        }

        return NextResponse.json({
          success: true,
          reportId,
          timestamp: new Date().toISOString()
        });
      }

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (err: any) {
    console.error('API Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
