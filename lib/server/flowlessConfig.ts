import { promises as fs } from 'fs';
import path from 'path';

export type FlowlessConfigSource = 'env' | 'file' | 'none';

export interface FlowlessRuntimeFile {
  apiToken: string;
  modelId: string;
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
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return null;
  }
}

export async function writeModelChoice(modelId: string, fallbackModels: string[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const payload: FlowlessModelChoice = {
    modelId: modelId.trim(),
    fallbackModels: Array.from(new Set(fallbackModels.map((m) => m.trim()).filter((m) => m && m !== modelId.trim()))),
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
    const raw = await fs.readFile(RUNTIME_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<FlowlessRuntimeFile>;
    if (
      typeof parsed.apiToken !== 'string' ||
      !parsed.apiToken.trim() ||
      typeof parsed.modelId !== 'string' ||
      !parsed.modelId.trim()
    ) {
      return null;
    }
    return {
      apiToken: parsed.apiToken.trim(),
      modelId: parsed.modelId.trim(),
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Token: env wins when set, otherwise the runtime file. Model: the admin's choice from Koneksi AI wins,
 * then env, then the runtime file. Never returns the token in status helpers.
 */
export async function readFlowlessConfig(): Promise<FlowlessResolvedConfig> {
  const base = await readTokenAndDefaultModel();
  const choice = await readModelChoice();
  if (choice) {
    return { ...base, modelId: choice.modelId, fallbackModels: choice.fallbackModels, modelSource: 'admin' };
  }
  return { ...base, fallbackModels: envFallbacks(), modelSource: 'default' };
}

async function readTokenAndDefaultModel(): Promise<Omit<FlowlessResolvedConfig, 'fallbackModels' | 'modelSource'>> {
  const baseUrl = getFlowlessBaseUrl();
  const envToken = envOrEmpty('FLOWLESS_API_TOKEN');
  const envModel = envOrEmpty('FLOWLESS_MODEL_ID');

  if (envToken && envModel) {
    return { baseUrl, apiToken: envToken, modelId: envModel, source: 'env' };
  }

  const file = await readRuntimeFile();
  if (file) {
    return {
      baseUrl,
      apiToken: envToken || file.apiToken,
      modelId: envModel || file.modelId,
      source: 'file',
    };
  }

  return { baseUrl, apiToken: envToken, modelId: envModel, source: envToken ? 'env' : 'none' };
}

export async function getFlowlessConfigStatus(): Promise<{
  configured: boolean;
  modelId: string | null;
  source: FlowlessConfigSource;
  baseUrl: string;
}> {
  const cfg = await readFlowlessConfig();
  const configured = Boolean(cfg.apiToken && cfg.modelId);
  return {
    configured,
    modelId: configured ? cfg.modelId : null,
    source: configured ? cfg.source : 'none',
    baseUrl: cfg.baseUrl,
  };
}

export async function writeFlowlessConfig(input: {
  apiToken: string;
  modelId: string;
}): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const payload: FlowlessRuntimeFile = {
    apiToken: input.apiToken.trim(),
    modelId: input.modelId.trim(),
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(RUNTIME_PATH, JSON.stringify(payload, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}
