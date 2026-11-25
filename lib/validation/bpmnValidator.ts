import { SOPProcessExtraction, ValidationIssue, ProcessElement, ProcessFlow } from '../types/process';

const ACTIVE_VERBS_REGEX = /^(verifikasi|periksa|cek|proses|buat|susun|ajukan|kirim|unggah|download|unduh|validasi|revisi|setujui|tolak|evaluasi|koordinasi|terbitkan|cetak|bayar|transfer|konfirmasi|rekam|catat|input|laporkan|survei|analisis|simpan|hapus|update|ubah|kelola|distribusikan|tanda\s*tangani|approve|review)\b/i;

/**
 * Validates BPMN schema and business rules based on the official bpmn.id & ISO/IEC 19510 catalog.
 */
export function validateBpmnProcess(processData: SOPProcessExtraction): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { elements, flows } = processData;

  const startEvents = elements.filter((el) => el.type === 'startEvent');
  const endEvents = elements.filter((el) => el.type === 'endEvent');

  // Rule 1: start-event-required (bpmn.id)
  if (startEvents.length === 0) {
    issues.push({
      id: 'rule_start_event_required',
      severity: 'error',
      message: 'Diagram wajib memiliki minimal satu Start Event sebagai titik pemicu proses.',
      autoFixable: true,
    });
  }

  // Rule 2: single-blank-start-event (bpmn.id)
  if (startEvents.length > 1) {
    issues.push({
      id: 'rule_single_blank_start_event',
      severity: 'warning',
      message: `Ditemukan ${startEvents.length} Start Event. Standar BPMN 2.0 merekomendasikan satu Start Event utama per proses.`,
      autoFixable: true,
    });
  }

  // Rule 3: end-event-required (bpmn.id)
  if (endEvents.length === 0) {
    issues.push({
      id: 'rule_end_event_required',
      severity: 'error',
      message: 'Diagram tidak memiliki End Event (titik akhir proses bisnis).',
      autoFixable: true,
    });
  }

  // Element connectivity checks
  elements.forEach((el) => {
    const incoming = flows.filter((f) => f.targetRef === el.id);
    const outgoing = flows.filter((f) => f.sourceRef === el.id);

    // Rule 4: start-event-no-incoming (bpmn.id)
    if (el.type === 'startEvent' && incoming.length > 0) {
      issues.push({
        id: `rule_start_no_incoming_${el.id}`,
        severity: 'error',
        message: `Start Event "${el.name}" tidak boleh menerima sequence flow masuk.`,
        elementId: el.id,
        autoFixable: true,
      });
    }

    // Rule 5: start-event-has-outgoing
    if (el.type === 'startEvent' && outgoing.length === 0) {
      issues.push({
        id: `rule_start_no_outgoing_${el.id}`,
        severity: 'error',
        message: `Start Event "${el.name}" wajib memiliki alur keluar (outgoing flow).`,
        elementId: el.id,
        autoFixable: true,
      });
    }

    // Rule 6: end-event-no-outgoing (bpmn.id)
    if (el.type === 'endEvent' && outgoing.length > 0) {
      issues.push({
        id: `rule_end_no_outgoing_${el.id}`,
        severity: 'error',
        message: `End Event "${el.name}" tidak boleh memiliki sequence flow keluar.`,
        elementId: el.id,
        autoFixable: true,
      });
    }

    // Rule 7: end-event-has-incoming
    if (el.type === 'endEvent' && incoming.length === 0) {
      issues.push({
        id: `rule_end_no_incoming_${el.id}`,
        severity: 'error',
        message: `End Event "${el.name}" wajib memiliki alur masuk (incoming flow).`,
        elementId: el.id,
        autoFixable: true,
      });
    }

    // Rule 8: no-disconnected (bpmn.id)
    if (el.type !== 'startEvent' && el.type !== 'endEvent') {
      if (incoming.length === 0 && outgoing.length === 0) {
        issues.push({
          id: `rule_no_disconnected_${el.id}`,
          severity: 'error',
          message: `Simpul "${el.name}" terisolasi tanpa aliran masuk maupun keluar.`,
          elementId: el.id,
          autoFixable: true,
        });
      } else if (incoming.length === 0) {
        issues.push({
          id: `rule_task_no_incoming_${el.id}`,
          severity: 'warning',
          message: `Aktivitas "${el.name}" tidak memiliki aliran masuk dari langkah sebelumnya.`,
          elementId: el.id,
          autoFixable: true,
        });
      } else if (outgoing.length === 0) {
        issues.push({
          id: `rule_task_no_outgoing_${el.id}`,
          severity: 'warning',
          message: `Aktivitas "${el.name}" tidak memiliki aliran keluar menuju langkah berikutnya atau End Event.`,
          elementId: el.id,
          autoFixable: true,
        });
      }
    }

    // Rule 9: naming-convention for tasks (bpmn.id - Kata Kerja + Kata Benda)
    if ((el.type === 'userTask' || el.type === 'serviceTask') && el.name) {
      const cleanName = el.name.trim();
      if (!ACTIVE_VERBS_REGEX.test(cleanName)) {
        issues.push({
          id: `rule_naming_convention_${el.id}`,
          severity: 'info',
          message: `Kaidah bpmn.id: Tugas "${el.name}" sebaiknya diawali kata kerja aktif (misal: "Verifikasi ${el.name}").`,
          elementId: el.id,
          autoFixable: true,
        });
      }
    }
  });

  // Rule 10: xor-gateway-has-condition & branches (bpmn.id)
  const gateways = elements.filter((el) => el.type === 'exclusiveGateway');
  gateways.forEach((gw) => {
    const out = flows.filter((f) => f.sourceRef === gw.id);
    if (out.length < 2) {
      issues.push({
        id: `rule_gw_branches_${gw.id}`,
        severity: 'warning',
        message: `Exclusive Gateway "${gw.name}" sebaiknya memiliki minimal 2 cabang keputusan (misal: Disetujui vs Ditolak).`,
        elementId: gw.id,
        autoFixable: true,
      });
    }

    // Check conditions
    const unconditioned = out.filter((f) => !f.condition || !f.condition.trim());
    if (unconditioned.length > 0 && out.length > 1) {
      issues.push({
        id: `rule_gw_conditions_${gw.id}`,
        severity: 'warning',
        message: `Terdapat ${unconditioned.length} cabang dari Gateway "${gw.name}" yang belum memiliki label kondisi ekspresi.`,
        elementId: gw.id,
        autoFixable: true,
      });
    }
  });

  return issues;
}

