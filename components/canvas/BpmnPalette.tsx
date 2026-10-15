'use client';

import React, { useState } from 'react';
import {
  Plus,
  Sparkles,
  MousePointer2,
  Split,
  Square,
  Circle,
  ArrowRight,
  Trash2,
  Undo2,
  Redo2,
  Diamond,
} from 'lucide-react';

interface BpmnPaletteProps {
  onAddElement: (type: 'startEvent' | 'userTask' | 'exclusiveGateway' | 'endEvent') => void;
  onDeleteSelected: () => void;
  onActivateTool: (toolName: 'space' | 'connect' | 'pointer') => void;
  currentActiveTool?: 'space' | 'connect' | 'pointer';
  onUndo?: () => void;
  onRedo?: () => void;
  onTriggerAi?: () => void;
  isAiLoading?: boolean;
}

export const BpmnPalette: React.FC<BpmnPaletteProps> = ({
  onAddElement,
  onDeleteSelected,
  onActivateTool,
  currentActiveTool = 'pointer',
  onUndo,
  onRedo,
  onTriggerAi,
  isAiLoading = false,
}) => {
  const [internalTool, setInternalTool] = useState<'space' | 'connect' | 'pointer'>('pointer');
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);

  const activeTool = currentActiveTool || internalTool;

  const handleToolClick = (tool: 'space' | 'connect' | 'pointer') => {
    setInternalTool(tool);
    onActivateTool(tool);
  };

  return (
    <div className="absolute left-4 top-4 z-30 flex flex-col items-center bg-white border border-[#e2e8f0] rounded-2xl shadow-lg p-2 space-y-1.5 select-none text-gray-700 w-12">
      {/* 1. Add Quick Menu (+ /) */}
      <div className="relative">
        <button
          onClick={() => setIsAddMenuOpen(!isAddMenuOpen)}
          className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-gray-100 transition-colors text-gray-800"
          title="Tambah Elemen BPMN (+ /)"
        >
          <div className="flex items-center space-x-0.5">
            <Plus size={18} strokeWidth={2.2} />
          </div>
        </button>

        {isAddMenuOpen && (
          <div
            className="absolute left-full top-0 ml-2 w-52 bg-white border border-gray-200 rounded-xl shadow-xl py-2 z-50 text-xs font-medium text-gray-700 animate-in fade-in zoom-in-95"
            onMouseLeave={() => setIsAddMenuOpen(false)}
          >
            <div className="px-3 py-1 text-[10px] uppercase font-bold text-gray-400">
              Tambah Elemen BPMN
            </div>
            <button
              onClick={() => {
                onAddElement('startEvent');
                setIsAddMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2 hover:bg-blue-50 hover:text-blue-600 flex items-center space-x-2.5 transition-colors"
            >
              <Circle size={16} className="text-emerald-500" strokeWidth={2.2} />
              <span>Start Event (Mulai)</span>
            </button>
            <button
              onClick={() => {
                onAddElement('userTask');
                setIsAddMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2 hover:bg-blue-50 hover:text-blue-600 flex items-center space-x-2.5 transition-colors"
            >
              <Square size={16} className="text-blue-500" strokeWidth={2.2} />
              <span>User Task (Aktivitas)</span>
            </button>
            <button
              onClick={() => {
                onAddElement('exclusiveGateway');
                setIsAddMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2 hover:bg-blue-50 hover:text-blue-600 flex items-center space-x-2.5 transition-colors"
            >
              <Diamond size={16} className="text-amber-500" strokeWidth={2.2} />
              <span>Gateway (Keputusan/XOR)</span>
            </button>
            <button
              onClick={() => {
                onAddElement('endEvent');
                setIsAddMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2 hover:bg-blue-50 hover:text-blue-600 flex items-center space-x-2.5 transition-colors"
            >
              <Circle size={16} className="text-rose-600 stroke-[3]" />
              <span>End Event (Selesai)</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. AI Sparkle Button: Toggles right-side AI Chat Panel */}
      <button
        onClick={onTriggerAi}
        disabled={isAiLoading}
        className="w-9 h-9 rounded-xl flex items-center justify-center text-blue-600 hover:bg-blue-50 transition-colors"
        title="Buka / Tutup Panel AI Chat"
      >
        <Sparkles size={18} className={isAiLoading ? 'animate-spin' : ''} strokeWidth={2} />
      </button>

      <div className="w-6 h-[1px] bg-gray-200 my-0.5" />

      {/* 3. Pointer / Select Tool (V) */}
      <button
        onClick={() => handleToolClick('pointer')}
        className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
          activeTool === 'pointer'
            ? 'bg-blue-600 text-white shadow-sm'
            : 'hover:bg-gray-100 text-gray-700'
        }`}
        title="Select / Pointer Mode (Klik elemen, drag objek, atau ubah konfigurasi)"
      >
        <MousePointer2 size={18} strokeWidth={activeTool === 'pointer' ? 2.4 : 1.8} />
      </button>

      {/* 4. Connect Arrow Tool */}
      <button
        onClick={() => handleToolClick('connect')}
        className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
          activeTool === 'connect'
            ? 'bg-blue-600 text-white shadow-sm'
            : 'hover:bg-gray-100 text-gray-700'
        }`}
        title="Sequence Flow Connector (Tarik panah penghubung alur)"
      >
        <ArrowRight size={18} strokeWidth={activeTool === 'connect' ? 2.4 : 1.8} />
      </button>

      {/* 5. Space Tool */}
      <button
        onClick={() => handleToolClick('space')}
        className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
          activeTool === 'space'
            ? 'bg-blue-600 text-white shadow-sm'
            : 'hover:bg-gray-100 text-gray-700'
        }`}
        title="Space Tool (Atur jarak/geser blok simpul)"
      >
        <Split size={18} className="rotate-90" strokeWidth={activeTool === 'space' ? 2.4 : 1.8} />
      </button>

      <div className="w-6 h-[1px] bg-gray-200 my-0.5" />

      {/* 6. Quick Shape: Task (Rectangle) */}
      <button
        onClick={() => onAddElement('userTask')}
        className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-gray-100 transition-colors text-gray-700"
        title="Tambah User Task"
      >
        <Square size={17} strokeWidth={1.8} />
      </button>

      {/* 7. Quick Shape: Event (Circle) */}
      <button
        onClick={() => onAddElement('startEvent')}
        className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-gray-100 transition-colors text-gray-700"
        title="Tambah Start Event"
      >
        <Circle size={17} strokeWidth={1.8} />
      </button>

      {/* 8. Quick Shape: Gateway (Diamond) */}
      <button
        onClick={() => onAddElement('exclusiveGateway')}
        className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-gray-100 transition-colors text-gray-700"
        title="Tambah Gateway (XOR)"
      >
        <Diamond size={17} strokeWidth={1.8} />
      </button>

      <div className="w-6 h-[1px] bg-gray-200 my-0.5" />

      {/* 9. Delete Selected */}
      <button
        onClick={onDeleteSelected}
        className="w-9 h-9 rounded-xl flex items-center justify-center text-rose-600 hover:bg-rose-50 transition-colors"
        title="Hapus Elemen Terpilih (Delete / Backspace)"
      >
        <Trash2 size={18} strokeWidth={1.8} />
      </button>

      {/* 10. Undo & Redo */}
      {onUndo && (
        <button
          onClick={onUndo}
          className="w-9 h-9 rounded-xl flex items-center justify-center text-gray-600 hover:bg-gray-100 transition-colors"
          title="Undo (⌘Z)"
        >
          <Undo2 size={17} strokeWidth={1.8} />
        </button>
      )}
      {onRedo && (
        <button
          onClick={onRedo}
          className="w-9 h-9 rounded-xl flex items-center justify-center text-gray-600 hover:bg-gray-100 transition-colors"
          title="Redo (⌘⇧Z)"
        >
          <Redo2 size={17} strokeWidth={1.8} />
        </button>
      )}
    </div>
  );
};
