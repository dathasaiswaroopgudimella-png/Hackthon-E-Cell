'use client';

import React from 'react';
import { useWorkspaceStore } from '@/lib/state/store';
import { Play, FastForward, History } from 'lucide-react';

export default function ScrubberTimeline() {
  const { timeOffset, setTimeOffset, change } = useWorkspaceStore();

  // Mapping timeline percentage based on current offset
  // Offset ranges from -60 (past) to 120 (future)
  // Let's normalize present (0 offset) to 40% of scrubber track
  const getPercentage = () => {
    if (timeOffset === 0) return 40;
    if (timeOffset < 0) {
      // past: -60 -> 0% to 0 -> 40%
      return Math.max(0, 40 + (timeOffset / 60) * 40);
    } else {
      // future: 0 -> 40% to 120 -> 100%
      return Math.min(100, 40 + (timeOffset / 120) * 60);
    }
  };

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = clickX / rect.width;

    let targetOffset = 0;
    if (pct < 0.4) {
      // Past
      targetOffset = Math.round((pct / 0.4 - 1) * 60);
    } else {
      // Future
      targetOffset = Math.round(((pct - 0.4) / 0.6) * 120);
    }
    setTimeOffset(targetOffset);
  };

  return (
    <footer className="fixed bottom-6 left-6 right-[26rem] h-20 premium-glass rounded-full z-40 px-10 flex items-center gap-10 border border-white/10 shadow-[0_20px_80px_rgba(0,0,0,0.8)] backdrop-blur-3xl">
      {/* Icon Indicator */}
      <div className="flex flex-col gap-0.5 items-center shrink-0">
        <History size={16} className="text-primary/70 animate-pulse" />
        <span className="font-label-mono text-[7px] text-primary/70 tracking-[0.2em] uppercase">TIMELINE</span>
      </div>

      {/* Scrubber Track */}
      <div 
        onClick={handleTrackClick}
        className="flex-1 relative h-8 flex items-center group cursor-pointer"
      >
        {/* Track Background */}
        <div className="absolute inset-0 bg-white/[0.03] rounded-full overflow-hidden border border-white/5">
          {/* Histogram bar simulation representing activity density */}
          <div className="h-full flex items-end justify-around px-8 opacity-20">
            <div className="w-[1.5px] bg-white h-2/5" />
            <div className="w-[1.5px] bg-white h-3/5" />
            <div className="w-[1.5px] bg-white h-4/5" />
            <div className="w-[1.5px] bg-white h-2/5" />
            <div className="w-[1.5px] bg-white h-3/5" />
            <div className="w-[1.5px] bg-white h-4/5" />
            <div className="w-[1.5px] bg-white h-full" />
            <div className="w-[1.5px] bg-white h-3/5" />
            <div className="w-[1.5px] bg-white h-4/5" />
            <div className="w-[1.5px] bg-white h-full" />
            <div className="w-[1.5px] bg-white h-2/5" />
            <div className="w-[1.5px] bg-white h-3/5" />
            <div className="w-[1.5px] bg-white h-2/5" />
          </div>
        </div>

        {/* Progress Line */}
        <div 
          className="absolute left-0 top-1/2 -translate-y-1/2 h-[2px] bg-gradient-to-r from-transparent via-primary to-primary shadow-[0_0_12px_#adc6ff] z-10 transition-all duration-300" 
          style={{ width: `${getPercentage()}%` }}
        />

        {/* Playhead */}
        <div 
          className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full border-[3px] border-primary z-20 shadow-[0_0_20px_#adc6ff] transition-all duration-300 group-hover:scale-125"
          style={{ left: `calc(${getPercentage()}% - 8px)` }}
        >
          {timeOffset !== 0 && (
            <div className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-primary text-on-primary-container text-[8px] font-label-mono whitespace-nowrap">
              {timeOffset > 0 ? `+${timeOffset}m` : `${timeOffset}m`}
            </div>
          )}
        </div>
      </div>

      {/* Markers / Labels */}
      <div className="flex items-center gap-6 shrink-0 font-label-mono text-[9px] tracking-widest text-on-surface-variant/40">
        <button 
          onClick={() => setTimeOffset(-60)}
          className={`hover:text-primary transition-colors uppercase ${timeOffset === -60 ? 'text-primary font-bold' : ''}`}
        >
          -1H
        </button>
        <button 
          onClick={() => setTimeOffset(0)}
          className={`px-3 py-1.5 rounded-full border transition-all uppercase ${
            timeOffset === 0 
              ? 'text-primary bg-primary/10 border-primary/20 font-bold' 
              : 'hover:text-white border-transparent'
          }`}
        >
          PRESENT
        </button>
        <button 
          onClick={() => setTimeOffset(120)}
          className={`hover:text-primary transition-colors uppercase ${timeOffset === 120 ? 'text-primary font-bold' : ''}`}
        >
          +2H
        </button>
      </div>

      {/* Control Buttons */}
      <div className="flex items-center gap-3 shrink-0 border-l border-white/5 pl-6 text-outline hover:text-white">
        <button 
          onClick={() => setTimeOffset(Math.min(120, timeOffset + 15))}
          className="p-1 hover:text-primary transition-colors"
        >
          <Play size={14} />
        </button>
        <button 
          onClick={() => setTimeOffset(120)}
          className="p-1 hover:text-primary transition-colors"
        >
          <FastForward size={14} />
        </button>
      </div>
    </footer>
  );
}
