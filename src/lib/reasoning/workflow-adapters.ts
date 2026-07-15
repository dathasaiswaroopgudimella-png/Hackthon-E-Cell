import { OperationalGraph, Constraint, RecoveryCandidate, cloneGraph, propagateImpact } from './engine';

export interface WorkflowProfile {
  id: string;
  name: string;
  description: string;
  resourceTypes: string[];
  activityTypes: string[];
  initialGraph: OperationalGraph;
  constraints: Constraint[];
  recoveryStrategies: (graph: OperationalGraph, changeTargetId: string) => RecoveryCandidate[];
  demoChange: {
    targetId: string;
    type: 'DELAY_ACTIVITY' | 'CAPACITY_REDUCTION';
    value: number;
    description: string;
  };
}

/**
 * HEALTHCARE OPERATIONS PROFILE
 */
const healthcareProfile: WorkflowProfile = {
  id: 'healthcare',
  name: 'Healthcare Operations',
  description: 'Clinical scheduling, operating room allocation, and nurse staffing coordination.',
  resourceTypes: ['Operating Room', 'Surgeon', 'Nurse Team', 'Recovery Bed'],
  activityTypes: ['Surgery', 'Sterilization', 'Ward Transfer'],
  initialGraph: {
    resources: {
      OR_1: { id: 'OR_1', name: 'Operating Room 1', type: 'Operating Room', capacity: 1, consumed: 0, unit: 'room' },
      OR_2: { id: 'OR_2', name: 'Operating Room 2', type: 'Operating Room', capacity: 1, consumed: 0, unit: 'room' },
      SURG_SMITH: { id: 'SURG_SMITH', name: 'Dr. Smith (Cardio)', type: 'Surgeon', capacity: 1, consumed: 0, unit: 'staff' },
      SURG_JONES: { id: 'SURG_JONES', name: 'Dr. Jones (Ortho)', type: 'Surgeon', capacity: 1, consumed: 0, unit: 'staff' },
      NURSE_TEAM_A: { id: 'NURSE_TEAM_A', name: 'Nurse Team Alpha', type: 'Nurse Team', capacity: 2, consumed: 0, unit: 'team' },
      RECOVERY_BEDS: { id: 'RECOVERY_BEDS', name: 'Post-Op Beds', type: 'Recovery Bed', capacity: 3, consumed: 0, unit: 'bed' }
    },
    activities: {
      SURGERY_A: {
        id: 'SURGERY_A',
        name: 'Heart Bypass (Surg A)',
        duration: 180, // 3 hours
        startOffset: 0, // 8:00 AM
        dependencies: [],
        assignedResources: ['OR_1', 'SURG_SMITH', 'NURSE_TEAM_A', 'RECOVERY_BEDS'],
        status: 'pending',
        deadline: 300, // Must finish by 1:00 PM (300 mins)
        metadata: { patientName: 'John Doe', type: 'Cardiac' }
      },
      SURGERY_B: {
        id: 'SURGERY_B',
        name: 'Knee Arthroplasty (Surg B)',
        duration: 120, // 2 hours
        startOffset: 60, // 9:00 AM
        dependencies: [],
        assignedResources: ['OR_2', 'SURG_SMITH', 'NURSE_TEAM_A', 'RECOVERY_BEDS'],
        status: 'pending',
        deadline: 240, // Must finish by 12:00 PM
        metadata: { patientName: 'Jane Smith', type: 'Orthopedic' }
      },
      SURGERY_C: {
        id: 'SURGERY_C',
        name: 'Appendectomy (Surg C)',
        duration: 90, // 1.5 hours
        startOffset: 180, // 11:00 AM (after Surg A theoretically finishes)
        dependencies: ['SURGERY_A'], // Dependent on Surg A finishing for OR_1
        assignedResources: ['OR_1', 'SURG_JONES', 'NURSE_TEAM_A', 'RECOVERY_BEDS'],
        status: 'pending',
        deadline: 360, // Must finish by 2:00 PM
        metadata: { patientName: 'Bob Johnson', type: 'General' }
      }
    }
  },
  constraints: [
    {
      id: 'HC_C1',
      name: 'Cardiologist Surgeon Over-scheduling',
      priority: 'high',
      severity: 'critical',
      expression: (g) => {
        // Dr. Smith cannot perform overlapping surgeries
        const smith = g.resources['SURG_SMITH'];
        if (smith && smith.consumed > smith.capacity) {
          return {
            isValid: false,
            message: `Dr. Smith is booked for overlapping surgeries. Demand: ${smith.consumed}, Capacity: ${smith.capacity}`,
            details: { targetId: 'SURG_SMITH' }
          };
        }
        return { isValid: true, message: 'Surgeon schedule is valid.' };
      },
      repair_strategy: 'Reassign Surgeon to general standby cardiologist or delay Surgery B.'
    },
    {
      id: 'HC_C2',
      name: 'Recovery Bed Cap Overrun',
      priority: 'medium',
      severity: 'warning',
      expression: (g) => {
        const beds = g.resources['RECOVERY_BEDS'];
        if (beds && beds.consumed > beds.capacity) {
          return {
            isValid: false,
            message: `Post-op recovery beds capacity exceeded. Demand: ${beds.consumed}, Beds: ${beds.capacity}`,
            details: { targetId: 'RECOVERY_BEDS' }
          };
        }
        return { isValid: true, message: 'Recovery beds capacity is valid.' };
      },
      repair_strategy: 'Discharge stable patients or transfer recovery cases to General Ward D.'
    }
  ],
  recoveryStrategies: (graph, targetId) => [
    {
      id: 'HC_REC_1',
      name: 'Surgeon Substitution & Schedule Shuffling',
      description: 'Substitute Dr. Jones into Surgery B (Knee Arthroplasty) to resolve Dr. Smith\'s overlap, and shift Surgery C start offset by +30m.',
      appliedChange: (g) => {
        const newGraph = cloneGraph(g);
        // Substitute Surgeon
        if (newGraph.activities['SURGERY_B']) {
          newGraph.activities['SURGERY_B'].assignedResources = newGraph.activities['SURGERY_B'].assignedResources.map(
            res => res === 'SURG_SMITH' ? 'SURG_JONES' : res
          );
        }
        // Slightly delay SURGERY_C to prevent overlapping OR usage if SURGERY_A is delayed
        if (newGraph.activities['SURGERY_C']) {
          newGraph.activities['SURGERY_C'].startOffset += 30;
        }
        return newGraph;
      },
      traceability: { strategyType: 'Staff Substitution', impactDelta: 0 }
    },
    {
      id: 'HC_REC_2',
      name: 'OR Swap & Sterilization Delay Reduction',
      description: 'Transfer Surgery B to Operating Room 1, Surgery C to Operating Room 2, and reduce post-op sterilization buffer from 30m to 15m.',
      appliedChange: (g) => {
        const newGraph = cloneGraph(g);
        if (newGraph.activities['SURGERY_B']) {
          newGraph.activities['SURGERY_B'].assignedResources = newGraph.activities['SURGERY_B'].assignedResources.map(
            res => res === 'OR_2' ? 'OR_1' : res
          );
        }
        if (newGraph.activities['SURGERY_C']) {
          newGraph.activities['SURGERY_C'].assignedResources = newGraph.activities['SURGERY_C'].assignedResources.map(
            res => res === 'OR_1' ? 'OR_2' : res
          );
          // Speed up general generalized start offset
          newGraph.activities['SURGERY_C'].startOffset -= 15;
        }
        return newGraph;
      },
      traceability: { strategyType: 'Resource Reallocation', impactDelta: 0 }
    },
    {
      id: 'HC_REC_3',
      name: 'Post-Op Bed Expansion',
      description: 'Deploy 1 auxiliary recovery cot (increases Recovery Beds capacity to 4) and reassign general nurses.',
      appliedChange: (g) => {
        const newGraph = cloneGraph(g);
        if (newGraph.resources['RECOVERY_BEDS']) {
          newGraph.resources['RECOVERY_BEDS'].capacity = 4;
        }
        return newGraph;
      },
      traceability: { strategyType: 'Capacity Expansion', impactDelta: 0 }
    }
  ],
  demoChange: {
    targetId: 'SURGERY_A',
    type: 'DELAY_ACTIVITY',
    value: 150, // Delayed by 150 mins (2.5 hours)
    description: 'Critical Cardiac Surgery A is delayed by 150 minutes due to pre-op diagnostic delays.'
  }
};

