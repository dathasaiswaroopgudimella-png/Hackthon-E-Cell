'use client';

import React, { useState, useRef } from 'react';
import { useWorkspaceStore } from '@/lib/state/store';
import { Upload, FileSpreadsheet, AlertTriangle, Check, Loader2, Database } from 'lucide-react';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function UploadModal({ isOpen, onClose }: UploadModalProps) {
  const { uploadDataset, initializeWorkflow, profileId, isProcessing, lineage } = useWorkspaceStore();
  const [dragActive, setDragActive] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{ success?: boolean; fileName?: string; error?: string }>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await processFile(e.target.files[0]);
    }
  };

  const processFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'csv' && ext !== 'xlsx' && ext !== 'json') {
      setUploadStatus({ error: 'Unsupported format. Upload CSV, XLSX, or JSON.' });
      return;
    }

    try {
      setUploadStatus({ fileName: file.name });
      await uploadDataset(file);
      setUploadStatus({ success: true, fileName: file.name });
      setTimeout(() => {
        onClose();
        setUploadStatus({});
      }, 1500);
    } catch (err: any) {
      setUploadStatus({ error: err.message || 'Parsing error' });
    }
  };

  const loadSampleTemplate = async () => {
    setUploadStatus({ fileName: `template_${profileId}_operations.xlsx (Preloading...)` });
    // Simulate parsing of profile template
    await initializeWorkflow(profileId);
    setUploadStatus({ success: true, fileName: `Default ${profileId} profile loaded.` });
    setTimeout(() => {
      onClose();
      setUploadStatus({});
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
      <div 
        className="w-full max-w-lg premium-glass border border-white/10 rounded-[2.5rem] p-8 shadow-2xl flex flex-col gap-6 relative overflow-hidden animate-[fade-in-up_0.3s_ease-out]"
        onDragEnter={handleDrag}
      >
        {/* Header */}
        <div className="flex justify-between items-start">
          <div>
            <h3 className="font-headline-lg text-[20px] text-white tracking-tight">Ingest Operational Data</h3>
            <p className="font-caption text-[12px] text-outline/80 mt-1">
              Load CSV, XLSX, or JSON datasets directly into the active reasoning engine.
            </p>
          </div>
          <button 
            onClick={onClose}
            className="text-outline hover:text-white font-label-mono text-xs uppercase"
          >
            Close
          </button>
        </div>

        {/* Drag and Drop Box */}
        <div
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`h-56 border-2 border-dashed rounded-[1.5rem] flex flex-col items-center justify-center p-6 text-center cursor-pointer transition-all duration-300 ${
            dragActive 
              ? 'border-primary bg-primary/10 scale-[1.02]' 
              : 'border-white/15 hover:border-primary/40 hover:bg-white/[0.02]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept=".csv,.xlsx,.json"
            onChange={handleFileChange}
          />
          
          {isProcessing ? (
            <div className="space-y-3">
              <Loader2 className="mx-auto text-primary animate-spin" size={32} />
              <p className="font-label-mono text-[11px] text-primary tracking-wider uppercase">Parsing & Validating Schema...</p>
            </div>
          ) : uploadStatus.success ? (
            <div className="space-y-2">
              <Check className="mx-auto text-tertiary" size={32} />
              <p className="font-label-mono text-[11px] text-tertiary tracking-wider uppercase">Ingestion Complete</p>
              <p className="font-caption text-[11px] text-outline/80 max-w-[300px] truncate mx-auto">{uploadStatus.fileName}</p>
            </div>
          ) : (
            <div className="space-y-3">
              <Upload className="mx-auto text-outline/60 group-hover:text-primary transition-colors" size={32} />
              <div>
                <p className="font-headline-lg text-[14px] text-white font-medium">Drag & Drop files here</p>
                <p className="font-caption text-[11px] text-outline/60 mt-1">or click to browse from finder</p>
              </div>
              <div className="flex gap-2 justify-center pt-2">
                <span className="px-2.5 py-1 bg-white/5 border border-white/10 rounded-full font-label-mono text-[8px] text-outline uppercase">XLSX</span>
                <span className="px-2.5 py-1 bg-white/5 border border-white/10 rounded-full font-label-mono text-[8px] text-outline uppercase">CSV</span>
                <span className="px-2.5 py-1 bg-white/5 border border-white/10 rounded-full font-label-mono text-[8px] text-outline uppercase">JSON</span>
              </div>
            </div>
          )}
        </div>

        {/* Upload error display */}
        {uploadStatus.error && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-300 rounded-xl text-[11px] font-caption flex gap-2 items-center">
            <AlertTriangle size={14} className="shrink-0" />
            <span>{uploadStatus.error}</span>
          </div>
        )}

        {/* Template Loader Option */}
        <div className="flex flex-col gap-3 pt-2 border-t border-white/5">
          <div className="flex justify-between items-center text-xs">
            <span className="font-caption text-outline/80">No dataset ready? Load a preconfigured template.</span>
            <button
              onClick={loadSampleTemplate}
              disabled={isProcessing}
              className="px-4 py-2 bg-white text-black font-label-mono text-[9px] font-bold tracking-widest rounded-xl hover:bg-primary transition-all uppercase flex items-center gap-1.5 active:scale-95"
            >
              <Database size={10} /> Load {profileId.charAt(0).toUpperCase() + profileId.slice(1)} Template
            </button>
          </div>
        </div>

        {/* Ingestion Traceability Ledger info */}
        {Object.keys(lineage).length > 0 && (
          <div className="space-y-1.5 max-h-24 overflow-y-auto pr-1 border-t border-white/5 pt-3 custom-scrollbar text-[10px] font-label-mono text-outline/60">
            <div className="text-[9px] uppercase tracking-wider text-outline mb-1">Data Lineage Log:</div>
            {Object.keys(lineage).slice(0, 3).map(id => (
              <div key={id} className="flex justify-between">
                <span>Mapped: {id}</span>
                <span>File: {lineage[id].sourceFile} {lineage[id].sourceSheet ? `[${lineage[id].sourceSheet}]` : ''} row {lineage[id].rowNumber}</span>
              </div>
            ))}
            {Object.keys(lineage).length > 3 && (
              <div>... and {Object.keys(lineage).length - 3} more entries recorded in audit logs.</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
