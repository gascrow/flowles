'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { animateReveal } from '@/lib/bpmn/reveal';
import { fitViewbox } from '@/lib/bpmn/fit';
import { BpmnPalette } from './BpmnPalette';
import { PropertyInspector } from './PropertyInspector';
import { ProcessElement } from '@/lib/types/process';
import {
  Maximize2,
  Settings,
  X,
  Sparkles,
  Workflow,
  ArrowRight,
  Rows3,
  Play,
  ShieldCheck,
  History,
  Rocket,
  Activity,
  Scale,
  FileText,
  Minus,
  Plus,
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
  /** Modeling tools shown next to the zoom controls. */
  tools?: CanvasTools;
  /** Elements and flows changed by the last AI revision, outlined on the canvas. */
  highlight?: { added: string[]; changed: string[]; flows: string[] } | null;
  /** The user hid the highlight, or started editing (which ends it). */
  onDismissHighlight?: () => void;
  /** Open the before/after view of the highlighted change. */
  onCompareChange?: () => void;
  /** Simulation: the token's current step and the path taken so far. */
  simulation?: { active: string | null; visited: string[]; flows: string[] } | null;
  /** Quality findings: outlined elements, the focused one stands out and is scrolled into view. */
  inspect?: { errors: string[]; warnings: string[]; focus: string | null } | null;
}

