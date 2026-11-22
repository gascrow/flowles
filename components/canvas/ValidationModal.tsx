'use client';

import React from 'react';
import { SOPProcessExtraction, ValidationIssue } from '@/lib/types/process';
import { validateBpmnProcess, autoRepairBpmnProcess } from '@/lib/validation/bpmnValidator';
import { X, CheckCircle2, AlertTriangle, AlertCircle, Wrench, ShieldCheck } from 'lucide-react';

interface ValidationModalProps {
  isOpen: boolean;
  onClose: () => void;
  processData: SOPProcessExtraction | null;
  onApplyRepairedProcess: (repaired: SOPProcessExtraction) => void;
}

export const ValidationModal: React.FC<ValidationModalProps> = ({
  isOpen,
  onClose,
  processData,
  onApplyRepairedProcess,
}) => {
  if (!isOpen || !processData) return null;

  const issues = validateBpmnProcess(processData);
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');

  const handleAutoRepair = () => {
    const repaired = autoRepairBpmnProcess(processData);
    onApplyRepairedProcess(repaired);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-xl flex flex-col max-h-[80vh] overflow-hidden transition-colors">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between bg-neutral-50/80 dark:bg-neutral-800/60">
          <div className="flex items-center space-x-2">
            <ShieldCheck size={18} className="text-blue-600 dark:text-blue-400" />
            <span className="font-bold text-neutral-900 dark:text-white text-sm">
              BPMN.id Linter & AI Self-Healing Engine (ISO/IEC 19510)
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Status Banner */}
          {issues.length === 0 ? (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center space-x-3 text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 size={24} className="text-emerald-600 flex-shrink-0" />
              <div>
                <h5 className="font-bold text-sm">100% Sesuai Standar bpmn.id & ISO 19510</h5>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                  Seluruh kaidah konektivitas alur, gateway, swimlane, dan penamaan valid dan siap dieksekusi mesin BPMS.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl flex items-start justify-between">
              <div className="flex items-start space-x-3 text-amber-900 dark:text-amber-200">
                <AlertTriangle size={20} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-bold text-sm">
                    Katalog bpmn.id: Ditemukan {issues.length} Catatan Validasi
                  </h5>
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">
                    {errors.length} Galat Kritis, {warnings.length} Peringatan Logika.
                  </p>
                </div>
              </div>

              <button
                onClick={handleAutoRepair}
                className="px-3 py-1.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white rounded-lg font-semibold flex items-center space-x-1.5 shadow-sm active:scale-95 transition-all text-xs flex-shrink-0 ml-3"
              >
                <Wrench size={13} />
                <span>Perbaiki Otomatis (AI Self-Healing)</span>
              </button>
            </div>
          )}

          {/* Issue Items */}
          <div className="space-y-2">
            {issues.map((issue) => (
              <div
                key={issue.id}
                className={`p-3 rounded-xl border flex items-start space-x-2.5 ${
                  issue.severity === 'error'
                    ? 'bg-rose-50/60 border-rose-200 text-rose-900'
                    : 'bg-amber-50/60 border-amber-200 text-amber-900'
                }`}
              >
                {issue.severity === 'error' ? (
                  <AlertCircle size={16} className="text-rose-600 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <p className="font-medium text-xs leading-relaxed">{issue.message}</p>
                  {issue.elementId && (
                    <span className="text-[10px] text-gray-400 font-mono">
                      Elemen: {issue.elementId}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-lg text-xs font-semibold"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
