'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { animateReveal } from '@/lib/bpmn/reveal';
import { fitViewbox } from '@/lib/bpmn/fit';
import { BpmnPalette } from './BpmnPalette';
import { PropertyInspector } from './PropertyInspector';
import { ProcessElement } from '@/lib/types/process';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  ChevronDown,
  Settings,
  X,
  Sparkles,
  Workflow,
  ArrowRight,
} from 'lucide-react';

interface BpmnCanvasProps {
  xml: string | null;
  onViewerReady?: (modeler: any) => void;
  onTriggerAi?: () => void;
  isProcessing?: boolean;
  activeProcessElements?: ProcessElement[];
  /** Fired after the Property Inspector changes an element (name is already on the canvas). */
  onElementUpdated?: (element: ProcessElement) => void;
  /** Fired when an XML cannot be rendered, so the page can tell the user. */
  onImportError?: (message: string) => void;
  /** Fired when the selected element changes (null when nothing is selected). */
  onSelectionChange?: (elementId: string | null) => void;
  /** Changing this number plays the drawing animation on the next imported diagram. */
  revealKey?: number;
}

type ShapeType = 'startEvent' | 'userTask' | 'exclusiveGateway' | 'endEvent';

// Valid empty BPMN 2.0 XML with process container
const EMPTY_BPMN_DIAGRAM = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                  xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
                  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
                  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
                  targetNamespace="http://bpmn.io/schema/bpmn"
                  id="Definitions_1">
  <bpmn:process id="Process_1" isExecutable="false">
  </bpmn:process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Process_1">
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;

