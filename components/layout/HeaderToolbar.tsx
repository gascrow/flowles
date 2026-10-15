'use client';

import React, { useState } from 'react';
import { ViewMode } from '@/lib/types/process';
import {
  Download,
  Command,
  X,
  MessageSquare,
  Columns,
  Play,
  ShieldCheck,
  FileCode2,
  ChevronDown,
  Sparkles,
  Layers,
} from 'lucide-react';

interface HeaderToolbarProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  fileName: string;
  onFileNameChange: (name: string) => void;
  onExportBpmn: () => void;
  onExportSvg?: () => void;
  onToggleChat: () => void;
  isChatOpen: boolean;
  hasDiagram: boolean;
  onOpenRawJsonModal?: () => void;
  onOpenSimulationModal?: () => void;
  onOpenValidationModal?: () => void;
  isSwimlane: boolean;
  onToggleSwimlane: () => void;
}

export const HeaderToolbar: React.FC<HeaderToolbarProps> = ({
  viewMode,
  onViewModeChange,
  fileName,
  onFileNameChange,
  onExportBpmn,
  onExportSvg,
  onToggleChat,
  isChatOpen,
  hasDiagram,
  onOpenRawJsonModal,
  onOpenSimulationModal,
  onOpenValidationModal,
  isSwimlane,
  onToggleSwimlane,
}) => {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState(fileName);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  const handleTitleSubmit = () => {
    setIsEditingTitle(false);
    if (tempTitle.trim()) {
      onFileNameChange(tempTitle.trim());
    } else {
      setTempTitle(fileName);
    }
  };

  return (
    <header className="h-[56px] border-b border-[#e5e7eb] bg-white flex items-center justify-between px-5 select-none relative z-30">
      {/* Left: Logo (Red & Cyan ribbon) + Title + More */}
      <div className="flex items-center space-x-3 min-w-[240px]">
        {/* Previous S Logo */}
        <div className="w-7 h-7 rounded-lg bg-black flex items-center justify-center text-white font-bold text-sm shadow-sm tracking-tighter">
          <span className="translate-y-[-1px]">S</span>
        </div>

        {/* Title */}
        <div className="flex items-center space-x-1.5">
          {isEditingTitle ? (
            <input
              type="text"
              value={tempTitle}
              autoFocus
              onChange={(e) => setTempTitle(e.target.value)}
              onBlur={handleTitleSubmit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleTitleSubmit();
                if (e.key === 'Escape') {
                  setTempTitle(fileName);
                  setIsEditingTitle(false);
                }
              }}
              className="text-sm font-semibold text-gray-900 border border-blue-400 rounded px-1.5 py-0.5 outline-none bg-blue-50/40"
            />
          ) : (
            <h1
              onClick={() => setIsEditingTitle(true)}
              className="text-sm font-semibold text-gray-900 cursor-pointer hover:bg-gray-100 px-1.5 py-1 rounded transition-colors"
              title="Klik untuk mengubah nama dokumen"
            >
              {fileName}
            </h1>
          )}

          <div className="relative">
            <button
              onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
              className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors text-xs font-bold"
              title="Opsi Lanjutan"
            >
              •••
            </button>

            {isMoreMenuOpen && (
              <div
                className="absolute top-full left-0 mt-1 w-52 bg-white border border-gray-200 rounded-xl shadow-xl py-1.5 z-50 text-xs text-gray-700"
                onMouseLeave={() => setIsMoreMenuOpen(false)}
              >
                {onOpenRawJsonModal && (
                  <button
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onOpenRawJsonModal();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-gray-50 flex items-center space-x-2"
                  >
                    <FileCode2 size={15} className="text-gray-500" />
                    <span>Lihat JSON Skema (PRD 6.1)</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    setIsMoreMenuOpen(false);
                    onToggleSwimlane();
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-gray-50 flex items-center space-x-2"
                >
                  <Layers size={15} className="text-blue-500" />
                  <span>Mode: {isSwimlane ? 'Single Flow' : 'Multi-Lane Swimlane'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Center: Document | Both | Canvas (matching user screenshot) */}
      <div className="flex items-center">
        <div className="flex items-center bg-[#f3f4f6] p-0.5 rounded-xl border border-[#e5e7eb]">
          <button
            onClick={() => onViewModeChange('document')}
            className={`px-4 py-1 text-xs rounded-lg transition-all ${
              viewMode === 'document'
                ? 'bg-white text-gray-900 shadow-sm font-semibold'
                : 'text-gray-500 hover:text-gray-900 font-medium'
            }`}
          >
            Document
          </button>
          <button
            onClick={() => onViewModeChange('both')}
            className={`px-4 py-1 text-xs rounded-lg transition-all ${
              viewMode === 'both'
                ? 'bg-white text-gray-900 shadow-sm font-semibold'
                : 'text-gray-500 hover:text-gray-900 font-medium'
            }`}
          >
            Both
          </button>
          <button
            onClick={() => onViewModeChange('canvas')}
            className={`px-4 py-1 text-xs rounded-lg transition-all ${
              viewMode === 'canvas'
                ? 'bg-white text-gray-900 shadow-sm font-semibold'
                : 'text-gray-500 hover:text-gray-900 font-medium'
            }`}
          >
            Canvas
          </button>
        </div>
      </div>

      {/* Right Actions matching screenshot: ⌘K, Share, Close, message icon, plus Pasca-MVP tools */}
      <div className="flex items-center space-x-2 min-w-[240px] justify-end text-xs">
        {/* Pasca-MVP: Swimlane toggle */}
        <button
          onClick={onToggleSwimlane}
          className={`px-2.5 py-1 rounded-lg border font-medium flex items-center space-x-1.5 transition-colors ${
            isSwimlane
              ? 'bg-blue-50 border-blue-300 text-blue-700'
              : 'border-gray-200 text-gray-600 hover:bg-gray-50'
          }`}
          title="Beralih ke layout Multi-Lane Swimlane"
        >
          <Layers size={13} />
          <span>{isSwimlane ? 'Swimlane ON' : 'Swimlane'}</span>
        </button>

        {/* Pasca-MVP: Simulation Runner */}
        {onOpenSimulationModal && (
          <button
            onClick={onOpenSimulationModal}
            className="px-2.5 py-1 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium flex items-center space-x-1 transition-colors"
            title="Simulasi Token & Deployment Camunda"
          >
            <Play size={12} className="text-emerald-600" />
            <span>Simulasi</span>
          </button>
        )}

        {/* Pasca-MVP: Linter & Validator */}
        {onOpenValidationModal && (
          <button
            onClick={onOpenValidationModal}
            className="px-2.5 py-1 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium flex items-center space-x-1 transition-colors"
            title="Validasi Skema XSD BPMN 2.0"
          >
            <ShieldCheck size={13} className="text-blue-600" />
            <span>Validasi</span>
          </button>
        )}

        {/* Export Button */}
        <div className="relative">
          <button
            onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
            disabled={!hasDiagram}
            className={`px-3 py-1 rounded-lg font-medium flex items-center space-x-1 transition-all ${
              hasDiagram
                ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-sm'
                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
            }`}
            title="Unduh file BPMN 2.0 XML"
          >
            <Download size={13} />
            <span>Export</span>
            <ChevronDown size={11} />
          </button>

          {isExportMenuOpen && hasDiagram && (
            <div
              className="absolute right-0 top-full mt-1.5 w-44 bg-white border border-gray-200 rounded-xl shadow-xl py-1 z-50 text-xs"
              onMouseLeave={() => setIsExportMenuOpen(false)}
            >
              <button
                onClick={() => {
                  setIsExportMenuOpen(false);
                  onExportBpmn();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-blue-50 text-gray-700 hover:text-blue-700 font-medium flex items-center justify-between"
              >
                <span>Unduh .bpmn (XML)</span>
              </button>
              {onExportSvg && (
                <button
                  onClick={() => {
                    setIsExportMenuOpen(false);
                    onExportSvg();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-50 text-gray-700 hover:text-blue-700 font-medium flex items-center justify-between"
                >
                  <span>Unduh .svg (Gambar)</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Close Esc Button matching screenshot */}
        <button
          onClick={onToggleChat}
          className="px-2.5 py-1 border border-gray-200 hover:bg-gray-50 rounded-lg text-gray-700 font-medium flex items-center space-x-1"
          title="Toggle Panel Chat"
        >
          <Sparkles size={12} className="text-gray-500" />
          <span>{isChatOpen ? 'Close' : 'Chat'}</span>
          <span className="text-[10px] text-gray-400">Esc</span>
        </button>
      </div>
    </header>
  );
};

