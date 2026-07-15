'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useWorkspaceStore } from '@/lib/state/store';
import NeuralLattice from '@/components/NeuralLattice';
import WorkspaceCanvas from '@/components/WorkspaceCanvas';
import SidebarInspector from '@/components/SidebarInspector';
import ScrubberTimeline from '@/components/ScrubberTimeline';
import UploadModal from '@/components/UploadModal';
import {
  FileUp,
  Play,
  RotateCcw,
  Workflow,
  Layers,
  Activity,
  Search,
} from 'lucide-react';

const PROFILES = [
  { id: 'healthcare',    label: 'Healthcare'    },
  { id: 'manufacturing', label: 'Manufacturing' },
  { id: 'logistics',     label: 'Logistics'     },
  { id: 'education',     label: 'Education'     },
];

export default function WorkspacePage() {
  const {
    profileId,
    change,
    score,
    initializeWorkflow,
    applyOperationalChange,
    resetWorkspace,
    isProcessing,
    isPropagating,
    demoChange,
  } = useWorkspaceStore();

  const [isUploadOpen,    setIsUploadOpen]    = useState(false);
  const [activeProfileTab, setActiveProfileTab] = useState(profileId);
  // Guard: don't render dynamic client state until after first hydration
  const [mounted, setMounted] = useState(false);
  const initializedRef = useRef<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Re-initialize whenever the active profile tab changes (client-only, StrictMode safe)
  useEffect(() => {
    if (mounted && initializedRef.current !== activeProfileTab) {
      initializedRef.current = activeProfileTab;
      initializeWorkflow(activeProfileTab);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfileTab, mounted]);

  const handleProfileChange = (id: string) => setActiveProfileTab(id);

  const handleInjectDemo = async () => {
    if (demoChange) {
      await applyOperationalChange({
        type:     demoChange.type,
        targetId: demoChange.targetId,
        value:    demoChange.value,
      });
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#050505]">
      {/* Living WebGL Background */}
      <NeuralLattice />

      {/* ── Global Header ─────────────────────────────────────── */}
      <header className="fixed top-0 w-full z-50 flex justify-between items-center px-8 h-16 premium-glass border-b border-white/5 shadow-2xl backdrop-blur-3xl">
        <div className="flex items-center gap-10">
          {/* Brand */}
          <div className="flex items-center gap-2">
            <Layers className="text-primary animate-pulse" size={20} />
            <span className="font-display-lg text-[20px] font-bold text-primary tracking-tight">
              ImpactLens
            </span>
            <span className="font-label-mono text-[8px] bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded-full font-bold">
              MVP 3.0
            </span>
          </div>

          {/* Profile Toggles — suppressHydrationWarning prevents extension attr mismatch */}
          <nav className="hidden lg:flex items-center bg-white/5 border border-white/10 p-0.5 rounded-xl">
            {PROFILES.map(tab => (
              <button
                suppressHydrationWarning
                key={tab.id}
                onClick={() => handleProfileChange(tab.id)}
                className={`px-4 py-1.5 rounded-lg text-xs font-label-mono uppercase tracking-wider transition-all ${
                  activeProfileTab === tab.id
                    ? 'bg-primary text-on-primary-container font-semibold shadow-md'
                    : 'text-outline/70 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center bg-white/5 border border-white/10 px-4 py-1.5 rounded-xl w-64 focus-within:border-primary/50 transition-colors">
            <Search className="text-outline mr-2" size={14} />
            <input
              suppressHydrationWarning
              type="text"
              placeholder="Search decision space..."
              className="bg-transparent border-none text-xs focus:ring-0 w-full outline-none placeholder:text-outline/40 font-caption"
            />
          </div>

          <button
            suppressHydrationWarning
            onClick={() => setIsUploadOpen(true)}
            className="px-4 py-2 bg-white/5 border border-white/10 hover:bg-white/10 text-white rounded-xl text-xs font-label-mono uppercase tracking-wider transition-all flex items-center gap-2 active:scale-95"
          >
            <FileUp size={14} /> Ingest Data
          </button>

          <div className="w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center border border-white/10 hover:border-primary/40 transition-colors cursor-pointer">
            <Activity size={16} className="text-primary" />
          </div>
        </div>
      </header>

      {/* ── Main Graph Space ───────────────────────────────────── */}
      <main className="relative w-full h-full pt-16 pb-20 pr-[26rem] flex items-center justify-center z-10">

        {/* Scenario Controls — only rendered after mount to avoid SSR mismatch */}
        {mounted && (
          <div className="absolute top-20 left-6 z-30 flex flex-col gap-3 max-w-sm">
            {/* Active Status Display */}
            <div className="premium-glass p-4 rounded-3xl border border-white/15 shadow-xl flex items-center gap-3">
              <div
                className={`w-3 h-3 rounded-full flex items-center justify-center ${
                  change ? 'bg-amber-500' : 'bg-tertiary'
                } animate-pulse`}
              >
                <div className="w-1.5 h-1.5 bg-white rounded-full" />
              </div>
              <div>
                <p className="font-label-mono text-[9px] text-outline/60 uppercase">System Status</p>
                <h4 className="font-headline-lg text-[13px] text-white font-medium">
                  {change ? `Cascade Active: Score ${score?.score}` : 'Nominal / Validated'}
                </h4>
              </div>
            </div>

            {/* Scenario Trigger Card */}
            <div className="premium-glass p-5 rounded-3xl border border-white/10 shadow-xl space-y-4">
              <div>
                <h4 className="font-headline-lg text-[14px] text-white font-medium flex items-center gap-1.5">
                  <Workflow size={14} className="text-primary" /> Scenario Simulator
                </h4>
                <p className="font-caption text-[11px] text-outline/80 mt-1">
                  Inject deterministic change cascades into the graph to test resilience constraints.
                </p>
              </div>

              {demoChange && !change && (
                <div className="p-3 bg-white/5 border border-white/5 rounded-2xl">
                  <p className="font-caption text-[11px] text-white font-medium">Scenario: Delay Event</p>
                  <p className="font-caption text-[10px] text-outline/80 mt-0.5 leading-relaxed">
                    {demoChange.description}
                  </p>
                </div>
              )}

              <div className="flex gap-2">
                {!change ? (
                  <button
                    suppressHydrationWarning
                    onClick={handleInjectDemo}
                    disabled={isProcessing || isPropagating}
                    className="flex-1 py-3 bg-primary text-on-primary-container font-label-mono text-[10px] font-bold tracking-wider rounded-2xl hover:brightness-110 active:scale-95 transition-all uppercase flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Play size={12} fill="currentColor" /> Inject Change Cascade
                  </button>
                ) : (
                  <button
                    suppressHydrationWarning
                    onClick={resetWorkspace}
                    className="flex-1 py-3 bg-white/5 border border-white/10 hover:bg-white/10 text-white font-label-mono text-[10px] font-bold tracking-wider rounded-2xl active:scale-95 transition-all uppercase flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw size={12} /> Reset Operational State
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* React Flow Workspace Graph Canvas */}
        <div className="w-full h-full relative z-20">
          <WorkspaceCanvas />
        </div>

        {/* Propagation status badge */}
        {mounted && change && score && (
          <div className="absolute bottom-24 left-6 z-30 pointer-events-none animate-[fade-in-up_0.8s_ease-out]">
            <div className="premium-glass px-4 py-3 rounded-2xl border-l-4 border-amber-500 max-w-xs space-y-1">
              <span className="font-label-mono text-[8px] text-amber-500 uppercase tracking-widest">
                Cascade Propagator
              </span>
              <p className="font-caption text-[11px] text-white leading-relaxed">
                Evaluated {score.maxDepth} levels downstream. Capacity constraints violated on resource nodes. Recommending recovery…
              </p>
            </div>
          </div>
        )}
      </main>

      {/* ── Right sidebar ─────────────────────────────────────── */}
      <SidebarInspector />

      {/* ── Footer timeline ───────────────────────────────────── */}
      <ScrubberTimeline />

      {/* ── Upload modal ──────────────────────────────────────── */}
      <UploadModal isOpen={isUploadOpen} onClose={() => setIsUploadOpen(false)} />
    </div>
  );
}
