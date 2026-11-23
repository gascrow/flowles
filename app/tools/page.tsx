'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { HeaderToolbar } from '@/components/layout/HeaderToolbar';
import { ChatPanel } from '@/components/chat/ChatPanel';
import { DocsPanel } from '@/components/docs/DocsPanel';
import { SimulationModal } from '@/components/canvas/SimulationModal';
import { ValidationModal } from '@/components/canvas/ValidationModal';
import { SopDocumentModal } from '@/components/sop/SopDocumentModal';
import { OrgTypeModal } from '@/components/onboarding/OrgTypeModal';
import { useOrgType } from '@/lib/persona';
import { useReferenceSop } from '@/lib/discover/selection';
import { ViewMode, SOPProcessExtraction, ChatMessage, ProcessElement } from '@/lib/types/process';
import { parseSopNarrativeToProcess, describeQuality } from '@/lib/mock/sampleSop';
import { generateBpmnXml } from '@/lib/bpmn/xmlGenerator';
import { processFromCanvas, readCanvas } from '@/lib/bpmn/fromCanvas';
import { DiagramFields, createDiagram, getDiagram, updateDiagram } from '@/lib/api/diagrams';
import { fromStoredChat, toStoredChat } from '@/lib/chat/history';
import { loadCurrentUser } from '@/lib/auth/clientSession';
import { countSteps, looksLikeSop, summarizeProcess } from '@/lib/ai/assistant';
import { ChatAttachment, MAX_COMBINED_CHARS, combineAttachmentText } from '@/lib/chat/attachments';
import type { LogLevel, PipelineEvent } from '@/lib/ai/pipelineLog';
import { ProcessLogPanel } from '@/components/canvas/ProcessLogPanel';
import { useSelectedReferences } from '@/lib/references/selection';
import { useChatModel } from '@/lib/ai/modelSelection';
import { useWorkspaceSettings } from '@/lib/workspace/settings';
import { readPipeline } from '@/lib/api/ndjson';
import { acceptedAssumptionLine } from '@/lib/ai/sopSync';

const BpmnCanvas = dynamic(
  () => import('@/components/canvas/BpmnCanvas').then((mod) => mod.BpmnCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center bg-gray-50 text-gray-400 text-xs">
        Memuat Kanvas BPMN 2.0...
      </div>
    ),
  }
);

/** File title for a conversation that has no diagram yet: its first question, shortened. */
function chatTitle(firstQuestion: string): string {
  const oneLine = firstQuestion.replace(/\s+/g, ' ').trim();
  return oneLine.length > 60 ? `${oneLine.slice(0, 57)}...` : oneLine || 'Chat baru';
}

