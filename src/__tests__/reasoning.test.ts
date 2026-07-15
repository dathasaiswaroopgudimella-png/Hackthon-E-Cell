declare const describe: any;
declare const test: any;
declare const expect: any;

import { validateConstraints, propagateImpact, evaluateRecovery, cloneGraph, OperationalGraph, Constraint } from '../lib/reasoning/engine';

describe('ImpactCore Reasoning Engine Tests', () => {
  // Setup simple test graph
  const mockGraph: OperationalGraph = {
    resources: {
      R1: { id: 'R1', name: 'Resource 1', type: 'Staff', capacity: 1, consumed: 0, unit: 'unit' },
      R2: { id: 'R2', name: 'Resource 2', type: 'Room', capacity: 2, consumed: 0, unit: 'unit' }
    },
    activities: {
      A1: {
        id: 'A1',
        name: 'Task 1',
        duration: 60,
        startOffset: 0,
        dependencies: [],
        assignedResources: ['R1'],
        status: 'pending',
        deadline: 90
      },
      A2: {
        id: 'A2',
        name: 'Task 2',
        duration: 60,
        startOffset: 60,
        dependencies: ['A1'], // A2 depends on A1 completing first
        assignedResources: ['R1', 'R2'],
        status: 'pending',
        deadline: 150
      }
    }
  };

  const mockConstraints: Constraint[] = [
    {
      id: 'C1',
      name: 'R1 Concurrency limit',
      priority: 'high',
      severity: 'critical',
      expression: (g) => {
        const r1 = g.resources['R1'];
        if (r1 && r1.consumed > r1.capacity) {
          return { isValid: false, message: 'R1 is over capacity', details: { targetId: 'R1' } };
        }
        return { isValid: true, message: 'Valid' };
      },
      repair_strategy: 'Increase capacity or reallocate.'
    }
  ];

  test('Should clone graph without side effects', () => {
    const clone = cloneGraph(mockGraph);
    expect(clone).not.toBe(mockGraph);
    expect(clone.activities.A1.name).toBe(mockGraph.activities.A1.name);
  });

  test('Should validate constraints and detect violations', () => {
    const cloned = cloneGraph(mockGraph);
    // Artificially overload R1
    cloned.resources.R1.consumed = 2;
    const violations = validateConstraints(cloned, mockConstraints);
    expect(violations.length).toBe(1);
    expect(violations[0].constraintId).toBe('C1');
    expect(violations[0].severity).toBe('critical');
  });

  test('Should propagate delays downstream', () => {
    // Delay A1 by 40 minutes (making it finish at 100m)
    // A2 starts at 60m, so it must shift to start at 100m (delay of 40m)
    // A1 starts at 40m, finishes at 100m. Exceeds A1's deadline (90m) => deadline violation!
    const { mutatedGraph, impactTree, score } = propagateImpact(
      mockGraph,
      { type: 'DELAY_ACTIVITY', targetId: 'A1', value: 40 },
      mockConstraints
    );

    // Verify activity offsets
    expect(mutatedGraph.activities.A1.startOffset).toBe(40);
    expect(mutatedGraph.activities.A2.startOffset).toBe(100);

    // Verify propagation tree
    expect(impactTree.nodes.A1).toBeDefined();
    expect(impactTree.nodes.A2).toBeDefined();
    expect(impactTree.edges.length).toBe(1);
    expect(impactTree.edges[0].source).toBe('A1');
    expect(impactTree.edges[0].target).toBe('A2');

    // Verify score shows deadline violations
    expect(score.deadlineViolationsCount).toBe(1); // A1 violates 90m deadline
  });

  test('Should evaluate and rank recovery candidates', () => {
    const change = { type: 'DELAY_ACTIVITY' as const, targetId: 'A1', value: 40 };

    const candidates = [
      {
        id: 'REC_1',
        name: 'Substitute R1',
        description: 'Swap resource R1 in A2 to clear overlap',
        appliedChange: (g: OperationalGraph) => {
          const newGraph = cloneGraph(g);
          newGraph.activities.A2.assignedResources = ['R2']; // Remove R1
          return newGraph;
        },
        traceability: { strategyType: 'Substitution', impactDelta: 0 }
      }
    ];

    const ranked = evaluateRecovery(mockGraph, change, candidates, mockConstraints);
    expect(ranked.length).toBe(1);
    expect(ranked[0].rank).toBe(1);
  });
});