/**
 * MANUFACTURING OPERATIONS PROFILE
 */
const manufacturingProfile: WorkflowProfile = {
  id: 'manufacturing',
  name: 'Manufacturing Operations',
  description: 'Production line balancing, machine maintenance scheduling, and technician allocations.',
  resourceTypes: ['Assembly Line', 'Specialist Tech', 'CNC Machine'],
  activityTypes: ['Fabrication', 'Quality Inspection', 'Calibration'],
  initialGraph: {
    resources: {
      LINE_1: { id: 'LINE_1', name: 'Assembly Line A', type: 'Assembly Line', capacity: 1, consumed: 0, unit: 'line' },
      CNC_1: { id: 'CNC_1', name: 'Precision CNC 3D', type: 'CNC Machine', capacity: 1, consumed: 0, unit: 'unit' },
      TECH_A: { id: 'TECH_A', name: 'Senior Tech Ava', type: 'Specialist Tech', capacity: 1, consumed: 0, unit: 'staff' },
      TECH_B: { id: 'TECH_B', name: 'Tech Bill', type: 'Specialist Tech', capacity: 1, consumed: 0, unit: 'staff' }
    },
    activities: {
      FAB_1: {
        id: 'FAB_1',
        name: 'Chassis Fabrication (FAB_1)',
        duration: 120,
        startOffset: 0,
        dependencies: [],
        assignedResources: ['LINE_1', 'CNC_1', 'TECH_A'],
        status: 'pending',
        deadline: 180
      },
      INSPECT_1: {
        id: 'INSPECT_1',
        name: 'Laser Quality Test (INSPECT_1)',
        duration: 60,
        startOffset: 120,
        dependencies: ['FAB_1'],
        assignedResources: ['LINE_1', 'TECH_A'],
        status: 'pending',
        deadline: 210
      },
      CNC_BATCH_2: {
        id: 'CNC_BATCH_2',
        name: 'Gear Milling Batch 2',
        duration: 90,
        startOffset: 90,
        dependencies: [],
        assignedResources: ['CNC_1', 'TECH_B'],
        status: 'pending',
        deadline: 240
      }
    }
  },
  constraints: [
    {
      id: 'MFG_C1',
      name: 'CNC Machine Overload',
      priority: 'high',
      severity: 'critical',
      expression: (g) => {
        const cnc = g.resources['CNC_1'];
        if (cnc && cnc.consumed > cnc.capacity) {
          return {
            isValid: false,
            message: `CNC Machine 3D is double-booked. Overrun: ${cnc.consumed}/${cnc.capacity}`,
            details: { targetId: 'CNC_1' }
          };
        }
        return { isValid: true, message: 'CNC allocation is stable.' };
      },
      repair_strategy: 'Route batch 2 to secondary manual lathe or delay milling operations.'
    }
  ],
  recoveryStrategies: (graph, targetId) => [
    {
      id: 'MFG_REC_1',
      name: 'Technician Swap & Milling Re-routing',
      description: 'Assign Technician Ava to Gear Milling and delay Laser Inspection to +180m, freeing up Assembly Line A.',
      appliedChange: (g) => {
        const newGraph = cloneGraph(g);
        if (newGraph.activities['CNC_BATCH_2']) {
          newGraph.activities['CNC_BATCH_2'].assignedResources = newGraph.activities['CNC_BATCH_2'].assignedResources.map(
            res => res === 'TECH_B' ? 'TECH_A' : res
          );
        }
        if (newGraph.activities['INSPECT_1']) {
          newGraph.activities['INSPECT_1'].startOffset = 180;
        }
        return newGraph;
      },
      traceability: { strategyType: 'Staff Substitution', impactDelta: 0 }
    }
  ],
  demoChange: {
    targetId: 'FAB_1',
    type: 'DELAY_ACTIVITY',
    value: 80,
    description: 'Chassis Fabrication is delayed by 80 minutes due to raw material delivery failures.'
  }
};

