/**
 * IMPACTCORE CORE REASONING ENGINE
 * (Deterministic Reasoning Layer)
 */

export interface Resource {
  id: string;
  name: string;
  type: string;
  capacity: number;
  consumed: number;
  unit: string;
  metadata?: Record<string, any>;
}

export interface Activity {
  id: string;
  name: string;
  duration: number; // in minutes
  startOffset: number; // offset in minutes from start of timeline
  dependencies: string[]; // activity IDs that must complete first
  assignedResources: string[]; // resource IDs
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'delayed';
  deadline?: number; // max startOffset + duration allowed
  metadata?: Record<string, any>;
}

export interface OperationalGraph {
  activities: Record<string, Activity>;
  resources: Record<string, Resource>;
}

export interface Constraint {
  id: string;
  name: string;
  expression: (graph: OperationalGraph) => { isValid: boolean; message: string; details?: any };
  priority: 'low' | 'medium' | 'high';
  severity: 'info' | 'warning' | 'critical';
  repair_strategy: string;
}

export interface ConstraintViolation {
  constraintId: string;
  constraintName: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  affectedEntityId: string; // activity or resource ID
  details?: any;
}

export interface ImpactNode {
  id: string;
  name: string;
  type: 'activity' | 'resource';
  status: string;
  originalStartOffset?: number;
  newStartOffset?: number;
  delayAmount?: number;
  violations: ConstraintViolation[];
}

export interface ImpactEdge {
  source: string;
  target: string;
  reason: string;
}

export interface ImpactTree {
  nodes: Record<string, ImpactNode>;
  edges: ImpactEdge[];
}

export interface PropagationScore {
  totalViolations: number;
  criticalViolations: number;
  affectedResources: number;
  maxDepth: number;
  deadlineViolationsCount: number;
  capacityViolationsCount: number;
  score: number; // Weighted composite score (lower is better/less impact)
}

export interface RecoveryCandidate {
  id: string;
  name: string;
  description: string;
  appliedChange: (graph: OperationalGraph) => OperationalGraph;
  recalculatedScore?: PropagationScore;
  rank?: number;
  traceability: {
    strategyType: string;
    impactDelta: number;
  };
}

export interface OperationalChange {
  type: 'DELAY_ACTIVITY' | 'CAPACITY_REDUCTION' | 'RESOURCE_UNAVAILABLE';
  targetId: string;
  value: number; // delay minutes or new capacity
}

/**
 * Validates all registered constraints on the current graph state.
 */
export function validateConstraints(
  graph: OperationalGraph,
  constraints: Constraint[]
): ConstraintViolation[] {
  const violations: ConstraintViolation[] = [];
  
  // 1. Dynamic/Configured business rule validation
  for (const constraint of constraints) {
    const result = constraint.expression(graph);
    if (!result.isValid) {
      violations.push({
        constraintId: constraint.id,
        constraintName: constraint.name,
        severity: constraint.severity,
        message: result.message,
        affectedEntityId: result.details?.targetId || 'graph',
        details: result.details,
      });
    }
  }

  // 2. Default capacity validation
  for (const resourceId in graph.resources) {
    const resource = graph.resources[resourceId];
    if (resource.consumed > resource.capacity) {
      violations.push({
        constraintId: `CAPACITY_${resource.id}`,
        constraintName: 'Capacity Over-allocation',
        severity: 'critical',
        message: `Resource '${resource.name}' is over-allocated. Capacity: ${resource.capacity} ${resource.unit}, Demanded: ${resource.consumed} ${resource.unit}`,
        affectedEntityId: resource.id,
        details: { capacity: resource.capacity, consumed: resource.consumed },
      });
    }
  }

  // 3. Default deadline validation
  for (const actId in graph.activities) {
    const act = graph.activities[actId];
    if (act.deadline !== undefined) {
      const endTime = act.startOffset + act.duration;
      if (endTime > act.deadline) {
        violations.push({
          constraintId: `DEADLINE_${act.id}`,
          constraintName: 'Deadline Violation',
          severity: 'critical',
          message: `Activity '${act.name}' finishes at ${endTime}m, exceeding deadline of ${act.deadline}m`,
          affectedEntityId: act.id,
          details: { deadline: act.deadline, finishTime: endTime },
        });
      }
    }
  }

  return violations;
}

/**
 * Deep clones the graph to prevent side effects in calculations.
 */
export function cloneGraph(graph: OperationalGraph): OperationalGraph {
  return JSON.parse(JSON.stringify(graph));
}

/**
 * Propagates an operational change using BFS.
 */
