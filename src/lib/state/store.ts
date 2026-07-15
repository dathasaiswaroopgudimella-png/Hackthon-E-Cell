import { create } from 'zustand';
import { 
  OperationalGraph, 
  OperationalChange, 
  ImpactTree, 
  PropagationScore, 
  RecoveryCandidate 
} from '@/lib/reasoning/engine';
import { WorkflowProfile } from '@/lib/reasoning/workflow-adapters';

export interface DecisionReportData {
  change: OperationalChange;
  impactSummary: {
    scoreBefore: number;
    scoreAfter: number;
    violationsBefore: number;
    violationsAfter: number;
  };
  affectedResources: string[];
  triggeredConstraints: string[];
  recoveryOptions: Array<{ name: string; description: string; score?: number }>;
  selectedOptionId: string;
  tradeOffs: string;
  confidence: number;
  finalDecision: string;
  timestamp: string;
}

interface WorkspaceState {
  profileId: string;
  projectId: string | null;
  graph: OperationalGraph;
  baselineGraph: OperationalGraph;
  mutatedGraph: OperationalGraph | null;
  change: OperationalChange | null;
  impactTree: ImpactTree | null;
  score: PropagationScore | null;
  candidates: RecoveryCandidate[];
  selectedCandidateId: string | null;
  explanation: string | null;
  providerUsed: string | null;
  report: DecisionReportData | null;
  lineage: Record<string, any>;
  demoChange: WorkflowProfile['demoChange'] | null;
  
  // UI Telemetry
  isProcessing: boolean;
  isPropagating: boolean;
  isRecovering: boolean;
  isExplaining: boolean;
  timeOffset: number; // in minutes from present

  // Actions
  initializeWorkflow: (profileId: string) => Promise<void>;
  applyOperationalChange: (change: OperationalChange) => Promise<void>;
  runPropagation: () => Promise<void>;
  runRecoveryEvaluation: () => Promise<void>;
  selectRecoveryCandidate: (candidateId: string) => Promise<void>;
  approveDecision: (decisionNotes: string) => Promise<void>;
  uploadDataset: (file: File) => Promise<void>;
  setTimeOffset: (offset: number) => void;
  resetWorkspace: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  profileId: 'healthcare',
  projectId: null,
  graph: { activities: {}, resources: {} },
  baselineGraph: { activities: {}, resources: {} },
  mutatedGraph: null,
  change: null,
  impactTree: null,
  score: null,
  candidates: [],
  selectedCandidateId: null,
  explanation: null,
  providerUsed: null,
  report: null,
  lineage: {},
  demoChange: null,
  
  isProcessing: false,
  isPropagating: false,
  isRecovering: false,
  isExplaining: false,
  timeOffset: 0,

