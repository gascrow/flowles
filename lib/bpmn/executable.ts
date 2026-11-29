import type { FormFieldDefinition, ProcessElement, ProcessFlow, SOPProcessExtraction } from '../types/process';
import { normalizeProcess } from './normalize';
import { inferFormFields } from './formFields';

/**
 * Executable enrichment for a BPMS (Camunda 7 dialect: JUEL expressions and `camunda:*` attributes,
 * which Camunda Modeler, Camunda 7 and the AlurKerja/Flowable family read):
 *
 * - every forking exclusive gateway gets one default flow and a process variable; the other branches
 *   get `${variable == 'value'}` expressions,
 * - the user task in front of the gateway gets an enum form field that sets that variable, so a
 *   person in the tasklist can actually drive the decision,
 * - timer durations in Indonesian ("2 hari", "30 menit") become ISO 8601 (`P2D`, `PT30M`).
 *
 * Existing values (an expression starting with `${`, a flow already marked default) are kept, so the
 * function is idempotent.
 */
export function makeExecutable(data: SOPProcessExtraction): SOPProcessExtraction {
  const elements: ProcessElement[] = data.elements.map((e) => ({
    ...e,
    formFields: e.formFields ? e.formFields.map((f) => ({ ...f })) : undefined,
  }));
  const flows: ProcessFlow[] = data.flows.map((f) => ({ ...f }));
  const byId = new Map(elements.map((e) => [e.id, e]));
  const usedVars = new Set<string>();

  for (const gw of elements) {
    if (gw.type !== 'exclusiveGateway') continue;
    const out = flows.filter((f) => f.sourceRef === gw.id);
    if (out.length < 2) continue;

    // One default flow: an explicit one, else the negative/"else" answer, else the last branch.
    const marked = out.filter((f) => f.isDefault);
    const chosen = marked[0] || out.find((f) => NEGATIVE.test(f.condition || '')) || out[out.length - 1];
    for (const f of out) f.isDefault = f === chosen;

    const variable = uniqueVar(variableFromQuestion(gw.name || gw.id), usedVars);
    const options = out.map((f, i) => ({
      id: valueFromLabel(f.condition || `opsi ${i + 1}`),
      label: f.condition || `Opsi ${i + 1}`,
    }));

    out.forEach((f, i) => {
      if (f.isDefault) {
        delete f.expression;
      } else if (!f.expression || !f.expression.trim().startsWith('${')) {
        f.expression = `\${${variable} == '${options[i].id}'}`;
      }
    });

    // The variable is read from the expressions actually present (they may have been kept from input).
    const actualVar = out.map((f) => f.expression?.match(/\$\{\s*([A-Za-z_]\w*)/)?.[1]).find(Boolean) || variable;
    const decider = findDecider(gw.id);
    if (decider) {
      const fields = decider.formFields || [];
      if (!fields.some((f) => f.id === actualVar)) {
        const field: FormFieldDefinition = {
          id: actualVar,
          label: gw.name || 'Keputusan',
          type: 'enum',
          required: true,
          options,
        };
        decider.formFields = [...fields, field];
      }
    }
  }

  // Data fields named in the SOP sentence ("form berisi …", "melampirkan …") become the task form, so the
  // diagram is deployable without filling in forms by hand. Existing fields are kept.
  for (const el of elements) {
    if (el.type !== 'userTask') continue;
    const inferred = inferFormFields(el.sourceText || el.description);
    if (!inferred.length) continue;
    const fields = el.formFields || [];
    const fresh = inferred.filter((f) => !fields.some((x) => x.id === f.id));
    if (fresh.length) el.formFields = [...fresh, ...fields];
  }
  // A task that collects nothing still gets a notes field, so its form in the tasklist records what was
  // done (an audit trail for each step) instead of being an empty "Complete" button.
  for (const el of elements) {
    if (el.type === 'userTask' && !(el.formFields && el.formFields.length)) {
      el.formFields = [{ id: 'catatan', label: 'Catatan', type: 'string', required: false }];
    }
  }

  for (const el of elements) {
    if (el.type === 'intermediateTimerEvent' || el.type === 'boundaryTimerEvent') {
      el.timerDuration = toIsoDuration(el.timerDuration || el.slaDuration) || 'P1D';
    }
  }

  return { ...data, elements, flows };

  /** Walk back over joins and pass-through nodes to the user task whose result decides. */
  function findDecider(gatewayId: string): ProcessElement | null {
    let current = gatewayId;
    const seen = new Set<string>();
    while (!seen.has(current)) {
      seen.add(current);
      const inc = flows.filter((f) => f.targetRef === current);
      if (inc.length !== 1) return null;
      const src = byId.get(inc[0].sourceRef);
      if (!src) return null;
      if (src.type === 'userTask') return src;
      if (src.type === 'exclusiveGateway' || src.type === 'parallelGateway' || src.type === 'serviceTask') {
        return null;
      }
      current = src.id;
    }
    return null;
  }
}

/** Normalize the structure, then add executable details. This is what the XML generator renders. */
export function prepareProcess(data: SOPProcessExtraction): SOPProcessExtraction {
  return makeExecutable(normalizeProcess(data));
}

const NEGATIVE = /\b(tidak|tolak|ditolak|gagal|kurang|belum|revisi|lainnya|no|tidak lengkap|batal)\b/i;

const STOPWORDS = new Set(['apakah', 'yang', 'sudah', 'telah', 'akan', 'di', 'ke', 'dari', 'dan', 'atau', 'oleh']);

export function variableFromQuestion(question: string): string {
  const words = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOPWORDS.has(w))
    .slice(0, 4);
  if (words.length === 0) return 'keputusan';
  const camel = words.map((w, i) => (i === 0 ? w : w[0].toUpperCase() + w.slice(1))).join('');
  return /^[a-z_]/.test(camel) ? camel : `v${camel}`;
}

