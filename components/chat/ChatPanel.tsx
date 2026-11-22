'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage, SOPProcessExtraction } from '@/lib/types/process';
import {
  Send,
  Plus,
  History,
  Sparkles,
  CheckCircle2,
  RefreshCw,
  Upload,
} from 'lucide-react';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onNewChat: () => void;
  isProcessing: boolean;
  activeProcess: SOPProcessExtraction | null;
  /** Answer one of the AI's clarification questions; the diagram and SOP are updated. */
  onAnswerClarification?: (questionId: string, answer: string) => void;
}

const DEMO_PRESETS = [
  {
    title: '🏛️ SOP Pemerintah (PermenPAN-RB)',
    desc: 'Alur perizinan dengan 4 peran: Pemohon, Petugas Loket, Kasi, Kadis',
    prompt: `SOP Penerbitan Izin Usaha Terpadu
1. Pemohon mengajukan berkas permohonan izin ke loket pelayanan.
2. Petugas Loket memeriksa kelengkapan administrasi berkas.
3. Jika dokumen lengkap, berkas diteruskan ke Kepala Seksi untuk verifikasi teknis; jika tidak, berkas dikembalikan ke pemohon untuk revisi.
4. Kepala Seksi melakukan evaluasi teknis dan menerbitkan rekomendasi persetujuan.
5. Kepala Dinas menandatangani secara elektronik surat izin usaha.
6. Petugas Loket menyerahkan sertifikat izin usaha kepada Pemohon.`,
  },
  {
    title: '📊 Matriks SOP AP (Format Tabel)',
    desc: 'Format tabel PermenPAN-RB dengan Kegiatan, Pelaksana, SLA, dan Output',
    prompt: `SOP Pengurusan Dokumen Kependudukan
| No | Kegiatan | Pelaksana | Waktu | Output |
|---|---|---|---|---|
| 1 | Mengajukan berkas permohonan | Pemohon | 15 menit | Berkas Permohonan |
| 2 | Verifikasi kelengkapan berkas fisik | Petugas Loket | 30 menit | Tanda Terima Berkas |
| 3 | Periksa kesesuaian data kependudukan | Kepala Seksi | 1 jam | Draft Dokumen Valid |
| 4 | Validasi & tanda tangan digital | Kepala Dinas | 1 hari | Dokumen Resmi Terbit |`,
  },
  {
    title: '💼 SOP Pengadaan Enterprise',
    desc: 'Pengadaan barang operasional dengan 3 tingkat approval lintas divisi',
    prompt: `SOP Pengadaan Barang dan Jasa Enterprise
1. Karyawan membuat pengajuan pengadaan barang kebutuhan operasional.
2. Manajer Divisi melakukan tinjauan urgensi anggaran operasional.
3. Jika anggaran disetujui, pengajuan dikirim ke Divisi Keuangan; jika ditolak, pengajuan dihentikan.
4. Divisi Keuangan memvalidasi saldo dan memproses pembayaran PO.
5. Vendor mengirimkan barang pesanan ke kantor.
6. Karyawan menandatangani berita acara penerimaan barang.`,
  },
];

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  onSendMessage,
  onNewChat,
  isProcessing,
  activeProcess,
  onAnswerClarification,
}) => {
  const [inputText, setInputText] = useState('');
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});
  const openQuestions = (activeProcess?.clarifications || []).filter((q) => !q.answer);
  const [isAttachMenuOpen, setIsAttachMenuOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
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
            typeof json.error === 'string' ? json.error : `Upload gagal (${res.status})`
          );
          return;
        }
        if (typeof json.content === 'string' && json.content) {
          onSendMessage(json.content);
          setIsAttachMenuOpen(false);
        } else {
          setUploadError('Berkas kosong.');
        }
        if (fileInputRef.current) fileInputRef.current.value = '';
      })
      .catch(() => {
        setUploadError('Gagal mengunggah berkas.');
      });
  };

  return (
    <aside className="w-full h-full flex flex-col bg-white dark:bg-neutral-900 border-l border-neutral-200 dark:border-neutral-800 select-none transition-colors">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept=".txt,.md,.sop,.pdf,.docx"
        className="hidden"
      />

      {/* Header matching Figma: "New Chat" + (+) Button + History Button */}
      <div className="h-[64px] px-6 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
        <h2 className="text-xl font-bold text-neutral-900 dark:text-white tracking-tight">New Chat</h2>

        <div className="flex items-center space-x-2.5">
          {/* New Chat Button: circle border-[#aaa] matching Figma (38:628) */}
          <button
            onClick={onNewChat}
            className="w-9 h-9 rounded-full border border-neutral-300 dark:border-neutral-700 hover:border-black dark:hover:border-white hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-white transition-colors"
            title="Sesi Chat Baru"
          >
            <Plus size={18} strokeWidth={2.2} />
          </button>

          {/* History Button: circle border-[#aaa] matching Figma (38:634) */}
          <div className="relative">
            <button
              onClick={() => setIsHistoryOpen(!isHistoryOpen)}
              className="w-9 h-9 rounded-full border border-neutral-300 dark:border-neutral-700 hover:border-black dark:hover:border-white hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-white transition-colors"
              title="Riwayat Sesi"
            >
              <History size={17} strokeWidth={2} />
            </button>

            {isHistoryOpen && (
              <div
                className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-xl p-3 z-50 text-xs animate-in fade-in zoom-in-95"
                onMouseLeave={() => setIsHistoryOpen(false)}
              >
                <div className="font-semibold text-neutral-900 dark:text-white mb-2">Riwayat Percakapan</div>
                <div className="py-4 text-center text-neutral-400 dark:text-neutral-500">
                  <p className="text-xs">Belum ada riwayat sesi tersimpan.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col justify-center px-1 py-4 space-y-4">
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
                Preset Studi Kasus Cepat:
              </span>
              {DEMO_PRESETS.map((preset, idx) => (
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
        {/* Credits Label matching Figma (38:619) */}
        <div className="px-1 text-xs text-neutral-900 dark:text-neutral-300 select-none">
          <span>0 credits/ </span>
          <span className="underline font-semibold cursor-pointer hover:text-neutral-600 dark:hover:text-white">Upgrade</span>
        </div>

        {/* Input Card Container */}
        <div className="border border-neutral-300 dark:border-neutral-700 focus-within:border-neutral-900 dark:focus-within:border-neutral-400 rounded-[20px] p-3.5 bg-white dark:bg-neutral-800/80 transition-all shadow-xs flex flex-col justify-between min-h-[140px]">
          {/* Textarea matching placeholder Figma (38:620) */}
          <textarea
            ref={textareaRef}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe what to create or edit&#10;Press / to add references, files or options."
            rows={2}
            className="w-full text-xs sm:text-sm text-neutral-900 dark:text-white placeholder-neutral-400 outline-none resize-none bg-transparent leading-relaxed min-h-[50px] max-h-[140px] overflow-y-auto"
          />

          {/* Bottom Card Controls: (+) Button & Send Button */}
          <div className="flex items-center justify-between pt-2">
            {/* Attachment Button (+) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsAttachMenuOpen(!isAttachMenuOpen)}
                className="w-8 h-8 rounded-full border border-neutral-300 dark:border-neutral-600 hover:border-black dark:hover:border-white hover:bg-neutral-100 dark:hover:bg-neutral-700 flex items-center justify-center text-neutral-900 dark:text-white transition-colors"
                title="Unggah berkas SOP (.txt/.md)"
              >
                <Plus size={16} strokeWidth={2} />
              </button>

              {isAttachMenuOpen && (
                <div
                  className="absolute bottom-full left-0 mb-2 w-60 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-xl py-2 z-50 text-xs"
                  onMouseLeave={() => setIsAttachMenuOpen(false)}
                >
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center space-x-2 text-neutral-700 dark:text-neutral-300"
                  >
                    <Upload size={14} className="text-neutral-500" />
                    <span>Unggah Berkas SOP (.txt, .md)</span>
                  </button>
                </div>
              )}

              {uploadError && (
                <div className="text-rose-600 text-[11px] mt-1">{uploadError}</div>
              )}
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
