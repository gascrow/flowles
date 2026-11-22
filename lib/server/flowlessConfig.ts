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
}

const DATA_DIR = path.join(process.cwd(), '.data');
const RUNTIME_PATH = path.join(DATA_DIR, 'flowless-runtime.json');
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

/** Env wins when set; otherwise runtime file. Never returns token in status helpers. */
export async function readFlowlessConfig(): Promise<FlowlessResolvedConfig> {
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

  return {
    baseUrl,
    apiToken: envToken,
    modelId: envModel,
    source: 'none',
  };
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
