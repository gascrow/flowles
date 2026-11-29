/**
 * Deploy a BPMN diagram to a Camunda 7 engine (the base of AlurKerja) and run one test instance to
 * the end through the engine's REST API: user tasks are completed with answers taken from the
 * diagram's own decision expressions, external (service) tasks are fetched and completed by topic,
 * and waiting timers are executed. Used by the "Uji di engine" button and by `npm run engine:run`.
 */

export const MAX_STEPS = 80;

export interface EngineStep {
  kind: 'userTask' | 'serviceTask' | 'timer';
  name: string;
}

export interface EngineRunResult {
  name: string;
  deployed: boolean;
  completed: boolean;
  userTasks: number;
  externalTasks: number;
  timers: number;
  steps: number;
  /** What the engine ran, in order (user tasks, service tasks, timers). */
  trace: EngineStep[];
  deploymentId?: string;
  processDefinitionId?: string;
  processInstanceId?: string;
  /** Activity ids the instance passed through (from the engine history). */
  visited?: string[];
  error?: string;
}

const NEGATIVE = /tidak|tolak|ditolak|revisi|kurang|belum|gagal|batal|kembali/i;

/**
 * Answers to the diagram's decisions, as a process participant would give them: each decision variable
 * gets the value of a non-negative branch, or a value matching no condition (so the default branch is
 * taken) when the only conditioned branch is a negative one such as "revisi". The answers rotate when a
 * step repeats, so a loop is left the way a real user would leave it.
 */
