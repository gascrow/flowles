/**
 * Make sure a BPMN file is accepted by a Camunda 7 / AlurKerja engine, whatever produced it (an older
 * Flowles version, or edits on the canvas): every process is executable and has a history time to live,
 * which Camunda 7.20+ requires at deployment. The generator already writes both; this protects files
 * that were saved before.
 */
export const DEFAULT_HISTORY_TTL = 180;
const CAMUNDA_NS = 'http://camunda.org/schema/1.0/bpmn';

export function ensureEngineReady(xml: string): string {
  let out = xml;
  // The camunda namespace on <definitions>.
  out = out.replace(/<((?:\w+:)?definitions)\b([^>]*)>/, (tag, name: string, attrs: string) =>
    /xmlns:camunda=/.test(attrs) ? tag : `<${name}${attrs} xmlns:camunda="${CAMUNDA_NS}">`
  );
  // Every <process>: executable, with a history time to live.
  out = out.replace(/<((?:\w+:)?process)\b([^>]*?)(\/?)>/g, (tag, name: string, attrs: string, selfClose: string) => {
    let a = attrs;
    if (/\bisExecutable="false"/.test(a)) a = a.replace(/\bisExecutable="false"/, 'isExecutable="true"');
    else if (!/\bisExecutable=/.test(a)) a += ' isExecutable="true"';
    if (!/camunda:historyTimeToLive=/.test(a)) a += ` camunda:historyTimeToLive="${DEFAULT_HISTORY_TTL}"`;
    return `<${name}${a}${selfClose}>`;
  });
  return out;
}
