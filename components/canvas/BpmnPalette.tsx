'use client';

import React, { useState } from 'react';
import {
  MousePointer2,
  Split,
  Square,
  Circle,
  ArrowRight,
  Trash2,
  Undo2,
  Redo2,
  Diamond,
  Database,
  Layers,
  Sparkles,
  Lasso,
  Disc,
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
  const activeTool = currentActiveTool || internalTool;

  const handleToolClick = (tool: 'space' | 'connect' | 'pointer') => {
    setInternalTool(tool);
    onActivateTool(tool);
  };

  return (
    <div className="absolute left-4 sm:left-6 top-4 sm:top-6 z-30 flex flex-col bg-white dark:bg-neutral-900 border border-[#acacac] dark:border-neutral-700 rounded-2xl shadow-md p-1.5 select-none text-gray-700 dark:text-neutral-200 w-[84px] divide-y divide-gray-100 dark:divide-neutral-800 transition-colors">
      {/* 2-Column Grid matching Figma SOP3 palette */}
      <div className="grid grid-cols-2 gap-1 pb-1">
        {/* Row 1: Select / Lasso */}
        <button
          onClick={() => handleToolClick('pointer')}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
            activeTool === 'pointer'
              ? 'bg-black text-white'
              : 'hover:bg-neutral-100 text-gray-700'
          }`}
          title="Pointer / Selection Tool (V)"
        >
          <MousePointer2 size={16} strokeWidth={activeTool === 'pointer' ? 2.5 : 1.8} />
        </button>

        <button
          onClick={() => handleToolClick('pointer')}
          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-neutral-100 text-gray-700 transition-colors"
          title="Lasso Selection (Drag di area kanvas)"
        >
          <Lasso size={16} strokeWidth={1.8} />
        </button>

        {/* Row 2: Space / Connect */}
        <button
          onClick={() => handleToolClick('space')}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
            activeTool === 'space'
              ? 'bg-black text-white'
              : 'hover:bg-neutral-100 text-gray-700'
          }`}
          title="Space Tool (S)"
        >
          <Split size={16} className="rotate-90" strokeWidth={activeTool === 'space' ? 2.5 : 1.8} />
        </button>

        <button
          onClick={() => handleToolClick('connect')}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
            activeTool === 'connect'
              ? 'bg-black text-white'
              : 'hover:bg-neutral-100 text-gray-700'
          }`}
          title="Sequence Flow Connector (C)"
        >
          <ArrowRight size={16} strokeWidth={activeTool === 'connect' ? 2.5 : 1.8} />
        </button>
      </div>

      {/* BPMN Elements Section */}
      <div className="grid grid-cols-2 gap-1 py-1">
        {/* Start Event / Intermediate Event */}
        <button
          onClick={() => onAddElement('startEvent')}
          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-neutral-100 text-gray-800 transition-colors"
          title="Tambah Start Event (Lingkaran tipis)"
        >
          <Circle size={16} strokeWidth={1.5} />
        </button>

        <button
          onClick={() => onAddElement('startEvent')}
          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-neutral-100 text-gray-800 transition-colors"
          title="Intermediate Event (Lingkaran ganda)"
        >
          <Disc size={16} strokeWidth={1.8} />
        </button>

        {/* End Event / Gateway */}
        <button
          onClick={() => onAddElement('endEvent')}
          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-neutral-100 text-gray-800 transition-colors"
          title="Tambah End Event (Lingkaran tebal)"
        >
          <Circle size={16} strokeWidth={3} />
        </button>

        <button
          onClick={() => onAddElement('exclusiveGateway')}
          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-neutral-100 text-gray-800 transition-colors"
          title="Tambah Exclusive Gateway (Diamond/XOR)"
        >
          <Diamond size={16} strokeWidth={1.8} />
        </button>

        {/* User Task / Data Store */}
        <button
          onClick={() => onAddElement('userTask')}
          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-neutral-100 text-gray-800 transition-colors"
          title="Tambah User Task (Kotak aktivitas)"
        >
          <Square size={16} strokeWidth={1.8} />
        </button>

        <button
          onClick={() => onAddElement('userTask')}
          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-neutral-100 text-gray-800 transition-colors"
          title="Tambah Data Store"
        >
          <Database size={16} strokeWidth={1.8} />
        </button>
      </div>

      {/* Actions: Undo / Redo / Delete / AI */}
      <div className="grid grid-cols-2 gap-1 pt-1">
        {onUndo && (
          <button
            onClick={onUndo}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:text-black hover:bg-neutral-100 transition-colors"
            title="Undo (⌘Z)"
          >
            <Undo2 size={15} />
          </button>
        )}

        {onRedo && (
          <button
            onClick={onRedo}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:text-black hover:bg-neutral-100 transition-colors"
            title="Redo (⌘⇧Z)"
          >
            <Redo2 size={15} />
          </button>
        )}

        <button
          onClick={onDeleteSelected}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-rose-600 hover:bg-rose-50 transition-colors"
          title="Hapus Elemen (Delete)"
        >
          <Trash2 size={16} />
        </button>

        <button
          onClick={onTriggerAi}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-blue-600 hover:bg-blue-50 transition-colors"
          title="Buka / Tutup AI Chat"
        >
          <Sparkles size={16} className={isAiLoading ? 'animate-spin' : ''} />
        </button>
      </div>
    </div>
  );
};
