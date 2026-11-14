'use client';

import React, { useState } from 'react';
import { Cpu, AlertCircle } from 'lucide-react';

interface PipelineStage {
  component_stage: string;
  selected_provider: string;
  selected_model_name: string;
  temperature: number;
  custom_system_prompt: string | null;
}

interface PipelineConfigTableProps {
  stages: PipelineStage[];
  openaiModels: string[];
  geminiModels: string[];
  openaiKeySaved: boolean;
  geminiKeySaved: boolean;
  onUpdateStage: (stage: string, updates: Partial<PipelineStage>) => void;
}

const STAGE_LABELS: Record<string, string> = {
  OCR_VISION: 'OCR & Vision (Ekstraksi Dokumen)',
  DOMAIN_ROUTER: 'Domain Router (Klasifikasi Industri)',
  EMBEDDING: 'Vector Embedding (RAG)',
  BPMN_GENERATOR: 'BPMN Generator (Arsitek)',
  BPMN_LINTER: 'Semantic Linter (Rumos Baca BPMN)',
};

export function PipelineConfigTable({
  stages,
  openaiModels,
  geminiModels,
  openaiKeySaved,
  geminiKeySaved,
  onUpdateStage,
}: PipelineConfigTableProps) {
  const stageOrder = [
    'OCR_VISION',
    'DOMAIN_ROUTER',
    'EMBEDDING',
    'BPMN_GENERATOR',
    'BPMN_LINTER',
  ];

  const getModels = (provider: string) =>
    provider === 'openai' ? openaiModels : geminiModels;
  const getKeySaved = (provider: string) =>
    provider === 'openai' ? openaiKeySaved : geminiKeySaved;

  return (
    <div className="rounded-[24px] border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6 shadow-xs">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-700 dark:text-neutral-300">
            <Cpu size={15} />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-white">
              Konfigurasi Pipeline AI
            </h3>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Atur provider dan model untuk setiap tahapan pipeline BPMN.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        {stageOrder.map((stage) => (
          <div
            key={stage}
            className="flex items-center justify-between px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/50"
          >
            <div className="flex items-center space-x-3 min-w-[150px]">
              <span className="text-xs sm:text-sm font-medium text-neutral-900 dark:text-white truncate">
                {STAGE_LABELS[stage]}
              </span>
              <span className="text-[10px] font-medium text-neutral-500 dark:text-neutral-500/70 uppercase tracking-wider">
                {stage}
              </span>
            </div>

            <div className="flex items-center space-x-2 flex-1 max-w-[420px]">
              <select
                value={stages.find((s) => s.component_stage === stage)?.selected_provider || 'openai'}
                onChange={(e) => {
                  const val = e.target.value as 'openai' | 'gemini';
                  onUpdateStage(stage, { selected_provider: val, selected_model_name: '' });
                }}
                className="w-full h-10 sm:h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs sm:text-sm outline-none focus:border-neutral-400 dark:focus:border-neutral-600 transition-colors"
              >
                <option value="openai">OpenAI</option>
                <option value="gemini">Gemini</option>
              </select>

              <select
                disabled={!getKeySaved(stages.find((s) => s.component_stage === stage)?.selected_provider || 'openai')}
                value={
                  stages.find((s) => s.component_stage === stage)?.selected_model_name ||
                  (getModels(stages.find((s) => s.component_stage === stage)?.selected_provider || 'openai')[0] || '')
                }
                onChange={(e) => {
                  onUpdateStage(stage, { selected_model_name: e.target.value });
                }}
                className="flex-1 h-10 sm:h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs sm:text-sm outline-none focus:border-neutral-400 dark:focus:border-neutral-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {getModels(stages.find((s) => s.component_stage === stage)?.selected_provider || 'openai').map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <input
                type="number"
                step="0.1"
                min="0"
                max="2"
                value={
                  stages.find((s) => s.component_stage === stage)?.temperature ?? 0.1
                }
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (!isNaN(val)) {
                    onUpdateStage(stage, { temperature: val });
                  }
                }}
                className="w-20 h-10 sm:h-11 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs sm:text-sm outline-none focus:border-neutral-400 dark:focus:border-neutral-600 text-center"
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 text-xs text-neutral-500 dark:text-neutral-400 flex items-center space-x-2">
        <AlertCircle size={12} />
        <span>
          Mengubah model EMBEDDING akan memerlukan proses re-indexing basis data vektor.
          Model yang tersedia ditambal dari API key yang telah disimpan.
        </span>
      </div>
    </div>
  );
}
