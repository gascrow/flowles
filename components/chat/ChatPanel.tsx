'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChatMessage, SOPProcessExtraction } from '@/lib/types/process';
import { SampleSOP } from '@/lib/mock/sampleSop';
import {
  ArrowUp,
  Plus,
  History,
  Sparkles,
  CheckCircle2,
  RefreshCw,
  Upload,
  Cpu,
} from 'lucide-react';
import { AdminFlowlessSettings } from '@/components/chat/AdminFlowlessSettings';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onSelectPreset: (preset: SampleSOP) => void;
  onNewChat: () => void;
  isProcessing: boolean;
  activeProcess: SOPProcessExtraction | null;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  onSendMessage,
  onNewChat,
  isProcessing,
}) => {
  const [inputText, setInputText] = useState('');
  const [isAttachMenuOpen, setIsAttachMenuOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [serverConfigured, setServerConfigured] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleConfiguredChange = useCallback((configured: boolean) => {
    setServerConfigured(configured);
  }, []);

  useEffect(() => {
    fetch('/api/admin/flowless-config')
      .then(async (res) => {
        const json = await res.json();
        setServerConfigured(Boolean(json.configured));
      })
      .catch(() => setServerConfigured(false));
  }, []);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    const minHeight = 56;
    const maxHeight = 200;
    const targetHeight = Math.min(Math.max(textarea.scrollHeight, minHeight), maxHeight);
    textarea.style.height = `${targetHeight}px`;
  }, [inputText]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim() || isProcessing) return;
    onSendMessage(inputText);
    setInputText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    const form = new FormData();
    form.append('file', file);
    fetch('/api/upload-sop', {
      method: 'POST',
      body: form,
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setUploadError(
            typeof json.error === 'string' ? json.error : `Upload failed (${res.status})`
          );
          return;
        }
        if (typeof json.content === 'string' && json.content) {
          onSendMessage(json.content);
          setIsAttachMenuOpen(false);
        } else {
          setUploadError('Upload failed (empty content)');
        }
        if (fileInputRef.current) fileInputRef.current.value = '';
      })
      .catch(() => {
        setUploadError('Upload failed');
      });
  };

  return (
    <aside className="w-full h-full flex flex-col bg-white select-none">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept=".txt,.md,.sop"
        className="hidden"
      />

      <div className="h-[56px] px-5 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <h2 className="text-base font-bold text-gray-900 tracking-tight">New Chat</h2>
          <button
            type="button"
            onClick={() => setIsAdminOpen(!isAdminOpen)}
            className={`flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
              serverConfigured
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-white border-gray-200 text-gray-700'
            }`}
            title="Pengaturan FLOWLESS admin (server-side)"
          >
            <Cpu size={16} />
            <span>{serverConfigured ? 'Server' : 'NLU'}</span>
          </button>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={onNewChat}
            className="w-8 h-8 rounded-lg border border-gray-200 hover:border-gray-800 flex items-center justify-center text-gray-700 hover:text-black transition-colors"
            title="Sesi Chat Baru"
          >
            <Plus size={16} />
          </button>

          <div className="relative">
            <button
              onClick={() => setIsHistoryOpen(!isHistoryOpen)}
              className="w-8 h-8 rounded-lg border border-gray-200 hover:border-gray-800 flex items-center justify-center text-gray-700 hover:text-black transition-colors"
              title="Riwayat Sesi"
            >
              <History size={16} />
            </button>

            {isHistoryOpen && (
              <div
                className="absolute right-0 top-full mt-2 w-64 bg-white border border-gray-200 rounded-xl shadow-xl p-3 z-50 text-xs"
                onMouseLeave={() => setIsHistoryOpen(false)}
              >
                <div className="font-semibold text-gray-800 mb-2">Riwayat Percakapan</div>
                <div className="py-4 text-center text-gray-400">
                  <p className="text-xs">Belum ada riwayat sesi tersimpan.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <AdminFlowlessSettings
        open={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        onConfiguredChange={handleConfiguredChange}
      />

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
              <Sparkles size={24} />
            </div>
            <h3 className="text-sm font-bold text-gray-800">AI Process Assistant</h3>
            <p className="text-xs text-gray-400 mt-1 max-w-[280px] leading-relaxed">
              Ketikkan narasi SOP atau instruksi alur proses di bawah ini untuk mengenerate
              diagram BPMN 2.0 secara dinamis.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.sender === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div className="max-w-[85%]">
                <div
                  className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-blue-600 text-white rounded-br-none shadow-sm'
                      : 'bg-gray-100 text-gray-900 rounded-bl-none border border-gray-200/80 shadow-sm'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {msg.processData && (
                    <div className="mt-2.5 pt-2 border-t border-gray-200/60 text-[11px]">
                      <div className="font-semibold text-emerald-700 flex items-center space-x-1 mb-1.5">
                        <CheckCircle2 size={13} />
                        <span>BPMN 2.0 Diagram Dibuat (Dinamis)</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[10px] bg-white p-2 rounded-lg border border-gray-200">
                        <div>
                          <span className="text-gray-400">Total Simpul:</span>{' '}
                          <span className="font-bold text-gray-800">
                            {msg.processData.elements.length} Elemen
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-400">Flows:</span>{' '}
                          <span className="font-bold text-gray-800">
                            {msg.processData.flows.length} Alur
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <span className="text-[10px] text-gray-400 mt-1 px-1">{msg.timestamp}</span>
            </div>
          ))
        )}

        {isProcessing && (
          <div className="flex items-center space-x-2 text-xs text-blue-600 bg-blue-50/70 p-3 rounded-xl border border-blue-200 animate-pulse">
            <RefreshCw size={14} className="animate-spin" />
            <span>AI memproses naskah naratif SOP ke BPMN 2.0 secara dinamis...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="p-5 pt-2">
        <div className="border border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 rounded-2xl p-3 bg-white transition-all shadow-sm flex flex-col">
          <textarea
            ref={textareaRef}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Create a BPMN diagram / ketikkan narasi SOP di sini..."
            rows={2}
            className="w-full text-xs text-gray-900 placeholder-gray-500 outline-none resize-none bg-transparent leading-relaxed min-h-[56px] max-h-[200px] overflow-y-auto transition-[height] duration-75"
          />

          <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsAttachMenuOpen(!isAttachMenuOpen)}
                className="w-7 h-7 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-600 transition-colors"
                title="Unggah berkas SOP / Pilih Preset"
              >
                <Plus size={17} />
              </button>

              {isAttachMenuOpen && (
                <div
                  className="absolute bottom-full left-0 mb-2 w-56 bg-white border border-gray-200 rounded-xl shadow-xl py-1.5 z-50 text-xs"
                  onMouseLeave={() => setIsAttachMenuOpen(false)}
                >
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full text-left px-3.5 py-2 hover:bg-gray-50 flex items-center space-x-2 text-gray-700"
                  >
                    <Upload size={14} className="text-gray-500" />
                    <span>Unggah File Dokumen (.txt/.md)</span>
                  </button>
                </div>
              )}
              {uploadError && (
                <div className="text-red-600 text-xs mt-1">{uploadError}</div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleSubmit()}
              disabled={!inputText.trim() || isProcessing}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                inputText.trim() && !isProcessing
                  ? 'bg-blue-700 text-white shadow hover:bg-blue-500 active:scale-95'
                  : 'bg-blue-700 text-white opacity-45 hover:opacity-100'
              }`}
              title="Kirim ke AI"
            >
              <ArrowUp size={16} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
