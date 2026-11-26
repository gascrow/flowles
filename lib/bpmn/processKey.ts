/**
 * Process id (the engine's process definition key) from the SOP name: each SOP becomes its own process
 * in the engine instead of a new version of one shared process.
 */
export const LEGACY_PROCESS_ID = 'Process_SOP2Flow_1';

export function processKey(name?: string): string {
  const slug = (name || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return slug ? `Process_${slug}` : 'Process_SOP';
}
