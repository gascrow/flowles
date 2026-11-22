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
  Sparkles,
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

  const btnCls = (active: boolean) =>
    `w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
      active
        ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-xs'
        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white'
    }`;

  const itemCls =
    'w-8 h-8 rounded-lg flex items-center justify-center text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white transition-colors';

  return (
    <div
      className="absolute left-4 top-14 z-20 flex flex-col items-center bg-white/95 dark:bg-neutral-900/95 backdrop-blur-sm border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-lg p-1 select-none w-10 sm:w-11 space-y-1 transition-colors"
      title="BPMN Palette"
    >
      {/* 1. Selection & Interaction Tools */}
      <div className="flex flex-col items-center space-y-1">
        <button
          onClick={() => handleToolClick('pointer')}
          className={btnCls(activeTool === 'pointer')}
          title="Pointer / Selection Tool (V)"
        >
          <MousePointer2 size={16} strokeWidth={activeTool === 'pointer' ? 2.4 : 1.8} />
        </button>

        <button
          onClick={() => handleToolClick('connect')}
          className={btnCls(activeTool === 'connect')}
          title="Sequence Flow Connector (C)"
        >
          <ArrowRight size={16} strokeWidth={activeTool === 'connect' ? 2.4 : 1.8} />
        </button>

        <button
          onClick={() => handleToolClick('space')}
          className={btnCls(activeTool === 'space')}
          title="Space Tool (S)"
        >
          <Split size={16} className="rotate-90" strokeWidth={activeTool === 'space' ? 2.4 : 1.8} />
        </button>
      </div>

      <div className="w-6 h-[1px] bg-neutral-200 dark:bg-neutral-800" />

      {/* 2. BPMN Modeling Elements */}
      <div className="flex flex-col items-center space-y-1">
        <button
          onClick={() => onAddElement('startEvent')}
          className={itemCls}
          title="Tambah Start Event (Lingkaran)"
        >
          <Circle size={16} strokeWidth={1.6} />
        </button>

        <button
          onClick={() => onAddElement('userTask')}
          className={itemCls}
          title="Tambah User Task (Aktivitas)"
        >
          <Square size={16} strokeWidth={1.8} />
        </button>

        <button
          onClick={() => onAddElement('exclusiveGateway')}
          className={itemCls}
          title="Tambah Exclusive Gateway (Diamond/XOR)"
        >
          <Diamond size={16} strokeWidth={1.8} />
        </button>

        <button
          onClick={() => onAddElement('endEvent')}
          className={itemCls}
          title="Tambah End Event (Titik Akhir)"
        >
          <Circle size={16} strokeWidth={3} />
        </button>

        <button
          onClick={() => onAddElement('userTask')}
          className={itemCls}
          title="Tambah Data Store"
        >
          <Database size={15} strokeWidth={1.8} />
        </button>
      </div>

      <div className="w-6 h-[1px] bg-neutral-200 dark:bg-neutral-800" />

      {/* 3. Actions: Undo, Redo, Delete, AI */}
      <div className="flex flex-col items-center space-y-1">
        {onUndo && (
          <button
            onClick={onUndo}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            title="Undo (⌘Z)"
          >
            <Undo2 size={15} />
          </button>
        )}

        {onRedo && (
          <button
            onClick={onRedo}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            title="Redo (⌘⇧Z)"
          >
            <Redo2 size={15} />
          </button>
        )}

        <button
          onClick={onDeleteSelected}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
          title="Hapus Elemen Terpilih (Delete)"
        >
          <Trash2 size={15} />
        </button>

        <button
          onClick={onTriggerAi}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          title="Buka / Tutup Asisten AI"
        >
          <Sparkles size={15} className={isAiLoading ? 'animate-spin' : ''} />
        </button>
      </div>
    </div>
  );
};
