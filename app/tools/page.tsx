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
  const [chatNotice, setChatNotice] = useState<string | null>(null);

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

  const modelerRef = useRef<any>(null);
  // Backend diagram being edited (from ?id=); null until the first save of an unsaved session.
  const diagramIdRef = useRef<string | null>(null);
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
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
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
      diagramIdRef.current = created.id;
      window.history.replaceState(null, '', `/tools?id=${encodeURIComponent(created.id)}`);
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
    };

    if (isDraggingDocs || isDraggingChat) {
      document.body.style.cursor = 'col-resize';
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
      const { processData: extracted, engine, selfRepair, quality, reference: usedReference } = await parseSopNarrativeToProcess(narrativeText, orgType, reference?.id);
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

      const nextTitle =
        customTitle || (extracted.processName && fileName === 'Untitled File' ? extracted.processName : fileName);
      setFileName(nextTitle);

      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now()}_assistant`,
        sender: 'assistant',
        content: `[${engine}]\nAlur proses "${extracted.processName}" diekstrak secara dinamis menjadi diagram BPMN 2.0 (${extracted.elements.length} entitas, ${extracted.flows.length} alur).${useSwimlane ? ' (Multi-Lane Swimlane Aktif)' : ''}${qualityLine ? `\n${qualityLine}` : ''}${referenceLine}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        processData: extracted,
        status: 'success',
      };

      setMessages((prev) => [...prev, assistantMsg]);

      // Auto-save every generated diagram (the first one of a chat creates its file), so leaving the
      // page or starting a new chat never loses it.
      persistDiagram({
        title: nextTitle,
        content: narrativeText,
        xml,
        process: extracted,
        elementsCount: extracted.elements.length,
      }).catch((saveErr) => console.error('Auto-save failed:', saveErr));
    } catch (err: any) {
      console.error('Extraction error:', err);
      pushAssistantError(`Gagal mengekstrak proses: ${err.message || 'Format tidak valid'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Apply the user's answer to an AI clarification question: updates the diagram and the SOP text.
  const handleAnswerClarification = async (questionId: string, answer: string) => {
    if (!activeProcess) return;
    const question = activeProcess.clarifications?.find((q) => q.id === questionId);
    const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [
      ...prev,
      { id: `msg_${Date.now()}_user`, sender: 'user', content: `${question?.question || 'Klarifikasi'}\n→ ${answer}`, timestamp: now() },
    ]);
    setIsProcessing(true);
    try {
      const res = await fetch('/api/refine-bpmn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ processData: activeProcess, narrative: sopDocumentText, questionId, answer }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menerapkan jawaban.');
      const updated: SOPProcessExtraction = json.processData;
      const added = updated.elements.length - activeProcess.elements.length;
      setActiveProcess(updated);
      setBpmnXml(generateBpmnXml(updated, { isSwimlane }));
      setSopDocumentText(json.narrative);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_${Date.now()}_assistant`,
          sender: 'assistant',
          content:
            `[${json.engine}]\nDiagram diperbarui sesuai jawaban Anda` +
            (added !== 0 ? ` (${added > 0 ? '+' : ''}${added} elemen)` : '') +
            `. Jawaban juga ditambahkan ke SOP sebagai baris "Klarifikasi".` +
            (json.quality ? `\nSkor kualitas: ${json.quality.score}/100` : '') +
            (json.quality?.coverage ? `, cakupan SOP ${json.quality.coverage.percent}%.` : '.'),
          timestamp: now(),
          processData: updated,
          status: 'success',
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { id: `msg_${Date.now()}_error`, sender: 'assistant', content: err?.message || 'Gagal menerapkan jawaban.', timestamp: now(), status: 'error' },
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSendMessage = (text: string) => {
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_user`,
      sender: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setChatNotice(null);
    setMessages((prev) => [...prev, userMsg]);
    processSopNarrative(text);
  };

  // Load the diagram opened from the dashboard (/tools?id=...). Saved XML wins; otherwise generate from the narrative.
  const loadedDiagram = useRef(false);
  useEffect(() => {
    if (loadedDiagram.current) return;
    loadedDiagram.current = true;
    const id = new URLSearchParams(window.location.search).get('id');
    if (!id) return;
    diagramIdRef.current = id;
    getDiagram(id)
      .then((d) => {
        setFileName(d.title);
        setSopDocumentText(d.content || '');
        if (d.xml) {
          setBpmnXml(d.xml);
          setActiveProcess(d.process || null);
        } else if (d.content && d.content.trim()) {
          setMessages((prev) => [
            ...prev,
            {
              id: `msg_${Date.now()}_user`,
              sender: 'user',
              content: d.content as string,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ]);
          processSopNarrative(d.content, d.title);
        }
      })
      .catch((err) => {
        // Unknown/foreign id: work unsaved instead of overwriting; first Save creates a new diagram.
        diagramIdRef.current = null;
        pushAssistantError(`Gagal memuat file: ${err instanceof Error ? err.message : 'Terjadi kesalahan.'}`);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      });
      return true;
    } catch (err) {
      console.error('Save failed:', err);
      return false;
    }
  };

  /**
   * New chat = new file. Save the current diagram first (with canvas edits), then detach from its id
   * so the next generation creates a new file instead of auto-saving over the previous one.
   */
  const handleNewChat = async () => {
    if (isProcessing || isStartingNewChat) return;
    const previousTitle = fileName;
    let savedPrevious = false;
    if (bpmnXml) {
      setIsStartingNewChat(true);
      savedPrevious = await handleSave();
      setIsStartingNewChat(false);
      if (
        !savedPrevious &&
        !window.confirm('Diagram saat ini gagal disimpan. Tetap mulai chat baru? Diagram yang belum tersimpan akan hilang.')
      ) {
        return;
      }
    }
    diagramIdRef.current = null;
    window.history.replaceState(null, '', '/tools');
    setActiveProcess(null);
    setBpmnXml(null);
    setSopDocumentText('');
    setSelectedElementId(null);
    setFileName('Untitled File');
    setMessages([]);
    setChatNotice(
      savedPrevious ? `Diagram "${previousTitle}" sudah disimpan dan bisa dibuka lagi dari Dashboard. Chat ini akan membuat file baru.` : null
    );
  };

  // Toggle Swimlane mode (Pasca-MVP)
  const handleToggleSwimlane = () => {
    const nextState = !isSwimlane;
    if (bpmnXml) {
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
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-white dark:bg-neutral-950 select-none transition-colors">
      {/* 1. Header Toolbar */}
      <HeaderToolbar
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        fileName={fileName}
        onFileNameChange={setFileName}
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
      />

      {/* 2. Main Workspace Split View */}
      {/* 2. Main Workspace View */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Mode A: Document Mode */}
        {viewMode === 'document' && (
          <div className="flex-1 h-full min-w-0 overflow-hidden">
            <DocsPanel
              currentText={sopDocumentText}
              onUpdateText={setSopDocumentText}
              onGenerateBpmn={(text) => {
                setViewMode('both');
                handleSendMessage(text);
              }}
              title={fileName}
              onTitleChange={setFileName}
              process={activeProcess}
              selectedElementId={selectedElementId}
              onSelectElement={selectElementOnCanvas}
            />
          </div>
        )}

        {/* Mode B: Canvas Mode */}
        {viewMode === 'canvas' && (
          <main className="flex-1 h-full min-w-0 relative overflow-hidden">
            <BpmnCanvas
              xml={bpmnXml}
              onViewerReady={(modeler) => {
                modelerRef.current = modeler;
              }}
              onTriggerAi={() => setIsChatOpen((prev) => !prev)}
              isProcessing={isProcessing}
              activeProcessElements={activeProcess?.elements || []}
              onElementUpdated={handleElementUpdated}
              onImportError={handleImportError}
              onSelectionChange={setSelectedElementId}
            />
          </main>
        )}

        {/* Mode C: Both Mode (Document + Canvas) */}
        {viewMode === 'both' && (
          <>
            {/* Left: Document Panel (Resizable) */}
            <div
              className="h-full flex-shrink-0 hidden md:block"
              style={{ width: `${docsWidth}px` }}
            >
              <DocsPanel
                currentText={sopDocumentText}
                onUpdateText={setSopDocumentText}
                onGenerateBpmn={(text) => {
                  handleSendMessage(text);
                }}
                title={fileName}
                onTitleChange={setFileName}
                process={activeProcess}
                selectedElementId={selectedElementId}
                onSelectElement={selectElementOnCanvas}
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
                onViewerReady={(modeler) => {
                  modelerRef.current = modeler;
                }}
                onTriggerAi={() => setIsChatOpen((prev) => !prev)}
                isProcessing={isProcessing}
                activeProcessElements={activeProcess?.elements || []}
                onElementUpdated={handleElementUpdated}
                onImportError={handleImportError}
                onSelectionChange={setSelectedElementId}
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
            className="h-full flex-shrink-0 w-full sm:w-[380px] max-w-full"
            style={{ width: `${chatWidth}px` }}
          >
            <ChatPanel
              messages={messages}
              onSendMessage={handleSendMessage}
              onNewChat={handleNewChat}
              isStartingNewChat={isStartingNewChat}
              notice={chatNotice}
              isProcessing={isProcessing}
              activeProcess={activeProcess}
              onAnswerClarification={handleAnswerClarification}
            />
          </div>
        )}
      </div>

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