export function propagateImpact(
  graph: OperationalGraph,
  change: OperationalChange,
  constraints: Constraint[],
  weights = { critical: 10, warning: 3, depth: 1.5, resource: 2 }
): { mutatedGraph: OperationalGraph; impactTree: ImpactTree; score: PropagationScore } {
  const mutated = cloneGraph(graph);
  
  const impactNodes: Record<string, ImpactNode> = {};
  const impactEdges: ImpactEdge[] = [];
  
  const queue: { id: string; delay: number; parentId?: string; reason?: string }[] = [];
  const visited = new Set<string>();

  // Apply the root operational change
  if (change.type === 'DELAY_ACTIVITY') {
    const target = mutated.activities[change.targetId];
    if (target) {
      target.startOffset += change.value;
      target.status = 'delayed';
      queue.push({ id: target.id, delay: change.value });
      
      impactNodes[target.id] = {
        id: target.id,
        name: target.name,
        type: 'activity',
        status: 'delayed',
        originalStartOffset: target.startOffset - change.value,
        newStartOffset: target.startOffset,
        delayAmount: change.value,
        violations: [],
      };
    }
  } else if (change.type === 'CAPACITY_REDUCTION') {
    const resource = mutated.resources[change.targetId];
    if (resource) {
      const oldCapacity = resource.capacity;
      resource.capacity = change.value;
      
      // Enqueue all activities currently consuming this resource
      for (const actId in mutated.activities) {
        const act = mutated.activities[actId];
        if (act.assignedResources.includes(resource.id)) {
          // A capacity reduction might force activities to delay because they wait for the resource
          // For simplicity, if capacity is 0, we delay pending activities by a default offset (e.g. 60 min)
          const capacityDeficit = resource.consumed - resource.capacity;
          if (capacityDeficit > 0) {
            queue.push({ 
              id: act.id, 
              delay: 30, // resource wait delay
              reason: `Resource capacity constraint: ${resource.name}` 
            });
          }
        }
      }

      impactNodes[resource.id] = {
        id: resource.id,
        name: resource.name,
        type: 'resource',
        status: 'capacity_reduced',
        violations: [],
      };
    }
  }

  // BFS with cycle detection and depth termination
  let depth = 0;
  const maxBfsDepth = 50;

  while (queue.length > 0 && depth < maxBfsDepth) {
    const size = queue.length;
    depth++;

    for (let i = 0; i < size; i++) {
      const current = queue.shift()!;
      
      if (visited.has(current.id)) continue;
      visited.add(current.id);

      if (current.parentId) {
        impactEdges.push({
          source: current.parentId,
          target: current.id,
          reason: current.reason || 'Downstream Dependency Delay',
        });
      }

      // Propagate delay to downstream activities (dependent on the current activity)
      const currentActivity = mutated.activities[current.id];
      if (currentActivity && current.delay > 0) {
        // Adjust startOffset of downstream nodes
        const currentEndTime = currentActivity.startOffset + currentActivity.duration;

        for (const nextActId in mutated.activities) {
          const nextAct = mutated.activities[nextActId];
          if (nextAct.dependencies.includes(current.id)) {
            // Next activity cannot start until current activity finishes
            if (nextAct.startOffset < currentEndTime) {
              const neededDelay = currentEndTime - nextAct.startOffset;
              nextAct.startOffset = currentEndTime;
              nextAct.status = 'delayed';

              if (!impactNodes[nextAct.id]) {
                impactNodes[nextAct.id] = {
                  id: nextAct.id,
                  name: nextAct.name,
                  type: 'activity',
                  status: 'delayed',
                  originalStartOffset: nextAct.startOffset - neededDelay,
                  newStartOffset: nextAct.startOffset,
                  delayAmount: neededDelay,
                  violations: [],
                };
              } else {
                impactNodes[nextAct.id].newStartOffset = nextAct.startOffset;
                impactNodes[nextAct.id].delayAmount = (impactNodes[nextAct.id].delayAmount || 0) + neededDelay;
              }

              queue.push({
                id: nextAct.id,
                delay: neededDelay,
                parentId: current.id,
                reason: `Dependency finish delay: ${currentActivity.name}`,
              });
            }
          }
        }
      }
    }
  }

  // Re-calculate resource usage based on the updated schedule
  // (In a real scheduler, resource overlaps are computed over time. 
  // Let's implement a simple overlapping time calculation to check capacity violations)
  recalculateResourceConsumption(mutated);

  // Validate constraints on the final propagated state
  const violations = validateConstraints(mutated, constraints);
  
  // Distribute violations to impact nodes
  for (const violation of violations) {
    const node = impactNodes[violation.affectedEntityId];
    if (node) {
      node.violations.push(violation);
    } else {
      // Create a node if it wasn't affected directly by BFS but has a violation now
      const isAct = !!mutated.activities[violation.affectedEntityId];
      const isRes = !!mutated.resources[violation.affectedEntityId];
      if (isAct || isRes) {
        impactNodes[violation.affectedEntityId] = {
          id: violation.affectedEntityId,
          name: isAct ? mutated.activities[violation.affectedEntityId].name : mutated.resources[violation.affectedEntityId].name,
          type: isAct ? 'activity' : 'resource',
          status: 'violated',
          violations: [violation],
        };
      }
    }
  }

  // Calculate Propagation Score
  const criticalCount = violations.filter(v => v.severity === 'critical').length;
  const warningCount = violations.filter(v => v.severity === 'warning').length;
  const deadlineViolations = violations.filter(v => v.constraintId.startsWith('DEADLINE_')).length;
  const capacityViolations = violations.filter(v => v.constraintId.startsWith('CAPACITY_')).length;
  
  const affectedResourcesSet = new Set<string>();
  violations.forEach(v => {
    if (mutated.resources[v.affectedEntityId]) {
      affectedResourcesSet.add(v.affectedEntityId);
    }
  });

  const rawScore = 
    (criticalCount * weights.critical) + 
    (warningCount * weights.warning) + 
    (depth * weights.depth) + 
    (affectedResourcesSet.size * weights.resource);

  const score: PropagationScore = {
    totalViolations: violations.length,
    criticalViolations: criticalCount,
    affectedResources: affectedResourcesSet.size,
    maxDepth: depth,
    deadlineViolationsCount: deadlineViolations,
    capacityViolationsCount: capacityViolations,
    score: Math.round(rawScore * 10) / 10,
  };

  return {
    mutatedGraph: mutated,
    impactTree: { nodes: impactNodes, edges: impactEdges },
    score,
  };
}

