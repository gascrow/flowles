'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { HeaderToolbar } from '@/components/layout/HeaderToolbar';
import { ChatPanel } from '@/components/chat/ChatPanel';
import { DocsPanel } from '@/components/docs/DocsPanel';
import { RawJsonModal } from '@/components/canvas/RawJsonModal';
import { SimulationModal } from '@/components/canvas/SimulationModal';
import { ValidationModal } from '@/components/canvas/ValidationModal';
import { ViewMode, SOPProcessExtraction, ChatMessage } from '@/lib/types/process';
import { SampleSOP, parseSopNarrativeToProcess } from '@/lib/mock/sampleSop';
import { generateBpmnXml } from '@/lib/bpmn/xmlGenerator';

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
  
  // Resizable panel widths
  const [docsWidth, setDocsWidth] = useState<number>(360);
  const [chatWidth, setChatWidth] = useState<number>(380);
  const [isDraggingDocs, setIsDraggingDocs] = useState<boolean>(false);
  const [isDraggingChat, setIsDraggingChat] = useState<boolean>(false);

  // Pasca-MVP Features
  const [isSwimlane, setIsSwimlane] = useState<boolean>(false);
  const [isRawJsonModalOpen, setIsRawJsonModalOpen] = useState<boolean>(false);
  const [isSimulationModalOpen, setIsSimulationModalOpen] = useState<boolean>(false);
  const [isValidationModalOpen, setIsValidationModalOpen] = useState<boolean>(false);

  const modelerRef = useRef<any>(null);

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
      const { processData: extracted, engine } = await parseSopNarrativeToProcess(narrativeText);
      const useSwimlane = swimlaneSetting !== undefined ? swimlaneSetting : isSwimlane;
      const xml = generateBpmnXml(extracted, { isSwimlane: useSwimlane });

      setActiveProcess(extracted);
      setBpmnXml(xml);

      if (customTitle) {
        setFileName(customTitle);
      } else if (extracted.processName && fileName === 'Untitled File') {
        setFileName(extracted.processName);
      }

      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now()}_assistant`,
        sender: 'assistant',
        content: `[${engine}]\nAlur proses "${extracted.processName}" diekstrak secara dinamis menjadi diagram BPMN 2.0 (${extracted.elements.length} entitas, ${extracted.flows.length} alur).${useSwimlane ? ' (Multi-Lane Swimlane Aktif)' : ''}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        processData: extracted,
        status: 'success',
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      console.error('Extraction error:', err);
      const errorMsg: ChatMessage = {
        id: `msg_${Date.now()}_error`,
        sender: 'assistant',
        content: `Gagal mengekstrak proses: ${err.message || 'Format tidak valid'}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: 'error',
      };
      setMessages((prev) => [...prev, errorMsg]);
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
    setMessages((prev) => [...prev, userMsg]);
    processSopNarrative(text);
  };

  // Consume a prompt / imported SOP handed over from the dashboard (one-shot)
  const consumedHandoff = useRef(false);
  useEffect(() => {
    if (consumedHandoff.current) return;
    consumedHandoff.current = true;
    try {
      const text = sessionStorage.getItem('flowles_initial_prompt');
      const title = sessionStorage.getItem('flowles_initial_title') || undefined;
      sessionStorage.removeItem('flowles_initial_prompt');
      sessionStorage.removeItem('flowles_initial_title');
      if (text && text.trim()) {
        setMessages((prev) => [
          ...prev,
          {
            id: `msg_${Date.now()}_user`,
            sender: 'user',
            content: text,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        processSopNarrative(text, title);
      }
    } catch {
      // sessionStorage unavailable
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectPreset = (preset: SampleSOP) => {
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_preset`,
      sender: 'user',
      content: `Muat SOP: ${preset.title}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    processSopNarrative(preset.narrative, preset.title);
  };

  const handleNewChat = () => {
    setMessages([]);
    setActiveProcess(null);
    setBpmnXml(null);
    setSopDocumentText('');
    setFileName('Untitled File');
  };

  // Toggle Swimlane mode (Pasca-MVP)
  const handleToggleSwimlane = () => {
    const nextState = !isSwimlane;
    setIsSwimlane(nextState);
    if (activeProcess) {
      const xml = generateBpmnXml(activeProcess, { isSwimlane: nextState });
      setBpmnXml(xml);
    }
  };

  // Export .bpmn XML file
  const handleExportBpmn = () => {
    if (!bpmnXml) return;
    const blob = new Blob([bpmnXml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeTitle = fileName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    link.download = `${safeTitle || 'sop2flow'}.bpmn`;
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
      link.download = `${safeTitle || 'sop2flow'}.svg`;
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
        onToggleChat={() => setIsChatOpen(!isChatOpen)}
        isChatOpen={isChatOpen}
        hasDiagram={Boolean(bpmnXml)}
        onOpenRawJsonModal={() => setIsRawJsonModalOpen(true)}
        onOpenSimulationModal={() => setIsSimulationModalOpen(true)}
        onOpenValidationModal={() => setIsValidationModalOpen(true)}
        isSwimlane={isSwimlane}
        onToggleSwimlane={handleToggleSwimlane}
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
              onSelectPreset={handleSelectPreset}
              onNewChat={handleNewChat}
              isProcessing={isProcessing}
              activeProcess={activeProcess}
            />
          </div>
        )}
      </div>

      {/* 3. Pasca-MVP Modals */}
      <RawJsonModal
        isOpen={isRawJsonModalOpen}
        onClose={() => setIsRawJsonModalOpen(false)}
        data={activeProcess}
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
          const newXml = generateBpmnXml(repaired, { isSwimlane });
          setBpmnXml(newXml);
        }}
      />
    </div>
  );
}
