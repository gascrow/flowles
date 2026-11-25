'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage, SOPProcessExtraction } from '@/lib/types/process';
import { STARTER_SOPS, ORG_LABEL, useOrgType } from '@/lib/persona';
import { useReferenceSop } from '@/lib/discover/selection';
import { searchReferenceSops } from '@/lib/discover/library';
import { ChatHistory } from './ChatHistory';
import { MessageText } from './MessageText';
import { useSelectedReferences, MAX_SELECTED_REFERENCES } from '@/lib/references/selection';
import { listReferences, ReferenceRow } from '@/lib/api/references';
import { ChatAttachment, MAX_ATTACHMENTS, describeAttachment, makeAttachment } from '@/lib/chat/attachments';
import { Plus, Sparkles, CheckCircle2, RefreshCw, Upload, Loader2, BookOpen, X, Search, FileText, Copy, Check, Square, ArrowUp, Paperclip, Library, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { AiWorking, ShimmerText } from '@/components/ui/AiWorking';
import { ChangeList } from '@/components/canvas/CompareVersionsModal';
import { diffSummary, type ProcessDiff } from '@/lib/bpmn/diff';
import { ModelPicker } from './ModelPicker';

interface ChatPanelProps {
  messages: ChatMessage[];
  /** Send a message, optionally with uploaded files (read only; nothing is generated yet). */
  onSendMessage: (text: string, attachments?: ChatAttachment[]) => void;
  onNewChat: () => void;
  isProcessing: boolean;
  /** True while the previous diagram is being saved before a new chat starts. */
  isStartingNewChat?: boolean;
  /** Short note shown above the starters of an empty chat (e.g. where the previous diagram went). */
  notice?: string | null;
  /** Open an earlier chat from the Riwayat list. */
  onOpenChat?: (id: string) => void;
  /** Diagram file of the chat that is open now, highlighted in Riwayat. */
  currentChatId?: string | null;
  /** Text of the busy indicator (defaults to the diagram generation text). */
  processingLabel?: string;
  /** Last real log line, shown under the label. */
  processingDetail?: string;
  /** Confirm or dismiss an action the assistant proposed (build or change the diagram). */
  onConfirmAction?: (messageId: string, confirm: boolean) => void;
  /** Stop the running AI request (answer, generation or change). */
  onStop?: () => void;
  /** Undo the chat to a user message (restores the state before it; asks for confirmation). */
  onUndoTo?: (messageId: string) => void;
  /** Revision results that can be compared before/after in this session. */
  comparableIds?: Set<string>;
  onCompareRevision?: (messageId: string) => void;
  /** Show this revision's changes on the canvas again. */
  onHighlightRevision?: (messageId: string) => void;
  /** Select an element on the canvas (from the change list). */
  onSelectElement?: (elementId: string) => void;
  /** Text put back into the message box after an undo. */
  restoredDraft?: { text: string; nonce: number } | null;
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
  onOpenChat,
  currentChatId = null,
  processingLabel,
  processingDetail,
  onConfirmAction,
  onStop,
  onUndoTo,
  comparableIds,
  onCompareRevision,
  onHighlightRevision,
  onSelectElement,
  restoredDraft,
  activeProcess,
  onAnswerClarification,
}) => {
  const [inputText, setInputText] = useState('');
  // After an undo, the removed message comes back into the box so it can be edited and resent.
  useEffect(() => {
    if (restoredDraft) setInputText(restoredDraft.text);
  }, [restoredDraft]);
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});
  const { orgType } = useOrgType();
  const starters = STARTER_SOPS[orgType || 'pemerintah'];
  const { reference, setReference } = useReferenceSop();
  const [refOpen, setRefOpen] = useState(false);
  const [refQuery, setRefQuery] = useState('');
  const refHits = searchReferenceSops(refQuery, orgType).slice(0, 6);
  // The user's own reference library (Dashboard > Pustaka Referensi): chosen documents are searched
  // for every answer and generation, and cited as [R1], [R2]...
  const { selected: selectedRefs, toggle: toggleRef } = useSelectedReferences();
  const [refDocs, setRefDocs] = useState<ReferenceRow[] | null>(null);
  const [refDocsError, setRefDocsError] = useState('');
  useEffect(() => {
    listReferences()
      .then((rows) => {
        setRefDocs(rows);
        setRefDocsError('');
      })
      .catch((err) => setRefDocsError(err instanceof Error ? err.message : 'Gagal memuat pustaka.'));
  }, [refOpen]);
  const q = refQuery.trim().toLowerCase();
  const myDocs = (refDocs || []).filter((d) => !q || d.title.toLowerCase().includes(q));
  const [openSource, setOpenSource] = useState<string | null>(null);
  /** Context menu page: main list, reference library, or example SOPs. */
  const [menuView, setMenuView] = useState<'root' | 'library' | 'examples'>('root');
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!refOpen) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (menuRef.current && !menuRef.current.contains(t) && !t.closest('[aria-label="Tambah konteks"]')) setRefOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setRefOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [refOpen]);
  const openQuestions = (activeProcess?.clarifications || []).filter((q) => !q.answer);
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  /** Files read and waiting in the composer; they are sent with the next message. */
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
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

  const canSend = (inputText.trim().length > 0 || attachments.length > 0) && !isProcessing && !isUploading;
  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSend) return;
    onSendMessage(inputText, attachments);
    setInputText('');
    setAttachments([]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const ACCEPTED = ['.pdf', '.docx', '.txt', '.md', '.sop'];

  /**
   * Read uploaded SOP files and attach them to the message being written. Nothing is generated here:
   * the chat shows a card with a preview, and the diagram is built only after the user confirms.
   */
  const uploadFiles = async (files: File[]) => {
    const room = MAX_ATTACHMENTS - attachments.length;
    if (room <= 0) {
      setUploadError(`Maksimal ${MAX_ATTACHMENTS} berkas per pesan.`);
      return;
    }
    const picked = files.slice(0, room);
    const unsupported = picked.find((f) => !ACCEPTED.includes(f.name.slice(f.name.lastIndexOf('.')).toLowerCase()));
    if (unsupported) {
      setUploadError(`Format "${unsupported.name}" tidak didukung. Gunakan PDF, DOCX, TXT, atau MD.`);
      return;
    }
    setUploadError(files.length > room ? `Hanya ${room} berkas pertama yang dipakai (maksimal ${MAX_ATTACHMENTS}).` : '');
    setIsUploading(true);
    try {
      for (const file of picked) {
        const form = new FormData();
        form.append('file', file);
        const res = await fetch('/api/upload-sop', { method: 'POST', body: form });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setUploadError(`${file.name}: ${typeof json.error === 'string' ? json.error : `unggah gagal (${res.status})`}`);
          continue;
        }
        const attachment = makeAttachment(json);
        if (attachment) setAttachments((prev) => [...prev, attachment].slice(0, MAX_ATTACHMENTS));
        else setUploadError(`${file.name}: berkas tidak berisi teks yang terbaca.`);
      }
    } catch {
      setUploadError('Gagal mengunggah berkas.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length) uploadFiles(files);
  };

  return (
    <aside
      className="relative w-full h-full flex flex-col bg-white dark:bg-neutral-900 border-l border-neutral-200 dark:border-neutral-800 transition-colors"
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
        const files = Array.from(e.dataTransfer.files || []);
        if (files.length && !isProcessing && !isUploading) uploadFiles(files);
      }}
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept=".pdf,.docx,.txt,.md,.sop"
        multiple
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

        <div className="flex items-center gap-2">
        {messages.length > 0 && (
          <CopyButton
            text={() => transcriptOf(messages)}
            label="Salin seluruh percakapan"
            size={16}
            className="w-9 h-9 rounded-full border border-neutral-300 dark:border-neutral-700 hover:border-black dark:hover:border-white hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-white"
          />
        )}
        {onOpenChat && (
          <ChatHistory currentId={currentChatId} disabled={isProcessing || isStartingNewChat} onOpen={onOpenChat} />
        )}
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
                Tanyakan apa saja tentang SOP dan BPMN, ceritakan proses Anda, tempel atau unggah naskah SOP, atau pilih contoh. Diagram dibuat setelah Anda konfirmasi.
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
              <div className={msg.sender === 'user' ? 'max-w-[88%]' : 'w-full'}>
                <div
                  className={`text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'rounded-2xl rounded-br-md px-3.5 py-2.5 bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100'
                      : msg.status === 'error'
                        ? 'px-1 text-rose-700 dark:text-rose-300'
                        : 'px-1 text-neutral-900 dark:text-neutral-100'
                  }`}
                >
                  {msg.attachments?.length ? (
                    <div className={`flex flex-col gap-1.5 ${msg.content ? 'mb-2' : ''}`}>
                      {msg.attachments.map((a) => (
                        <AttachmentCard key={a.id} attachment={a} compact />
                      ))}
                    </div>
                  ) : null}
                  {msg.content &&
                    (msg.sender === 'user' ? (
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    ) : (
                      <MessageText text={msg.content} onSourceClick={(id) => setOpenSource(`${msg.id}:${id}`)} />
                    ))}

                  {(msg.processData || msg.summary) && (
                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 px-2 py-1 text-[10.5px] text-neutral-600 dark:text-neutral-300">
                      <CheckCircle2 size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="font-medium text-neutral-900 dark:text-neutral-100">BPMN 2.0 siap</span>
                      <span className="text-neutral-300 dark:text-neutral-600">·</span>
                      <span>{msg.processData ? msg.processData.elements.length : msg.summary?.elements} elemen</span>
                      <span className="text-neutral-300 dark:text-neutral-600">·</span>
                      <span>{msg.processData ? msg.processData.flows.length : msg.summary?.flows} alur</span>
                    </div>
                  )}

                  {msg.diff && (
                    <RevisionCard
                      diff={msg.diff}
                      onSelect={onSelectElement}
                      onHighlight={onHighlightRevision ? () => onHighlightRevision(msg.id) : undefined}
                      onCompare={onCompareRevision && comparableIds?.has(msg.id) ? () => onCompareRevision(msg.id) : undefined}
                    />
                  )}

                  {msg.sources?.length ? (
                    <div className="mt-2 space-y-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Sumber (terverifikasi)</p>
                      {msg.sources.map((src) => {
                        const key = `${msg.id}:${src.id}`;
                        const open = openSource === key;
                        return (
                          <div key={src.id} className="rounded-lg border border-neutral-200 dark:border-neutral-700 text-[11px]">
                            <button
                              onClick={() => setOpenSource(open ? null : key)}
                              className="w-full text-left px-2 py-1.5 flex items-center gap-1.5"
                              aria-expanded={open}
                            >
                              <span className="px-1 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold">{src.id}</span>
                              <span className="font-medium truncate">{src.title}</span>
                              {src.locator && <span className="text-neutral-500 shrink-0">· {src.locator}</span>}
                            </button>
                            {open && (
                              <p className="px-2 pb-2 text-[10.5px] leading-relaxed text-neutral-600 dark:text-neutral-300 whitespace-pre-wrap">
                                {src.excerpt}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : null}

                  {msg.action && (
                    <ActionCard
                      action={msg.action}
                      state={msg.actionState || 'pending'}
                      disabled={isProcessing || !onConfirmAction}
                      onConfirm={() => onConfirmAction?.(msg.id, true)}
                      onDismiss={() => onConfirmAction?.(msg.id, false)}
                    />
                  )}
                </div>
              </div>
              <div className={`flex items-center gap-1.5 mt-1 px-1 text-[10px] text-neutral-400 ${msg.sender === 'user' ? 'justify-end' : ''}`}>
                <span>{msg.timestamp}</span>
                {msg.content && <CopyButton text={msg.content} label="Salin pesan" />}
                {msg.sender === 'user' && msg.checkpoint && onUndoTo && (
                  <button
                    type="button"
                    onClick={() => onUndoTo(msg.id)}
                    disabled={isProcessing}
                    title="Kembalikan ke titik ini"
                    aria-label="Kembalikan chat ke titik ini"
                    className="p-0.5 rounded hover:text-neutral-700 dark:hover:text-neutral-200 disabled:opacity-40"
                  >
                    <RotateCcw size={12} />
                  </button>
                )}
              </div>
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
                    <ArrowUp size={12} />
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}

        {isProcessing && <AiWorking label={processingLabel || 'Memproses'} detail={processingDetail} className="px-1 py-1" />}

        <div ref={messagesEndRef} />
      </div>

      {/* Composer: context chips, message box, then [+ context] ... [model] [send/stop] */}
      <div className="p-3 sm:p-4 pt-1">
        <div className="border border-neutral-300 dark:border-neutral-700 focus-within:border-neutral-500 dark:focus-within:border-neutral-500 rounded-2xl px-3 pt-2.5 pb-2 bg-white dark:bg-neutral-800/80 transition-colors">
          {(attachments.length > 0 || isUploading || selectedRefs.length > 0 || reference) && (
            <div className="flex flex-col gap-1.5 mb-2">
              {attachments.map((a) => (
                <AttachmentCard key={a.id} attachment={a} compact onRemove={() => setAttachments((prev) => prev.filter((x) => x.id !== a.id))} />
              ))}
              {isUploading && (
                <div className="flex items-center gap-2 rounded-lg border border-dashed border-neutral-300 dark:border-neutral-600 px-2.5 py-1.5 text-[11px] text-neutral-500">
                  <span className="dot-wave inline-flex items-center gap-[3px]" aria-hidden>
                    <span />
                    <span />
                    <span />
                  </span>
                  <ShimmerText>Membaca berkas</ShimmerText>
                </div>
              )}
              {(selectedRefs.length > 0 || reference) && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedRefs.map((id) => {
                    const doc = (refDocs || []).find((d) => d.id === id);
                    return (
                      <ContextChip
                        key={id}
                        icon={<Library size={11} />}
                        label={doc ? doc.title : 'Dokumen referensi'}
                        title="Dokumen Pustaka Referensi: dicari dan dikutip sebagai sumber"
                        onRemove={() => toggleRef(id)}
                      />
                    );
                  })}
                  {reference && (
                    <ContextChip
                      icon={<BookOpen size={11} />}
                      label={reference.title}
                      title="SOP contoh: acuan gaya penulisan"
                      onRemove={() => setReference(null)}
                    />
                  )}
                </div>
              )}
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={inputText}
            onChange={(e) => {
              const value = e.target.value;
              // Typing "@" opens the context menu at the reference library (the "@" itself is not kept).
              if (value.endsWith('@') && value.length === inputText.length + 1) {
                setInputText(value.slice(0, -1));
                setMenuView('library');
                setRefOpen(true);
                return;
              }
              setInputText(value);
            }}
            onKeyDown={handleKeyDown}
            placeholder={attachments.length ? 'Tambahkan pesan (opsional)...' : 'Tanyakan, atau tempel naskah SOP...'}
            rows={2}
            className="w-full text-xs sm:text-sm text-neutral-900 dark:text-white placeholder-neutral-400 outline-none resize-none bg-transparent leading-relaxed min-h-[44px] max-h-[140px] overflow-y-auto"
          />

          {uploadError && <p className="text-rose-600 text-[11px] mb-1">{uploadError}</p>}

          <div className="flex items-center gap-1 pt-1">
            {/* + Add context: upload files, reference library, example SOP */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setMenuView('root');
                  setRefOpen((v) => !v);
                }}
                disabled={isUploading}
                aria-expanded={refOpen}
                title="Tambah konteks (atau ketik @)"
                aria-label="Tambah konteks"
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 disabled:opacity-50"
              >
                <Plus size={16} />
              </button>
              {refOpen && (
                <div ref={menuRef} className="absolute bottom-full left-0 mb-2 w-72 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-lg p-1.5 z-50 text-xs">
                  {menuView === 'root' ? (
                    <>
                      <MenuItem
                        icon={<Paperclip size={14} />}
                        label="Unggah berkas"
                        hint="PDF, DOCX, TXT, MD · maks. 3"
                        onClick={() => {
                          setRefOpen(false);
                          fileInputRef.current?.click();
                        }}
                      />
                      <MenuItem
                        icon={<Library size={14} />}
                        label="Pustaka referensi"
                        hint={selectedRefs.length ? `${selectedRefs.length} dipilih` : 'Peraturan, SOP lama, daftar jabatan'}
                        onClick={() => setMenuView('library')}
                        more
                      />
                      <MenuItem
                        icon={<BookOpen size={14} />}
                        label="SOP contoh"
                        hint={reference ? reference.title : 'Acuan gaya penulisan'}
                        onClick={() => setMenuView('examples')}
                        more
                      />
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-1 px-1 pb-1.5">
                        <button onClick={() => setMenuView('root')} className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800" aria-label="Kembali">
                          <ChevronLeft size={14} />
                        </button>
                        <span className="font-semibold text-neutral-900 dark:text-white">
                          {menuView === 'library' ? `Pustaka referensi · ${selectedRefs.length}/${MAX_SELECTED_REFERENCES}` : 'SOP contoh'}
                        </span>
                      </div>
                      <label className="relative block mb-1.5 px-1">
                        <Search size={12} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                        <input
                          autoFocus
                          value={refQuery}
                          onChange={(e) => setRefQuery(e.target.value)}
                          placeholder="Cari..."
                          className="w-full h-8 pl-7 pr-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-transparent outline-none focus:border-neutral-400 text-[11px]"
                        />
                      </label>
                      <div className="max-h-60 overflow-y-auto space-y-0.5">
                        {menuView === 'library' ? (
                          refDocsError ? (
                            <p className="text-[11px] text-rose-600 px-2 py-1">{refDocsError}</p>
                          ) : refDocs === null ? (
                            <p className="text-[11px] text-neutral-500 px-2 py-1">Memuat pustaka...</p>
                          ) : myDocs.length === 0 ? (
                            <p className="text-[11px] text-neutral-500 px-2 py-1 leading-relaxed">
                              {refDocs.length ? 'Tidak ada yang cocok.' : 'Belum ada dokumen. Unggah di Dashboard → Pustaka Referensi.'}
                            </p>
                          ) : (
                            myDocs.map((d) => {
                              const on = selectedRefs.includes(d.id);
                              const full = !on && selectedRefs.length >= MAX_SELECTED_REFERENCES;
                              return (
                                <label
                                  key={d.id}
                                  className={`flex items-start gap-2 rounded-lg px-2 py-1.5 cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800 ${full ? 'opacity-50' : ''}`}
                                >
                                  <input type="checkbox" checked={on} disabled={full} onChange={() => toggleRef(d.id)} className="mt-0.5" />
                                  <span className="min-w-0">
                                    <span className="block text-[11px] text-neutral-900 dark:text-white truncate">{d.title}</span>
                                    <span className="block text-[10px] text-neutral-500">
                                      {(d.kind || 'teks').toUpperCase()}
                                      {d.pages ? ` · ${d.pages} hal` : ''} · {d.words.toLocaleString('id-ID')} kata
                                    </span>
                                  </span>
                                </label>
                              );
                            })
                          )
                        ) : refHits.length === 0 ? (
                          <p className="text-[11px] text-neutral-500 px-2 py-1">Tidak ada yang cocok.</p>
                        ) : (
                          refHits.map(({ sop }) => (
                            <button
                              key={sop.id}
                              onClick={() => {
                                setReference(reference?.id === sop.id ? null : sop.id);
                                setRefOpen(false);
                              }}
                              className="w-full text-left rounded-lg px-2 py-1.5 flex items-start gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                            >
                              <span className="w-3.5 shrink-0 pt-0.5">{reference?.id === sop.id && <Check size={12} />}</span>
                              <span className="min-w-0">
                                <span className="block text-[11px] text-neutral-900 dark:text-white">{sop.title}</span>
                                <span className="block text-[10px] text-neutral-500">
                                  {sop.sector} · {sop.orgType === 'pemerintah' ? 'Pemerintah' : 'Perusahaan'}
                                </span>
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                      <p className="text-[10px] text-neutral-400 px-2 pt-1.5 leading-relaxed">
                        {menuView === 'library'
                          ? 'Bagian yang dipakai dikutip sebagai sumber [R1], [R2] dan dicek kebenarannya.'
                          : 'Hanya acuan gaya; isi langkah tetap dari SOP Anda.'}
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Model choice, right next to "add context" */}
            <ModelPicker disabled={isProcessing} />

            <div className="ml-auto flex items-center gap-1">
              {isProcessing && onStop ? (
                <button
                  type="button"
                  onClick={onStop}
                  className="w-8 h-8 rounded-full flex items-center justify-center bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-neutral-700 dark:hover:bg-neutral-200"
                  title="Hentikan"
                  aria-label="Hentikan proses AI"
                >
                  <Square size={11} fill="currentColor" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSubmit()}
                  disabled={!canSend}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                    canSend
                      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-neutral-700 dark:hover:bg-neutral-200'
                      : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-400 cursor-not-allowed'
                  }`}
                  title="Kirim"
                  aria-label="Kirim"
                >
                  <ArrowUp size={15} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};

/**
 * A proposed action under an assistant message. The diagram is only built or changed after the user
 * clicks the confirm button; afterwards the card shows what was decided.
 */
const ActionCard: React.FC<{
  action: NonNullable<ChatMessage['action']>;
  state: NonNullable<ChatMessage['actionState']>;
  disabled: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
}> = ({ action, state, disabled, onConfirm, onDismiss }) => {
  const [showSop, setShowSop] = useState(false);
  const isGenerate = action.kind === 'generate';
  return (
    <div className="mt-2 rounded-xl border border-neutral-200 dark:border-neutral-700 p-2.5 text-[11px] space-y-2">
      <div className="font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
        <Sparkles size={12} className="text-blue-600 dark:text-blue-400" />
        {isGenerate ? 'Siap membuat diagram BPMN 2.0' : 'Usulan perubahan diagram'}
      </div>
      {isGenerate ? (
        <div>
          <button onClick={() => setShowSop((v) => !v)} className="text-[11px] text-blue-700 dark:text-blue-300 hover:underline">
            {showSop ? 'Sembunyikan naskah SOP' : 'Lihat naskah SOP yang akan dipakai'}
          </button>
          {showSop && (
            <pre className="mt-1.5 max-h-48 overflow-y-auto whitespace-pre-wrap font-sans text-[10.5px] bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg p-2">
              {action.sop}
            </pre>
          )}
        </div>
      ) : (
        <p className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg p-2 leading-relaxed">
          {action.instruction}
        </p>
      )}
      {state === 'pending' ? (
        <div className="flex items-center gap-2">
          <button
            onClick={onConfirm}
            disabled={disabled}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-semibold disabled:opacity-40"
          >
            <CheckCircle2 size={12} /> {isGenerate ? 'Buat diagram' : 'Terapkan ke diagram'}
          </button>
          <button
            onClick={onDismiss}
            disabled={disabled}
            className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-200 disabled:opacity-40"
          >
            Nanti dulu
          </button>
        </div>
      ) : (
        <p className="text-neutral-500 dark:text-neutral-400">
          {state === 'done' ? (isGenerate ? '✓ Anda mengonfirmasi pembuatan diagram.' : '✓ Anda menerapkan perubahan ini.') : 'Tidak dijalankan.'}
        </p>
      )}
    </div>
  );
};

/**
 * An uploaded file: name, type, pages, words and size, plus the first lines of the text that was read,
 * so the user can check the upload before anything is generated.
 */
const AttachmentCard: React.FC<{ attachment: ChatAttachment; onRemove?: () => void; compact?: boolean }> = ({
  attachment,
  onRemove,
  compact,
}) => {
  const [open, setOpen] = useState(!compact);
  return (
    <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 text-left">
      <div className="flex items-start gap-2 px-2.5 py-2">
        <span className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
          <FileText size={14} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold truncate" title={attachment.name}>
            {attachment.name}
          </span>
          <span className="block text-[10px] text-neutral-500 dark:text-neutral-400">{describeAttachment(attachment)}</span>
        </span>
        {attachment.preview && (
          <button onClick={() => setOpen((v) => !v)} className="text-[10px] text-blue-700 dark:text-blue-300 hover:underline shrink-0 mt-0.5">
            {open ? 'Tutup' : 'Pratinjau'}
          </button>
        )}
        {onRemove && (
          <button onClick={onRemove} className="p-1 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-400 shrink-0" aria-label={`Hapus lampiran ${attachment.name}`}>
            <X size={12} />
          </button>
        )}
      </div>
      {open && attachment.preview && (
        <p className="mx-2.5 mb-2 px-2 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 text-[10.5px] leading-relaxed text-neutral-600 dark:text-neutral-300 whitespace-pre-wrap max-h-28 overflow-hidden">
          {attachment.preview}
        </p>
      )}
    </div>
  );
};

/** Copy text to the clipboard, with a short "copied" state. */
export const CopyButton: React.FC<{ text: string | (() => string); label: string; className?: string; size?: number }> = ({
  text,
  label,
  className = '',
  size = 12,
}) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(typeof text === 'function' ? text() : text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard blocked: nothing to do
    }
  };
  return (
    <button type="button" onClick={copy} title={copied ? 'Tersalin' : label} aria-label={label} className={`p-0.5 rounded hover:text-neutral-700 dark:hover:text-neutral-200 ${className}`}>
      {copied ? <Check size={size} className="text-emerald-600" /> : <Copy size={size} />}
    </button>
  );
};

/** Plain-text transcript of the chat for "copy whole conversation". */
function transcriptOf(messages: ChatMessage[]): string {
  return messages
    .map((m) => {
      const who = m.sender === 'user' ? 'Anda' : 'Flowles AI';
      const files = m.attachments?.length ? `\n[Lampiran: ${m.attachments.map((a) => a.name).join(', ')}]` : '';
      return `${who} (${m.timestamp}):\n${m.content}${files}`.trim();
    })
    .join('\n\n');
}

/** A selected context item above the message box (reference document, example SOP). */
const ContextChip: React.FC<{ icon: React.ReactNode; label: string; title: string; onRemove: () => void }> = ({ icon, label, title, onRemove }) => (
  <span
    title={title}
    className="h-6 pl-2 pr-1 rounded-md border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-[11px] text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1 max-w-[200px]"
  >
    <span className="text-neutral-500 shrink-0">{icon}</span>
    <span className="truncate">{label}</span>
    <button onClick={onRemove} className="p-0.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 shrink-0" aria-label={`Lepas ${label}`}>
      <X size={10} />
    </button>
  </span>
);

/** One row of the "add context" menu. */
const MenuItem: React.FC<{ icon: React.ReactNode; label: string; hint: string; onClick: () => void; more?: boolean }> = ({
  icon,
  label,
  hint,
  onClick,
  more,
}) => (
  <button onClick={onClick} className="w-full text-left px-2 py-1.5 rounded-lg flex items-center gap-2.5 hover:bg-neutral-100 dark:hover:bg-neutral-800">
    <span className="text-neutral-500 shrink-0">{icon}</span>
    <span className="min-w-0 flex-1">
      <span className="block text-[11px] font-medium text-neutral-900 dark:text-white">{label}</span>
      <span className="block text-[10px] text-neutral-500 truncate">{hint}</span>
    </span>
    {more && <ChevronRight size={13} className="text-neutral-400 shrink-0" />}
  </button>
);

/** What an AI revision changed: summary, the change list (collapsed when long), highlight and compare. */
const RevisionCard: React.FC<{ diff: ProcessDiff; onSelect?: (id: string) => void; onHighlight?: () => void; onCompare?: () => void }> = ({
  diff,
  onSelect,
  onHighlight,
  onCompare,
}) => {
  const total = diff.added.length + diff.changed.length + diff.removed.length;
  const [open, setOpen] = useState(total <= 5);
  return (
    <div className="mt-2 rounded-xl border border-neutral-200 dark:border-neutral-700 px-2.5 py-2 space-y-1.5">
      <div className="flex items-center gap-2 text-[11px]">
        <span className="font-medium text-neutral-900 dark:text-neutral-100">Perubahan</span>
        <span className="text-neutral-500 dark:text-neutral-400 truncate">{diffSummary(diff)}</span>
        {total > 5 && (
          <button onClick={() => setOpen((v) => !v)} className="ml-auto shrink-0 text-[10px] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200">
            {open ? 'Ringkas' : 'Lihat semua'}
          </button>
        )}
      </div>
      {open && <ChangeList diff={diff} onSelect={onSelect} />}
      {(onHighlight || onCompare) && (
        <div className="flex items-center gap-1.5 pt-0.5">
          {onHighlight && (
            <button onClick={onHighlight} className="text-[10px] px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800">
              Sorot di kanvas
            </button>
          )}
          {onCompare && (
            <button onClick={onCompare} className="text-[10px] px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800">
              Bandingkan sebelum/sesudah
            </button>
          )}
        </div>
      )}
    </div>
  );
};