/**
 * LOGISTICS OPERATIONS PROFILE
 */
const logisticsProfile: WorkflowProfile = {
  id: 'logistics',
  name: 'Logistics Operations',
  description: 'Fleet routing, warehouse loading bay scheduling, and driver dispatch planning.',
  resourceTypes: ['Delivery Truck', 'Driver', 'Loading Bay'],
  activityTypes: ['Freight Load', 'Transit Delivery', 'Dock Sorting'],
  initialGraph: {
    resources: {
      TRUCK_1: { id: 'TRUCK_1', name: 'Volvo Semi-Truck 01', type: 'Delivery Truck', capacity: 1, consumed: 0, unit: 'vehicle' },
      TRUCK_2: { id: 'TRUCK_2', name: 'Express Van 02', type: 'Delivery Truck', capacity: 1, consumed: 0, unit: 'vehicle' },
      DRIVER_JAKE: { id: 'DRIVER_JAKE', name: 'Jake (Class A)', type: 'Driver', capacity: 1, consumed: 0, unit: 'staff' },
      BAY_A: { id: 'BAY_A', name: 'Loading Bay Alpha', type: 'Loading Bay', capacity: 1, consumed: 0, unit: 'bay' }
    },
    activities: {
      LOAD_TRUCK_1: {
        id: 'LOAD_TRUCK_1',
        name: 'Bulk Pallet Loading (LOAD_1)',
        duration: 90,
        startOffset: 0,
        dependencies: [],
        assignedResources: ['TRUCK_1', 'BAY_A', 'DRIVER_JAKE'],
        status: 'pending',
        deadline: 120
      },
      LOAD_TRUCK_2: {
        id: 'LOAD_TRUCK_2',
        name: 'Priority Express Load (LOAD_2)',
        duration: 60,
        startOffset: 45,
        dependencies: [],
        assignedResources: ['TRUCK_2', 'BAY_A', 'DRIVER_JAKE'],
        status: 'pending',
        deadline: 150
      }
    }
  },
  constraints: [
    {
      id: 'LOG_C1',
      name: 'Loading Bay Conflict',
      priority: 'high',
      severity: 'critical',
      expression: (g) => {
        const bay = g.resources['BAY_A'];
        if (bay && bay.consumed > bay.capacity) {
          return {
            isValid: false,
            message: `Loading Bay Alpha is congested. Concurrent vehicles: ${bay.consumed}`,
            details: { targetId: 'BAY_A' }
          };
        }
        return { isValid: true, message: 'Loading bays clear.' };
      },
      repair_strategy: 'Route Express Van to loading bay Beta or delay loading sequence.'
    }
  ],
  recoveryStrategies: (graph, targetId) => [
    {
      id: 'LOG_REC_1',
      name: 'Driver Swapping & Dock Allocation',
      description: 'Reassign Express Load to Standby Driver Mike and move Express Van 02 loading to Aux Bay B.',
      appliedChange: (g) => {
        const newGraph = cloneGraph(g);
        if (newGraph.activities['LOAD_TRUCK_2']) {
          newGraph.activities['LOAD_TRUCK_2'].assignedResources = newGraph.activities['LOAD_TRUCK_2'].assignedResources.map(
            res => res === 'DRIVER_JAKE' ? 'DRIVER_STANDBY' : res
          );
          // Set new resource definition
          newGraph.resources['DRIVER_STANDBY'] = { id: 'DRIVER_STANDBY', name: 'Driver Mike (Standby)', type: 'Driver', capacity: 1, consumed: 0, unit: 'staff' };
        }
        return newGraph;
      },
      traceability: { strategyType: 'Staff Substitution', impactDelta: 0 }
    }
  ],
  demoChange: {
    targetId: 'LOAD_TRUCK_1',
    type: 'DELAY_ACTIVITY',
    value: 60,
    description: 'Bulk Pallet Loading is delayed by 60 minutes due to forklift battery depletion.'
  }
};

