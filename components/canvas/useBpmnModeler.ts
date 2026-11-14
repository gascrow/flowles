'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ProcessElement } from '@/lib/types/process';

export const EMPTY_BPMN_DIAGRAM = `<?xml version="1.0" encoding="UTF-8"?>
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

type Placement = 'startEvent' | 'userTask' | 'exclusiveGateway' | 'endEvent';

interface UseBpmnModelerProps {
  xml: string | null;
  onViewerReady?: (modeler: any) => void;
  onTriggerAi?: () => void;
  activeProcessElements?: ProcessElement[];
  activeTool: 'space' | 'connect' | 'pointer';
}

interface UseBpmnModelerReturn {
  containerRef: React.RefObject<HTMLDivElement>;
  modelerRef: React.RefObject<any>;
  zoomLevel: number;
  setZoomLevel: (level: number) => void;
  isZoomMenuOpen: boolean;
  setIsZoomMenuOpen: (open: boolean) => void;
  canvasViewbox: { x: number; y: number; scale: number };
  selectedElement: any;
  setSelectedElement: (el: any) => void;
  selectedProcessElement: ProcessElement | null;
  setSelectedProcessElement: (el: ProcessElement | null) => void;
  isPropertyInspectorOpen: boolean;
  setIsPropertyInspectorOpen: (open: boolean) => void;
  pendingPlacement: Placement | null;
  setPendingPlacement: (p: Placement | null) => void;
  deactivateHandTool: (modeler: any) => void;
  rightPanStartRef: React.RefObject<{ x: number; y: number }>;
  isRightPanning: boolean;
  setIsRightPanning: (panning: boolean) => void;
  handleContainerMouseDown: (e: React.MouseEvent<HTMLDivElement>) => void;
  handleCanvasClick: (e: React.MouseEvent<HTMLDivElement>) => void;
}

export function useBpmnModeler(props: UseBpmnModelerProps): UseBpmnModelerReturn {
  const { xml, onViewerReady, activeProcessElements, activeTool } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const modelerRef = useRef<any>(null);
  const activeToolRef = useRef<'space' | 'connect' | 'pointer'>('pointer');
  const rightPanStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [zoomLevel, setZoomLevel] = useState<number>(57);
  const [isZoomMenuOpen, setIsZoomMenuOpen] = useState(false);
  const [canvasViewbox, setCanvasViewbox] = useState<{ x: number; y: number; scale: number }>({
    x: 0,
    y: 0,
    scale: 0.57,
  });
  const [selectedElement, setSelectedElement] = useState<any>(null);
  const [selectedProcessElement, setSelectedProcessElement] = useState<ProcessElement | null>(null);
  const [isPropertyInspectorOpen, setIsPropertyInspectorOpen] = useState<boolean>(false);
  const [pendingPlacement, setPendingPlacement] = useState<Placement | null>(null);
  const [isRightPanning, setIsRightPanning] = useState(false);

  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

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

        // Viewbox change listener (tracks zoom and pan movements)
        modeler.on('canvas.viewbox.changed', (event: any) => {
          if (event?.viewbox) {
            const scale = event.viewbox.scale || 1;
            setZoomLevel(Math.round(scale * 100));
            setCanvasViewbox({
              x: event.viewbox.x || 0,
              y: event.viewbox.y || 0,
              scale,
            });
          }
        });

        // Intercept element.mousedown at priority 1200: lasso on empty-canvas drag,
        // immediate deselect on empty-canvas click.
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
                  hasTriggeredLasso = true;
                  const lassoTool = modeler.get('lassoTool');
                  if (lassoTool) {
                    lassoTool.activateLasso(moveEvent, true);
                  }
                }
              };

              const handleMouseUp = (upEvent: MouseEvent) => {
                const dist = Math.hypot(upEvent.clientX - startX, upEvent.clientY - startY);

                if (!hasTriggeredLasso || dist <= 8) {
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
          if (newSelection) {
            const found =
              activeProcessElements?.find((e) => e.id === newSelection.id) || {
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
        if (xml) {
          await modeler.importXML(xml);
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
  }, [xml, onViewerReady, activeProcessElements]);

  const importDiagram = useCallback(async (modeler: any, diagramXml: string) => {
    if (!modeler || !diagramXml) return;
    try {
      await modeler.importXML(diagramXml);
      const canvas = modeler.get('canvas');
      canvas.zoom('fit-viewport');
      const viewbox = canvas.viewbox();
      if (viewbox?.scale) {
        setZoomLevel(Math.round(viewbox.scale * 100));
        setCanvasViewbox({
          x: viewbox.x || 0,
          y: viewbox.y || 0,
          scale: viewbox.scale || 1,
        });
      }
    } catch (err: any) {
      // silent
    }
  }, []);

  useEffect(() => {
    if (modelerRef.current && xml) {
      importDiagram(modelerRef.current, xml);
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

        const typeMap: Record<Placement, string> = {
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

  return {
    containerRef,
    modelerRef,
    zoomLevel,
    setZoomLevel,
    isZoomMenuOpen,
    setIsZoomMenuOpen,
    canvasViewbox,
    selectedElement,
    setSelectedElement,
    selectedProcessElement,
    setSelectedProcessElement,
    isPropertyInspectorOpen,
    setIsPropertyInspectorOpen,
    pendingPlacement,
    setPendingPlacement,
    deactivateHandTool,
    rightPanStartRef,
    isRightPanning,
    setIsRightPanning,
    handleContainerMouseDown,
    handleCanvasClick,
  };
}
