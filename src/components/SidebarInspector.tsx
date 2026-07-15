'use client';

import React, { useState } from 'react';
import { useWorkspaceStore } from '@/lib/state/store';
import { 
  Sparkles, 
  Database, 
  HelpCircle, 
  ArrowRight, 
  Check, 
  RotateCcw,
  Activity,
  Award,
  ShieldAlert,
  CheckCircle2
} from 'lucide-react';

// Safe Markdown-like text tokenizer to prevent XSS without dangerouslySetInnerHTML
function renderTextSegments(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g);
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      return <strong key={index} className="text-white font-semibold">{part}</strong>;
    }
    return part;
  });
}

function renderSafeExplanation(text: string) {
  if (!text) return null;
  const lines = text.split('\n');
  return (
    <div className="space-y-2 pr-1 select-text">
      {lines.map((line, lineIdx) => {
        if (line.startsWith('### ')) {
          return (
            <h4 key={lineIdx} className="text-white font-medium text-[13px] mt-4 mb-2">
              {renderTextSegments(line.slice(4))}
            </h4>
          );
        }
        if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
          return (
            <ul key={lineIdx} className="list-disc pl-4 my-1">
              <li className="text-[12px] text-on-surface-variant/90">
                {renderTextSegments(line.trim().slice(2))}
              </li>
            </ul>
          );
        }
        if (line.trim() === '') {
          return <div key={lineIdx} className="h-1" />;
        }
        return (
          <p key={lineIdx} className="text-[12px] text-on-surface-variant/90 leading-relaxed mb-1.5">
            {renderTextSegments(line)}
          </p>
        );
      })}
    </div>
  );
}

