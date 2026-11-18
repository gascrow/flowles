'use client';

import React, { useState } from 'react';
import { SOPProcessExtraction } from '@/lib/types/process';
import { X, Copy, Check, Code } from 'lucide-react';

interface RawJsonModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: SOPProcessExtraction | null;
}

export const RawJsonModal: React.FC<RawJsonModalProps> = ({ isOpen, onClose, data }) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const jsonString = data ? JSON.stringify(data, null, 2) : '{\n  "message": "Belum ada proses yang diekstrak."\n}';

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[80vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150 transition-colors">
        <div className="px-5 py-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-neutral-900 dark:text-white font-semibold text-sm">
            <Code size={18} className="text-blue-600 dark:text-blue-400" />
            <span>Representasi Antara: JSON Skema (PRD 6.1)</span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center space-x-1.5 transition-colors"
            >
              {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
              <span>{copied ? 'Tersalin' : 'Salin JSON'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="p-4 flex-1 overflow-auto bg-slate-900 text-emerald-400 font-mono text-xs leading-relaxed select-text">
          <pre>{jsonString}</pre>
        </div>
      </div>
    </div>
  );
};
