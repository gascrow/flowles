import { SOPProcessExtraction, ProcessElement, ProcessFlow } from '../types/process';

/**
 * 100% Dynamic NLP-based SOP Parser.
 * Does NOT use any hardcoded templates.
 * Analyzes sentences, actors, tasks, and conditional logic directly from user text.
 */
export function parseDynamicSopNarrative(text: string): SOPProcessExtraction {
  const cleanText = text.trim();
  if (!cleanText) {
    return {
      processName: 'Proses Baru',
      elements: [
        { id: 'Start_1', type: 'startEvent', name: 'Mulai', actor: 'Inisiator' },
        { id: 'End_1', type: 'endEvent', name: 'Selesai', actor: 'Sistem' },
      ],
      flows: [{ id: 'Flow_1', sourceRef: 'Start_1', targetRef: 'End_1' }],
      sopNarrative: '',
    };
  }

  // 1. Extract Process Title
  let processTitle = 'Alur Proses Bisnis';
  const firstLine = cleanText.split('\n')[0].trim();
  if (
    firstLine.toLowerCase().includes('sop') ||
    firstLine.toLowerCase().includes('prosedur') ||
    firstLine.toLowerCase().includes('standar') ||
    firstLine.toLowerCase().includes('proses')
  ) {
    processTitle = firstLine
      .replace(/^(standar operasional prosedur|sop|prosedur|alur proses)\s*[:\-–]?\s*/i, '')
      .replace(/^[0-9\.\-\*#\s]+/, '')
      .trim();
  } else if (firstLine.length < 60 && !firstLine.match(/^\d+[\.\)]/)) {
    processTitle = firstLine.replace(/^[#\*\s]+/, '').trim();
  }

  // 2. Extract Candidate Action Steps
  const rawLines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 5);

  const steps: string[] = [];

  for (const line of rawLines) {
    // Ignore meta header lines
    const lower = line.toLowerCase();
    if (
      lower.startsWith('tujuan:') ||
      lower.startsWith('tujuan') ||
      lower.startsWith('pihak terkait:') ||
      lower.startsWith('ruang lingkup:') ||
      lower.startsWith('definisi:') ||
      lower.startsWith('dokumen:') ||
      lower.startsWith('standar operasional')
    ) {
      continue;
    }

    // Split compound sentences if they contain multiple step clauses
    const clauses = line
      .split(/(?<=[.!?])\s+(?=[A-Z0-9a-z\d])/)
      .map((c) => c.trim())
      .filter((c) => c.length > 5);

    for (const clause of clauses) {
      steps.push(clause);
    }
  }

  const candidateSteps = steps.length > 0 ? steps : [cleanText];

  // 3. Known Actor Detection Rules (Indonesian & General)
  const actorRegex = /\b(karyawan|pemohon|staf|pegawai|manajer|manager|atasan|direktur|keuangan|finance|hrd|hr|tim\s+\w+|bagian\s+\w+|unit\s+\w+|vendor|rekanan|dokter|pasien|perawat|apoteker|kasir|admin|petugas|sistem|kurir|gudang|operator|client|klien|user|pengguna)\b/i;

  const elements: ProcessElement[] = [];
  const flows: ProcessFlow[] = [];

  // Start Event
  const startId = 'StartEvent_1';
  elements.push({
    id: startId,
    type: 'startEvent',
    name: `Mulai ${processTitle}`,
    actor: 'Inisiator',
  });

  let previousNodeId = startId;
  let elementIndex = 1;

  candidateSteps.forEach((stepText, idx) => {
    // Clean step prefix (e.g. "1.", "a.", "- ", "* ")
    const cleanStep = stepText
      .replace(/^[\d\.\-\*a-zA-Z\)]+\s*/, '')
      .replace(/^langkah\s*\d*[\:\.]?\s*/i, '')
      .trim();

    if (!cleanStep) return;

    // Detect Actor in this step
    const actorMatch = cleanStep.match(actorRegex);
    let actorName = 'Pelaksana Proses';
    if (actorMatch) {
      actorName = actorMatch[0].charAt(0).toUpperCase() + actorMatch[0].slice(1).toLowerCase();
    }

    // Check if this step is a conditional / decision point
    const isDecision =
      cleanStep.toLowerCase().startsWith('jika') ||
      cleanStep.toLowerCase().startsWith('apabila') ||
      cleanStep.toLowerCase().startsWith('bila') ||
      cleanStep.toLowerCase().includes('apakah') ||
      cleanStep.toLowerCase().includes('disetujui?') ||
      cleanStep.toLowerCase().includes('evaluasi') ||
      cleanStep.toLowerCase().includes('persetujuan');

    if (isDecision) {
      const gwId = `Gateway_${elementIndex++}`;
      let gwName = cleanStep.slice(0, 28);
      if (!gwName.endsWith('?')) gwName += '?';

      elements.push({
        id: gwId,
        type: 'exclusiveGateway',
        name: gwName,
        actor: actorName,
        description: cleanStep,
      });

      // Flow from previous node to gateway
      flows.push({
        id: `Flow_${previousNodeId}_${gwId}`,
        sourceRef: previousNodeId,
        targetRef: gwId,
      });

      // Branch 1: Approved / Yes / Lanjut
      const approveTaskId = `Task_${elementIndex++}`;
      elements.push({
        id: approveTaskId,
        type: 'userTask',
        name: 'Proses Lanjut (Disetujui)',
        actor: actorName,
      });
      flows.push({
        id: `Flow_${gwId}_Approve`,
        sourceRef: gwId,
        targetRef: approveTaskId,
        condition: 'Disetujui / Ya',
      });

      // Branch 2: Rejected / No / Revisi
      const rejectTaskId = `Task_${elementIndex++}`;
      elements.push({
        id: rejectTaskId,
        type: 'userTask',
        name: 'Revisi / Tindakan Ditolak',
        actor: 'Inisiator',
      });
      flows.push({
        id: `Flow_${gwId}_Reject`,
        sourceRef: gwId,
        targetRef: rejectTaskId,
        condition: 'Ditolak / Tidak',
      });

      const rejectEndId = `EndEvent_Rejected_${elementIndex++}`;
      elements.push({
        id: rejectEndId,
        type: 'endEvent',
        name: 'Pengajuan Ditolak',
        actor: actorName,
      });
      flows.push({
        id: `Flow_${rejectTaskId}_End`,
        sourceRef: rejectTaskId,
        targetRef: rejectEndId,
      });

      // The main flow proceeds from the approved branch
      previousNodeId = approveTaskId;
    } else {
      // Normal activity task
      const taskId = `Task_${elementIndex++}`;
      let taskName = cleanStep.slice(0, 38);
      if (cleanStep.length > 38) taskName += '...';

      elements.push({
        id: taskId,
        type: 'userTask',
        name: taskName,
        actor: actorName,
        description: cleanStep,
      });

      flows.push({
        id: `Flow_${previousNodeId}_${taskId}`,
        sourceRef: previousNodeId,
        targetRef: taskId,
      });

      previousNodeId = taskId;
    }
  });

  // End Event
  const endId = 'EndEvent_1';

  // Inject boundary timer events on approval tasks (unexpected path / SLA escalation)
  let boundaryIndex = elementIndex;
  elements.forEach((el) => {
    const isApproval =
      (el.type === 'userTask' || el.type === 'serviceTask') &&
      /setujui|persetujuan|approve|disetujui/i.test(el.name || '');
    if (isApproval) {
      const boundaryId = `BoundaryTimer_${boundaryIndex++}`;
      elements.push({
        id: boundaryId,
        type: 'boundaryTimerEvent',
        name: 'Batas Waktu SLA Terlewati',
        actor: el.actor || 'Sistem',
        attachedToRef: el.id,
        timerDurationIso: 'PT48H',
      });
      flows.push({
        id: `Flow_Boundary_${boundaryId}`,
        sourceRef: boundaryId,
        targetRef: endId,
      });
    }
  });

  elements.push({
    id: endId,
    type: 'endEvent',
    name: 'Proses Selesai',
    actor: 'Sistem',
  });
  flows.push({
    id: `Flow_${previousNodeId}_${endId}`,
    sourceRef: previousNodeId,
    targetRef: endId,
  });

  return {
    processName: processTitle,
    elements,
    flows,
    sopNarrative: text,
  };
}
