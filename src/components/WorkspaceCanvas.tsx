'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  ReactFlow,
  Handle,
  Position,
  Node,
  Edge,
  NodeProps,
  BuiltInNode,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useWorkspaceStore } from '@/lib/state/store';
import { AlertCircle, Clock, CheckCircle2, ShieldAlert, Cpu } from 'lucide-react';

// Custom Node Components
interface CustomNodeData extends Record<string, unknown> {
  name: string;
  id: string;
  type: string;
  status: string;
  duration?: number;
  startOffset?: number;
  deadline?: number;
  capacity?: number;
  consumed?: number;
  unit?: string;
  violationsCount?: number;
  isMutated?: boolean;
  onInjectDelay?: (mins: number) => void;
  onReduceCapacity?: (cap: number) => void;
}

const ActivityNodeComponent = ({ data }: NodeProps<Node<CustomNodeData>>) => {
  const [showMenu, setShowMenu] = useState(false);
  const isDelayed = data.status === 'delayed';
  const hasViolations = (data.violationsCount || 0) > 0;

  let borderColor = 'border-white/10';
  let glowColor = '';
  let statusText = 'STABLE';
  let statusTextColor = 'text-tertiary';
  let statusDotColor = 'bg-tertiary';

  if (isDelayed) {
    borderColor = 'border-amber-500/50';
    glowColor = 'shadow-[0_0_20px_rgba(245,158,11,0.2)]';
    statusText = 'DELAYED';
    statusTextColor = 'text-amber-500';
    statusDotColor = 'bg-amber-500';
  }
  if (hasViolations) {
    borderColor = 'border-red-500/70';
    glowColor = 'shadow-[0_0_25px_rgba(239,68,68,0.35)]';
    statusText = 'CRITICAL';
    statusTextColor = 'text-red-500';
    statusDotColor = 'bg-red-500';
  }

  return (
    <div className="relative group select-none">
      {/* Node Body */}
      <div 
        onClick={() => setShowMenu(!showMenu)}
        className={`premium-glass w-48 p-4 rounded-2xl border transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer ${borderColor} ${glowColor}`}
      >
        <div className="flex justify-between items-start mb-2">
          <span className="font-label-mono text-[9px] text-outline/50 uppercase tracking-widest">{data.id}</span>
          <div className={`px-2 py-0.5 rounded-full bg-white/5 border border-white/10 flex items-center gap-1 ${statusTextColor}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${statusDotColor} animate-pulse`} />
            <span className="font-label-mono text-[8px] uppercase">{statusText}</span>
          </div>
        </div>

        <h3 className="font-headline-lg text-[13px] text-on-surface font-medium mb-3 line-clamp-1">{data.name}</h3>

        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px] text-on-surface-variant/70">
            <span className="flex items-center gap-1"><Clock size={10} /> Start:</span>
            <span className="font-label-mono text-[10px]">{data.startOffset}m</span>
          </div>
          <div className="flex justify-between text-[11px] text-on-surface-variant/70">
            <span>Duration:</span>
            <span className="font-label-mono text-[10px] text-white">{data.duration}m</span>
          </div>
          {data.deadline && (
            <div className="flex justify-between text-[11px] text-on-surface-variant/70 border-t border-white/5 pt-1.5 mt-1">
              <span>Deadline:</span>
              <span className="font-label-mono text-[10px] text-red-400/80">{data.deadline}m</span>
            </div>
          )}
        </div>
      </div>

      {/* Inject Menu Overlay */}
      {showMenu && (
        <div className="absolute top-full left-0 right-0 mt-2 z-50 premium-glass p-3 rounded-xl border border-white/20 shadow-2xl animate-[fade-in-up_0.2s_ease-out]">
          <p className="font-label-mono text-[9px] text-outline/80 uppercase tracking-wider mb-2">Inject Operational Delay</p>
          <div className="grid grid-cols-3 gap-1.5 mb-2">
            {[60, 120, 150].map((mins) => (
              <button
                key={mins}
                onClick={(e) => {
                  e.stopPropagation();
                  data.onInjectDelay?.(mins);
                  setShowMenu(false);
                }}
                className="py-1 bg-white/5 border border-white/10 hover:bg-primary/20 hover:border-primary/50 text-[10px] font-label-mono rounded transition-all text-white"
              >
                +{mins}m
              </button>
            ))}
          </div>
          <button 
            onClick={(e) => { e.stopPropagation(); setShowMenu(false); }}
            className="w-full text-center text-[9px] font-label-mono text-outline hover:text-white transition-colors"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Handles */}
      <Handle type="target" position={Position.Left} className="w-2 h-2 !bg-primary/50 border-none" />
      <Handle type="source" position={Position.Right} className="w-2 h-2 !bg-secondary/50 border-none" />
    </div>
  );
};

