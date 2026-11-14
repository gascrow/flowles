'use client';

import React, { useCallback, useState } from 'react';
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
import { useBpmnModeler } from './useBpmnModeler';

interface BpmnCanvasProps {
  xml: string | null;
  onViewerReady?: (modeler: any) => void;
  onTriggerAi?: () => void;
  isProcessing?: boolean;
  activeProcessElements?: ProcessElement[];
}

type ShapeType = 'startEvent' | 'userTask' | 'exclusiveGateway' | 'endEvent';

const shapeLabelMap: Record<ShapeType, string> = {
  startEvent: 'Start Event (Lingkaran)',
  userTask: 'User Task (Aktivitas)',
  exclusiveGateway: 'Exclusive Gateway (XOR)',
  endEvent: 'End Event (Titik Akhir)',
};

export const BpmnCanvas: React.FC<BpmnCanvasProps> = ({
  xml,
  onViewerReady,
  onTriggerAi,
  isProcessing = false,
  activeProcessElements = [],
}) => {
  const [activeTool, setActiveTool] = useState<'space' | 'connect' | 'pointer'>('pointer');
  const {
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
  } = useBpmnModeler({ xml, onViewerReady, activeProcessElements, activeTool });

  const handleStartPlacement = (type: ShapeType) => {
    setPendingPlacement(type);
  };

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

  const handleActivateTool = (toolName: 'space' | 'connect' | 'pointer') => {
    setActiveTool(toolName);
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

  const handleZoom = (step: number) => {
    if (!modelerRef.current) return;
    try {
      const canvas = modelerRef.current.get('canvas');
      const currentScale = canvas.zoom();
      const newScale = Math.max(0.2, Math.min(4.0, currentScale + step));
      canvas.zoom(newScale);
      setZoomLevel(Math.round(newScale * 100));
    } catch (e) {
      // safe
    }
  };

  const handleZoomReset = () => {
    if (!modelerRef.current) return;
    try {
      const canvas = modelerRef.current.get('canvas');
      canvas.zoom(1.0);
      setZoomLevel(100);
    } catch (e) {
      // safe
    }
  };

  const handleZoomSet = (percent: number) => {
    if (!modelerRef.current) return;
    try {
      const canvas = modelerRef.current.get('canvas');
      canvas.zoom(percent / 100);
      setZoomLevel(percent);
      setIsZoomMenuOpen(false);
    } catch (e) {
      // safe
    }
  };

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className={`relative w-full h-full bg-[#fafbfc] overflow-hidden flex flex-col select-none ${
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
        <div className="absolute top-4 left-24 z-30 flex items-center bg-blue-600 text-white rounded-xl shadow-lg px-3.5 py-1.5 space-x-2 animate-in fade-in slide-in-from-top-2 text-xs">
          <span>📍 Klik di kanvas untuk menempatkan: <strong>{shapeLabelMap[pendingPlacement]}</strong></span>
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
        <div className="absolute top-4 left-24 z-20 flex items-center bg-white/95 backdrop-blur-md border border-gray-200 rounded-xl shadow-sm px-3 py-1.5 space-x-2 animate-in fade-in slide-in-from-top-2 text-xs">
          <span className="text-[11px] text-gray-400">Elemen:</span>
          <span className="font-bold text-gray-800 max-w-[160px] truncate">
            {selectedProcessElement?.name || selectedElement.id}
          </span>
          <button
            onClick={() => setIsPropertyInspectorOpen(!isPropertyInspectorOpen)}
            className={`flex items-center space-x-1 px-2.5 py-0.5 rounded-lg text-xs font-semibold transition-colors ${
              isPropertyInspectorOpen
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
            }`}
            title="Buka Panel Konfigurasi Properti Elemen"
          >
            <Settings size={13} />
            <span>Konfigurasi</span>
          </button>
        </div>
      )}

      {/* 4. Zoom level dropdown (Top Right: 57% ▾) */}
      <div className="absolute top-4 right-6 z-20 flex items-center bg-white/95 backdrop-blur-sm border border-[#e5e7eb] rounded-xl shadow-sm px-2.5 py-1.5 space-x-1.5 text-xs">
        <button
          onClick={() => handleZoom(-0.15)}
          className="p-1 rounded-md text-gray-500 hover:text-black hover:bg-gray-100 transition-colors"
          title="Zoom Out"
        >
          <ZoomOut size={14} />
        </button>

        <div className="relative">
          <button
            onClick={() => setIsZoomMenuOpen(!isZoomMenuOpen)}
            className="flex items-center space-x-1 text-xs font-semibold text-gray-800 hover:text-blue-600 px-1 py-0.5 rounded transition-colors"
          >
            <span>{zoomLevel}%</span>
            <ChevronDown size={12} className="opacity-70" />
          </button>

          {isZoomMenuOpen && (
            <div
              className="absolute right-0 top-full mt-2 w-28 bg-white border border-gray-200 rounded-xl shadow-xl py-1 z-50 text-xs font-medium text-gray-700"
              onMouseLeave={() => setIsZoomMenuOpen(false)}
            >
              {[25, 50, 57, 75, 100, 125, 150].map((val) => (
                <button
                  key={val}
                  onClick={() => handleZoomSet(val)}
                  className={`w-full text-left px-3 py-1.5 hover:bg-blue-50 hover:text-blue-600 ${
                    zoomLevel === val ? 'text-blue-600 font-bold bg-blue-50/50' : ''
                  }`}
                >
                  {val}%
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={() => handleZoom(0.15)}
          className="p-1 rounded-md text-gray-500 hover:text-black hover:bg-gray-100 transition-colors"
          title="Zoom In"
        >
          <ZoomIn size={14} />
        </button>

        <div className="w-[1px] h-4 bg-gray-200 mx-0.5" />

        <button
          onClick={handleZoomReset}
          className="p-1 rounded-md text-gray-500 hover:text-black hover:bg-gray-100 transition-colors"
          title="Reset Zoom / Fit to Screen"
        >
          <Maximize2 size={13} />
        </button>
      </div>

      {/* Empty State: Refined Minimalist Product Card */}
      {!xml && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10 p-6">
          <div
            onClick={onTriggerAi}
            className="pointer-events-auto cursor-pointer w-full max-w-[500px] rounded-3xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl p-8 sm:p-9 flex flex-col justify-between hover:border-neutral-400 dark:hover:border-neutral-700 transition-all group"
          >
            <div className="flex items-center justify-between mb-6">
              <span className="text-xs font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                BPMN 2.0 Canvas
              </span>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                Ready
              </span>
            </div>

            <div className="flex flex-col items-center justify-center text-center space-y-4 my-2">
              <div className="w-14 h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 flex items-center justify-center group-hover:scale-105 transition-all">
                <Workflow size={28} strokeWidth={1.8} />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-neutral-900 dark:text-white">
                  Belum ada diagram alur proses
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm leading-relaxed">
                  Tulis prosedur SOP Anda di panel kiri atau minta asisten SOP AI untuk mengekstrak alur proses secara otomatis.
                </p>
              </div>
            </div>

            <div className="pt-6 mt-4 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs">
              <span className="text-neutral-400 dark:text-neutral-500">Klik untuk mulai generate</span>
              <span className="inline-flex items-center space-x-1 font-medium text-neutral-900 dark:text-white group-hover:translate-x-0.5 transition-transform">
                <span>Buka SOP AI</span>
                <ArrowRight size={13} />
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Canvas container DOM element */}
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

      {/* Property Inspector: Rendered at the very end of DOM with z-[99999] so it is ALWAYS on top (#3) */}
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
          }}
        />
      )}
    </div>
  );
};