export function decisionOptions(xml: string): Map<string, string[]> {
  const opts = new Map<string, string[]>();
  for (const m of Array.from(xml.matchAll(/\$\{\s*([A-Za-z_]\w*)\s*==\s*(?:'|&#39;|&apos;)([^'&]+)(?:'|&#39;|&apos;)\s*\}/g))) {
    opts.set(m[1], [...(opts.get(m[1]) || []), m[2]]);
  }
  for (const [k, values] of Array.from(opts.entries())) {
    const positive = values.filter((v) => !NEGATIVE.test(v));
    opts.set(k, [...positive, '__lainnya__', ...values.filter((v) => NEGATIVE.test(v))]);
  }
  return opts;
}

export function decisionVariables(opts: Map<string, string[]>, round: number): Record<string, { value: string; type: 'String' }> {
  const out: Record<string, { value: string; type: 'String' }> = {};
  for (const [k, values] of Array.from(opts.entries())) out[k] = { value: values[round % values.length], type: 'String' };
  return out;
}

export function createEngineClient(baseUrl: string, timeoutMs = 10000) {
  const base = baseUrl.replace(/\/$/, '');
  const api = async (path: string, init: RequestInit = {}): Promise<any> => {
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${init.method || 'GET'} ${path} → ${res.status}: ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : null;
  };

  /** Engine version, or null when it cannot be reached. */
  const version = async (): Promise<string | null> => {
    try {
      return String((await api('/version')).version || '?');
    } catch {
      return null;
    }
  };

  /** Deploy the diagram; returns the process definition to start. */
  const deploy = async (name: string, xml: string): Promise<{ deploymentId: string; processDefinitionId: string }> => {
    const form = new FormData();
    form.append('deployment-name', `flowles-${name}`.slice(0, 120));
    form.append('deploy-changed-only', 'false');
    form.append('deployment-source', 'flowles');
    form.append('data', new Blob([xml], { type: 'text/xml' }), `${name.replace(/[^\w-]+/g, '_').slice(0, 80) || 'flowles'}.bpmn`);
    const dep = await fetch(`${base}/deployment/create`, { method: 'POST', body: form, signal: AbortSignal.timeout(timeoutMs) });
    const depJson = await dep.json();
    if (!dep.ok) throw new Error(depJson?.message ? `Engine menolak diagram: ${String(depJson.message).slice(0, 400)}` : `deploy → ${dep.status}`);
    const defs = Object.values(depJson.deployedProcessDefinitions || {}) as Array<{ id: string }>;
    if (!defs.length) throw new Error('Tidak ada proses yang ter-deploy (proses tidak executable).');
    return { deploymentId: depJson.id, processDefinitionId: defs[0].id };
  };

  /**
   * Run one instance of a deployed definition to the end. `answers` fixes the first answer of each
   * decision (one scenario of "Uji semua jalur"); a repeated step rotates the answers to leave a loop.
   */
  const runInstance = async (
    r: EngineRunResult,
    processDefinitionId: string,
    xml: string,
    answers?: Record<string, string>,
    businessKey = 'flowles-uji',
    /** Fire this boundary timer once its task is waiting (deadline missed), instead of completing the task first. */
    fireTimer?: { boundaryId: string; taskId: string }
  ): Promise<EngineRunResult> => {
    try {
      const options = decisionOptions(xml);
      let round = 0;
      let variables = answers
        ? Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, { value: v, type: 'String' as const }]))
        : decisionVariables(options, round);
      const seen = new Map<string, number>();
      let timerFired = false;
      const inst = await api(`/process-definition/${processDefinitionId}/start`, { method: 'POST', body: JSON.stringify({ variables, businessKey }) });
      const pid = inst.id;
      r.processInstanceId = pid;
      const topics = Array.from(new Set(Array.from(xml.matchAll(/camunda:topic="([^"]+)"/g)).map((m) => m[1])));

      for (let i = 0; i < MAX_STEPS; i++) {
        const hist = await api(`/history/process-instance/${pid}`);
        if (hist.state === 'COMPLETED') {
          r.completed = true;
          break;
        }
        if (hist.state !== 'ACTIVE') throw new Error(`Instance berhenti dengan status ${hist.state}.`);
        r.steps++;
        const tasks = await api(`/task?processInstanceId=${pid}`);
        if (fireTimer && !timerFired && tasks.some((t: any) => t.taskDefinitionKey === fireTimer.taskId)) {
          const due = await api(`/job?processInstanceId=${pid}&activityId=${encodeURIComponent(fireTimer.boundaryId)}`);
          if (due.length) {
            await api(`/job/${due[0].id}/execute`, { method: 'POST' });
            timerFired = true;
            r.timers++;
            r.trace.push({ kind: 'timer', name: fireTimer.boundaryId });
            continue;
          }
        }
        if (tasks.length) {
          for (const t of tasks) {
            // A step seen again means a loop (e.g. revision): answer differently this time.
            const n = (seen.get(t.taskDefinitionKey) || 0) + 1;
            seen.set(t.taskDefinitionKey, n);
            if (n > 1) variables = decisionVariables(options, ++round);
            await api(`/task/${t.id}/complete`, { method: 'POST', body: JSON.stringify({ variables }) });
            r.userTasks++;
            r.trace.push({ kind: 'userTask', name: t.name || t.taskDefinitionKey });
          }
          continue;
        }
        if (topics.length) {
          const locked = await api('/external-task/fetchAndLock', {
            method: 'POST',
            body: JSON.stringify({ workerId: 'flowles-engine-run', maxTasks: 10, topics: topics.map((topicName) => ({ topicName, lockDuration: 10000 })) }),
          });
          const mine = locked.filter((t: any) => t.processInstanceId === pid);
          if (mine.length) {
            for (const t of mine) {
              await api(`/external-task/${t.id}/complete`, { method: 'POST', body: JSON.stringify({ workerId: 'flowles-engine-run', variables }) });
              r.externalTasks++;
              r.trace.push({ kind: 'serviceTask', name: t.activityId });
            }
            continue;
          }
        }
        const jobs = await api(`/job?processInstanceId=${pid}`);
        if (jobs.length) {
          // Waiting timers (intermediate waits) are fired now; boundary SLA timers too if nothing else is left.
          await api(`/job/${jobs[0].id}/execute`, { method: 'POST' });
          r.timers++;
          r.trace.push({ kind: 'timer', name: jobs[0].activityId || 'timer' });
          continue;
        }
        throw new Error('Instance macet: tidak ada task, external task, atau timer yang bisa dijalankan.');
      }
      if (!r.completed) throw new Error(`Belum selesai setelah ${MAX_STEPS} langkah (kemungkinan loop tanpa jalan keluar).`);
    } catch (err) {
      r.error = err instanceof Error ? err.message : String(err);
    }
    if (r.processInstanceId) {
      try {
        const acts = await api(`/history/activity-instance?processInstanceId=${r.processInstanceId}&maxResults=1000`);
        r.visited = Array.from(new Set((acts as any[]).map((a) => a.activityId as string)));
      } catch {
        // the trace stays available without the visited list
      }
    }
    return r;
  };

  const run = async (name: string, xml: string): Promise<EngineRunResult> => {
    const r: EngineRunResult = { name, deployed: false, completed: false, userTasks: 0, externalTasks: 0, timers: 0, steps: 0, trace: [] };
    try {
      const d = await deploy(name, xml);
      r.deployed = true;
      r.deploymentId = d.deploymentId;
      r.processDefinitionId = d.processDefinitionId;
    } catch (err) {
      r.error = err instanceof Error ? err.message : String(err);
      return r;
    }
    return runInstance(r, r.processDefinitionId!, xml);
  };

  /**
   * Deploy and start one instance, but leave it waiting at its first task: people complete it in
   * Camunda Tasklist (or AlurKerja), which shows the process really running.
   */
  const start = async (name: string, xml: string): Promise<{ deployed: boolean; processDefinitionId?: string; processInstanceId?: string; firstTasks: string[]; error?: string }> => {
    try {
      const form = new FormData();
      form.append('deployment-name', `flowles-${name}`.slice(0, 120));
      form.append('deploy-changed-only', 'false');
      form.append('deployment-source', 'flowles');
      form.append('data', new Blob([xml], { type: 'text/xml' }), `${name.replace(/[^\w-]+/g, '_').slice(0, 80) || 'flowles'}.bpmn`);
      const dep = await fetch(`${base}/deployment/create`, { method: 'POST', body: form, signal: AbortSignal.timeout(timeoutMs) });
      const depJson = await dep.json();
      if (!dep.ok) return { deployed: false, firstTasks: [], error: depJson?.message ? `Engine menolak diagram: ${String(depJson.message).slice(0, 400)}` : `deploy → ${dep.status}` };
      const defs = Object.values(depJson.deployedProcessDefinitions || {}) as Array<{ id: string }>;
      if (!defs.length) return { deployed: false, firstTasks: [], error: 'Tidak ada proses yang ter-deploy (proses tidak executable).' };
      const inst = await api(`/process-definition/${defs[0].id}/start`, { method: 'POST', body: JSON.stringify({ businessKey: 'flowles-tasklist' }) });
      const tasks = await api(`/task?processInstanceId=${inst.id}`);
      return { deployed: true, processDefinitionId: defs[0].id, processInstanceId: inst.id, firstTasks: tasks.map((t: any) => t.name || t.taskDefinitionKey) };
    } catch (err) {
      return { deployed: false, firstTasks: [], error: err instanceof Error ? err.message : String(err) };
    }
  };

  return { api, version, run, start, deploy, runInstance };
}

const webRoot = (baseUrl: string): string | undefined => {
  const trimmed = baseUrl.replace(/\/$/, '');
  const root = trimmed.replace(/\/engine-rest$/, '');
  return root === trimmed ? undefined : root;
};

/**
 * Link to the deployed process in Camunda Cockpit (diagram, versions, running instances), derived from
 * the REST base (…/engine-rest → …/camunda). Cockpit Community has no history view for finished
 * instances, so the link goes to the process definition.
 */
export function cockpitUrl(baseUrl: string, processDefinitionId?: string): string | undefined {
  const root = webRoot(baseUrl);
  if (!root) return undefined;
  return processDefinitionId ? `${root}/camunda/app/cockpit/default/#/process-definition/${processDefinitionId}/runtime` : `${root}/camunda/app/cockpit/`;
}

/** Camunda Tasklist, where people complete the tasks of a started instance. */
export function tasklistUrl(baseUrl: string): string | undefined {
  const root = webRoot(baseUrl);
  return root ? `${root}/camunda/app/tasklist/default/` : undefined;
}