const ResourceNodeComponent = ({ data }: NodeProps<Node<CustomNodeData>>) => {
  const [showMenu, setShowMenu] = useState(false);
  const isOverAllocated = (data.consumed || 0) > (data.capacity || 0);

  let borderColor = 'border-white/5';
  let glowColor = '';
  let statusText = 'STABLE';
  let statusTextColor = 'text-secondary';

  if (isOverAllocated) {
    borderColor = 'border-red-500/70';
    glowColor = 'shadow-[0_0_20px_rgba(239,68,68,0.25)]';
    statusText = 'OVER-ALLOCATED';
    statusTextColor = 'text-red-400';
  }

  return (
    <div className="relative group select-none">
      <div 
        onClick={() => setShowMenu(!showMenu)}
        className={`premium-glass w-48 p-4 rounded-3xl border transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer ${borderColor} ${glowColor}`}
      >
        <div className="flex justify-between items-center mb-2">
          <span className="font-label-mono text-[9px] text-outline/50 uppercase tracking-widest">{data.id}</span>
          <Cpu size={12} className={statusTextColor} />
        </div>

        <h3 className="font-headline-lg text-[13px] text-on-surface font-medium mb-2.5 line-clamp-1">{data.name}</h3>

        <div className="space-y-1.5">
          <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all duration-500 ${isOverAllocated ? 'bg-red-500' : 'bg-secondary'}`}
              style={{ width: `${Math.min(100, ((data.consumed || 0) / (data.capacity || 1)) * 100)}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-on-surface-variant/70">
            <span>Capacity Demand:</span>
            <span className="font-label-mono text-[10px] text-white">
              {data.consumed} / {data.capacity} {data.unit}
            </span>
          </div>
          {isOverAllocated && (
            <div className="flex items-center gap-1 text-[10px] text-red-400 mt-2 font-label-mono uppercase">
              <AlertCircle size={10} /> Conflict Detected
            </div>
          )}
        </div>
      </div>

      {/* Capacity Edit Menu */}
      {showMenu && (
        <div className="absolute top-full left-0 right-0 mt-2 z-50 premium-glass p-3 rounded-xl border border-white/20 shadow-2xl animate-[fade-in-up_0.2s_ease-out]">
          <p className="font-label-mono text-[9px] text-outline/80 uppercase tracking-wider mb-2">Adjust Resource Capacity</p>
          <div className="grid grid-cols-3 gap-1.5 mb-2">
            {[0, 1, 2].map((cap) => (
              <button
                key={cap}
                onClick={(e) => {
                  e.stopPropagation();
                  data.onReduceCapacity?.(cap);
                  setShowMenu(false);
                }}
                className="py-1 bg-white/5 border border-white/10 hover:bg-secondary/20 hover:border-secondary/50 text-[10px] font-label-mono rounded transition-all text-white"
              >
                Set: {cap}
              </button>
            ))}
          </div>
          <button 
            onClick={(e) => { e.stopPropagation(); setShowMenu(false); }}
            className="w-full text-center text-[9px] font-label-mono text-outline hover:text-white transition-colors"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Handles */}
      <Handle type="source" position={Position.Bottom} className="w-2 h-2 !bg-secondary/50 border-none" />
    </div>
  );
};

const nodeTypes = {
  activityNode: ActivityNodeComponent,
  resourceNode: ResourceNodeComponent,
};

export default function WorkspaceCanvas() {
  const { 
    graph, 
    mutatedGraph, 
    impactTree, 
    applyOperationalChange, 
    profileId 
  } = useWorkspaceStore();

  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);

  // Dynamically compile React Flow Nodes and Edges when Graph changes
  useEffect(() => {
    const activeGraph = mutatedGraph || graph;
    if (!activeGraph || !activeGraph.activities) return;

    // 1. Compute Dependency Depth of each activity for Topological Layout
    const depths: Record<string, number> = {};
    const calculateDepth = (id: string): number => {
      if (depths[id] !== undefined) return depths[id];
      const act = activeGraph.activities[id];
      if (!act || act.dependencies.length === 0) {
        depths[id] = 0;
        return 0;
      }
      const maxDepDepth = Math.max(...act.dependencies.map(depId => calculateDepth(depId)));
      depths[id] = maxDepDepth + 1;
      return depths[id];
    };

    Object.keys(activeGraph.activities).forEach(id => calculateDepth(id));

    // 2. Generate Activity Nodes
    const newNodes: Node[] = [];
    const newEdges: Edge[] = [];

    // Group activities by depth to lay out Y positions
    const depthGroups: Record<number, string[]> = {};
    Object.keys(activeGraph.activities).forEach(id => {
      const d = depths[id] || 0;
      if (!depthGroups[d]) depthGroups[d] = [];
      depthGroups[d].push(id);
    });

    Object.keys(depthGroups).forEach(depthStr => {
      const d = Number(depthStr);
      const group = depthGroups[d];
      group.forEach((id, idx) => {
        const act = activeGraph.activities[id];
        const hasViolations = impactTree?.nodes[id]?.violations?.length || 0;
        const status = impactTree?.nodes[id]?.status || act.status;

        // Custom injection action bound to the store
        const onInjectDelay = (mins: number) => {
          applyOperationalChange({
            type: 'DELAY_ACTIVITY',
            targetId: id,
            value: mins,
          });
        };

        newNodes.push({
          id,
          type: 'activityNode',
          position: {
            x: d * 270 + 350,
            y: idx * 170 + 260,
          },
          data: {
            id,
            name: act.name,
            type: 'activity',
            status,
            duration: act.duration,
            startOffset: act.startOffset,
            deadline: act.deadline,
            violationsCount: hasViolations,
            onInjectDelay,
          },
        });

        // Add edges between activities (dependency chains)
        act.dependencies.forEach(depId => {
          const isEnergyEdge = impactTree?.edges.some(e => e.source === depId && e.target === id);
          
          newEdges.push({
            id: `edge-${depId}-${id}`,
            source: depId,
            target: id,
            animated: isEnergyEdge,
            style: {
              stroke: isEnergyEdge ? '#adc6ff' : 'rgba(255,255,255,0.15)',
              strokeWidth: isEnergyEdge ? 2.5 : 1,
              filter: isEnergyEdge ? 'drop-shadow(0 0 8px rgba(173,198,255,0.5))' : 'none',
            },
          });
        });
      });
    });

    // 3. Generate Resource Nodes (positioned horizontally at the top Y: 80)
    const resourceKeys = Object.keys(activeGraph.resources);
    resourceKeys.forEach((id, idx) => {
      const res = activeGraph.resources[id];
      const hasViolations = impactTree?.nodes[id]?.violations?.length || 0;
      const isOverAllocated = res.consumed > res.capacity;

      const onReduceCapacity = (cap: number) => {
        applyOperationalChange({
          type: 'CAPACITY_REDUCTION',
          targetId: id,
          value: cap,
        });
      };

      newNodes.push({
        id,
        type: 'resourceNode',
        position: {
          x: idx * 230 + 100,
          y: 70,
        },
        data: {
          id,
          name: res.name,
          type: 'resource',
          status: isOverAllocated ? 'violated' : 'stable',
          capacity: res.capacity,
          consumed: res.consumed,
          unit: res.unit,
          violationsCount: hasViolations,
          onReduceCapacity,
        },
      });

      // Connect Resource to its consuming Activities
      Object.keys(activeGraph.activities).forEach(actId => {
        const act = activeGraph.activities[actId];
        if (act.assignedResources.includes(id)) {
          const isEnergyEdge = isOverAllocated || impactTree?.nodes[actId]?.status === 'delayed';

          newEdges.push({
            id: `edge-${id}-${actId}`,
            source: id,
            target: actId,
            animated: isEnergyEdge,
            style: {
              stroke: isEnergyEdge ? 'rgba(93,230,255,0.4)' : 'rgba(255,255,255,0.05)',
              strokeWidth: isEnergyEdge ? 1.5 : 0.8,
              strokeDasharray: isEnergyEdge ? '5 5' : 'none',
            },
          });
        }
      });
    });

    setNodes(newNodes);
    setEdges(newEdges);
  }, [graph, mutatedGraph, impactTree, applyOperationalChange]);

  return (
    <div className="w-full h-full relative" style={{ minHeight: '500px' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onInit={(instance) => instance.fitView({ padding: 0.2 })}
        className="w-full h-full"
        minZoom={0.2}
        maxZoom={1.5}
      />
    </div>
  );
}
