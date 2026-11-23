'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage, SOPProcessExtraction } from '@/lib/types/process';
import { STARTER_SOPS, ORG_LABEL, useOrgType } from '@/lib/persona';
import { useReferenceSop } from '@/lib/discover/selection';
import { searchReferenceSops } from '@/lib/discover/library';
import { Send, Plus, Sparkles, CheckCircle2, RefreshCw, Upload, Loader2, BookOpen, X, Search } from 'lucide-react';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onNewChat: () => void;
  isProcessing: boolean;
  /** True while the previous diagram is being saved before a new chat starts. */
  isStartingNewChat?: boolean;
  /** Short note shown above the starters of an empty chat (e.g. where the previous diagram went). */
  notice?: string | null;
  activeProcess: SOPProcessExtraction | null;
  /** Answer one of the AI's clarification questions; the diagram and SOP are updated. */
  onAnswerClarification?: (questionId: string, answer: string) => void;
}


export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  onSendMessage,
  onNewChat,
  isProcessing,
  isStartingNewChat = false,
  notice,
  activeProcess,
  onAnswerClarification,
}) => {
  const [inputText, setInputText] = useState('');
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});
  const { orgType } = useOrgType();
  const starters = STARTER_SOPS[orgType || 'pemerintah'];
  const { reference, setReference } = useReferenceSop();
  const [refOpen, setRefOpen] = useState(false);
  const [refQuery, setRefQuery] = useState('');
  const refHits = searchReferenceSops(refQuery, orgType).slice(0, 6);
  const openQuestions = (activeProcess?.clarifications || []).filter((q) => !q.answer);
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    const minHeight = 60;
    const maxHeight = 160;
    const targetHeight = Math.min(Math.max(textarea.scrollHeight, minHeight), maxHeight);
    textarea.style.height = `${targetHeight}px`;
  }, [inputText]);

  useEffect(() => {
    // An empty chat shows its notice and starters from the top; otherwise follow the latest message.
    if (messages.length === 0 && !isProcessing) {
      if (scrollAreaRef.current) scrollAreaRef.current.scrollTop = 0;
      return;
    }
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

  const ACCEPTED = ['.pdf', '.docx', '.txt', '.md', '.sop'];

  /** Upload an SOP file; its extracted text is sent as a message and generated right away. */
  const uploadFile = async (file: File) => {
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!ACCEPTED.includes(ext)) {
      setUploadError('Format tidak didukung. Gunakan PDF, DOCX, TXT, atau MD.');
      return;
    }
    setUploadError('');
    setIsUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/upload-sop', { method: 'POST', body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUploadError(typeof json.error === 'string' ? json.error : `Unggah gagal (${res.status})`);
      } else if (typeof json.content === 'string' && json.content) {
        onSendMessage(json.content);
      } else {
        setUploadError('Berkas tidak berisi teks yang terbaca.');
      }
    } catch {
      setUploadError('Gagal mengunggah berkas.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
  };

  return (
    <aside
      className="relative w-full h-full flex flex-col bg-white dark:bg-neutral-900 border-l border-neutral-200 dark:border-neutral-800 select-none transition-colors"
      onDragOver={(e) => {
        if (Array.from(e.dataTransfer.types).includes('Files')) {
          e.preventDefault();
          setIsDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file && !isProcessing && !isUploading) uploadFile(file);
      }}
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept=".pdf,.docx,.txt,.md,.sop"
        className="hidden"
      />
      {isDragging && (
        <div className="pointer-events-none absolute inset-2 z-40 rounded-2xl border-2 border-dashed border-blue-400 bg-blue-50/90 dark:bg-blue-950/80 flex flex-col items-center justify-center text-blue-800 dark:text-blue-100 text-sm font-medium">
          <Upload size={22} className="mb-2" />
          Lepaskan berkas SOP di sini
          <span className="text-xs font-normal mt-1 opacity-80">PDF, DOCX, TXT, atau MD</span>
        </div>
      )}

      {/* Header: title + new chat */}
      <div className="h-[64px] px-6 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
        <h2 className="text-xl font-bold text-neutral-900 dark:text-white tracking-tight">Flowles AI</h2>

        <button
          onClick={onNewChat}
          disabled={isProcessing || isStartingNewChat}
          className="disabled:opacity-40 disabled:cursor-not-allowed w-9 h-9 rounded-full border border-neutral-300 dark:border-neutral-700 hover:border-black dark:hover:border-white hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-white transition-colors"
          title="Sesi chat baru"
          aria-label="Sesi chat baru"
        >
          {isStartingNewChat ? <Loader2 size={16} className="animate-spin" /> : <Plus size={18} strokeWidth={2.2} />}
        </button>
      </div>

      {/* Messages Scroll Area */}
      <div ref={scrollAreaRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
        {messages.length === 0 ? (
          <div className="min-h-full flex flex-col justify-center px-1 py-4 space-y-4">
            {notice && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-[11px] text-emerald-900 dark:text-emerald-100 flex items-start gap-2">
                <CheckCircle2 size={13} className="mt-0.5 shrink-0" />
                <span>{notice}</span>
              </div>
            )}
            <div className="text-center space-y-1">
              <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 flex items-center justify-center mx-auto mb-2">
                <Sparkles size={20} />
              </div>
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Flowles AI Assistant</h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-[280px] mx-auto leading-relaxed">
                Ketik naskah SOP, unggah berkas PDF/DOCX, atau pilih salah satu preset studi kasus:
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider px-1">
                Contoh SOP · {ORG_LABEL[orgType || 'pemerintah']}
              </span>
              {starters.map((preset, idx) => (
                <button
                  key={idx}
                  onClick={() => onSendMessage(preset.prompt)}
                  disabled={isProcessing}
                  className="w-full text-left p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-800/40 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 transition-all text-xs group"
                >
                  <div className="font-semibold text-neutral-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {preset.title}
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 line-clamp-2">
                    {preset.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.sender === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div className="max-w-[88%]">
                <div
                  className={`rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-br-xs shadow-xs'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-bl-xs border border-neutral-200/80 dark:border-neutral-700/80'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {msg.processData && (
                    <div className="mt-2.5 pt-2 border-t border-neutral-200 dark:border-neutral-700 text-[11px]">
                      <div className="font-medium text-neutral-900 dark:text-neutral-100 flex items-center space-x-1.5 mb-1.5">
                        <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
                        <span>BPMN 2.0 Berhasil Dibuat</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[10px] bg-white dark:bg-neutral-900 p-2 rounded-lg border border-neutral-200 dark:border-neutral-700">
                        <div>
                          <span className="text-neutral-400 dark:text-neutral-500">Elemen:</span>{' '}
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            {msg.processData.elements.length} Simpul
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-400 dark:text-neutral-500">Flows:</span>{' '}
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            {msg.processData.flows.length} Alur
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <span className="text-[10px] text-neutral-400 mt-1 px-1">{msg.timestamp}</span>
            </div>
          ))
        )}

        {openQuestions.length > 0 && onAnswerClarification && (
          <div className="rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 p-3 space-y-3 text-xs">
            <div className="flex items-center space-x-1.5 font-semibold text-blue-900 dark:text-blue-100">
              <Sparkles size={13} />
              <span>AI butuh klarifikasi ({openQuestions.length})</span>
            </div>
            <p className="text-[11px] text-blue-900/80 dark:text-blue-100/80 leading-relaxed">
              Hal berikut tidak dijelaskan SOP, jadi AI memakai asumsi. Jawaban Anda akan memperbarui diagram dan
              ditambahkan ke SOP.
            </p>
            {openQuestions.map((q) => (
              <div key={q.id} className="rounded-xl bg-white dark:bg-neutral-900 border border-blue-100 dark:border-blue-900/60 p-2.5 space-y-2">
                <p className="font-medium text-neutral-900 dark:text-neutral-100 leading-relaxed">{q.question}</p>
                {q.options && q.options.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {q.options.map((opt) => (
                      <button
                        key={opt}
                        disabled={isProcessing}
                        onClick={() => onAnswerClarification(q.id, opt)}
                        className="px-2.5 py-1 rounded-full border border-blue-300 dark:border-blue-800 text-blue-800 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/40 disabled:opacity-50 text-[11px] text-left"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
                <form
                  className="flex items-center gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const answer = (draftAnswers[q.id] || '').trim();
                    if (!answer) return;
                    onAnswerClarification(q.id, answer);
                    setDraftAnswers((d) => ({ ...d, [q.id]: '' }));
                  }}
                >
                  <input
                    value={draftAnswers[q.id] || ''}
                    onChange={(e) => setDraftAnswers((d) => ({ ...d, [q.id]: e.target.value }))}
                    placeholder="Atau tulis jawaban sendiri..."
                    maxLength={500}
                    disabled={isProcessing}
                    className="flex-1 min-w-0 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-transparent px-2 py-1 text-[11px] outline-none focus:border-blue-400"
                  />
                  <button
                    type="submit"
                    disabled={isProcessing || !(draftAnswers[q.id] || '').trim()}
                    aria-label="Kirim jawaban"
                    className="p-1.5 rounded-lg bg-blue-600 text-white disabled:opacity-40"
                  >
                    <Send size={12} />
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}

        {isProcessing && (
          <div className="flex items-center space-x-2 text-xs text-neutral-900 dark:text-neutral-100 bg-neutral-100 dark:bg-neutral-800 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-700">
            <RefreshCw size={13} className="animate-spin text-neutral-600 dark:text-neutral-400" />
            <span>AI memproses naskah naratif SOP ke BPMN 2.0...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Bottom Input Area matching Figma (38:618, 38:619, 38:620, 38:626, 38:631) */}
      <div className="p-4 sm:p-5 pt-1 space-y-2">
        {/* Input Card Container */}
        <div className="border border-neutral-300 dark:border-neutral-700 focus-within:border-neutral-900 dark:focus-within:border-neutral-400 rounded-[20px] p-3.5 bg-white dark:bg-neutral-800/80 transition-all shadow-xs flex flex-col justify-between min-h-[140px]">
          {/* Textarea matching placeholder Figma (38:620) */}
          <textarea
            ref={textareaRef}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Tempel naskah SOP atau tulis instruksi...&#10;Enter untuk kirim, Shift+Enter untuk baris baru."
            rows={2}
            className="w-full text-xs sm:text-sm text-neutral-900 dark:text-white placeholder-neutral-400 outline-none resize-none bg-transparent leading-relaxed min-h-[50px] max-h-[140px] overflow-y-auto"
          />

          {/* Bottom Card Controls: (+) Button & Send Button */}
          <div className="flex items-center justify-between pt-2">
            {/* Upload SOP file (PDF / DOCX / TXT / MD) */}
            <div className="relative flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading || isProcessing}
                className="h-8 px-3 rounded-full border border-neutral-300 dark:border-neutral-600 hover:border-black dark:hover:border-white hover:bg-neutral-100 dark:hover:bg-neutral-700 disabled:opacity-50 flex items-center gap-1.5 text-xs font-medium text-neutral-900 dark:text-white transition-colors"
                title="Unggah berkas SOP: PDF, DOCX, TXT, atau MD (atau seret berkas ke panel ini)"
              >
                {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                <span>{isUploading ? 'Membaca berkas...' : ''}</span>
                {!isUploading && <span className="text-[10px] text-neutral-400 font-normal">PDF · DOCX · TXT</span>}
              </button>
              {/* Reference SOP from the Discover library: the AI follows its structure and job titles */}
              <div className="relative">
                {reference ? (
                  <span className="h-8 pl-2.5 pr-1 rounded-full border border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-[11px] font-medium text-blue-800 dark:text-blue-200 inline-flex items-center gap-1 max-w-[170px]">
                    <button onClick={() => setRefOpen((v) => !v)} className="inline-flex items-center gap-1 min-w-0" title={`Referensi: ${reference.title}`}>
                      <BookOpen size={12} className="shrink-0" />
                      <span className="truncate">{reference.title}</span>
                    </button>
                    <button onClick={() => setReference(null)} className="p-1 rounded-full hover:bg-blue-100 dark:hover:bg-blue-900/50" aria-label="Lepas referensi">
                      <X size={11} />
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setRefOpen((v) => !v)}
                    className="h-8 px-3 rounded-full border border-neutral-300 dark:border-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-xs font-medium text-neutral-900 dark:text-white inline-flex items-center gap-1.5"
                    title="Pilih SOP referensi agar AI mengikuti struktur dan nama jabatan SOP sejenis"
                  >
                    <BookOpen size={13} />
                  </button>
                )}
                {refOpen && (
                  <div className="absolute bottom-full left-0 mb-2 w-72 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-xl p-2.5 z-50 text-xs">
                    <div className="flex items-center justify-between px-1 mb-2">
                      <span className="font-semibold text-neutral-900 dark:text-white">SOP referensi</span>
                      <button onClick={() => setRefOpen(false)} className="text-neutral-400 hover:text-neutral-700" aria-label="Tutup"><X size={13} /></button>
                    </div>
                    <label className="relative block mb-2">
                      <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                      <input
                        autoFocus
                        value={refQuery}
                        onChange={(e) => setRefQuery(e.target.value)}
                        placeholder="Cari kata kunci..."
                        className="w-full h-8 pl-7 pr-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-transparent outline-none focus:border-neutral-400 text-[11px]"
                      />
                    </label>
                    <div className="max-h-56 overflow-y-auto space-y-1">
                      {refHits.length === 0 && <p className="text-[11px] text-neutral-500 px-1 py-2">Tidak ada yang cocok.</p>}
                      {refHits.map(({ sop }) => (
                        <button
                          key={sop.id}
                          onClick={() => {
                            setReference(sop.id);
                            setRefOpen(false);
                          }}
                          className={`w-full text-left rounded-lg px-2 py-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 ${reference?.id === sop.id ? 'bg-blue-50 dark:bg-blue-950/40' : ''}`}
                        >
                          <span className="block text-[11px] font-medium text-neutral-900 dark:text-white">{sop.title}</span>
                          <span className="block text-[10px] text-neutral-500">{sop.sector} · {sop.orgType === 'pemerintah' ? 'Pemerintah' : 'Perusahaan'}</span>
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] text-neutral-400 px-1 pt-2">AI mengikuti gaya referensi; isi langkah tetap dari SOP Anda.</p>
                  </div>
                )}
              </div>
              {uploadError && <span className="text-rose-600 text-[11px] truncate" title={uploadError}>{uploadError}</span>}
            </div>

            {/* Send Button */}
            <button
              type="button"
              onClick={() => handleSubmit()}
              disabled={!inputText.trim() || isProcessing}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                inputText.trim() && !isProcessing
                  ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-xs hover:bg-neutral-800 dark:hover:bg-neutral-100 active:scale-95'
                  : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-400 cursor-not-allowed'
              }`}
              title="Kirim Instruksi"
            >
              <Send size={15} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
