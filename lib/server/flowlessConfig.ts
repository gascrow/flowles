import { promises as fs } from 'fs';
import path from 'path';

/** Where the service token comes from: Admin > Koneksi AI ('file'), the .env bootstrap, or nowhere. */
export type FlowlessConfigSource = 'env' | 'file' | 'none';

/** Service token saved from Admin > Koneksi AI ("Hubungkan layanan"). Never sent to the browser. */
export interface FlowlessRuntimeFile {
  apiToken: string;
  /** Older files also held the main model; the model choice now lives in flowless-models.json. */
  modelId?: string;
  /** Unix seconds; 0 when unknown. */
  expiresAt?: number;
  updatedAt: string;
}

export interface FlowlessResolvedConfig {
  baseUrl: string;
  apiToken: string;
  modelId: string;
  source: FlowlessConfigSource;
  /** Backup models tried in order when the main model is out of quota, busy or failing. */
  fallbackModels: string[];
  /** Where the model choice comes from: the admin UI (models file) or env/runtime defaults. */
  modelSource: 'admin' | 'default';
}

/** Model choice saved from Admin > Koneksi AI. Takes precedence over FLOWLESS_MODEL_ID / FALLBACK. */
export interface FlowlessModelChoice {
  modelId: string;
  fallbackModels: string[];
  /** Users may also pick any model installed on the on-premise (Ollama) server. Default on. */
  allowLocalModels: boolean;
  updatedAt: string;
}


export async function readModelChoice(): Promise<FlowlessModelChoice | null> {
  try {
    const parsed = JSON.parse(await fs.readFile(MODELS_PATH, 'utf8'));
    if (typeof parsed.modelId !== 'string' || !parsed.modelId.trim()) return null;
    return {
      modelId: parsed.modelId.trim(),
      fallbackModels: Array.isArray(parsed.fallbackModels)
        ? parsed.fallbackModels.filter((m: unknown) => typeof m === 'string' && m.trim()).map((m: string) => m.trim())
        : [],
      allowLocalModels: parsed.allowLocalModels !== false,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return null;
  }
}

export async function writeModelChoice(modelId: string, fallbackModels: string[], allowLocalModels = true): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const payload: FlowlessModelChoice = {
    modelId: modelId.trim(),
    fallbackModels: Array.from(new Set(fallbackModels.map((m) => m.trim()).filter((m) => m && m !== modelId.trim()))),
    allowLocalModels,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(MODELS_PATH, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
}

const envFallbacks = () =>
  envOrEmpty('FLOWLESS_FALLBACK_MODELS')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);

const DATA_DIR = path.join(process.cwd(), '.data');
const RUNTIME_PATH = path.join(DATA_DIR, 'flowless-runtime.json');
const MODELS_PATH = path.join(DATA_DIR, 'flowless-models.json');
const DEFAULT_BASE = 'http://127.0.0.1:8080';

function envOrEmpty(key: string): string {
  return (process.env[key] || '').trim();
}

export function getFlowlessBaseUrl(): string {
  return envOrEmpty('FLOWLESS_BASE_URL') || DEFAULT_BASE;
}

export function runtimeFilePath(): string {
  return RUNTIME_PATH;
}

export async function readRuntimeFile(): Promise<FlowlessRuntimeFile | null> {
  try {
    const parsed = JSON.parse(await fs.readFile(RUNTIME_PATH, 'utf8')) as Partial<FlowlessRuntimeFile>;
    if (typeof parsed.apiToken !== 'string' || !parsed.apiToken.trim()) return null;
    return {
      apiToken: parsed.apiToken.trim(),
      modelId: typeof parsed.modelId === 'string' && parsed.modelId.trim() ? parsed.modelId.trim() : undefined,
      expiresAt: typeof parsed.expiresAt === 'number' ? parsed.expiresAt : tokenExpiry(parsed.apiToken),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/** Expiry (unix seconds) read from a JWT payload, without verifying it; 0 when it has none. */
export function tokenExpiry(token: string | undefined): number {
  try {
    const payload = JSON.parse(Buffer.from((token || '').split('.')[1] || '', 'base64url').toString('utf8'));
    return typeof payload.exp === 'number' ? payload.exp : 0;
  } catch {
    return 0;
  }
}

/**
 * Admin > Koneksi AI is the source of truth: the service token and model choice saved there win.
 * FLOWLESS_API_TOKEN / FLOWLESS_MODEL_ID / FLOWLESS_FALLBACK_MODELS in .env are only the first-run
 * bootstrap, used until the admin connects the service and saves a model choice.
 */
export async function readFlowlessConfig(): Promise<FlowlessResolvedConfig & { allowLocalModels: boolean }> {
  const base = await readTokenAndDefaultModel();
  const choice = await readModelChoice();
  if (choice) {
    return { ...base, modelId: choice.modelId, fallbackModels: choice.fallbackModels, modelSource: 'admin', allowLocalModels: choice.allowLocalModels };
  }
  return { ...base, fallbackModels: envFallbacks(), modelSource: 'default', allowLocalModels: true };
}

async function readTokenAndDefaultModel(): Promise<Omit<FlowlessResolvedConfig, 'fallbackModels' | 'modelSource'>> {
  const baseUrl = getFlowlessBaseUrl();
  const envToken = envOrEmpty('FLOWLESS_API_TOKEN');
  const envModel = envOrEmpty('FLOWLESS_MODEL_ID');
  const file = await readRuntimeFile();
  if (file) return { baseUrl, apiToken: file.apiToken, modelId: file.modelId || envModel, source: 'file' };
  return { baseUrl, apiToken: envToken, modelId: envModel, source: envToken ? 'env' : 'none' };
}

export async function getFlowlessConfigStatus(): Promise<{
  configured: boolean;
  modelId: string | null;
  source: FlowlessConfigSource;
  baseUrl: string;
  /** Unix seconds when the service token expires; 0 when unknown. */
  expiresAt: number;
}> {
  const cfg = await readFlowlessConfig();
  const configured = Boolean(cfg.apiToken && cfg.modelId);
  return {
    configured,
    modelId: cfg.modelId || null,
    source: cfg.apiToken ? cfg.source : 'none',
    baseUrl: cfg.baseUrl,
    expiresAt: tokenExpiry(cfg.apiToken),
  };
}

/** Save the service token minted in Admin > Koneksi AI (file mode 0600, never returned to the browser). */
export async function writeServiceToken(apiToken: string, expiresAt: number): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const payload: FlowlessRuntimeFile = { apiToken: apiToken.trim(), expiresAt, updatedAt: new Date().toISOString() };
  await fs.writeFile(RUNTIME_PATH, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
}
