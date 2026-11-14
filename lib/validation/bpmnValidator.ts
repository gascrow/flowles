import { SOPProcessExtraction, ValidationIssue } from '../types/process';

/**
 * Validates BPMN schema and business rules (Pasca-MVP XSD & Linter validator)
 */
export function validateBpmnProcess(processData: SOPProcessExtraction): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { elements, flows } = processData;

  const startEvents = elements.filter((el) => el.type === 'startEvent');
  const endEvents = elements.filter((el) => el.type === 'endEvent');

  // Rule 1: Must have exactly 1 Start Event
  if (startEvents.length === 0) {
    issues.push({
      id: 'err_no_start',
      severity: 'error',
      message: 'Diagram tidak memiliki Start Event (titik awal proses).',
      autoFixable: true,
    });
  }

  // Rule 2: Must have at least 1 End Event
  if (endEvents.length === 0) {
    issues.push({
      id: 'err_no_end',
      severity: 'error',
      message: 'Diagram tidak memiliki End Event (titik akhir proses).',
      autoFixable: true,
    });
  }

  // Rule 3: Check disconnected / orphan elements
  elements.forEach((el) => {
    const hasIncoming = flows.some((f) => f.targetRef === el.id);
    const hasOutgoing = flows.some((f) => f.sourceRef === el.id);

    if (el.type === 'startEvent' && !hasOutgoing) {
      issues.push({
        id: `err_start_no_out_${el.id}`,
        severity: 'error',
        message: `Start Event "${el.name}" tidak memiliki alur keluar (outgoing flow).`,
        elementId: el.id,
        autoFixable: true,
      });
    }

    if (el.type === 'endEvent' && !hasIncoming) {
      issues.push({
        id: `err_end_no_in_${el.id}`,
        severity: 'error',
        message: `End Event "${el.name}" tidak memiliki alur masuk (incoming flow).`,
        elementId: el.id,
        autoFixable: true,
      });
    }

    if (el.type !== 'startEvent' && el.type !== 'endEvent') {
      if (!hasIncoming && !hasOutgoing) {
        issues.push({
          id: `warn_orphan_${el.id}`,
          severity: 'warning',
          message: `Simpul "${el.name}" terisolasi tanpa relasi flow.`,
          elementId: el.id,
          autoFixable: true,
        });
      }
    }
  });

  // Rule 4: Exclusive Gateway branches
  const gateways = elements.filter((el) => el.type === 'exclusiveGateway');
  gateways.forEach((gw) => {
    const out = flows.filter((f) => f.sourceRef === gw.id);
    if (out.length < 2) {
      issues.push({
        id: `warn_gw_branches_${gw.id}`,
        severity: 'warning',
        message: `Gateway "${gw.name}" sebaiknya memiliki minimal 2 cabang keluar (misal: Disetujui / Ditolak).`,
        elementId: gw.id,
        autoFixable: true,
      });
    }
  });

  // Rule 5: "Rumus Baca BPMN" semantic labels
  const forbiddenEventLabels = new Set(['start', 'mulai', 'selesai', 'end']);
  const passiveHint = /di-|ter-|diterima|disetujui|ditolak|diajak|disampaikan/i;
  const activeStart = /^(mem|meny|meng|melakukan|verifikasi|proses|buat|kirim|terima|cek|periksa|ajukan|input|validasi)/i;

  elements.forEach((el) => {
    const label = (el.name || '').trim();
    const lower = label.toLowerCase();

    if (label && forbiddenEventLabels.has(lower)) {
      issues.push({
        id: `err_forbidden_label_${el.id}`,
        severity: 'error',
        message: `Label "${label}" dilarang. Peristiwa harus kata verba pasif sensorik; tugas harus kata kerja aktif.`,
        elementId: el.id,
        autoFixable: true,
      });
    }

    const isEvent =
      el.type === 'startEvent' || el.type === 'endEvent' ||
      el.type === 'boundaryTimerEvent' || el.type === 'boundaryErrorEvent';
    const isTask = el.type === 'userTask' || el.type === 'serviceTask';

    if (isEvent && label && !passiveHint.test(label)) {
      issues.push({
        id: `warn_event_passive_${el.id}`,
        severity: 'warning',
        message: `Peristiwa "${label}" sebaiknya pakai kata verba pasif sensorik (contoh: "Pengajuan Diterima").`,
        elementId: el.id,
        autoFixable: false,
      });
    }

    if (isTask && label && !activeStart.test(label)) {
      issues.push({
        id: `warn_task_active_${el.id}`,
        severity: 'warning',
        message: `Tugas "${label}" sebaiknya diawali kata kerja aktif (contoh: "Memverifikasi Dokumen").`,
        elementId: el.id,
        autoFixable: false,
      });
    }
  });

  // Rule 6: approval tasks should carry a boundary event (unexpected path)
  const hasBoundary = elements.some((el) => el.type === 'boundaryTimerEvent' || el.type === 'boundaryErrorEvent');
  const hasApproval = elements.some(
    (el) => (el.type === 'userTask' || el.type === 'serviceTask') && /setujui|persetujuan|approve|disetujui/i.test(el.name || '')
  );
  if (hasApproval && !hasBoundary) {
    issues.push({
      id: 'warn_no_boundary_event',
      severity: 'warning',
      message: 'Tugas persetujuan sebaiknya memiliki boundaryTimerEvent / boundaryErrorEvent (SLA timeout / escalasi).',
      autoFixable: false,
    });
  }

  return issues;
}

/**
 * Auto-repair BPMN process logic and flows
 */
export function autoRepairBpmnProcess(processData: SOPProcessExtraction): SOPProcessExtraction {
  const cloned: SOPProcessExtraction = JSON.parse(JSON.stringify(processData));

  // 1. Ensure Start Event exists
  let start = cloned.elements.find((el) => el.type === 'startEvent');
  if (!start) {
    start = {
      id: 'StartEvent_Auto',
      type: 'startEvent',
      name: 'Mulai',
      actor: 'Sistem',
    };
    cloned.elements.unshift(start);
  }

  // 2. Ensure End Event exists
  let end = cloned.elements.find((el) => el.type === 'endEvent');
  if (!end) {
    end = {
      id: 'EndEvent_Auto',
      type: 'endEvent',
      name: 'Selesai',
      actor: 'Sistem',
    };
    cloned.elements.push(end);
  }

  // 3. Connect start event if not connected
  const startHasOut = cloned.flows.some((f) => f.sourceRef === start!.id);
  if (!startHasOut) {
    const firstTask = cloned.elements.find((el) => el.id !== start!.id && el.id !== end!.id);
    if (firstTask) {
      cloned.flows.unshift({
        id: `Flow_Start_${firstTask.id}`,
        sourceRef: start!.id,
        targetRef: firstTask.id,
      });
    }
  }

  // 4. Connect orphan tasks
  cloned.elements.forEach((el) => {
    if (el.type === 'startEvent' || el.type === 'endEvent') return;
    const hasIncoming = cloned.flows.some((f) => f.targetRef === el.id);
    const hasOutgoing = cloned.flows.some((f) => f.sourceRef === el.id);

    if (!hasIncoming && start) {
      cloned.flows.push({
        id: `Flow_AutoIn_${el.id}`,
        sourceRef: start.id,
        targetRef: el.id,
      });
    }
    if (!hasOutgoing && end) {
      cloned.flows.push({
        id: `Flow_AutoOut_${el.id}`,
        sourceRef: el.id,
        targetRef: end.id,
      });
    }
  });

  return cloned;
}
