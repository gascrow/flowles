'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AdminTopbar } from '@/components/admin/AdminTopbar';
import { ApiKeyCard } from './ApiKeyCard';
import { PipelineConfigTable } from './PipelineConfigTable';
import { ModelSelectorModal } from './ModelSelectorModal';
import { Save, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { upstreamError } from '@/lib/auth/upstreamError';

interface PipelineStage {
  component_stage: string;
  selected_provider: string;
  selected_model_name: string;
  temperature: number;
  custom_system_prompt: string | null;
}

interface PipelineStageOut {
  component_stage: string;
  selected_provider: string;
  selected_model_name: string;
  temperature: number;
  custom_system_prompt: string | null;
}

const STAGES: PipelineStage[] = [
  { component_stage: 'OCR_VISION', selected_provider: 'openai', selected_model_name: '', temperature: 0.1, custom_system_prompt: null },
  { component_stage: 'DOMAIN_ROUTER', selected_provider: 'openai', selected_model_name: '', temperature: 0.1, custom_system_prompt: null },
  { component_stage: 'EMBEDDING', selected_provider: 'openai', selected_model_name: '', temperature: 0.1, custom_system_prompt: null },
  { component_stage: 'BPMN_GENERATOR', selected_provider: 'openai', selected_model_name: '', temperature: 0.1, custom_system_prompt: null },
  { component_stage: 'BPMN_LINTER', selected_provider: 'openai', selected_model_name: '', temperature: 0.1, custom_system_prompt: null },
];

export default function AdminSettingsPage() {
  const [openaiKey, setOpenaiKey] = useState('');
  const [geminiKey, setGeminiKey] = useState('');
  const [openaiKeySaved, setOpenaiKeySaved] = useState(false);
  const [geminiKeySaved, setGeminiKeySaved] = useState(false);
  const [openaiModels] = useState<string[]>([]);
  const [geminiModels] = useState<string[]>([]);
  const [openaiSelectedModel, setOpenaiSelectedModel] = useState<string>('');
  const [geminiSelectedModel, setGeminiSelectedModel] = useState<string>('');
  const [pipelineStages, setPipelineStages] = useState<PipelineStage[]>(STAGES);
  const [isSaving, setIsSaving] = useState(false);
  const [openModalProvider, setOpenModalProvider] = useState<'openai' | 'gemini' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchPipelineConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/pipeline-config', {
        headers: {
          'Content-Type': 'application/json',
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          const updated = STAGES.map((s) => {
            const found = data.find((d: PipelineStageOut) => d.component_stage === s.component_stage);
            return found ? { ...s, ...found } : s;
          });
          setPipelineStages(updated);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchPipelineConfig();
  }, [fetchPipelineConfig]);

  const handleModelSelect = (provider: 'openai' | 'gemini', modelId: string) => {
    if (provider === 'openai') {
      setOpenaiSelectedModel(modelId);
      setPipelineStages((prev) =>
        prev.map((s) =>
          s.selected_provider === 'openai'
            ? { ...s, selected_model_name: modelId }
            : s
        )
      );
    } else {
      setGeminiSelectedModel(modelId);
      setPipelineStages((prev) =>
        prev.map((s) =>
          s.selected_provider === 'gemini'
            ? { ...s, selected_model_name: modelId }
            : s
        )
      );
    }
    setOpenModalProvider(null);
  };

  const handleSavePipeline = async () => {
    setIsSaving(true);
    setFeedback(null);
    try {
      const results = await Promise.all(
        pipelineStages.map((stage) =>
          fetch('/api/admin/pipeline-config', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              component_stage: stage.component_stage,
              selected_provider: stage.selected_provider,
              selected_model_name: stage.selected_model_name,
              temperature: stage.temperature,
              custom_system_prompt: stage.custom_system_prompt,
            }),
          })
        )
      );
      const failed = results.find((r) => !r.ok);
      if (failed) {
        const data = await failed.json().catch(() => ({}));
        setFeedback({
          type: 'error',
          text: upstreamError(data, 'Gagal menyimpan konfigurasi pipeline.'),
        });
        return;
      }
      setFeedback({ type: 'success', text: 'Konfigurasi pipeline AI tersimpan.' });
    } catch {
      setFeedback({ type: 'error', text: 'Gagal menyimpan konfigurasi pipeline.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full w-full overflow-hidden bg-[#fafbfc] dark:bg-neutral-950 transition-colors">
      <AdminTopbar currentPage="Settings" />

      <main className="flex-1 overflow-y-auto p-5 sm:p-6 lg:p-10 space-y-6 sm:space-y-8 w-full max-w-4xl mx-auto">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white tracking-tight">
            Pengaturan Sistem & Model AI
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Konfigurasikan API key LLM dan model untuk setiap tahapan pipeline BPMN 2.0.
          </p>
        </div>

        {feedback && (
          <div
            className={`p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm flex items-start space-x-3 border ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
            }`}
          >
            {feedback.type === 'success' ? <CheckCircle2 size={17} className="shrink-0 mt-0.5" /> : <AlertCircle size={17} className="shrink-0 mt-0.5" />}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ApiKeyCard
            provider="openai"
            label="API Key OpenAI"
            placeholder="sk-proj-..."
            currentModel={openaiSelectedModel}
            onModelChange={(modelId) => handleModelSelect('openai', modelId)}
            isModalOpen={openModalProvider === 'openai'}
            onModalToggle={(open) => setOpenModalProvider(open ? 'openai' : null)}
            onApiKeyChange={(key) => {
              setOpenaiKey(key);
              setOpenaiKeySaved(true);
            }}
          />
          <ApiKeyCard
            provider="gemini"
            label="API Key Gemini"
            placeholder="AIza..."
            currentModel={geminiSelectedModel}
            onModelChange={(modelId) => handleModelSelect('gemini', modelId)}
            isModalOpen={openModalProvider === 'gemini'}
            onModalToggle={(open) => setOpenModalProvider(open ? 'gemini' : null)}
            onApiKeyChange={(key) => {
              setGeminiKey(key);
              setGeminiKeySaved(true);
            }}
          />
        </div>

        <PipelineConfigTable
          stages={pipelineStages}
          openaiModels={openaiModels}
          geminiModels={geminiModels}
          openaiKeySaved={openaiKeySaved}
          geminiKeySaved={geminiKeySaved}
          onUpdateStage={(stage, updates) => {
            setPipelineStages((prev) =>
              prev.map((s) => (s.component_stage === stage ? { ...s, ...updates } : s))
            );
          }}
        />

        <div className="pt-4 flex items-center justify-end">
          <button
            onClick={handleSavePipeline}
            disabled={isSaving}
            className="px-6 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs sm:text-sm font-medium hover:bg-neutral-800 dark:hover:bg-neutral-100 flex items-center justify-center space-x-2 transition shadow-xs disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Save size={14} />
                <span>Simpan Konfigurasi Pipeline</span>
              </>
            )}
          </button>
        </div>

        <ModelSelectorModal
          isOpen={!!openModalProvider}
          onClose={() => setOpenModalProvider(null)}
          provider={openModalProvider!}
          apiKey={openModalProvider === 'openai' ? openaiKey : geminiKey}
          onModelSelect={(modelId) => handleModelSelect(openModalProvider!, modelId)}
        />
      </main>
    </div>
  );
}
