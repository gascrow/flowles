'use client';

import React, { useState } from 'react';
import {
  Plus,
  Type,
  List,
  ListOrdered,
  CheckSquare,
  Code2,
  Quote,
  AlignLeft,
  Link2,
  Sparkles,
  ChevronDown,
} from 'lucide-react';

interface DocsPanelProps {
  currentText: string;
  onUpdateText: (text: string) => void;
  onGenerateBpmn: (text: string) => void;
  title: string;
  onTitleChange: (title: string) => void;
}

export const DocsPanel: React.FC<DocsPanelProps> = ({
  currentText,
  onUpdateText,
  onGenerateBpmn,
  title,
  onTitleChange,
}) => {
  const [isTypographyMenuOpen, setIsTypographyMenuOpen] = useState(false);

  const insertFormatting = (prefix: string, suffix: string = '') => {
    onUpdateText(`${currentText}\n${prefix} `);
  };

  return (
    <div className="w-full h-full flex flex-col bg-white dark:bg-neutral-900 select-text relative transition-colors">
      {/* Document Content Area */}
      <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 sm:py-8 space-y-4">
        {/* Document Title */}
        <input
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder="Untitled File"
          className="w-full text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white placeholder-neutral-300 dark:placeholder-neutral-600 outline-none bg-transparent"
        />

        {/* Subtitle / Shortcut Hint */}
        <p className="text-xs text-neutral-400 dark:text-neutral-500 font-normal">
          Type your notes or document here — style with markdown or{' '}
          <span className="text-neutral-700 dark:text-neutral-300 cursor-pointer hover:underline font-medium">
            shortcuts (⌘/)
          </span>
        </p>

        {/* Main Document Text Area */}
        <textarea
          value={currentText}
          onChange={(e) => onUpdateText(e.target.value)}
          placeholder={`1. Tujuan Prosedur:\n...\n2. Pihak Terkait:\n- Karyawan\n- Manajer\n\n3. Langkah-langkah:\na. Karyawan mengajukan berkas\nb. Manajer memeriksa kelengkapan...`}
          className="w-full h-[calc(100%-120px)] text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 placeholder-neutral-300 dark:placeholder-neutral-600 outline-none resize-none font-sans leading-relaxed pt-2 bg-transparent"
        />
      </div>

      {/* Bottom Formatting Toolbar */}
      <div className="h-12 border-t border-neutral-100 dark:border-neutral-800 px-4 flex items-center justify-between bg-white dark:bg-neutral-900 text-neutral-500 dark:text-neutral-400 text-xs transition-colors">
        <div className="flex items-center space-x-2">
          {/* Add block */}
          <button
            onClick={() => insertFormatting('\n### ')}
            className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 transition-colors"
            title="Tambah Blok"
          >
            <Plus size={20} />
          </button>

          {/* Typography dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsTypographyMenuOpen(!isTypographyMenuOpen)}
              className="flex items-center space-x-0.5 p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 transition-colors"
              title="Gaya Teks"
            >
              <Type size={19} />
              <ChevronDown size={11} className="opacity-70" />
            </button>

            {isTypographyMenuOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setIsTypographyMenuOpen(false)} />
                <div
                  className="absolute bottom-full left-0 mb-1 w-32 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-lg py-1 z-30 text-xs text-neutral-800 dark:text-neutral-200 animate-in fade-in zoom-in-95"
                >
                  <button
                    onClick={() => {
                      insertFormatting('# ');
                      setIsTypographyMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-bold"
                  >
                    Heading 1
                  </button>
                  <button
                    onClick={() => {
                      insertFormatting('## ');
                      setIsTypographyMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-semibold"
                  >
                    Heading 2
                  </button>
                  <button
                    onClick={() => {
                      insertFormatting('### ');
                      setIsTypographyMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium"
                  >
                    Heading 3
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="w-[1px] h-3.5 bg-neutral-200 dark:bg-neutral-800 mx-0.5" />

          {/* Bullet List */}
          <button
            onClick={() => insertFormatting('- ')}
            className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 transition-colors"
            title="Bullet List"
          >
            <List size={19} />
          </button>

          {/* Numbered List */}
          <button
            onClick={() => insertFormatting('1. ')}
            className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 transition-colors"
            title="Numbered List"
          >
            <ListOrdered size={19} />
          </button>

          {/* Checklist */}
          <button
            onClick={() => insertFormatting('- [ ] ')}
            className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 transition-colors"
            title="Checklist"
          >
            <CheckSquare size={19} />
          </button>

          {/* Code block */}
          <button
            onClick={() => insertFormatting('```\n', '\n```')}
            className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 transition-colors"
            title="Code Block"
          >
            <Code2 size={19} />
          </button>

          {/* Quote / Indent */}
          <button
            onClick={() => insertFormatting('> ')}
            className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 transition-colors"
            title="Quote"
          >
            <Quote size={18} />
          </button>

          <button
            onClick={() => insertFormatting('   ')}
            className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 transition-colors"
            title="Indent"
          >
            <AlignLeft size={18} />
          </button>

          {/* Link */}
          <button
            onClick={() => insertFormatting('[Teks Link](https://)')}
            className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 transition-colors"
            title="Link"
          >
            <Link2 size={19} />
          </button>

          <div className="w-[1px] h-3.5 bg-neutral-200 dark:bg-neutral-800 mx-0.5" />

          {/* AI Sparkle action */}
          <button
            onClick={() => onGenerateBpmn(currentText)}
            className="p-1 rounded hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-600 dark:text-blue-400 transition-colors"
            title="Generate BPMN Diagram dari Naskah SOP Ini"
          >
            <Sparkles size={19} />
          </button>
        </div>
      </div>
    </div>
  );
};