/**
 * Resolves resource consumption overlaps dynamically in the timeline.
 */
function recalculateResourceConsumption(graph: OperationalGraph) {
  // Reset consumptions
  for (const resId in graph.resources) {
    graph.resources[resId].consumed = 0;
  }

  // We check resource usage at active slots. 
  // Let's divide timeline into slots and find peak consumption.
  const timeMap: Record<string, Record<string, number>> = {}; // time -> resourceId -> sum
  
  for (const actId in graph.activities) {
    const act = graph.activities[actId];
    const start = act.startOffset;
    const end = act.startOffset + act.duration;

    // Loop through minutes of activity to calculate resource usage overlaps
    for (let t = start; t < end; t++) {
      if (!timeMap[t]) timeMap[t] = {};
      for (const resId of act.assignedResources) {
        timeMap[t][resId] = (timeMap[t][resId] || 0) + 1; // 1 unit per activity
      }
    }
  }

  // Find peak consumption for each resource
  for (const resId in graph.resources) {
    let peak = 0;
    for (const t in timeMap) {
      if (timeMap[t][resId] && timeMap[t][resId] > peak) {
        peak = timeMap[t][resId];
      }
    }
    graph.resources[resId].consumed = peak;
  }
}

/**
 * Simulates and ranks recovery candidates based on how much they reduce the propagation score.
 */
export function evaluateRecovery(
  graph: OperationalGraph,
  change: OperationalChange,
  candidates: RecoveryCandidate[],
  constraints: Constraint[]
): RecoveryCandidate[] {
  // Get baseline score after the original change
  const baseline = propagateImpact(graph, change, constraints);

  const evaluated = candidates.map(candidate => {
    // 1. Clone original graph
    const testGraph = cloneGraph(graph);
    // 2. Apply the recovery modification
    const recoveredGraph = candidate.appliedChange(testGraph);
    // 3. Propagate the change on top of this recovered graph
    const simResult = propagateImpact(recoveredGraph, change, constraints);
    
    // 4. Compute impact delta (positive delta means score is reduced / better recovery)
    const scoreDiff = baseline.score.score - simResult.score.score;

    return {
      ...candidate,
      recalculatedScore: simResult.score,
      traceability: {
        strategyType: candidate.traceability?.strategyType || 'Reallocation',
        impactDelta: Math.round(scoreDiff * 10) / 10,
      }
    };
  });

  // Rank by recalculated score (lower score is better), and then by delta descending
  evaluated.sort((a, b) => {
    const scoreA = a.recalculatedScore?.score ?? 999;
    const scoreB = b.recalculatedScore?.score ?? 999;
    return scoreA - scoreB;
  });

  // Assign ranks
  return evaluated.map((cand, idx) => ({
    ...cand,
    rank: idx + 1,
  }));
}