/**
 * AI Self-Healing Engine: automatically repairs BPMN process logic,
 * ensures strict ISO/IEC 19510 compliance and aligns with bpmn.id standards.
 */
export function autoRepairBpmnProcess(processData: SOPProcessExtraction): SOPProcessExtraction {
  const cloned: SOPProcessExtraction = JSON.parse(JSON.stringify(processData));

  // 1. Ensure Start Event exists
  let start = cloned.elements.find((el) => el.type === 'startEvent');
  if (!start) {
    start = {
      id: 'StartEvent_Auto',
      type: 'startEvent',
      name: 'Mulai Permohonan',
      actor: 'Inisiator',
    };
    cloned.elements.unshift(start);
  }

  // Remove any incoming flow to Start Event (rule_start_no_incoming)
  cloned.flows = cloned.flows.filter((f) => f.targetRef !== start!.id);

  // 2. Ensure End Event exists
  let end = cloned.elements.find((el) => el.type === 'endEvent');
  if (!end) {
    end = {
      id: 'EndEvent_Auto',
      type: 'endEvent',
      name: 'Proses Selesai',
      actor: 'Sistem',
    };
    cloned.elements.push(end);
  }

  // Remove any outgoing flow from End Event (rule_end_no_outgoing)
  cloned.flows = cloned.flows.filter((f) => f.sourceRef !== end!.id);

  // 3. Connect start event if disconnected
  const startHasOut = cloned.flows.some((f) => f.sourceRef === start!.id);
  if (!startHasOut) {
    const firstTask = cloned.elements.find((el) => el.id !== start!.id && el.id !== end!.id);
    if (firstTask) {
      cloned.flows.unshift({
        id: `Flow_Start_${firstTask.id}`,
        sourceRef: start!.id,
        targetRef: firstTask.id,
      });
    } else {
      cloned.flows.push({
        id: `Flow_Start_${end!.id}`,
        sourceRef: start!.id,
        targetRef: end!.id,
      });
    }
  }

  // 4. Resolve Exclusive Gateway conditions and branches
  const gateways = cloned.elements.filter((el) => el.type === 'exclusiveGateway');
  gateways.forEach((gw) => {
    const out = cloned.flows.filter((f) => f.sourceRef === gw.id);

    if (out.length === 1) {
      // Add alternative rejection branch to end event
      const rejectEndId = `EndEvent_Revisi_${gw.id}`;
      const rejectEnd: ProcessElement = {
        id: rejectEndId,
        type: 'endEvent',
        name: 'Pengajuan Ditolak / Revisi',
        actor: gw.actor || 'Sistem',
      };
      cloned.elements.push(rejectEnd);

      cloned.flows.push({
        id: `Flow_${gw.id}_Reject`,
        sourceRef: gw.id,
        targetRef: rejectEndId,
        condition: 'Ditolak / Tidak Lengkap',
      });

      if (!out[0].condition) {
        out[0].condition = 'Disetujui / Sesuai';
      }
    } else if (out.length >= 2) {
      if (!out[0].condition) out[0].condition = 'Disetujui / Ya';
      if (!out[1].condition) out[1].condition = 'Ditolak / Tidak';
    }
  });

  // 5. Connect orphan / dangling tasks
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

    // 6. Normalize naming convention with active verb if missing
    if ((el.type === 'userTask' || el.type === 'serviceTask') && el.name) {
      const clean = el.name.trim();
      if (!ACTIVE_VERBS_REGEX.test(clean)) {
        el.name = `Verifikasi ${clean}`;
      }
    }
  });

  return cloned;
}