export default function WorkspacePage() {
  const [fileName, setFileName] = useState<string>('Untitled File');
  const [viewMode, setViewMode] = useState<ViewMode>('both'); // Default 'both' (Document + Canvas) as in screenshot!
  const [isChatOpen, setIsChatOpen] = useState<boolean>(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [activeProcess, setActiveProcess] = useState<SOPProcessExtraction | null>(null);
  const [bpmnXml, setBpmnXml] = useState<string | null>(null);
  const [sopDocumentText, setSopDocumentText] = useState<string>('');
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [isStartingNewChat, setIsStartingNewChat] = useState(false);
  /** Waiting for the chat assistant's answer (not a diagram generation). */
  const [isThinking, setIsThinking] = useState(false);
  /** Bumped for a newly generated diagram: the canvas plays the drawing animation once. */
  const [revealKey, setRevealKey] = useState(0);

  // Stop: one AbortController for the running AI request (answer, generation or change). Aborting the
  // fetch also aborts the server route, which stops the model calls (no quota spent after Stop).
  const abortRef = useRef<AbortController | null>(null);
  const newRequest = () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    return controller;
  };
  const isAbort = (err: unknown) => (err as Error)?.name === 'AbortError';
  /** The confirmed action card that started the running generation, re-enabled when it is stopped. */
  const runningActionRef = useRef<string | null>(null);

  // Process log (bottom panel): real pipeline events from the server plus the editor's own steps.
  const [processLog, setProcessLog] = useState<PipelineEvent[]>([]);
  const [isLogOpen, setIsLogOpen] = useState(false);
  const addLog = (stage: string, message: string, level: LogLevel = 'info') =>
    setProcessLog((prev) => [...prev, { at: Date.now(), stage, message, level }].slice(-500));
  const addServerLog = (events: unknown) => {
    if (!Array.isArray(events)) return;
    const valid = events.filter(
      (e): e is PipelineEvent => e && typeof e.message === 'string' && typeof e.stage === 'string' && typeof e.at === 'number'
    );
    setProcessLog((prev) => [...prev, ...valid].slice(-500));
  };
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  // Only user accounts have file management in the Dashboard; admins reopen chats from Riwayat.
  const [hasFileDashboard, setHasFileDashboard] = useState(true);
  useEffect(() => {
    loadCurrentUser().then((u) => u && setHasFileDashboard(u.role !== 'admin'));
  }, []);

  // Docs → canvas: select (and scroll to) the element a clicked SOP sentence maps to.
  const selectElementOnCanvas = useCallback((elementId: string) => {
    const modeler = modelerRef.current;
    if (!modeler) return;
    try {
      const el = modeler.get('elementRegistry').get(elementId);
      if (!el) return;
      modeler.get('selection').select(el);
      modeler.get('canvas').scrollToElement(el);
    } catch (err) {
      console.warn('Could not select element on canvas:', err);
    }
  }, []);
  
  // Resizable panel widths
  const [docsWidth, setDocsWidth] = useState<number>(360);
  const [chatWidth, setChatWidth] = useState<number>(380);
  const [isDraggingDocs, setIsDraggingDocs] = useState<boolean>(false);
  const [isDraggingChat, setIsDraggingChat] = useState<boolean>(false);

  // Pasca-MVP Features
  const [isSwimlane, setIsSwimlane] = useState<boolean>(false);
  const [isSimulationModalOpen, setIsSimulationModalOpen] = useState<boolean>(false);
  const [isValidationModalOpen, setIsValidationModalOpen] = useState<boolean>(false);
  const [isSopDocumentOpen, setIsSopDocumentOpen] = useState<boolean>(false);
  const { orgType } = useOrgType();
  const { reference } = useReferenceSop();
  const { selected: referenceIds } = useSelectedReferences();
  const { model: chatModel } = useChatModel();
  const { settings: workspace, loaded: workspaceLoaded, update: updateWorkspace } = useWorkspaceSettings();
  // Apply the default view and swimlane once, when the stored settings are read.
  const appliedDefaults = useRef(false);
  useEffect(() => {
    if (!workspaceLoaded || appliedDefaults.current) return;
    appliedDefaults.current = true;
    setViewMode(workspace.defaultView);
    setIsSwimlane(workspace.defaultSwimlane);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceLoaded]);

  const modelerRef = useRef<any>(null);
  // Backend diagram being edited (from ?id=); null until the first save of an unsaved session.
  const diagramIdRef = useRef<string | null>(null);
  // The same id as state, for UI that shows which file is open (the Riwayat list).
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  /** Switch the file this editor writes to, and keep the URL (/tools?id=...) in step. */
  const setDiagramId = (id: string | null) => {
    diagramIdRef.current = id;
    setCurrentChatId(id);
    window.history.replaceState(null, '', id ? `/tools?id=${encodeURIComponent(id)}` : '/tools');
  };
  /**
   * Unsaved changes: manual canvas edits, renaming, editing the SOP text, element properties, swimlane.
   * Generated or AI-updated diagrams are saved right away, so they leave nothing unsaved.
   */
  const dirtyRef = useRef(false);
  const [isDirty, setIsDirty] = useState(false);
  const setDirty = (value: boolean) => {
    dirtyRef.current = value;
    setIsDirty(value);
  };
  /** True while the title is automatic ("Untitled File" or the first chat question): a diagram renames it. */
  const autoTitleRef = useRef(true);
  const editTitle = (title: string) => {
    setFileName(title);
    autoTitleRef.current = false;
    setDirty(true);
  };
  const editSopText = (text: string) => {
    setSopDocumentText(text);
    setDirty(true);
  };
  // Canvas edits mark the file unsaved; importing a diagram (trigger "clear") does not.
  const watchedModelers = useRef(new WeakSet<object>());
  const attachModeler = (modeler: any) => {
    modelerRef.current = modeler;
    if (!modeler || watchedModelers.current.has(modeler)) return;
    watchedModelers.current.add(modeler);
    modeler.on('commandStack.changed', (e: { trigger?: string }) => {
      if (e?.trigger !== 'clear') setDirty(true);
    });
  };
  // Ctrl+` (Cmd+` on Mac) shows or hides the process log, like the terminal panel in VS Code.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '`' || !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      if (!workspace.showLog) {
        updateWorkspace({ showLog: true });
        setIsLogOpen(true);
      } else {
        setIsLogOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace.showLog]);

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);
  /**
   * The canvas is the source of truth once the user edits it: rebuild process data from what is drawn,
   * so swimlane, validation, simulation and Save follow manual edits. Returns null when there is no
   * diagram, or when the user declines skipping elements the generator does not support.
   */
  const syncProcessFromCanvas = (opts: { quiet?: boolean } = {}): SOPProcessExtraction | null => {
    const modeler = modelerRef.current;
    if (!modeler || !bpmnXml || modeler.get('elementRegistry').getAll().length <= 1) return activeProcess;
    const { nodes, flows } = readCanvas(modeler);
    const { process, skipped } = processFromCanvas(nodes, flows, activeProcess, { useLanes: isSwimlane });
    if (
      skipped.length &&
      !opts.quiet &&
      !window.confirm(`Elemen berikut belum didukung dan akan dilewati: ${skipped.join(', ')}. Lanjutkan?`)
    ) {
      return null;
    }
    setActiveProcess(process);
    return process;
  };

  /** Open a modal on process data synced from the canvas. */
  const openWithSyncedProcess = (open: (v: boolean) => void) => () => {
    if (!bpmnXml || syncProcessFromCanvas()) open(true);
  };

  // Property Inspector edits (name already written to the canvas by BpmnCanvas; actor lives in process data).
  const handleElementUpdated = (el: ProcessElement) => {
    setDirty(true);
    if (isSwimlane && bpmnXml) {
      // Actor = lane: rebuild right away so the element moves to its new lane.
      const synced = syncProcessFromCanvas({ quiet: true });
      if (!synced) return;
      const next = {
        ...synced,
        elements: synced.elements.map((e) =>
          e.id === el.id ? { ...e, actor: el.actor, slaDuration: el.slaDuration, formFields: el.formFields } : e
        ),
      };
      setActiveProcess(next);
      setBpmnXml(generateBpmnXml(next, { isSwimlane: true }));
      return;
    }
    setActiveProcess((prev) => {
      if (!prev) return prev;
      const exists = prev.elements.some((e) => e.id === el.id);
      const elements = exists
        ? prev.elements.map((e) =>
            e.id === el.id
              ? {
                  ...e,
                  name: el.name,
                  actor: el.actor,
                  description: el.description,
                  slaDuration: el.slaDuration,
                  formFields: el.formFields,
                }
              : e
          )
        : [...prev.elements, { id: el.id, type: 'userTask' as const, name: el.name, actor: el.actor }];
      return { ...prev, elements };
    });
  };

  const handleImportError = (message: string) => pushAssistantError(`Diagram tidak bisa ditampilkan: ${message}`);

  const pushAssistantError = (content: string) =>
    setMessages((prev) => [
      ...prev,
      {
        id: `msg_${Date.now()}_error`,
        sender: 'assistant',
        content,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        status: 'error',
      },
    ]);

  // Write to the backend; creates the diagram on first save when the editor was opened without an id.
  const creatingRef = useRef<Promise<void> | null>(null);
  const persistDiagram = async (fields: DiagramFields & { title: string }) => {
    // A create still in flight (auto-save right after generation): wait for its id instead of creating a duplicate.
    if (!diagramIdRef.current && creatingRef.current) await creatingRef.current.catch(() => undefined);
    if (diagramIdRef.current) {
      await updateDiagram(diagramIdRef.current, fields);
      return;
    }
    const creating = createDiagram({ ...fields, id: crypto.randomUUID(), category: 'Diagram BPMN' }).then((created) => {
      setDiagramId(created.id);
    });
    creatingRef.current = creating;
    try {
      await creating;
    } finally {
      creatingRef.current = null;
    }
  };

  // Handle panel resizing via mouse drag
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingDocs) {
        const newWidth = Math.max(260, Math.min(650, e.clientX));
        setDocsWidth(newWidth);
      } else if (isDraggingChat) {
        const newWidth = Math.max(280, Math.min(650, window.innerWidth - e.clientX));
        setChatWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsDraggingDocs(false);
      setIsDraggingChat(false);
      document.body.style.cursor = 'default';
      document.body.style.userSelect = '';
    };

    if (isDraggingDocs || isDraggingChat) {
      document.body.style.cursor = 'col-resize';
      // No text selection while resizing panels (text in chat, docs and log stays selectable otherwise).
      document.body.style.userSelect = 'none';
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingDocs, isDraggingChat]);

  // Transform SOP to BPMN XML
  const processSopNarrative = async (
    narrativeText: string,
    customTitle?: string,
    swimlaneSetting?: boolean
  ) => {
    setIsProcessing(true);
    setSopDocumentText(narrativeText);

    try {
      const controller = newRequest();
      if (workspace.showLog && workspace.autoOpenLog) setIsLogOpen(true);
      addLog('mulai', 'membuat diagram BPMN dari naskah SOP');
      let streamed = false;
      const { processData: extracted, engine, selfRepair, quality, reference: usedReference, log: serverLog } = await parseSopNarrativeToProcess(
        narrativeText,
        orgType,
        reference?.id,
        { signal: controller.signal, referenceIds, model: chatModel, onLog: (event) => { streamed = true; addServerLog([event]); } }
      );
      if (serverLog && !streamed) addServerLog(serverLog);
      if (!serverLog && !streamed) addLog('ekstraksi', `${engine}: ${extracted.elements.length} elemen, ${extracted.flows.length} alur`, 'ok');
      runningActionRef.current = null;
      const qualityLine = describeQuality({
        selfRepair,
        quality,
        questions: (extracted.clarifications || []).filter((q) => !q.answer).length,
      });
      const referenceLine = usedReference ? `\nReferensi SOP: "${usedReference.title}" (AI mengikuti struktur dan nama jabatannya).` : '';
      const useSwimlane = swimlaneSetting !== undefined ? swimlaneSetting : isSwimlane;
      const xml = generateBpmnXml(extracted, { isSwimlane: useSwimlane });

      setActiveProcess(extracted);
      setBpmnXml(xml);
      if (workspace.animateDrawing) {
        setRevealKey((k) => k + 1);
        addLog('gambar', `menggambar diagram di kanvas: ${extracted.elements.length} elemen, ${extracted.flows.length} alur (start → end)`);
      }

      const nextTitle =
        customTitle || (extracted.processName && (fileName === 'Untitled File' || autoTitleRef.current) ? extracted.processName : fileName);
      setFileName(nextTitle);
      autoTitleRef.current = false;

      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now()}_assistant`,
        sender: 'assistant',
        content: `[${engine}]\nAlur proses "${extracted.processName}" diekstrak secara dinamis menjadi diagram BPMN 2.0 (${extracted.elements.length} entitas, ${extracted.flows.length} alur).${useSwimlane ? ' (Multi-Lane Swimlane Aktif)' : ''}${qualityLine ? `\n${qualityLine}` : ''}${referenceLine}`,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        processData: extracted,
        status: 'success',
      };

      setMessages((prev) => [...prev, assistantMsg]);

      // Auto-save every generated diagram (the first one of a chat creates its file), so leaving the
      // page or starting a new chat never loses it.
      setDirty(false);
      persistDiagram({
        title: nextTitle,
        content: narrativeText,
        xml,
        process: extracted,
        elementsCount: extracted.elements.length,
      }).catch((saveErr) => {
        console.error('Auto-save failed:', saveErr);
        setDirty(true);
      });
    } catch (err: any) {
      if (isAbort(err)) {
        stoppedByUser();
        return;
      }
      console.error('Extraction error:', err);
      addLog('galat', `pembuatan diagram gagal: ${err.message || 'format tidak valid'}`, 'error');
      pushAssistantError(`Gagal mengekstrak proses: ${err.message || 'Format tidak valid'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const now = () => new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  /**
   * Update the diagram with the AI: from an answer to a clarification question, or from a change the
   * user confirmed in the chat. The result is saved right away, like a generated diagram.
   */
  const refineDiagram = async (
    request: { questionId: string; answer: string } | { instruction: string; sourceText?: string },
    doneText: string
  ) => {
    if (!activeProcess) return;
    const before = activeProcess;
    setIsProcessing(true);
    try {
      const controller = newRequest();
      if (workspace.showLog && workspace.autoOpenLog) setIsLogOpen(true);
      addLog('mulai', 'instruction' in request ? 'menerapkan perubahan ke diagram' : 'menerapkan jawaban klarifikasi');
      const res = await fetch('/api/refine-bpmn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ processData: before, narrative: sopDocumentText, model: chatModel || undefined, stream: true, ...request }),
        signal: controller.signal,
      });
      const { ok, body: json } = await readPipeline(res, (event) => addServerLog([event]));
      runningActionRef.current = null;
      if (!ok) throw new Error(json.error || 'Gagal memperbarui diagram.');
      const updated: SOPProcessExtraction = json.processData;
      const added = updated.elements.length - before.elements.length;
      const xml = generateBpmnXml(updated, { isSwimlane });
      setActiveProcess(updated);
      setBpmnXml(xml);
      setSopDocumentText(json.narrative);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_${Date.now()}_assistant`,
          sender: 'assistant',
          content:
            `[${json.engine}]\n${doneText}` +
            (added !== 0 ? ` (${added > 0 ? '+' : ''}${added} elemen)` : '') +
            '.' +
            (json.quality ? `\nSkor kualitas: ${json.quality.score}/100` : '') +
            (json.quality?.coverage ? `, cakupan SOP ${json.quality.coverage.percent}%.` : ''),
          timestamp: now(),
          processData: updated,
          status: 'success',
        },
      ]);
      setDirty(false);
      persistDiagram({
        title: fileName,
        content: json.narrative,
        xml,
        process: updated,
        elementsCount: updated.elements.length,
      }).catch((saveErr) => {
        console.error('Auto-save failed:', saveErr);
        setDirty(true);
      });
    } catch (err: any) {
      if (isAbort(err)) {
        stoppedByUser();
        return;
      }
      addLog('galat', err?.message || 'gagal memperbarui diagram', 'error');
      pushAssistantError(err?.message || 'Gagal memperbarui diagram.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Apply the user's answer to an AI clarification question: updates the diagram and the SOP text.
  const handleAnswerClarification = async (questionId: string, answer: string) => {
    if (!activeProcess) return;
    const question = activeProcess.clarifications?.find((q) => q.id === questionId);
    setMessages((prev) => [
      ...prev,
      {
        id: `msg_${Date.now()}_user`,
        sender: 'user',
        content: `${question?.question || 'Klarifikasi'}\n→ ${answer}`,
        timestamp: now(),
        checkpoint: takeCheckpoint(),
      },
    ]);
    await refineDiagram({ questionId, answer }, 'Diagram diperbarui sesuai jawaban Anda. Jawaban juga ditambahkan ke SOP sebagai baris "Klarifikasi"');
  };

  /**
   * Chat: a pasted/uploaded SOP gets a "build diagram?" confirmation right away; anything else goes to
   * the assistant, which answers with the SOP and diagram as context and may propose an action.
   * Nothing is generated or changed until the user confirms.
   */
  const handleSendMessage = async (text: string, attachments: ChatAttachment[] = []) => {
    if (isProcessing || isThinking) return;
    if (!text.trim() && !attachments.length) return;
    setChatNotice(null);
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_user`,
      sender: 'user',
      content: text.trim() ? text : '',
      timestamp: now(),
      checkpoint: takeCheckpoint(),
      ...(attachments.length ? { attachments } : {}),
    };
    const conversation = [...messagesRef.current, userMsg];
    setMessages(conversation);

    // Uploaded files: read only. Show what was read and wait for the user's confirmation.
    const files = combineAttachmentText(attachments);
    if (attachments.length) {
      attachmentTextRef.current = files.text;
      for (const a of attachments) {
        addLog('unggah', `${a.name} dibaca: ${a.pages ? `${a.pages} halaman, ` : ''}${a.words} kata (belum dibuat diagram)`, 'ok');
      }
    }
    if (attachments.length && !text.trim()) {
      const names = attachments.map((a) => `"${a.name}"`).join(', ');
      const words = attachments.reduce((n, a) => n + a.words, 0);
      const sopLike = looksLikeSop(files.text);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_${Date.now()}_assistant`,
          sender: 'assistant',
          content:
            `Berkas ${names} sudah dibaca (${words.toLocaleString('id-ID')} kata${sopLike ? `, sekitar ${countSteps(files.text)} langkah` : ''}).` +
            (files.truncated ? ` Teksnya panjang; hanya ${MAX_COMBINED_CHARS.toLocaleString('id-ID')} karakter pertama yang dipakai.` : '') +
            (sopLike ? '' : ' Isinya tidak terlihat seperti SOP berlangkah, jadi diagramnya bisa kurang tepat.') +
            (bpmnXml ? ' Diagram yang sedang terbuka akan diganti dengan diagram baru.' : '') +
            ' Periksa pratinjaunya dan tanyakan isinya bila perlu. Bila sudah sesuai, klik "Buat diagram".',
          timestamp: now(),
          action: { kind: 'generate', sop: files.text },
          actionState: 'pending',
        },
      ]);
      return;
    }

    if (!attachments.length && looksLikeSop(text)) {
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_${Date.now()}_assistant`,
          sender: 'assistant',
          content:
            `Naskah ini berisi sekitar ${countSteps(text)} langkah dan siap dijadikan diagram BPMN 2.0.` +
            (bpmnXml ? ' Diagram yang sedang terbuka akan diganti dengan diagram baru.' : '') +
            ' Ada yang ingin ditanyakan atau dilengkapi dulu? Bila sudah sesuai, klik "Buat diagram".',
          timestamp: now(),
          action: { kind: 'generate', sop: text },
          actionState: 'pending',
        },
      ]);
      return;
    }

    setIsThinking(true);
    try {
      const controller = newRequest();
      const res = await fetch('/api/chat-assist', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turns: conversation
            .filter((m) => (m.sender === 'user' || m.sender === 'assistant') && m.status !== 'error')
            .map((m) => ({
              sender: m.sender,
              content: m.content || (m.attachments?.length ? `[Mengunggah berkas: ${m.attachments.map((a) => a.name).join(', ')}]` : ''),
            })),
          // Uploaded files are the SOP under discussion until a diagram puts a narrative in the document panel.
          sop: sopDocumentText.trim() ? sopDocumentText : attachmentTextRef.current,
          diagramSummary: summarizeProcess(activeProcess),
          orgType,
          referenceIds,
          model: chatModel || undefined,
        }),
      });
      const json = await res.json();
      addServerLog(json.log);
      if (!res.ok) throw new Error(json.error || 'Asisten tidak dapat menjawab.');
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_${Date.now()}_assistant`,
          sender: 'assistant',
          content: json.reply,
          timestamp: now(),
          ...(Array.isArray(json.sources) && json.sources.length ? { sources: json.sources } : {}),
          // A question about uploaded files still ends with the option to build their diagram.
          ...(json.action
            ? { action: json.action, actionState: 'pending' as const }
            : attachments.length && files.text
              ? { action: { kind: 'generate' as const, sop: files.text }, actionState: 'pending' as const }
              : {}),
        },
      ]);
    } catch (err: any) {
      if (isAbort(err)) {
        stoppedByUser();
        return;
      }
      pushAssistantError(err?.message || 'Asisten tidak dapat menjawab.');
    } finally {
      setIsThinking(false);
    }
  };

  /**
   * Undo point for a user message: the diagram (with manual canvas edits), SOP text and title as they
   * are right before the message is sent.
   */
  const takeCheckpoint = (): NonNullable<ChatMessage['checkpoint']> => {
    const process = bpmnXml ? (dirtyRef.current ? syncProcessFromCanvas({ quiet: true }) : activeProcess) : null;
    return { process: process || null, sop: sopDocumentText, title: fileName };
  };

  /** Draft put back into the message box after an undo, so the user can edit and resend it. */
  const [restoredDraft, setRestoredDraft] = useState<{ text: string; nonce: number } | null>(null);

  /** Undo the chat to a user message: restore the state before it and remove it and everything after. */
  const handleUndoTo = (messageId: string) => {
    if (isProcessing || isThinking) return;
    const all = messagesRef.current;
    const index = all.findIndex((m) => m.id === messageId);
    const target = all[index];
    if (index < 0 || target.sender !== 'user' || !target.checkpoint) return;
    const cp = target.checkpoint;
    const removed = all.length - index;
    const nowCount = activeProcess?.elements.length ?? 0;
    const thenCount = cp.process?.elements.length ?? 0;
    const diagramChanges = Boolean(bpmnXml) !== Boolean(cp.process) || nowCount !== thenCount || cp.sop !== sopDocumentText;
    const message =
      `Kembalikan chat ke titik ini?\n\n` +
      `• ${removed} pesan mulai dari pesan ini akan dihapus.\n` +
      (diagramChanges
        ? cp.process
          ? `• Diagram dan naskah SOP dikembalikan ke versi saat itu (${nowCount} → ${thenCount} elemen).\n`
          : '• Diagram dikosongkan, seperti sebelum pesan ini.\n'
        : '• Diagram tidak berubah.\n') +
      (dirtyRef.current ? '• Edit manual di kanvas yang belum disimpan ikut hilang.\n' : '') +
      `\nTindakan ini tidak bisa dibatalkan.`;
    if (!window.confirm(message)) return;

    setMessages(all.slice(0, index));
    setRestoredDraft({ text: target.content, nonce: Date.now() });
    setSelectedElementId(null);
    setSopDocumentText(cp.sop);
    setFileName(cp.title);
    let xml: string | null = null;
    if (cp.process) {
      try {
        xml = generateBpmnXml(cp.process, { isSwimlane });
      } catch (err) {
        pushAssistantError(`Diagram versi lama tidak bisa ditampilkan: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    setActiveProcess(xml ? cp.process : null);
    setBpmnXml(xml);
    addLog('undo', `chat dikembalikan ke titik ${target.timestamp}: ${removed} pesan dihapus, diagram ${xml ? `${thenCount} elemen` : 'kosong'}`, 'warn');
    // Store the restored state in the chat's file (the chat itself is saved by the chat autosave).
    setDirty(false);
    if (diagramIdRef.current) {
      // Write the shortened chat too: the chat autosave skips an empty chat (undo to the first message).
      const remaining = toStoredChat(all.slice(0, index));
      lastSavedChatRef.current = JSON.stringify(remaining);
      persistDiagram({
        title: cp.title,
        content: cp.sop,
        xml,
        process: xml ? cp.process : null,
        elementsCount: xml ? thenCount : 0,
        chat: remaining,
      }).catch((err) => {
        console.error('Saving the restored diagram failed:', err);
        setDirty(true);
      });
    }
  };

  /**
   * A change proposed from the document panel ("add this sentence", "remove this assumption"): it goes
   * into the chat as a request with a confirm card, so it gets an undo point and a log like any change.
   */
  const handleProposeChange = (userText: string, instruction: string, sourceText = '') => {
    if (isProcessing || isThinking) return;
    setIsChatOpen(true);
    setChatNotice(null);
    const t = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: `msg_${t}_user`, sender: 'user', content: userText, timestamp: now(), checkpoint: takeCheckpoint() },
      {
        id: `msg_${t + 1}_assistant`,
        sender: 'assistant',
        content: 'Usulan perubahan dari panel Dokumen. Periksa, lalu klik "Terapkan ke diagram".',
        timestamp: now(),
        // Covered by the SOP already: the SOP text is not extended with a "Perubahan" line.
        action: { kind: 'refine', instruction, sourceText },
        actionState: 'pending',
      },
    ]);
    addLog('telusur', 'usulan perubahan dibuat dari panel Dokumen (menunggu konfirmasi)');
  };

  /** Accept an element the AI assumed: record it in the SOP so it is traced from now on. */
  const handleAcceptAssumption = (elementId: string) => {
    if (!activeProcess || isProcessing || isThinking) return;
    const el = activeProcess.elements.find((e) => e.id === elementId);
    if (!el) return;
    const line = acceptedAssumptionLine(el.name || el.id, el.actor);
    const sop = `${sopDocumentText.trimEnd()}\n${line}`;
    setActiveProcess({
      ...activeProcess,
      sopNarrative: sop,
      elements: activeProcess.elements.map((e) => (e.id === elementId ? { ...e, sourceText: line } : e)),
    });
    setSopDocumentText(sop);
    setDirty(true);
    addLog('telusur', `asumsi AI "${el.name || el.id}" diterima dan dicatat di SOP sebagai klarifikasi`, 'ok');
  };

  /** Stop button: abort the running request; a confirmed card becomes clickable again. */
  const handleStop = () => abortRef.current?.abort();
  // Esc stops a running AI request (only while one runs, so Esc keeps its other uses).
  useEffect(() => {
    if (!isProcessing && !isThinking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && abortRef.current) abortRef.current.abort();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isProcessing, isThinking]);
  const stoppedByUser = () => {
    addLog('dihentikan', 'proses dihentikan oleh pengguna; panggilan ke model dibatalkan', 'warn');
    const actionId = runningActionRef.current;
    runningActionRef.current = null;
    setMessages((prev) => [
      ...(actionId ? prev.map((m) => (m.id === actionId ? { ...m, actionState: 'pending' as const } : m)) : prev),
      { id: `msg_${Date.now()}_stopped`, sender: 'assistant', content: 'Proses dihentikan. Tidak ada perubahan pada diagram.', timestamp: now() },
    ]);
  };

  /** The user confirms (or dismisses) an action the assistant proposed. */
  const handleConfirmAction = (messageId: string, confirm: boolean) => {
    if (isProcessing || isThinking) return;
    const msg = messagesRef.current.find((m) => m.id === messageId);
    if (!msg?.action || msg.actionState !== 'pending') return;
    setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, actionState: confirm ? 'done' : 'dismissed' } : m)));
    if (!confirm) return;
    runningActionRef.current = messageId;
    if (msg.action.kind === 'generate') {
      processSopNarrative(msg.action.sop);
    } else if (activeProcess) {
      const { instruction, sourceText } = msg.action;
      refineDiagram(
        sourceText !== undefined ? { instruction, sourceText } : { instruction },
        sourceText !== undefined
          ? 'Diagram diperbarui sesuai naskah SOP'
          : 'Diagram diperbarui sesuai permintaan Anda. Perubahannya dicatat di SOP sebagai baris "Perubahan"'
      );
    } else {
      pushAssistantError('Belum ada diagram untuk diubah. Buat diagram dulu dari naskah SOP.');
    }
  };

  /** "Buat Diagram BPMN" in the document panel: the user already asked explicitly, so build it now. */
  const handleGenerateFromDocs = (text: string) => {
    if (isProcessing || isThinking || !text.trim()) return;
    setChatNotice(null);
    setMessages((prev) => [
      ...prev,
      {
        id: `msg_${Date.now()}_user`,
        sender: 'user',
        content: 'Buat diagram BPMN dari naskah di panel Dokumen.',
        timestamp: now(),
        checkpoint: takeCheckpoint(),
      },
    ]);
    processSopNarrative(text);
  };

  // Load the diagram opened from the dashboard (/tools?id=...). Saved XML wins; otherwise generate from the narrative.
  /**
   * Open a saved diagram with its chat history: from the dashboard (/tools?id=...) or the Riwayat list.
   * Saved XML wins; a file with only a narrative is generated now.
   */
  const openDiagram = async (id: string) => {
    setDiagramId(id);
    try {
      const d = await getDiagram(id);
      const history = fromStoredChat(d.chat);
      lastSavedChatRef.current = JSON.stringify(toStoredChat(history));
      setFileName(d.title);
      autoTitleRef.current = !d.xml; // a conversation without a diagram keeps its automatic title
      setSopDocumentText(d.content || '');
      setSelectedElementId(null);
      setMessages(history);
      setProcessLog([]);
      attachmentTextRef.current = '';
      setDirty(false);
      if (d.xml) {
        setBpmnXml(d.xml);
        setActiveProcess(d.process || null);
        setChatNotice(
          history.length ? null : `File "${d.title}" dibuka. Percakapannya tidak tersimpan karena file ini dibuat sebelum ada riwayat chat.`
        );
      } else {
        setBpmnXml(null);
        setActiveProcess(null);
        setChatNotice(null);
        // A narrative-only file (imported SOP) is generated now; a saved conversation is just reopened.
        if (!history.length && d.content && d.content.trim()) {
          setMessages((prev) => [
            ...prev,
            {
              id: `msg_${Date.now()}_user`,
              sender: 'user',
              content: d.content as string,
              timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            },
          ]);
          processSopNarrative(d.content, d.title);
        }
      }
    } catch (err) {
      // Unknown/foreign id: work unsaved instead of overwriting; first Save creates a new diagram.
      setDiagramId(null);
      pushAssistantError(`Gagal memuat file: ${err instanceof Error ? err.message : 'Terjadi kesalahan.'}`);
    }
  };

  const loadedDiagram = useRef(false);
  useEffect(() => {
    if (loadedDiagram.current) return;
    loadedDiagram.current = true;
    const id = new URLSearchParams(window.location.search).get('id');
    if (id) openDiagram(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Chat history is saved with its diagram: shortly after the conversation changes, write it to the
  // file this chat belongs to (waiting for the file to be created by the first generation if needed).
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  /** Last chat written to the backend, so reopening a file does not rewrite an unchanged chat. */
  const lastSavedChatRef = useRef('');
  /** Text of the files uploaded in this chat: context for questions before a diagram exists. */
  const attachmentTextRef = useRef('');
  const sopDocumentTextRef = useRef(sopDocumentText);
  sopDocumentTextRef.current = sopDocumentText;
  /**
   * Write the chat to its file. A conversation without a diagram yet gets its own file once the
   * assistant has answered, titled after the first question, so it shows up in Riwayat too.
   */
  const flushChat = async () => {
    if (creatingRef.current) await creatingRef.current.catch(() => undefined);
    const current = messagesRef.current;
    if (!current.length) return;
    const chat = toStoredChat(current);
    const serialized = JSON.stringify(chat);
    if (serialized === lastSavedChatRef.current) return;
    try {
      if (diagramIdRef.current) {
        await updateDiagram(diagramIdRef.current, { chat });
      } else {
        const answered = current.some((m) => m.sender === 'assistant' && m.status !== 'error');
        const firstUser = current.find((m) => m.sender === 'user');
        const firstQuestion = firstUser?.content.trim() || firstUser?.attachments?.[0]?.name;
        if (!answered || !firstQuestion) return;
        const title = chatTitle(firstQuestion);
        await persistDiagram({ title, content: sopDocumentTextRef.current || null, chat });
        if (autoTitleRef.current) setFileName(title);
      }
      lastSavedChatRef.current = serialized;
    } catch (err) {
      console.error('Saving chat history failed:', err);
    }
  };
  useEffect(() => {
    if (messages.length === 0) return;
    const timer = setTimeout(() => {
      flushChat();
    }, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  // Save button: take XML from the modeler so manual canvas edits are kept.
  const handleSave = async (): Promise<boolean> => {
    try {
      let xml = bpmnXml;
      // Only trust the modeler when it actually shows a diagram; an empty canvas must not overwrite saved XML.
      const modeler = modelerRef.current;
      if (modeler && bpmnXml && modeler.get('elementRegistry').getAll().length > 1) {
        xml = (await modeler.saveXML({ format: true })).xml;
      }
      // Keep the stored process data in step with the saved XML (the XML keeps any unsupported elements).
      const process = syncProcessFromCanvas({ quiet: true });
      await persistDiagram({
        title: fileName,
        content: sopDocumentText,
        xml,
        process,
        elementsCount: process?.elements.length ?? 0,
        chat: toStoredChat(messagesRef.current),
      });
      lastSavedChatRef.current = JSON.stringify(toStoredChat(messagesRef.current));
      setDirty(false);
      addLog('simpan', `perubahan "${fileName}" disimpan`, 'ok');
      return true;
    } catch (err) {
      console.error('Save failed:', err);
      return false;
    }
  };

  /**
   * Before leaving the current chat (new chat or another chat from Riwayat): write a pending chat,
   * and save the diagram only when it has unsaved changes. `stored` tells whether the chat has a file.
   */
  const saveBeforeLeaving = async (): Promise<{ ok: boolean; stored: boolean }> => {
    setIsStartingNewChat(true);
    await flushChat();
    let saved = true;
    if (bpmnXml && dirtyRef.current) saved = await handleSave();
    setIsStartingNewChat(false);
    if (
      !saved &&
      !window.confirm('Perubahan diagram gagal disimpan. Tetap tinggalkan chat ini? Perubahan yang belum tersimpan akan hilang.')
    ) {
      return { ok: false, stored: false };
    }
    return { ok: true, stored: Boolean(diagramIdRef.current) };
  };

  /**
   * New chat = new file. Save the current diagram first, then detach from its id so the next
   * generation creates a new file instead of auto-saving over the previous one.
   */
  const handleNewChat = async () => {
    if (isProcessing || isThinking || isStartingNewChat) return;
    const previousTitle = fileName;
    const { ok, stored } = await saveBeforeLeaving();
    if (!ok) return;
    setDiagramId(null);
    setDirty(false);
    lastSavedChatRef.current = '';
    setActiveProcess(null);
    setBpmnXml(null);
    setSopDocumentText('');
    setSelectedElementId(null);
    setFileName('Untitled File');
    autoTitleRef.current = true;
    attachmentTextRef.current = '';
    setProcessLog([]);
    setMessages([]);
    setChatNotice(
      stored
        ? `"${previousTitle}" sudah disimpan dan bisa dibuka lagi dari Riwayat${hasFileDashboard ? ' atau Dashboard' : ''}. Chat ini akan membuat file baru.`
        : null
    );
  };

  /** Open another chat from the Riwayat list. */
  const handleOpenChat = async (id: string) => {
    if (isProcessing || isThinking || isStartingNewChat || id === diagramIdRef.current) return;
    const { ok } = await saveBeforeLeaving();
    if (!ok) return;
    await openDiagram(id);
  };

  // Toggle Swimlane mode (Pasca-MVP)
  const handleToggleSwimlane = () => {
    const nextState = !isSwimlane;
    if (bpmnXml) {
      setDirty(true);
      const process = syncProcessFromCanvas();
      if (!process) return;
      setBpmnXml(generateBpmnXml(process, { isSwimlane: nextState }));
    }
    setIsSwimlane(nextState);
  };

  // Export .bpmn XML file (syncs from active canvas modeler if modified)
  const handleExportBpmn = async () => {
    let xmlToExport = bpmnXml;
    const modeler = modelerRef.current;
    if (modeler && bpmnXml && modeler.get('elementRegistry').getAll().length > 1) {
      try {
        const res = await modeler.saveXML({ format: true });
        if (res?.xml) {
          xmlToExport = res.xml;
        }
      } catch (err) {
        console.warn('Could not save latest XML from canvas, fallback to state:', err);
      }
    }
    if (!xmlToExport) return;
    const blob = new Blob([xmlToExport], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeTitle = fileName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    link.download = `${safeTitle || 'flowles'}.bpmn`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Export SVG image
  const handleExportSvg = async () => {
    if (!modelerRef.current) return;
    try {
      const { svg } = await modelerRef.current.saveSVG();
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const safeTitle = fileName.toLowerCase().replace(/[^a-z0-9]/g, '_');
      link.download = `${safeTitle || 'flowles'}.svg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Failed to export SVG:', e);
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-white dark:bg-neutral-950 transition-colors">
      {/* 1. Header Toolbar */}
      <HeaderToolbar
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        fileName={fileName}
        onFileNameChange={editTitle}
        onExportBpmn={handleExportBpmn}
        onExportSvg={handleExportSvg}
        onOpenSopDocument={openWithSyncedProcess(setIsSopDocumentOpen)}
        onToggleChat={() => setIsChatOpen(!isChatOpen)}
        isChatOpen={isChatOpen}
        hasDiagram={Boolean(bpmnXml)}
        onOpenSimulationModal={openWithSyncedProcess(setIsSimulationModalOpen)}
        onOpenValidationModal={openWithSyncedProcess(setIsValidationModalOpen)}
        isSwimlane={isSwimlane}
        onToggleSwimlane={handleToggleSwimlane}
        onSave={handleSave}
        saveState={!bpmnXml ? 'none' : isDirty ? 'dirty' : 'saved'}
      />

      {/* 2. Main Workspace Split View */}
      {/* 2. Main Workspace View */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Mode A: Document Mode */}
        {viewMode === 'document' && (
          <div className="flex-1 h-full min-w-0 overflow-hidden">
            <DocsPanel
              currentText={sopDocumentText}
              onUpdateText={editSopText}
              onGenerateBpmn={(text) => {
                setViewMode('both');
                handleGenerateFromDocs(text);
              }}
              title={fileName}
              onTitleChange={editTitle}
              process={activeProcess}
              selectedElementId={selectedElementId}
              onSelectElement={selectElementOnCanvas}
              onProposeChange={handleProposeChange}
              onAcceptAssumption={handleAcceptAssumption}
              busy={isProcessing || isThinking}
            />
          </div>
        )}

        {/* Mode B: Canvas Mode */}
        {viewMode === 'canvas' && (
          <main className="flex-1 h-full min-w-0 relative overflow-hidden">
            <BpmnCanvas
              xml={bpmnXml}
              onViewerReady={attachModeler}
              onTriggerAi={() => setIsChatOpen((prev) => !prev)}
              isProcessing={isProcessing}
              activeProcessElements={activeProcess?.elements || []}
              onElementUpdated={handleElementUpdated}
              onImportError={handleImportError}
              onSelectionChange={setSelectedElementId}
              revealKey={revealKey}
            />
          </main>
        )}

        {/* Mode C: Both Mode (Document + Canvas) */}
        {viewMode === 'both' && (
          <>
            {/* Left: Document Panel (Resizable) */}
            <div
              className="h-full flex-shrink-0 hidden md:block md:max-w-[calc((100%_-_300px)*0.45)]"
              style={{ width: `${docsWidth}px` }}
            >
              <DocsPanel
                currentText={sopDocumentText}
                onUpdateText={editSopText}
                onGenerateBpmn={handleGenerateFromDocs}
                title={fileName}
                onTitleChange={editTitle}
                process={activeProcess}
                selectedElementId={selectedElementId}
                onSelectElement={selectElementOnCanvas}
                onProposeChange={handleProposeChange}
                onAcceptAssumption={handleAcceptAssumption}
                busy={isProcessing || isThinking}
              />
            </div>

            {/* Resizer Handle: Docs <-> Canvas */}
            <div
              className={`panel-resizer hidden md:block ${isDraggingDocs ? 'active' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault();
                setIsDraggingDocs(true);
              }}
              title="Tarik untuk mengubah lebar panel dokumen"
            />

            {/* Middle: Canvas Viewport */}
            <main className="flex-1 h-full min-w-0 relative overflow-hidden">
              <BpmnCanvas
                xml={bpmnXml}
                onViewerReady={attachModeler}
                onTriggerAi={() => setIsChatOpen((prev) => !prev)}
                isProcessing={isProcessing}
                activeProcessElements={activeProcess?.elements || []}
                onElementUpdated={handleElementUpdated}
                onImportError={handleImportError}
                onSelectionChange={setSelectedElementId}
                revealKey={revealKey}
              />
            </main>
          </>
        )}

        {/* Resizer Handle for Chat Panel */}
        {isChatOpen && (
          <div
            className={`panel-resizer hidden md:block ${isDraggingChat ? 'active' : ''}`}
            onMouseDown={(e) => {
              e.preventDefault();
              setIsDraggingChat(true);
            }}
            title="Tarik untuk mengubah lebar panel AI Chat"
          />
        )}

        {/* Right: AI Chat Panel */}
        {isChatOpen && (
          <div
            className={`h-full flex-shrink-0 w-full sm:w-[380px] max-w-full ${
              viewMode === 'both' ? 'md:max-w-[calc((100%_-_300px)*0.55)]' : 'md:max-w-[calc(100%_-_300px)]'
            }`}
            style={{ width: `${chatWidth}px` }}
          >
            <ChatPanel
              messages={messages}
              onSendMessage={handleSendMessage}
              onNewChat={handleNewChat}
              isStartingNewChat={isStartingNewChat}
              notice={chatNotice}
              onOpenChat={handleOpenChat}
              currentChatId={currentChatId}
              isProcessing={isProcessing || isThinking}
              processingLabel={isThinking ? 'Asisten sedang mengetik...' : undefined}
              onConfirmAction={handleConfirmAction}
              onStop={handleStop}
              onUndoTo={handleUndoTo}
              restoredDraft={restoredDraft}
              activeProcess={activeProcess}
              onAnswerClarification={handleAnswerClarification}
            />
          </div>
        )}
      </div>

      {/* Process log, like the terminal panel of an IDE (can be turned off in workspace settings) */}
      {workspace.showLog && (
        <ProcessLogPanel
          events={processLog}
          open={isLogOpen}
          running={isProcessing || isThinking}
          onToggle={() => setIsLogOpen((v) => !v)}
          onClear={() => setProcessLog([])}
        />
      )}

      {/* 3. Pasca-MVP Modals */}

      <OrgTypeModal />

      <SopDocumentModal
        isOpen={isSopDocumentOpen}
        onClose={() => setIsSopDocumentOpen(false)}
        process={activeProcess}
        narrative={sopDocumentText}
        defaultTemplate={orgType === 'perusahaan' ? 'global' : 'permenpan'}
        getDiagramSvg={async () => {
          try {
            const res = await modelerRef.current?.saveSVG();
            return res?.svg;
          } catch {
            return undefined;
          }
        }}
      />

      <SimulationModal
        isOpen={isSimulationModalOpen}
        onClose={() => setIsSimulationModalOpen(false)}
        processData={activeProcess}
        bpmnXml={bpmnXml}
      />

      <ValidationModal
        isOpen={isValidationModalOpen}
        onClose={() => setIsValidationModalOpen(false)}
        processData={activeProcess}
        onApplyRepairedProcess={(repaired) => {
          setActiveProcess(repaired);
          setBpmnXml(generateBpmnXml(repaired, { isSwimlane }));
        }}
      />
    </div>
  );
}