export function valueFromLabel(label: string): string {
  return (
    label
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .join('_') || 'opsi'
  );
}

function uniqueVar(base: string, used: Set<string>): string {
  let v = base;
  for (let i = 2; used.has(v); i++) v = `${base}${i}`;
  used.add(v);
  return v;
}

const UNITS: Array<[RegExp, (n: number) => string]> = [
  [/^(menit|mnt|minute|minutes|min)$/, (n) => `PT${n}M`],
  [/^(jam|hour|hours)$/, (n) => `PT${n}H`],
  [/^(hari|hr|day|days)$/, (n) => `P${n}D`],
  [/^(hari kerja)$/, (n) => `P${n}D`],
  [/^(minggu|pekan|week|weeks)$/, (n) => `P${n * 7}D`],
  [/^(bulan|month|months)$/, (n) => `P${n}M`],
];

/**
 * "2 hari" → "P2D", "30 menit" → "PT30M", "1 hari kerja" → "P1D"; ISO input is returned as is.
 * Also handles:
 *   - decimal comma: "0,5 hari" → "PT12H", "1,5 jam" → "PT90M" (fractional unit expanded)
 *   - range phrases: "1-2 hari" → "P2D" (uses the upper bound)
 */
export function toIsoDuration(text?: string): string | null {
  if (!text) return null;
  const t = text.trim();
  if (/^P(?!$)(\d+Y)?(\d+M)?(\d+W)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+S)?)?$/.test(t)) return t;
  const lower = t.toLowerCase();
  // Range "1-2 hari": use the upper bound.
  const rangeMatch = lower.match(/(\d+)\s*[-–]\s*(\d+)\s+([a-z]+(?:\s+kerja)?)/);
  if (rangeMatch) {
    const n = parseInt(rangeMatch[2], 10);
    for (const [re, fmt] of UNITS) if (re.test(rangeMatch[3])) return fmt(n);
  }
  // Decimal comma "0,5 hari" → treat as fraction of the unit.
  const decimalMatch = lower.match(/(\d+)[,.](\d+)\s*([a-z]+(?:\s+kerja)?)/);
  if (decimalMatch) {
    const n = parseFloat(`${decimalMatch[1]}.${decimalMatch[2]}`);
    const unit = decimalMatch[3];
    if (/^(hari|hr|day|days|hari kerja)$/.test(unit)) return `PT${Math.round(n * 24)}H`;
    if (/^(minggu|pekan|week|weeks)$/.test(unit)) return `P${Math.round(n * 7)}D`;
    if (/^(jam|hour|hours)$/.test(unit)) return `PT${Math.round(n * 60)}M`;
  }
  const m = lower.match(/(\d+)\s*([a-z]+(?:\s+kerja)?)/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  for (const [re, fmt] of UNITS) if (re.test(m[2])) return fmt(n);
  return null;
}
