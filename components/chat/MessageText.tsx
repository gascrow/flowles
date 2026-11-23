'use client';

import React from 'react';
import { modelLabel } from '@/lib/ai/models';

/**
 * Light Markdown for chat replies: paragraphs, "-"/"*" and numbered lists, **bold**, `code`, and
 * source markers like [R1] (rendered as small badges). Built as React elements, never as raw HTML.
 * A first line "[model-id]" (which model answered) is shown as a small label.
 */
export const MessageText: React.FC<{ text: string; onSourceClick?: (id: string) => void }> = ({ text, onSourceClick }) => {
  let body = text;
  let model: string | null = null;
  const head = body.match(/^\[([^\]\n]{2,80})\]\n/);
  if (head && !/^R\d+$/.test(head[1])) {
    model = head[1];
    body = body.slice(head[0].length);
  }

  const blocks: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push(<p key={`p${blocks.length}`}>{inline(para.join('\n'), onSourceClick)}</p>);
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((it, i) => <li key={i}>{inline(it, onSourceClick)}</li>);
    blocks.push(
      list.ordered ? (
        <ol key={`l${blocks.length}`} className="list-decimal pl-5 space-y-0.5">{items}</ol>
      ) : (
        <ul key={`l${blocks.length}`} className="list-disc pl-5 space-y-0.5">{items}</ul>
      )
    );
    list = null;
  };

  for (const line of body.split('\n')) {
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      flushPara();
      const ordered = Boolean(numbered);
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((bullet || numbered)![1]);
    } else if (!line.trim()) {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();

  return (
    <div className="space-y-1.5">
      {model && (
        <span className="inline-block text-[10px] text-neutral-400 dark:text-neutral-500" title={model}>
          {modelLabel(model)}
        </span>
      )}
      {blocks}
    </div>
  );
};

function inline(text: string, onSourceClick?: (id: string) => void): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[R\d+\])/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const token = m[0];
    if (token.startsWith('**')) out.push(<strong key={out.length}>{token.slice(2, -2)}</strong>);
    else if (token.startsWith('`'))
      out.push(
        <code key={out.length} className="px-1 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[0.92em]">
          {token.slice(1, -1)}
        </code>
      );
    else {
      const id = token.slice(1, -1);
      out.push(
        <button
          key={out.length}
          type="button"
          onClick={() => onSourceClick?.(id)}
          className="mx-0.5 px-1 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[0.85em] font-semibold align-baseline hover:underline"
          title="Lihat sumber"
        >
          {id}
        </button>
      );
    }
    last = m.index + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
