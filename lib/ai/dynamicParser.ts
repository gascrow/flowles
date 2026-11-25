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
  // A heading line ("SOP Cuti") names the process and is not a step; a first sentence ("... cuti.") still is.
  const firstLineIsHeading =
    processTitle !== 'Alur Proses Bisnis' && cleanText.includes('\n') && !/[.!?]$/.test(firstLine);

  // 1.5. Detect Tabular SOP (Format SOP AP PermenPAN-RB / Markdown Table)
  const tableRows = extractSopTableRows(cleanText);
  if (tableRows && tableRows.length > 0) {
    return buildProcessFromTable(processTitle, tableRows, cleanText);
  }

  // 2. Extract Candidate Action Steps
  const rawLines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 5);

  const steps: string[] = [];

  for (const line of rawLines) {
    if (firstLineIsHeading && line === firstLine) continue;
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
      // Only list markers ("1.", "2.1)", "a.", "-", "*", "•"); never the first word of the step.
      .replace(/^(?:\d+(?:\.\d+)*[.)]|[a-zA-Z][.)]|[-*•])\s*/, '')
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

interface SopTableRow {
  task: string;
  actor: string;
  sla?: string;
  output?: string;
}

function extractSopTableRows(text: string): SopTableRow[] | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.includes('|'));
  if (lines.length < 3) return null;

  const headerIdx = lines.findIndex((l) => /kegiatan|aktivitas|langkah|uraian/i.test(l));
  if (headerIdx === -1) return null;

  const headers = lines[headerIdx]
    .split('|')
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);

  const taskCol = headers.findIndex((h) => /kegiatan|aktivitas|langkah|uraian/i.test(h));
  const actorCol = headers.findIndex((h) => /pelaksana|aktor|jabatan|penanggung/i.test(h));
  const timeCol = headers.findIndex((h) => /waktu|durasi|sla/i.test(h));
  const outCol = headers.findIndex((h) => /output|hasil|kelengkapan/i.test(h));

  const rows: SopTableRow[] = [];
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^[|\s\-:]+$/.test(line)) continue;
    const cols = line
      .split('|')
      .map((c) => c.trim())
      .filter(Boolean);
    if (cols.length < 2) continue;

    const task = taskCol >= 0 && cols[taskCol] ? cols[taskCol] : cols[1];
    const actor = actorCol >= 0 && cols[actorCol] ? cols[actorCol] : 'Pelaksana Proses';
    const sla = timeCol >= 0 && cols[timeCol] ? cols[timeCol] : undefined;
    const output = outCol >= 0 && cols[outCol] ? cols[outCol] : undefined;

    if (task && task.length > 3) {
      rows.push({ task, actor, sla, output });
    }
  }

  return rows.length > 0 ? rows : null;
}

function buildProcessFromTable(
  processTitle: string,
  rows: SopTableRow[],
  rawText: string
): SOPProcessExtraction {
  const elements: ProcessElement[] = [];
  const flows: ProcessFlow[] = [];

  const startId = 'StartEvent_1';
  elements.push({
    id: startId,
    type: 'startEvent',
    name: `Mulai ${processTitle}`,
    actor: rows[0].actor || 'Inisiator',
  });

  let prevId = startId;
  let idx = 1;

  rows.forEach((row) => {
    const isDecision =
      row.task.toLowerCase().startsWith('jika') ||
      row.task.toLowerCase().includes('persetujuan') ||
      row.task.toLowerCase().includes('evaluasi') ||
      row.task.toLowerCase().includes('apakah');

    if (isDecision) {
      const gwId = `Gateway_${idx++}`;
      let gwName = row.task.slice(0, 30);
      if (!gwName.endsWith('?')) gwName += '?';

      elements.push({
        id: gwId,
        type: 'exclusiveGateway',
        name: gwName,
        actor: row.actor,
        slaDuration: row.sla,
        description: row.output ? `Output: ${row.output}` : undefined,
      });

      flows.push({
        id: `Flow_${prevId}_${gwId}`,
        sourceRef: prevId,
        targetRef: gwId,
      });

      const approveId = `Task_${idx++}`;
      elements.push({
        id: approveId,
        type: 'userTask',
        name: 'Proses Lanjut (Disetujui)',
        actor: row.actor,
      });
      flows.push({
        id: `Flow_${gwId}_Approve`,
        sourceRef: gwId,
        targetRef: approveId,
        condition: 'Disetujui / Sesuai',
      });

      const rejectEndId = `EndEvent_Revisi_${idx++}`;
      elements.push({
        id: rejectEndId,
        type: 'endEvent',
        name: 'Pengajuan Ditolak / Revisi',
        actor: row.actor,
      });
      flows.push({
        id: `Flow_${gwId}_Reject`,
        sourceRef: gwId,
        targetRef: rejectEndId,
        condition: 'Ditolak / Tidak Lengkap',
      });

      prevId = approveId;
    } else {
      const taskId = `Task_${idx++}`;
      elements.push({
        id: taskId,
        type: 'userTask',
        name: row.task,
        actor: row.actor,
        slaDuration: row.sla,
        description: row.output ? `Output: ${row.output}` : undefined,
      });

      flows.push({
        id: `Flow_${prevId}_${taskId}`,
        sourceRef: prevId,
        targetRef: taskId,
      });

      prevId = taskId;
    }
  });

  const endId = 'EndEvent_1';
  elements.push({
    id: endId,
    type: 'endEvent',
    name: 'Proses Selesai',
    actor: rows[rows.length - 1].actor || 'Sistem',
  });

  flows.push({
    id: `Flow_${prevId}_${endId}`,
    sourceRef: prevId,
    targetRef: endId,
  });

  return {
    processName: processTitle,
    elements,
    flows,
    sopNarrative: rawText,
  };
}
