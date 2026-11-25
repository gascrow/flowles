import type { PipelineEvent } from './pipelineLog';

/**
 * What the pipeline is doing now, in plain words, from the last real log line: each stage is logged
 * when it finishes or starts, so the label names the work that follows it.
 */
const AFTER_STAGE: Record<string, string> = {
  mulai: 'Membaca naskah SOP',
  input: 'Membaca naskah SOP',
  unggah: 'Membaca berkas',
  referensi: 'Mencari di Pustaka Referensi',
  sumber: 'Memeriksa sumber kutipan',
  ekstraksi: 'Model AI menyusun langkah, pelaksana, dan keputusan',
  perubahan: 'Model AI menerapkan perubahan',
  model: 'Memeriksa jawaban model',
  validasi: 'Memeriksa kualitas dengan aturan bpmn.id',
  kualitas: 'Memeriksa kualitas dengan aturan bpmn.id',
  perbaikan: 'AI memperbaiki temuan kualitas',
  normalisasi: 'Menyiapkan BPMN yang executable',
  executable: 'Menyiapkan BPMN yang executable',
  sla: 'Validasi akhir dengan bpmnlint',
  bpmnlint: 'Menggambar diagram',
  asisten: 'Asisten menyusun jawaban',
};

export function liveStageLabel(events: PipelineEvent[], fallback: string): string {
  const last = events[events.length - 1];
  if (!last) return fallback;
  if (last.stage === 'model' && last.level === 'warn') return 'Model sibuk, mencoba model lain';
  return AFTER_STAGE[last.stage] || fallback;
}