export default function SidebarInspector() {
  const {
    profileId,
    change,
    score,
    candidates,
    selectedCandidateId,
    explanation,
    providerUsed,
    selectRecoveryCandidate,
    approveDecision,
    report,
    resetWorkspace,
    isExplaining,
    isProcessing,
    graph,
    impactTree
  } = useWorkspaceStore();

  const [decisionNotes, setDecisionNotes] = useState('Approved optimal substitution. Scheduled staff reassigned.');
  const [showApprovalSuccess, setShowApprovalSuccess] = useState(false);

  // Compile active constraint violations reactively from store subscription
  const activeViolations = Object.values(impactTree?.nodes || {})
    .flatMap(n => n.violations);

  const selectedCandidate = candidates.find(c => c.id === selectedCandidateId);

  const handleApprove = async () => {
    await approveDecision(decisionNotes);
    setShowApprovalSuccess(true);
    setTimeout(() => setShowApprovalSuccess(false), 4000);
  };

  return (
    <aside className="fixed right-6 top-20 bottom-6 w-96 premium-glass rounded-[2rem] z-40 p-6 flex flex-col gap-6 shadow-2xl border border-white/10 overflow-hidden">
      {/* Absolute Glow */}
      <div className="absolute -top-12 -right-12 w-24 h-24 bg-primary/10 rounded-full blur-2xl pointer-events-none" />

      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-white/5">
        <div>
          <h3 className="font-headline-lg text-[18px] text-white tracking-tight">Context Panel</h3>
          <p className="font-label-mono text-[9px] text-outline/60 uppercase tracking-widest mt-1">
            Profile: {profileId.toUpperCase()}
          </p>
        </div>
        <div className="flex gap-2">
          {change && (
            <button 
              onClick={resetWorkspace}
              title="Reset state"
              className="p-2 bg-white/5 border border-white/10 hover:bg-white/10 text-outline hover:text-white rounded-xl transition-all"
            >
              <RotateCcw size={14} />
            </button>
          )}
          <span className="material-symbols-outlined text-outline/40 hover:text-primary transition-colors cursor-pointer p-1">info</span>
        </div>
      </div>

      {/* Main Scrollable Area */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-6 custom-scrollbar">
        {/* 1. System state when idle vs compromised */}
        {!change ? (
          <div className="p-5 rounded-2xl bg-white/5 border border-white/5 text-center">
            <Activity className="mx-auto text-secondary mb-3 animate-pulse" size={24} />
            <p className="font-body-md text-[13px] text-on-surface-variant/80 leading-relaxed">
              System is operating within constraints. Select an activity node on the canvas to inject an operational delay and run propagation.
            </p>
          </div>
        ) : (
          <>
            {/* AI Reasoning Section */}
            <div className="p-5 rounded-2xl bg-gradient-to-b from-white/5 to-transparent border border-white/5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="text-secondary" size={14} />
                  <span className="font-label-mono text-[10px] text-secondary uppercase tracking-widest">Explainable AI Insights</span>
                </div>
                {providerUsed && (
                  <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 font-label-mono text-[7px] text-outline uppercase">
                    LLM: {providerUsed}
                  </span>
                )}
              </div>

              {isExplaining ? (
                <div className="space-y-2 py-2">
                  <div className="h-4 bg-white/5 rounded animate-pulse w-3/4" />
                  <div className="h-4 bg-white/5 rounded animate-pulse" />
                  <div className="h-4 bg-white/5 rounded animate-pulse w-5/6" />
                </div>
              ) : (
                <div className="font-body-md text-[12px] text-on-surface-variant/90 leading-relaxed pr-1">
                  {explanation ? (
                    renderSafeExplanation(explanation)
                  ) : (
                    'Running reasoning algorithms...'
                  )}
                </div>
              )}
            </div>

            {/* Constraint Violations (if score indicates issue) */}
            {score && score.totalViolations > 0 && (
              <div className="space-y-2">
                <h4 className="font-label-mono text-[10px] text-red-400 uppercase tracking-widest">
                  Active Violations ({score.totalViolations})
                </h4>
                <div className="space-y-1.5">
                  {activeViolations.map((violation, idx) => (
                    <div 
                      key={idx} 
                      className={`p-2.5 rounded-xl border flex gap-2 items-start text-[11px] ${
                        violation.severity === 'critical' 
                          ? 'bg-red-500/10 border-red-500/20 text-red-200' 
                          : 'bg-amber-500/10 border-amber-500/20 text-amber-200'
                      }`}
                    >
                      <ShieldAlert size={12} className="mt-0.5 shrink-0" />
                      <div>
                        <strong>{violation.constraintName}</strong>: {violation.message}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recovery Strategies Option Picker */}
            {candidates.length > 0 && (
              <div className="space-y-3">
                <h4 className="font-label-mono text-[10px] text-primary uppercase tracking-widest flex items-center gap-1.5">
                  <Award size={12} /> Ranked Recovery Actions
                </h4>
                <div className="space-y-2">
                  {candidates.map((cand) => {
                    const isSelected = selectedCandidateId === cand.id;
                    const delta = cand.traceability.impactDelta;

                    return (
                      <div
                        key={cand.id}
                        onClick={() => selectRecoveryCandidate(cand.id)}
                        className={`p-3.5 rounded-2xl border transition-all duration-300 cursor-pointer ${
                          isSelected 
                            ? 'bg-primary/10 border-primary/40 shadow-[0_0_15px_rgba(173,198,255,0.1)]' 
                            : 'bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/10'
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2 mb-1.5">
                          <h5 className="font-headline-lg text-[12px] text-white font-medium flex items-center gap-1.5">
                            {cand.rank === 1 && <span className="text-[10px] bg-primary-container/30 text-primary px-1.5 py-0.5 rounded font-bold">REC 1</span>}
                            {cand.name}
                          </h5>
                          {delta !== undefined && (
                            <span className={`font-label-mono text-[9px] ${delta > 0 ? 'text-tertiary' : delta < 0 ? 'text-red-400' : 'text-outline'}`}>
                              {delta > 0 ? `-${delta} Score` : delta < 0 ? `+${Math.abs(delta)} Score` : 'No Delta'}
                            </span>
                          )}
                        </div>
                        <p className="font-caption text-[11px] text-on-surface-variant/70 leading-relaxed">
                          {cand.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {/* Telemetry Visual Layer (Designer Asset) */}
        <div className="w-full h-32 rounded-2xl bg-black/40 overflow-hidden border border-white/5 relative group cursor-crosshair">
          <img 
            className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110 opacity-70" 
            alt="AI Telemetry Visualizer" 
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuC1joDiP62jc2FGDZMjglHHgBStKC6aJzgAVZuBUxYY7hWhpPoZNSlxrYOYWeY3O-HeNe6DGobBXkka9aRatBOI25yL114A4OwKL2e9oYvox-FixvzV2MALd_PX5g-LLvj5xP2N0B77gaN7Mezy5GW51_uvdZeNgobwqQh9HbiROZ4vvjleFU2n692WACSBhLNzyhyj9r2dJNvnHxxYjQUFzxAHFrE9FLI7d_cfdRXf3CV_iodhqrONww"
          />
          <div className="absolute inset-0 bg-primary/10 mix-blend-overlay" />
          <div className="absolute top-3 right-3 flex gap-1.5 items-center px-2 py-0.5 premium-glass rounded-full border-white/10">
            <div className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />
            <span className="font-label-mono text-[8px] text-secondary tracking-widest">LIVE telemetry</span>
          </div>
        </div>

        {/* Metadata Telemetries */}
        <div className="space-y-2 border-t border-white/5 pt-4">
          <div className="flex justify-between items-center text-[11px] pb-1.5 border-b border-white/5">
            <span className="font-label-mono text-[9px] text-outline/60 uppercase">ACTIVE_NODES</span>
            <span className="font-label-mono text-[11px] text-white">
              {Object.keys(graph.activities).length + Object.keys(graph.resources).length}
            </span>
          </div>
          <div className="flex justify-between items-center text-[11px] pb-1.5 border-b border-white/5">
            <span className="font-label-mono text-[9px] text-outline/60 uppercase">LINEAGE</span>
            <span className="font-label-mono text-[11px] text-primary/80 flex items-center gap-1">
              <Database size={10} /> VERIFIED
            </span>
          </div>
          <div className="flex justify-between items-center text-[11px]">
            <span className="font-label-mono text-[9px] text-outline/60 uppercase">COMPUTE_LATENCY</span>
            <span className="font-label-mono text-[11px] text-white">12ms</span>
          </div>
        </div>
      </div>

      {/* Decision Approval Interface */}
      {change && selectedCandidateId && !report && (
        <div className="space-y-3 pt-3 border-t border-white/5 bg-surface/90">
          <textarea
            value={decisionNotes}
            onChange={(e) => setDecisionNotes(e.target.value)}
            className="w-full text-xs p-2.5 rounded-xl bg-white/5 border border-white/10 focus:border-primary/50 text-white font-caption placeholder:text-outline/40 focus:ring-0 custom-scrollbar"
            rows={2}
            placeholder="Review notes / action directive..."
          />
          <button
            onClick={handleApprove}
            disabled={isProcessing}
            className="w-full py-3.5 rounded-2xl bg-white text-black font-label-mono text-[10px] font-bold tracking-[0.2em] hover:bg-primary transition-all uppercase shadow-lg shadow-white/5 flex items-center justify-center gap-2 active:scale-95"
          >
            <Check size={12} /> Approve Recommendation
          </button>
        </div>
      )}

      {report && (
        <div className="pt-3 border-t border-white/5 text-center space-y-2">
          <div className="p-3 bg-tertiary/10 border border-tertiary/20 text-tertiary rounded-xl font-label-mono text-[10px] tracking-wider uppercase flex items-center justify-center gap-2">
            <CheckCircle2 size={12} /> Decision Signed & Sealed
          </div>
          <p className="font-caption text-[10px] text-outline/80">
            Report stored under project ledger. Audit trails recorded.
          </p>
        </div>
      )}
    </aside>
  );
}
