'use client';

import { useEffect, useState } from 'react';
import type { ViewMode } from '../types/process';

/** Editor (User Tools) preferences, stored per browser like VS Code's user settings. */
export interface WorkspaceSettings {
  /** Show the process log panel at the bottom. */
  showLog: boolean;
  /** Open the log automatically while the AI builds or changes a diagram. */
  autoOpenLog: boolean;
  /** View when the editor opens. */
  defaultView: ViewMode;
  /** Swimlane (one lane per job title) when the editor opens. */
  defaultSwimlane: boolean;
  /** Draw a newly generated diagram from start to end with a short delay. */
  animateDrawing: boolean;
  /**
   * Next-step suggestions while writing the SOP: 'pattern' never uses the AI (no tokens); 'manual'
   * shows pattern suggestions and asks the AI only when the user clicks; 'auto' asks the AI after a pause.
   */
  writingAi: WritingAi;
}

export type WritingAi = 'pattern' | 'manual' | 'auto';
const WRITING_AI: WritingAi[] = ['pattern', 'manual', 'auto'];

export const DEFAULT_SETTINGS: WorkspaceSettings = { showLog: true, autoOpenLog: true, defaultView: 'both', defaultSwimlane: false, animateDrawing: true, writingAi: 'manual' };

const KEY = 'flowles.workspaceSettings';
const EVENT = 'flowles:workspaceSettings';
const VIEWS: ViewMode[] = ['document', 'both', 'canvas'];

export function parseSettings(raw: unknown): WorkspaceSettings {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    showLog: typeof r.showLog === 'boolean' ? r.showLog : DEFAULT_SETTINGS.showLog,
    autoOpenLog: typeof r.autoOpenLog === 'boolean' ? r.autoOpenLog : DEFAULT_SETTINGS.autoOpenLog,
    defaultView: VIEWS.includes(r.defaultView as ViewMode) ? (r.defaultView as ViewMode) : DEFAULT_SETTINGS.defaultView,
    defaultSwimlane: typeof r.defaultSwimlane === 'boolean' ? r.defaultSwimlane : DEFAULT_SETTINGS.defaultSwimlane,
    animateDrawing: typeof r.animateDrawing === 'boolean' ? r.animateDrawing : DEFAULT_SETTINGS.animateDrawing,
    writingAi: WRITING_AI.includes(r.writingAi as WritingAi) ? (r.writingAi as WritingAi) : DEFAULT_SETTINGS.writingAi,
  };
}

function read(): WorkspaceSettings {
  try {
    return parseSettings(JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** `loaded` turns true once the stored settings are read (so defaults can be applied once). */
export function useWorkspaceSettings(): { settings: WorkspaceSettings; loaded: boolean; update: (patch: Partial<WorkspaceSettings>) => void } {
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setSettings(read());
    setLoaded(true);
    const onChange = (e: Event) => setSettings((e as CustomEvent<WorkspaceSettings>).detail);
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);
  const update = (patch: Partial<WorkspaceSettings>) => {
    const next = { ...read(), ...patch };
    setSettings(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // blocked storage: lasts for this page view
    }
    window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
  };
  return { settings, loaded, update };
}
