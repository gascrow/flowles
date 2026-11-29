import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { ensureEngineReady } from '@/lib/bpmn/engineReady';
import { cockpitUrl, createEngineClient, tasklistUrl } from '@/lib/engine/camunda';
import { runAllPaths } from '@/lib/engine/paths';

export const maxDuration = 300;

/**
 * The process engine Flowles hands diagrams to (Camunda 7, the base of AlurKerja). Its address is set
 * on the server (CAMUNDA_URL), never by the browser, like the AI connection.
 */
const ENGINE_URL = (process.env.CAMUNDA_URL || 'http://localhost:8090/engine-rest').replace(/\/$/, '');
/** Base for Cockpit/Tasklist links in the browser: the engine's public address when it differs (Docker). */
const LINK_URL = (process.env.CAMUNDA_PUBLIC_URL || ENGINE_URL).replace(/\/$/, '');
const MAX_XML = 2_000_000;

/** Is the engine reachable? */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  const version = await createEngineClient(ENGINE_URL, 3000).version();
  return NextResponse.json({ reachable: version !== null, version, engine: 'Camunda 7', url: ENGINE_URL, cockpit: cockpitUrl(LINK_URL) });
}

/** Deploy the diagram and run one test instance to the end (mode 'start': only start it, for Tasklist). */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { xml, name, mode } = await req.json();
    if (typeof xml !== 'string' || !xml.includes('process') || xml.length > MAX_XML) {
      return NextResponse.json({ error: 'XML BPMN tidak valid.' }, { status: 400 });
    }
    const client = createEngineClient(ENGINE_URL, 15000);
    const version = await client.version();
    if (!version) {
      return NextResponse.json(
        { error: `Engine Camunda 7 tidak terjangkau di ${ENGINE_URL}. Jalankan Camunda 7 Run atau atur CAMUNDA_URL di server.`, unreachable: true },
        { status: 503 }
      );
    }
    const label = (typeof name === 'string' && name.trim() ? name.trim() : 'diagram').slice(0, 80);
    const ready = ensureEngineReady(xml, label);
    if (mode === 'paths') {
      try {
        const report = await runAllPaths(client, label, ready);
        return NextResponse.json({ engine: `Camunda ${version}`, mode: 'paths', ...report, cockpit: cockpitUrl(LINK_URL, report.processDefinitionId) });
      } catch (err: any) {
        return NextResponse.json({ error: err?.message || 'Uji semua jalur gagal.' }, { status: 422 });
      }
    }
    if (mode === 'start') {
      const started = await client.start(label, ready);
      return NextResponse.json({ engine: `Camunda ${version}`, ...started, tasklist: tasklistUrl(LINK_URL), cockpit: cockpitUrl(LINK_URL, started.processDefinitionId) });
    }
    const result = await client.run(label, ready);
    return NextResponse.json({ engine: `Camunda ${version}`, ...result, cockpit: cockpitUrl(LINK_URL, result.processDefinitionId) });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Uji di engine gagal.' }, { status: 500 });
  }
}
