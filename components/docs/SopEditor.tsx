'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FileText, PenLine } from 'lucide-react';
import { useOrgType } from '@/lib/persona';
import { useChatModel } from '@/lib/ai/modelSelection';
import { currentSection, instantHint, nextStepNumber, patternStepSuggestion, sopTemplate } from '@/lib/sop/writingAid';
import { useWorkspaceSettings } from '@/lib/workspace/settings';
import { ShimmerText } from '@/components/ui/AiWorking';

interface Props {
  value: string;
  onChange: (text: string) => void;
  title: string;
}

/**
 * SOP text editor with a writing aid: start from a template (purpose, people involved, steps), and
 * when the cursor is at the end of the text a grey suggestion shows what could come next. Hints for
 * the purpose and the people involved are instant; the next step is suggested by the AI after a short
 * pause. Tab accepts the suggestion, Esc hides it, and typing simply continues.
 */
export const SopEditor: React.FC<Props> = ({ value, onChange, title }) => {
  const { orgType } = useOrgType();
  const { model } = useChatModel();
  const { settings } = useWorkspaceSettings();
  const aiMode = settings.writingAi;
  const ref = useRef<HTMLTextAreaElement>(null);
  // Cursor position; the aid works when the cursor is at the end of a line.
  const [caret, setCaret] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);
  const [aiText, setAiText] = useState<{ for: string; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // The textarea grows with its text, so the grey suggestion behind it stays aligned.
  const grow = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, window.innerHeight * 0.5)}px`;
  }, []);
  useLayoutEffect(grow, [value, grow]);

  const atLineEnd = caret !== null && (caret === value.length || value[caret] === '\n');
  const before = caret === null ? value : value.slice(0, caret);
  const after = caret === null ? '' : value.slice(caret);
  const contextKey = `${caret}|${value}`;
  const section = currentSection(before);
  const stepNo = nextStepNumber(before);
  const hint = instantHint(before, orgType);
  const wantsAi = section === 'langkah' && stepNo !== null;
  // Next step: the AI's suggestion when there is one for this spot, else the free pattern suggestion.
  const fromAi = aiText && aiText.for === contextKey ? aiText.text : '';
  const pattern = wantsAi ? patternStepSuggestion(before, orgType) || '' : '';
  const ghost = !focused || !atLineEnd || dismissedFor === contextKey ? '' : hint || fromAi || pattern;
  const ghostFromPattern = Boolean(ghost) && !hint && !fromAi;

  // The grey text must fit on the cursor's line, or it would cover the lines below (the textarea text
  // does not move for it). Measure with the editor's font and cut it with "…"; Tab still inserts all.
  const [inlineGhost, setInlineGhost] = useState('');
  useLayoutEffect(() => {
    const el = ref.current;
    if (!ghost || !el) {
      setInlineGhost('');
      return;
    }
    const style = getComputedStyle(el);
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) {
      setInlineGhost(ghost);
      return;
    }
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const line = before.split('\n').pop() || '';
    const free = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - ctx.measureText(line).width - 6;
    if (ctx.measureText(ghost).width <= free) {
      setInlineGhost(ghost);
      return;
    }
    let cut = ghost;
    while (cut.length > 1 && ctx.measureText(`${cut}…`).width > free) cut = cut.slice(0, -1);
    setInlineGhost(free > 20 ? `${cut.trimEnd()}…` : '');
  }, [ghost, before]);

  const requestSuggestion = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    const forKey = contextKey;
    try {
      const res = await fetch('/api/sop-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: before, model: model || undefined }),
        signal: controller.signal,
      });
      const json = await res.json();
      if (res.ok && json.suggestion) setAiText({ for: forKey, text: String(json.suggestion) });
    } catch {
      // no suggestion; the user keeps typing
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }, [before, contextKey, model]);

  // Ask for the next step after a short pause at "N. " in the step list.
  useEffect(() => {
    // Only in 'AI otomatis' mode does a pause ask the AI (each request uses tokens).
    if (aiMode !== 'auto' || !focused || !atLineEnd || !wantsAi || dismissedFor === contextKey || (aiText && aiText.for === contextKey)) return;
    const id = setTimeout(requestSuggestion, 1200);
    return () => clearTimeout(id);
  }, [aiMode, contextKey, focused, atLineEnd, wantsAi, dismissedFor, aiText, requestSuggestion]);
  useEffect(() => () => abortRef.current?.abort(), []);

  const accept = () => {
    if (!ghost) return;
    let insert = ghost;
    // In the step list, continue with the next number; under people involved, a new list item.
    if (wantsAi && stepNo !== null) insert += `\n${stepNo + 1}. `;
    else if (section === 'pihak') insert += '\n- ';
    // Keep a blank line between the purpose and the next heading.
    else if (section === 'tujuan' && /^\n[^\n]/.test(after)) insert += '\n';
    const next = before + insert + after;
    const pos = before.length + insert.length;
    onChange(next);
    requestAnimationFrame(() => {
      const el = ref.current;
      if (el) {
        el.focus();
        el.setSelectionRange(pos, pos);
        setCaret(pos);
      }
    });
  };

  const trackCaret = () => {
    const el = ref.current;
    if (el) setCaret(el.selectionStart === el.selectionEnd ? el.selectionStart : null);
  };

  const insertTemplate = () => {
    const t = sopTemplate(title, orgType);
    onChange(t);
    requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      // Put the cursor on the line under "Tujuan:".
      const pos = t.indexOf('Tujuan:\n') + 'Tujuan:\n'.length;
      el.focus();
      el.setSelectionRange(pos, pos);
      trackCaret();
    });
  };

  const textClass = 'w-full text-xs sm:text-sm font-sans leading-relaxed pt-2 whitespace-pre-wrap break-words';

  return (
    <div className="space-y-2">
      {!value.trim() && (
        <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 p-3 flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0">
            <FileText size={15} className="text-neutral-600 dark:text-neutral-300" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-neutral-900 dark:text-white">Bingung mulai dari mana?</p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Pakai kerangka Tujuan, Pihak yang terlibat, dan Langkah-langkah. Saran muncul sambil Anda menulis.</p>
          </div>
          <button onClick={insertTemplate} className="shrink-0 text-[11px] px-2.5 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium">
            Pakai template
          </button>
        </div>
      )}

      <div className="relative">
        {/* Same text, invisible, followed by the grey suggestion: sits exactly behind the textarea. */}
        <div aria-hidden className={`${textClass} absolute inset-0 pointer-events-none text-transparent`}>
          {before}
          {inlineGhost && <span className="text-neutral-400 dark:text-neutral-500">{inlineGhost}</span>}
          {after}
        </div>
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            requestAnimationFrame(trackCaret);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Tab' && ghost) {
              e.preventDefault();
              accept();
            } else if (e.key === 'Escape' && ghost) {
              setDismissedFor(contextKey);
            }
          }}
          onKeyUp={trackCaret}
          onClick={trackCaret}
          onSelect={trackCaret}
          onFocus={() => {
            setFocused(true);
            requestAnimationFrame(trackCaret);
          }}
          onBlur={() => setFocused(false)}
          placeholder="Tulis atau tempel naskah SOP di sini..."
          className={`${textClass} relative block min-h-[50vh] bg-transparent text-neutral-900 dark:text-neutral-100 placeholder-neutral-300 dark:placeholder-neutral-600 outline-none resize-none overflow-hidden`}
        />
      </div>

      {/* Writing aid status: what Tab does, or that a suggestion is on its way */}
      {focused && atLineEnd && (ghost || loading || wantsAi) && (
        <div className="sticky bottom-0 flex items-center gap-2 text-[10px] text-neutral-500 dark:text-neutral-400 bg-white/90 dark:bg-neutral-900/90 py-1">
          <PenLine size={11} />
          {loading && !ghost ? (
            <ShimmerText>Menyiapkan saran langkah berikutnya</ShimmerText>
          ) : ghost ? (
            <span className="min-w-0">
              {inlineGhost !== ghost && <span className="text-neutral-600 dark:text-neutral-300">Saran: {ghost} · </span>}
              <kbd className="px-1 rounded border border-neutral-300 dark:border-neutral-600 font-sans">Tab</kbd> pakai saran ·{' '}
              <kbd className="px-1 rounded border border-neutral-300 dark:border-neutral-600 font-sans">Esc</kbd> abaikan
              {ghostFromPattern && <span className="text-neutral-400"> · saran pola, tanpa AI</span>}
            </span>
          ) : null}
          {wantsAi && aiMode !== 'pattern' && !loading && !fromAi && (
            <button onMouseDown={(e) => e.preventDefault()} onClick={requestSuggestion} className="ml-auto shrink-0 underline underline-offset-2" title="Meminta saran yang lebih kontekstual dari AI (memakai token)">
              Sarankan dengan AI
            </button>
          )}
        </div>
      )}
    </div>
  );
};