export const BpmnCanvas: React.FC<BpmnCanvasProps> = ({
  xml,
  onViewerReady,
  onTriggerAi,
  isProcessing = false,
  activeProcessElements = [],
  onElementUpdated,
  onImportError,
  onSelectionChange,
  revealKey,
}) => {
  // Latest props for listeners registered once at modeler init.
  const callbacksRef = useRef({ onImportError, activeProcessElements, onSelectionChange });
  callbacksRef.current = { onImportError, activeProcessElements, onSelectionChange };
  const containerRef = useRef<HTMLDivElement>(null);
  const modelerRef = useRef<any>(null);
  // True until the user zooms or pans; then panel resizes no longer refit the diagram.
  const autoFitRef = useRef(true);
  const fittingUntilRef = useRef(0);

  // Canvas zoom & viewbox state
  const [zoomLevel, setZoomLevel] = useState<number>(57);
  const [isZoomMenuOpen, setIsZoomMenuOpen] = useState(false);
  const [canvasViewbox, setCanvasViewbox] = useState<{ x: number; y: number; scale: number }>({
    x: 0,
    y: 0,
    scale: 0.57,
  });

  // Latest xml prop for the async init: xml may arrive before bpmn-js finishes loading.
  const latestXmlRef = useRef(xml);
  latestXmlRef.current = xml;

  // Active Tool state: only selection and modeling tools (grab/hand tool removed)
  const [activeTool, setActiveTool] = useState<'space' | 'connect' | 'pointer'>('pointer');
  const activeToolRef = useRef<'space' | 'connect' | 'pointer'>('pointer');

  // Keep activeToolRef in sync
  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

  // Right-click drag pan state
  const [isRightPanning, setIsRightPanning] = useState(false);
  const rightPanStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Selection & Property Inspector state
  const [selectedElement, setSelectedElement] = useState<any>(null);
  const [selectedProcessElement, setSelectedProcessElement] = useState<ProcessElement | null>(null);
  const [isPropertyInspectorOpen, setIsPropertyInspectorOpen] = useState<boolean>(false);

  // Pending shape placement (crosshair placement mode)
  const [pendingPlacement, setPendingPlacement] = useState<ShapeType | null>(null);

  // The empty-canvas hint hides once the user draws something by hand.
  const [drewByHand, setDrewByHand] = useState(false);

  // Thorough helper to deactivate hand tool & restore selection
  const deactivateHandTool = useCallback((modeler: any) => {
    if (!modeler) return;
    try {
      const dragging = modeler.get('dragging');
      const toolManager = modeler.get('toolManager');

      if (dragging) {
        const ctx = dragging.context?.();
        if (ctx && ctx.data?.context) {
          ctx.data.context.reactivate = false;
        }
        if (dragging.isActive?.()) {
          dragging.cancel();
        }
      }

      if (toolManager) {
        toolManager.setActive(null);
      }
    } catch (e) {
      // safe cleanup
    }
  }, []);

  // Initialize bpmn-js Modeler dynamically
  useEffect(() => {
    let modeler: any = null;
    let isMounted = true;

    const initModeler = async () => {
      if (!containerRef.current) return;

      try {
        containerRef.current.innerHTML = '';

        // @ts-ignore
        const BpmnModeler = (await import('bpmn-js/dist/bpmn-modeler.production.min.js')).default;

        if (!isMounted || !containerRef.current) return;

        modeler = new BpmnModeler({
          container: containerRef.current,
          keyboard: {
            bindTo: document,
          },
        });

        modelerRef.current = modeler;
        onViewerReady?.(modeler);


        modeler.on('commandStack.changed', (e: any) => {
          if (e?.trigger !== 'clear') setDrewByHand(true);
        });

        // Viewbox change listener (tracks zoom and pan movements)
        modeler.on('canvas.viewbox.changed', (event: any) => {
          // A change we did not make ourselves is the user zooming or panning: stop refitting.
          if (Date.now() > fittingUntilRef.current) autoFitRef.current = false;
          if (event?.viewbox) {
            const scale = event.viewbox.scale || 1;
            setZoomLevel(Math.round(scale * 100));
            setCanvasViewbox({
              x: event.viewbox.x || 0,
              y: event.viewbox.y || 0,
              scale: scale,
            });
          }
        });

        // Intercept element.mousedown at priority 1200:
        // When left-clicking (button 0) on canvas background (root element) in pointer/select mode:
        // - Single click (dist <= 8px): IMMEDIATELY deselects all elements (reset selection) (#1)!
        // - Click and drag (dist > 8px): activates lasso multi-selection box!
        modeler.on('element.mousedown', 1200, (event: any) => {
          const originalEvent = event.originalEvent;
          if (!originalEvent) return;

          if (originalEvent.button === 0 && activeToolRef.current === 'pointer') {
            const canvas = modeler.get('canvas');
            const root = canvas.getRootElement();

            if (event.element === root) {
              const startX = originalEvent.clientX;
              const startY = originalEvent.clientY;
              let hasTriggeredLasso = false;

              const handleMouseMove = (moveEvent: MouseEvent) => {
                if (hasTriggeredLasso) return;
                const dist = Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY);
                if (dist > 8) {
                  // User is intentionally dragging on empty canvas -> ACTIVATE LASSO SELECTION!
                  hasTriggeredLasso = true;
                  cleanupListeners();
                  const lassoTool = modeler.get('lassoTool');
                  if (lassoTool) {
                    lassoTool.activateLasso(moveEvent, true);
                  }
                }
              };

              const handleMouseUp = (upEvent: MouseEvent) => {
                cleanupListeners();
                const dist = Math.hypot(upEvent.clientX - startX, upEvent.clientY - startY);

                if (!hasTriggeredLasso || dist <= 8) {
                  // User clicked on empty canvas without dragging -> ALWAYS DESELECT ALL ELEMENTS (#1)!
                  try {
                    const dragging = modeler.get('dragging');
                    if (dragging?.isActive?.()) {
                      dragging.cancel();
                    }
                    const selection = modeler.get('selection');
                    if (selection) {
                      selection.select(null);
                    }
                    setSelectedElement(null);
                    setSelectedProcessElement(null);
                    setIsPropertyInspectorOpen(false);
                  } catch (e) {
                    // safe
                  }
                }
              };

              const cleanupListeners = () => {
                window.removeEventListener('mousemove', handleMouseMove, true);
                window.removeEventListener('mouseup', handleMouseUp, true);
              };

              window.addEventListener('mousemove', handleMouseMove, true);
              window.addEventListener('mouseup', handleMouseUp, true);

              // Return false so MoveCanvas (priority 500) will NOT drag the POV!
              return false;
            }
          }
        });

        // Selection listener
        modeler.on('selection.changed', (event: any) => {
          const newSelection = event.newSelection?.[0] || null;
          setSelectedElement(newSelection);
          callbacksRef.current.onSelectionChange?.(newSelection ? newSelection.id : null);
          if (newSelection) {
            const found = callbacksRef.current.activeProcessElements.find((e) => e.id === newSelection.id) || {
              id: newSelection.id,
              type: newSelection.type?.replace('bpmn:', '') || 'userTask',
              name: newSelection.businessObject?.name || newSelection.id,
              actor: 'Pelaksana Proses',
            };
            setSelectedProcessElement(found as ProcessElement);
          } else {
            setSelectedProcessElement(null);
            setIsPropertyInspectorOpen(false);
          }
        });

        // Import diagram: if xml is provided, import it; otherwise initialize empty process
        if (latestXmlRef.current) {
          await importDiagram(modeler, latestXmlRef.current);
        } else {
          await modeler.importXML(EMPTY_BPMN_DIAGRAM);
          try {
            const canvas = modeler.get('canvas');
            canvas.zoom(0.57);
          } catch (e) {
            // ignore
          }
        }
      } catch (err: any) {
        // graceful handle
      }
    };

    initModeler();

    return () => {
      isMounted = false;
      if (modelerRef.current) {
        try {
          modelerRef.current.destroy();
        } catch (e) {
          // ignore
        }
        modelerRef.current = null;
      }
    };
  }, []);

  // Fit the diagram in the free area of the canvas (not under the palette or zoom controls). While the
  // user has not zoomed or panned since, the diagram is fitted again when the panel size changes.
  const fitDiagram = useCallback((modeler: any) => {
    const canvas = modeler?.get('canvas');
    if (!canvas) return;
    canvas.resized();
    const current = canvas.viewbox();
    const box = fitViewbox(current.inner, current.outer);
    if (!box) return;
    fittingUntilRef.current = Date.now() + 500;
    canvas.viewbox(box);
    autoFitRef.current = true;
    const scale = canvas.zoom();
    setZoomLevel(Math.round(scale * 100));
    setCanvasViewbox({ x: box.x, y: box.y, scale });
  }, []);

  const importDiagram = useCallback(async (modeler: any, diagramXml: string) => {
    if (!modeler || !diagramXml) return;
    try {
      await modeler.importXML(diagramXml);
    } catch (err: any) {
      callbacksRef.current.onImportError?.(err?.message || 'XML BPMN tidak valid.');
      return;
    }
    // Fitting can fail while the container has no size yet (hidden panel); the diagram is still loaded
    // and is fitted once the panel gets a size.
    try {
      fitDiagram(modeler);
    } catch {
      // keep the current zoom
    }
  }, [fitDiagram]);

  // Refit when the canvas panel changes size (log opened, Docs/Split/Canvas, window resize).
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const modeler = modelerRef.current;
        if (!modeler) return;
        try {
          if (autoFitRef.current) fitDiagram(modeler);
          else modeler.get('canvas').resized();
        } catch {
          // safe
        }
      });
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [fitDiagram]);

  // Drawing animation: played once per new revealKey, after the diagram is imported.
  const revealKeyRef = useRef(revealKey);
  revealKeyRef.current = revealKey;
  const lastRevealRef = useRef(revealKey);
  const cancelRevealRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    const modeler = modelerRef.current;
    if (!modeler) return;
    if (xml) {
      cancelRevealRef.current?.();
      cancelRevealRef.current = null;
      importDiagram(modeler, xml).then(() => {
        if (revealKeyRef.current && revealKeyRef.current !== lastRevealRef.current) {
          lastRevealRef.current = revealKeyRef.current;
          try {
            cancelRevealRef.current = animateReveal(modeler);
          } catch {
            // animation is decoration only
          }
        }
      });
    } else {
      // Diagram removed (new chat): clear the canvas instead of leaving the previous diagram behind.
      modeler.importXML(EMPTY_BPMN_DIAGRAM).catch(() => undefined);
      setDrewByHand(false);
    }
  }, [xml, importDiagram]);

  // Handle escape key to cancel pending placement
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && pendingPlacement) {
        setPendingPlacement(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingPlacement]);

  // Global listeners for Right-Click Drag Panning
  useEffect(() => {
    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!isRightPanning || !modelerRef.current) return;
      const dx = e.clientX - rightPanStartRef.current.x;
      const dy = e.clientY - rightPanStartRef.current.y;
      rightPanStartRef.current = { x: e.clientX, y: e.clientY };

      try {
        const canvas = modelerRef.current.get('canvas');
        canvas.scroll({ dx, dy });
      } catch (err) {
        // safe
      }
    };

    const handleWindowMouseUp = (e: MouseEvent) => {
      if (e.button === 2 || isRightPanning) {
        setIsRightPanning(false);
      }
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [isRightPanning]);

  // Handle right-click mousedown on canvas container for smooth panning
  const handleContainerMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button === 2) {
      // Right-click drag panning
      e.preventDefault();
      setIsRightPanning(true);
      rightPanStartRef.current = { x: e.clientX, y: e.clientY };
    }
  };

  // Click on canvas container to place pending element or deselect
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!modelerRef.current || !containerRef.current) return;

    if (pendingPlacement) {
      try {
        const elementFactory = modelerRef.current.get('elementFactory');
        const modeling = modelerRef.current.get('modeling');
        const canvas = modelerRef.current.get('canvas');
        const root = canvas.getRootElement();
        const viewbox = canvas.viewbox();

        const rect = containerRef.current.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;

        // Convert screen pixels to canvas coordinates
        const targetX = viewbox.x + clickX / viewbox.scale;
        const targetY = viewbox.y + clickY / viewbox.scale;

        const typeMap: Record<ShapeType, string> = {
          startEvent: 'bpmn:StartEvent',
          userTask: 'bpmn:UserTask',
          exclusiveGateway: 'bpmn:ExclusiveGateway',
          endEvent: 'bpmn:EndEvent',
        };

        const shape = elementFactory.createShape({
          type: typeMap[pendingPlacement] || 'bpmn:UserTask',
        });

        modeling.createShape(shape, { x: targetX, y: targetY }, root);
      } catch (err) {
        // safe
      } finally {
        setPendingPlacement(null);
      }
    } else {
      // If clicking directly on empty canvas background, deselect all elements (#1)
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'svg' ||
        target.classList.contains('viewport') ||
        target.classList.contains('bjs-container') ||
        target.classList.contains('djs-parent')
      ) {
        try {
          const selection = modelerRef.current.get('selection');
          if (selection) {
            selection.select(null);
          }
          setSelectedElement(null);
          setSelectedProcessElement(null);
          setIsPropertyInspectorOpen(false);
        } catch (err) {
          // safe
        }
      }
    }
  };

  // Toolbar action: Initiate element placement mode
  const handleStartPlacement = (type: ShapeType) => {
    setPendingPlacement(type);
  };

  // Toolbar action: Delete selected element
  const handleDeleteSelected = () => {
    if (!modelerRef.current || !selectedElement) return;
    try {
      const modeling = modelerRef.current.get('modeling');
      modeling.removeElements([selectedElement]);
      setSelectedElement(null);
      setSelectedProcessElement(null);
      setIsPropertyInspectorOpen(false);
    } catch (e) {
      // safe
    }
  };

  // Toolbar action: Activate tools (space vs connect vs pointer)
  const handleActivateTool = (toolName: 'space' | 'connect' | 'pointer') => {
    setActiveTool(toolName);
    activeToolRef.current = toolName;
    if (!modelerRef.current) return;
    try {
      deactivateHandTool(modelerRef.current);
      if (toolName === 'space') {
        modelerRef.current.get('spaceTool')?.activateSpace();
      } else if (toolName === 'connect') {
        modelerRef.current.get('globalConnect')?.start();
      } else {
        // Pointer / Selecting mode:
        // Cancel any lingering dragging states so clicking and holding on canvas immediately triggers lasso
        const dragging = modelerRef.current.get('dragging');
        if (dragging?.isActive?.()) {
          dragging.cancel();
        }
      }
    } catch (e) {
      // safe
    }
  };

  // Toolbar action: Undo & Redo
  const handleUndo = () => {
    try {
      modelerRef.current?.get('commandStack')?.undo();
    } catch (e) {
      // safe
    }
  };

  const handleRedo = () => {
    try {
      modelerRef.current?.get('commandStack')?.redo();
    } catch (e) {
      // safe
    }
  };

  // Zoom handlers
  const handleZoom = (step: number) => {
    if (!modelerRef.current) return;
    try {
      const canvas = modelerRef.current.get('canvas');
      const currentScale = canvas.zoom();
      const newScale = Math.max(0.2, Math.min(4.0, currentScale + step));
      autoFitRef.current = false;
      canvas.zoom(newScale);
      setZoomLevel(Math.round(newScale * 100));
    } catch (e) {
      // safe
    }
  };

  const handleZoomReset = () => {
    if (!modelerRef.current) return;
    try {
      fitDiagram(modelerRef.current);
    } catch (e) {
      // safe
    }
  };

  const handleZoomSet = (percent: number) => {
    if (!modelerRef.current) return;
    try {
      const canvas = modelerRef.current.get('canvas');
      autoFitRef.current = false;
      canvas.zoom(percent / 100);
      setZoomLevel(percent);
      setIsZoomMenuOpen(false);
    } catch (e) {
      // safe
    }
  };

  const shapeLabelMap: Record<ShapeType, string> = {
    startEvent: 'Start Event (Lingkaran)',
    userTask: 'User Task (Aktivitas)',
    exclusiveGateway: 'Exclusive Gateway (XOR)',
    endEvent: 'End Event (Titik Akhir)',
  };

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className={`relative w-full h-full bg-[#fafbfc] dark:bg-neutral-950 overflow-hidden flex flex-col select-none transition-colors ${
        isPropertyInspectorOpen ? 'property-inspector-open' : ''
      }`}
    >
      {/* 1. Left Canvas Vertical Toolbar */}
      <BpmnPalette
        onAddElement={handleStartPlacement}
        onDeleteSelected={handleDeleteSelected}
        onActivateTool={handleActivateTool}
        currentActiveTool={activeTool}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onTriggerAi={onTriggerAi}
        isAiLoading={isProcessing}
      />

      {/* 2. Placement Mode Banner Indicator (Crosshair Mode) */}
      {pendingPlacement && (
        <div className="absolute top-4 left-20 z-30 flex items-center bg-blue-600 text-white rounded-xl shadow-lg px-3.5 py-1.5 space-x-2 animate-in fade-in slide-in-from-top-2 text-xs">
          <span>Klik di kanvas untuk menempatkan: <strong>{shapeLabelMap[pendingPlacement]}</strong></span>
          <button
            onClick={() => setPendingPlacement(null)}
            className="p-0.5 hover:bg-blue-700 rounded transition-colors ml-1"
            title="Batal (Esc)"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* 3. Selected Element Badge & Setting Button */}
      {selectedElement && !pendingPlacement && (
        <div className="absolute top-4 left-20 z-20 flex items-center bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-sm px-3 py-1.5 space-x-2 animate-in fade-in slide-in-from-top-2 text-xs">
          <span className="text-[11px] text-neutral-400">Elemen:</span>
          <span className="font-bold text-neutral-800 dark:text-neutral-200 max-w-[160px] truncate">
            {selectedProcessElement?.name || selectedElement.id}
          </span>
          <button
            onClick={() => setIsPropertyInspectorOpen(!isPropertyInspectorOpen)}
            className={`flex items-center space-x-1 px-2.5 py-0.5 rounded-lg text-xs font-semibold transition-colors ${
              isPropertyInspectorOpen
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60'
            }`}
            title="Buka Panel Konfigurasi Properti Elemen"
          >
            <Settings size={13} />
            <span>Konfigurasi</span>
          </button>
        </div>
      )}

      {/* 4. Zoom level dropdown (Top Right: 57% ▾) */}
      <div className="absolute top-4 right-6 z-20 flex items-center bg-white/95 dark:bg-neutral-900/95 backdrop-blur-sm border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-sm px-2.5 py-1.5 space-x-1.5 text-xs text-neutral-600 dark:text-neutral-300">
        <button
          onClick={() => handleZoom(-0.15)}
          className="p-1 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          title="Zoom Out"
        >
          <ZoomOut size={14} />
        </button>

        <div className="relative">
          <button
            onClick={() => setIsZoomMenuOpen(!isZoomMenuOpen)}
            className="flex items-center space-x-1 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:text-blue-600 dark:hover:text-blue-400 px-1 py-0.5 rounded transition-colors"
          >
            <span>{zoomLevel}%</span>
            <ChevronDown size={12} className="opacity-70" />
          </button>

          {isZoomMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsZoomMenuOpen(false)} />
              <div
                className="absolute right-0 top-full mt-2 w-28 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-xl py-1 z-50 text-xs font-medium text-neutral-700 dark:text-neutral-200 animate-in fade-in zoom-in-95"
              >
                {[25, 50, 57, 75, 100, 125, 150].map((val) => (
                  <button
                    key={val}
                    onClick={() => {
                      setIsZoomMenuOpen(false);
                      handleZoomSet(val);
                    }}
                    className={`w-full text-left px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-blue-600 dark:hover:text-blue-400 ${
                      zoomLevel === val ? 'text-blue-600 dark:text-blue-400 font-bold bg-neutral-50 dark:bg-neutral-800/60' : ''
                    }`}
                  >
                    {val}%
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <button
          onClick={() => handleZoom(0.15)}
          className="p-1 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          title="Zoom In"
        >
          <ZoomIn size={14} />
        </button>

        <div className="w-[1px] h-4 bg-neutral-200 dark:bg-neutral-800 mx-0.5" />

        <button
          onClick={handleZoomReset}
          className="p-1 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          title="Reset Zoom / Fit to Screen"
        >
          <Maximize2 size={13} />
        </button>
      </div>

      {/* Empty state: where to start (does not block drawing on the canvas) */}
      {!xml && !pendingPlacement && !drewByHand && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center pl-20 pr-6">
          <div className="max-w-xs text-center">
            <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">Diagram akan muncul di sini</p>
            <p className="mt-1 text-xs leading-relaxed text-neutral-400 dark:text-neutral-500">
              Ceritakan proses atau tempel naskah SOP di chat, unggah PDF, atau tulis di panel Docs. Anda juga bisa menggambar langsung dengan alat di kiri.
            </p>
          </div>
        </div>
      )}

      {/* 5. Canvas container DOM element:
             - Full, uncluttered visual diagram generation space
             - Normal default cursor (never grab during select mode)
             - Left-click drag triggers lasso multi-selection box immediately
             - Right-click drag pans the canvas (cursor changes to grabbing)
             - 2-finger scroll on Mac trackpad pans & pinches to zoom
      */}
      <div
        ref={containerRef}
        onMouseDown={handleContainerMouseDown}
        onClick={handleCanvasClick}
        className={`w-full h-full flex-1 ${
          pendingPlacement
            ? 'cursor-crosshair'
            : isRightPanning
            ? 'cursor-grabbing'
            : activeTool === 'connect'
            ? 'cursor-crosshair'
            : 'cursor-default'
        }`}
      />

      {/* 6. Property Inspector: Rendered at the very end of DOM with z-[99999] so it is ALWAYS on top (#3) */}
      {isPropertyInspectorOpen && selectedProcessElement && (
        <PropertyInspector
          element={selectedProcessElement}
          onClose={() => setIsPropertyInspectorOpen(false)}
          onUpdateElement={(updated) => {
            setSelectedProcessElement(updated);
            if (modelerRef.current && selectedElement) {
              const modeling = modelerRef.current.get('modeling');
              modeling.updateProperties(selectedElement, {
                name: updated.name,
              });
            }
            onElementUpdated?.(updated);
          }}
        />
      )}
    </div>
  );
};