/**
 * EDUCATION OPERATIONS PROFILE
 */
const educationProfile: WorkflowProfile = {
  id: 'education',
  name: 'Education Operations',
  description: 'Examination room assignments, faculty invigilator rotations, and course timetabling.',
  resourceTypes: ['Exam Hall', 'Invigilator', 'A/V Equipment'],
  activityTypes: ['Written Exam', 'Oral Exam', 'Hall Setup'],
  initialGraph: {
    resources: {
      HALL_A: { id: 'HALL_A', name: 'Grand Exhibition Hall', type: 'Exam Hall', capacity: 1, consumed: 0, unit: 'hall' },
      FACULTY_SMITH: { id: 'FACULTY_SMITH', name: 'Prof. Smith', type: 'Invigilator', capacity: 1, consumed: 0, unit: 'staff' },
      FACULTY_JONES: { id: 'FACULTY_JONES', name: 'Prof. Jones', type: 'Invigilator', capacity: 1, consumed: 0, unit: 'staff' }
    },
    activities: {
      MATH_EXAM: {
        id: 'MATH_EXAM',
        name: 'Calculus Final (MATH)',
        duration: 120,
        startOffset: 0,
        dependencies: [],
        assignedResources: ['HALL_A', 'FACULTY_SMITH'],
        status: 'pending',
        deadline: 150
      },
      PHYS_EXAM: {
        id: 'PHYS_EXAM',
        name: 'Classical Physics Final (PHYS)',
        duration: 120,
        startOffset: 60,
        dependencies: [],
        assignedResources: ['HALL_A', 'FACULTY_SMITH'],
        status: 'pending',
        deadline: 200
      }
    }
  },
  constraints: [
    {
      id: 'EDU_C1',
      name: 'Exam Hall Double Booking',
      priority: 'high',
      severity: 'critical',
      expression: (g) => {
        const hall = g.resources['HALL_A'];
        if (hall && hall.consumed > hall.capacity) {
          return {
            isValid: false,
            message: `Grand Exhibition Hall is overbooked for concurrent exams.`,
            details: { targetId: 'HALL_A' }
          };
        }
        return { isValid: true, message: 'Hall bookings are valid.' };
      },
      repair_strategy: 'Relocate Physics exam to Lecture Theater B.'
    }
  ],
  recoveryStrategies: (graph, targetId) => [
    {
      id: 'EDU_REC_1',
      name: 'Hall Relocation & Faculty Shuffling',
      description: 'Move Physics exam to Lecture Hall B and assign Prof. Jones as invigilator.',
      appliedChange: (g) => {
        const newGraph = cloneGraph(g);
        if (newGraph.activities['PHYS_EXAM']) {
          newGraph.activities['PHYS_EXAM'].assignedResources = ['HALL_B', 'FACULTY_JONES'];
          newGraph.resources['HALL_B'] = { id: 'HALL_B', name: 'Lecture Hall B', type: 'Exam Hall', capacity: 1, consumed: 0, unit: 'hall' };
        }
        return newGraph;
      },
      traceability: { strategyType: 'Resource Reallocation', impactDelta: 0 }
    }
  ],
  demoChange: {
    targetId: 'MATH_EXAM',
    type: 'DELAY_ACTIVITY',
    value: 60,
    description: 'Calculus Final Exam is delayed by 60 minutes due to missing printing booklets.'
  }
};

export const WORKFLOW_PROFILES: Record<string, WorkflowProfile> = {
  healthcare: healthcareProfile,
  manufacturing: manufacturingProfile,
  logistics: logisticsProfile,
  education: educationProfile
};
