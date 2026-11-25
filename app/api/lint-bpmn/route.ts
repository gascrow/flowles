import { NextRequest, NextResponse } from 'next/server';
import { lintBpmnXml } from '@/lib/bpmn/lint';

export const runtime = 'nodejs';

const MAX_XML_BYTES = 2_000_000;

/** Lint BPMN 2.0 XML with bpmnlint `recommended` plus Flowles' executable checks. Runs locally. */
export async function POST(req: NextRequest) {
  try {
    const { xml } = await req.json();
    if (typeof xml !== 'string' || !xml.trim()) {
      return NextResponse.json({ error: 'XML BPMN tidak boleh kosong.' }, { status: 400 });
    }
    if (xml.length > MAX_XML_BYTES) {
      return NextResponse.json({ error: 'XML BPMN terlalu besar.' }, { status: 413 });
    }
    return NextResponse.json(await lintBpmnXml(xml));
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'XML BPMN tidak dapat dibaca.' }, { status: 400 });
  }
}