  initializeWorkflow: async (profileId: string) => {
    set({ isProcessing: true, profileId, change: null, mutatedGraph: null, impactTree: null, score: null, candidates: [], selectedCandidateId: null, explanation: null, report: null });
    try {
      const response = await fetch('/api/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'initialize', profileId }),
      });
      const data = await response.json();
      if (response.ok) {
        set({
          projectId: data.projectId,
          graph: data.graph,
          baselineGraph: data.graph,
          demoChange: data.demoChange,
          lineage: {},
        });
      }
    } catch (e) {
      console.error('Initialization failed:', e);
    } finally {
      set({ isProcessing: false });
    }
  },

  applyOperationalChange: async (change: OperationalChange) => {
    set({ change, isPropagating: true, selectedCandidateId: null, explanation: null, report: null });
    const { graph, profileId } = get();
    try {
      // 1. Run Propagation
      const propResponse = await fetch('/api/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'propagate', graph, change, profileId }),
      });
      const propData = await propResponse.json();

      if (propResponse.ok) {
        set({
          mutatedGraph: propData.mutatedGraph,
          impactTree: propData.impactTree,
          score: propData.score,
        });

        // 2. Automatically Run Recovery Evaluation
        set({ isRecovering: true });
        const recResponse = await fetch('/api/decide', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'recovery', graph, change, profileId }),
        });
        const recData = await recResponse.json();
        
        if (recResponse.ok) {
          set({ candidates: recData.candidates });
          
          // Auto-select the top (rank 1) recovery candidate to explain trade-offs
          if (recData.candidates.length > 0) {
            const topCandidate = recData.candidates[0];
            await get().selectRecoveryCandidate(topCandidate.id);
          }
        }
      }
    } catch (e) {
      console.error('Change propagation failed:', e);
    } finally {
      set({ isPropagating: false, isRecovering: false });
    }
  },

  runPropagation: async () => {
    const { graph, change, profileId } = get();
    if (!graph || !change) return;
    set({ isPropagating: true });
    try {
      const response = await fetch('/api/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'propagate', graph, change, profileId }),
      });
      const data = await response.json();
      if (response.ok) {
        set({
          mutatedGraph: data.mutatedGraph,
          impactTree: data.impactTree,
          score: data.score
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      set({ isPropagating: false });
    }
  },

  runRecoveryEvaluation: async () => {
    const { graph, change, profileId } = get();
    if (!graph || !change) return;
    set({ isRecovering: true });
    try {
      const response = await fetch('/api/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'recovery', graph, change, profileId }),
      });
      const data = await response.json();
      if (response.ok) {
        set({ candidates: data.candidates });
      }
    } catch (e) {
      console.error(e);
    } finally {
      set({ isRecovering: false });
    }
  },

  selectRecoveryCandidate: async (candidateId: string) => {
    const { change, score, candidates, profileId } = get();
    if (!change || !score) return;
    
    const candidate = candidates.find(c => c.id === candidateId);
    if (!candidate) return;

    set({ selectedCandidateId: candidateId, isExplaining: true, explanation: null });

    // Build lists for LLM context
    const violationsList = Object.values(get().impactTree?.nodes || {})
      .flatMap(n => n.violations)
      .map(v => ({ name: v.constraintName, message: v.message, severity: v.severity }));

    const optionsList = candidates.map(c => ({
      name: c.name,
      description: c.description,
      score: c.recalculatedScore?.score
    }));

    try {
      const response = await fetch('/api/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'explain',
          profileId,
          changeDescription: `Operational change target: ${change.targetId} delay by ${change.value} minutes`,
          scoreBefore: score.score,
          scoreAfter: candidate.recalculatedScore?.score || 0,
          violations: violationsList,
          options: optionsList,
          selectedOptionName: candidate.name
        }),
      });

      const data = await response.json();
      if (response.ok) {
        set({
          explanation: data.explanation,
          providerUsed: data.providerUsed
        });
      }
    } catch (e) {
      console.error('Failed to retrieve AI explanation:', e);
    } finally {
      set({ isExplaining: false });
    }
  },

  approveDecision: async (decisionNotes: string) => {
    const { change, score, candidates, selectedCandidateId, explanation, projectId } = get();
    if (!change || !score || !selectedCandidateId) return;

    const candidate = candidates.find(c => c.id === selectedCandidateId);
    if (!candidate) return;

    const violationsList = Object.values(get().impactTree?.nodes || {})
      .flatMap(n => n.violations)
      .map(v => v.constraintName);

    const affectedRes = Object.values(get().impactTree?.nodes || {})
      .filter(n => n.type === 'resource')
      .map(n => n.name);

    const reportData: DecisionReportData = {
      change,
      impactSummary: {
        scoreBefore: score.score,
        scoreAfter: candidate.recalculatedScore?.score || 0,
        violationsBefore: score.totalViolations,
        violationsAfter: candidate.recalculatedScore?.totalViolations || 0
      },
      affectedResources: affectedRes,
      triggeredConstraints: violationsList,
      recoveryOptions: candidates.map(c => ({ name: c.name, description: c.description, score: c.recalculatedScore?.score })),
      selectedOptionId: selectedCandidateId,
      tradeOffs: explanation || 'Recovery strategy approved.',
      confidence: score.score > (candidate.recalculatedScore?.score || 0)
        ? Math.round((Math.min(1.0, 0.8 + (score.score - (candidate.recalculatedScore?.score || 0)) / 100)) * 100) / 100
        : 0.5, // Dynamically evaluate confidence based on mitigation performance
      finalDecision: decisionNotes || 'Approved selected recovery candidate.',
      timestamp: new Date().toISOString()
    };

    set({ isProcessing: true });
    try {
      const response = await fetch('/api/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_report', projectId, report: reportData }),
      });
      if (response.ok) {
        set({ report: reportData });
      }
    } catch (e) {
      console.warn('Saving report skipped db insert:', e);
      // Fallback: save locally
      set({ report: reportData });
    } finally {
      set({ isProcessing: false });
    }
  },

  uploadDataset: async (file: File) => {
    set({ isProcessing: true });
    const { profileId } = get();
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('profileId', profileId);

      const response = await fetch('/api/ingest', {
        method: 'POST',
        body: formData
      });
      const data = await response.json();
      
      if (response.ok) {
        set({
          graph: data.graph,
          baselineGraph: data.graph,
          lineage: data.graph.lineage || {},
          change: null,
          mutatedGraph: null,
          impactTree: null,
          score: null,
          candidates: [],
          selectedCandidateId: null,
          explanation: null,
          report: null
        });
      } else {
        throw new Error(data.error || 'Ingestion failed');
      }
    } catch (e: any) {
      console.error(e);
      throw new Error(e.message || 'Error uploading file');
    } finally {
      set({ isProcessing: false });
    }
  },

  setTimeOffset: (offset: number) => {
    set({ timeOffset: offset });
  },

  resetWorkspace: () => {
    const { baselineGraph } = get();
    set({
      graph: baselineGraph,
      mutatedGraph: null,
      change: null,
      impactTree: null,
      score: null,
      candidates: [],
      selectedCandidateId: null,
      explanation: null,
      report: null,
      timeOffset: 0
    });
  }
}));
