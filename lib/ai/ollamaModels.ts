/** Ollama model names: "qwen2.5:7b", "library/llama3.1:8b-instruct-q4_K_M", "hf.co/org/model:tag". */
export function validModelName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim();
  return /^[a-zA-Z0-9][\w.\-/]{0,120}(:[\w.\-]{1,60})?$/.test(name) && !name.includes('..') ? name : null;
}

/** Models suggested to admins, with the memory they need. */
export const SUGGESTED_MODELS = [
  { name: 'qwen2.5:3b', size: '1,9 GB', ram: 'RAM 8 GB', note: 'Paling ringan yang masih bisa membuat diagram.' },
  { name: 'qwen2.5:7b', size: '4,7 GB', ram: 'RAM 16 GB', note: 'Disarankan untuk produksi on-premise.' },
  { name: 'qwen2.5:14b', size: '9 GB', ram: 'RAM 32 GB atau GPU', note: 'Akurasi lebih tinggi, lebih lambat.' },
  { name: 'llama3.1:8b', size: '4,9 GB', ram: 'RAM 16 GB', note: 'Alternatif umum dari Meta.' },
];