export interface CanvasTools {
  isSwimlane: boolean;
  onToggleSwimlane: () => void;
  onSimulate?: () => void;
  onCheckQuality?: () => void;
  /** Quality score 0-100 of the current diagram, shown on the quality button. */
  qualityScore?: number | null;
  /** SOP document (PermenPAN-RB / ISO) preview. */
  onOpenDocument?: () => void;
  /** Show the latest change on the diagram again (after it was hidden). */
  onShowChanges?: () => void;
  /** Deploy to the process engine (Camunda 7) and run a test instance. */
  onTestEngine?: () => void;
  /** Real step durations against the SOP deadlines (engine history or event log). */
  onMonitor?: () => void;
  /** Internal-control check (separation of functions, approvals, organisation rules). */
  onCompliance?: () => void;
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
  tools,
  highlight,
  onDismissHighlight,
  onCompareChange,
  simulation,
  inspect,
}) => {
  // Latest props for listeners registered once at modeler init.
  const callbacksRef = useRef({ onImportError, activeProcessElements, onSelectionChange, onDismissHighlight, onViewerReady });
  callbacksRef.current = { onImportError, activeProcessElements, onSelectionChange, onDismissHighlight, onViewerReady };
  const highlightRef = useRef(highlight);
  highlightRef.current = highlight;
  const simulationRef = useRef(simulation);
  simulationRef.current = simulation;
  const inspectRef = useRef(inspect);
  inspectRef.current = inspect;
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
  const importDiagramRef = useRef<(modeler: any, diagramXml: string) => Promise<void>>(async () => {});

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

  // Canvas width: on a narrow canvas the selection chip moves below the top-right toolbars.
  const [canvasWidth, setCanvasWidth] = useState(1000);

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
        callbacksRef.current.onViewerReady?.(modeler);


        modeler.on('commandStack.changed', (e: any) => {
          if (e?.trigger !== 'clear') {
            setDrewByHand(true);
            // Editing by hand ends the "what changed" highlight.
            if (highlightRef.current) callbacksRef.current.onDismissHighlight?.();
          }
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
          await importDiagramRef.current(modeler, latestXmlRef.current);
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
  importDiagramRef.current = importDiagram;

  // Change highlight: markers on the elements and flows the last revision touched.
  const applyHighlight = useCallback(() => {
    const modeler = modelerRef.current;
    if (!modeler) return;
    try {
      const canvas = modeler.get('canvas');
      const registry = modeler.get('elementRegistry');
      for (const el of registry.getAll()) {
        for (const cls of ['diff-added', 'diff-changed', 'sim-active', 'sim-visited', 'sim-flow', 'issue-error', 'issue-warning', 'issue-focus']) canvas.removeMarker(el.id, cls);
      }
      const sim = simulationRef.current;
      if (sim) {
        for (const id of sim.visited) if (registry.get(id)) canvas.addMarker(id, 'sim-visited');
        for (const id of sim.flows) if (registry.get(id)) canvas.addMarker(id, 'sim-flow');
        const active = sim.active ? registry.get(sim.active) : null;
        if (active) {
          canvas.addMarker(active.id, 'sim-active');
          // Keep the current step in view.
          const vb = canvas.viewbox();
          const inView = active.x >= vb.x && active.y >= vb.y && active.x + active.width <= vb.x + vb.width && active.y + active.height <= vb.y + vb.height;
          if (!inView) canvas.scrollToElement(active, { top: 120, bottom: 120, left: 160, right: 160 });
        }
        return;
      }
      const ins = inspectRef.current;
      if (ins) {
        for (const id of ins.warnings) if (registry.get(id)) canvas.addMarker(id, 'issue-warning');
        for (const id of ins.errors) if (registry.get(id)) canvas.addMarker(id, 'issue-error');
        const f = ins.focus ? registry.get(ins.focus) : null;
        if (f) {
          canvas.addMarker(f.id, 'issue-focus');
          const vb = canvas.viewbox();
          const inView = f.x >= vb.x && f.y >= vb.y && f.x + f.width <= vb.x + vb.width && f.y + f.height <= vb.y + vb.height;
          if (!inView) canvas.scrollToElement(f, { top: 120, bottom: 120, left: 160, right: 460 });
          try {
            modeler.get('selection').select(f);
          } catch {
            // selection is optional
          }
        }
      }
      const h = highlightRef.current;
      if (!h) return;
      for (const id of [...h.added, ...h.flows]) if (registry.get(id)) canvas.addMarker(id, 'diff-added');
      for (const id of h.changed) if (registry.get(id)) canvas.addMarker(id, 'diff-changed');
    } catch {
      // decoration only
    }
  }, []);
  useEffect(() => {
    applyHighlight();
  }, [highlight, simulation, inspect, applyHighlight]);

  // Refit when the canvas panel changes size (log opened, Docs/Split/Canvas, window resize).
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      setCanvasWidth(el.clientWidth);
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
        applyHighlight();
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
  }, [xml, importDiagram, applyHighlight]);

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

      {/* 3. Selected element: compact chip (name + settings), never wider than the free space */}
      {selectedElement && !pendingPlacement && (
        <div
          className={`absolute left-20 z-20 min-w-0 flex ${canvasWidth < 720 ? 'top-16 max-w-[calc(100%-7rem)]' : 'top-4 max-w-[calc(100%-30rem)] 2xl:max-w-[calc(100%-37rem)]'} items-center gap-1 bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-sm pl-2.5 pr-1 py-1 text-xs animate-in fade-in slide-in-from-top-2`}
        >
          <span className="font-medium text-neutral-800 dark:text-neutral-200 truncate" title={selectedProcessElement?.name || selectedElement.id}>
            {selectedProcessElement?.name || selectedElement.id}
          </span>
          <button
            onClick={() => setIsPropertyInspectorOpen(!isPropertyInspectorOpen)}
            aria-pressed={isPropertyInspectorOpen}
            className={`shrink-0 p-1 rounded-lg transition-colors ${
              isPropertyInspectorOpen
                ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
                : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
            title="Konfigurasi elemen"
            aria-label="Konfigurasi elemen"
          >
            <Settings size={13} />
          </button>
        </div>
      )}

      {/* 4. Top right: modeling tools, then zoom */}
      <div className="absolute top-4 right-6 z-20 flex items-center gap-2">
      {tools && xml && (
        <div className="flex items-center bg-white/95 dark:bg-neutral-900/95 backdrop-blur-sm border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-sm p-1 text-xs text-neutral-700 dark:text-neutral-200" role="toolbar" aria-label="Alat pemodelan">
          <button
            onClick={tools.onToggleSwimlane}
            aria-pressed={tools.isSwimlane}
            title={tools.isSwimlane ? 'Swimlane aktif: lane per jabatan. Klik untuk mematikan.' : 'Tampilkan swimlane (lane per jabatan)'}
            className={`h-7 px-2 rounded-lg flex items-center gap-1.5 transition-colors ${
              tools.isSwimlane ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            <Rows3 size={14} />
          </button>
          {tools.onSimulate && (
            <button onClick={tools.onSimulate} title="Simulasi alur proses langkah demi langkah" className="h-7 px-2 rounded-lg flex items-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800">
              <Play size={14} />
            </button>
          )}
          {tools.onShowChanges && !highlight && (
            <button onClick={tools.onShowChanges} title="Tampilkan lagi perubahan terakhir di diagram" aria-label="Tampilkan perubahan terakhir" className="h-7 px-2 rounded-lg flex items-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800">
              <History size={14} />
            </button>
          )}
          {tools.onTestEngine && (
            <button onClick={tools.onTestEngine} title="Uji di engine: deploy ke Camunda 7 dan jalankan instance uji sampai selesai" aria-label="Uji di engine" className="h-7 px-2 rounded-lg flex items-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800">
              <Rocket size={14} />
              <span className="hidden 2xl:inline">Uji di engine</span>
            </button>
          )}
          {tools.onCompliance && (
            <button onClick={tools.onCompliance} title="Kepatuhan: pemisahan tugas, jalur persetujuan, dan aturan organisasi" aria-label="Kepatuhan" className="h-7 px-2 rounded-lg flex items-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800">
              <Scale size={14} />
              <span className="hidden 2xl:inline">Kepatuhan</span>
            </button>
          )}
          {tools.onMonitor && (
            <button onClick={tools.onMonitor} title="Pantau SLA: waktu nyata tiap langkah dibanding batas waktu SOP" aria-label="Pantau SLA" className="h-7 px-2 rounded-lg flex items-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800">
              <Activity size={14} />
              <span className="hidden 2xl:inline">Pantau</span>
            </button>
          )}
          {tools.onOpenDocument && (
            <button onClick={tools.onOpenDocument} title="Dokumen SOP (PermenPAN-RB / ISO): pratinjau dan unduh PDF" aria-label="Dokumen SOP" className="h-7 px-2 rounded-lg flex items-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800">
              <FileText size={14} />
              <span className="hidden 2xl:inline">Dokumen</span>
            </button>
          )}
          {tools.onCheckQuality && (
            <button
              onClick={tools.onCheckQuality}
              title="Periksa kualitas BPMN (aturan bpmn.id dan bpmnlint)"
              className="h-7 px-2 rounded-lg flex items-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <ShieldCheck size={14} />
              <span className="hidden xl:inline"></span>
              {typeof tools.qualityScore === 'number' && (
                <span
                  className={`tabular-nums text-[10px] font-semibold px-1 rounded ${
                    tools.qualityScore >= 90
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      : tools.qualityScore >= 70
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                        : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {tools.qualityScore}
                </span>
              )}
            </button>
          )}
        </div>
      )}
      <div className="flex items-center bg-white/95 dark:bg-neutral-900/95 backdrop-blur-sm border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-sm p-1 text-xs text-neutral-700 dark:text-neutral-200" role="toolbar" aria-label="Zoom">
        <button onClick={() => handleZoom(-0.15)} className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800" title="Perkecil" aria-label="Perkecil">
          <Minus size={14} />
        </button>
        <div className="relative">
          <button
            onClick={() => setIsZoomMenuOpen(!isZoomMenuOpen)}
            className="h-7 min-w-[44px] px-1 rounded-lg text-[11px] font-medium tabular-nums hover:bg-neutral-100 dark:hover:bg-neutral-800"
            title="Pilih tingkat zoom"
          >
            {zoomLevel}%
          </button>
          {isZoomMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsZoomMenuOpen(false)} />
              <div className="absolute right-0 top-full mt-2 w-24 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-xl py-1 z-50 text-xs text-neutral-700 dark:text-neutral-200">
                {[25, 50, 75, 100, 125, 150].map((val) => (
                  <button
                    key={val}
                    onClick={() => handleZoomSet(val)}
                    className={`w-full text-left px-3 py-1.5 tabular-nums hover:bg-neutral-100 dark:hover:bg-neutral-800 ${zoomLevel === val ? 'font-semibold text-neutral-900 dark:text-white' : ''}`}
                  >
                    {val}%
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <button onClick={() => handleZoom(0.15)} className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800" title="Perbesar" aria-label="Perbesar">
          <Plus size={14} />
        </button>
        <button onClick={handleZoomReset} className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800" title="Muat seluruh diagram" aria-label="Muat seluruh diagram">
          <Maximize2 size={13} />
        </button>
      </div>
      </div>

      {/* Legend of the change highlight */}
      {highlight && xml && !simulation && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 whitespace-nowrap rounded-full bg-white/95 dark:bg-neutral-900/95 backdrop-blur-sm border border-neutral-200 dark:border-neutral-800 shadow-sm pl-3.5 pr-1.5 py-1 text-[11px] text-neutral-600 dark:text-neutral-300 status-enter">
          <span className="font-medium text-neutral-900 dark:text-white">Perubahan terakhir</span>
          {highlight.added.length > 0 && (
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-600" /> {highlight.added.length} baru
            </span>
          )}
          {highlight.changed.length > 0 && (
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-600" /> {highlight.changed.length} diubah
            </span>
          )}
          {!highlight.added.length && !highlight.changed.length && <span>alur disambung ulang</span>}
          {onCompareChange && (
            <button onClick={onCompareChange} className="px-2 py-0.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium" title="Lihat detail dan diagram sebelum/sesudah">
              Bandingkan
            </button>
          )}
          <button onClick={() => onDismissHighlight?.()} className="px-2 py-0.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500" title="Sembunyikan sorotan">
            Sembunyikan
          </button>
        </div>
      )}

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
            : 'canvas-arrow-cursor'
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
