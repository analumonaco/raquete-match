import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { validateReviewPatch } from '@/engine/review';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;
    const { patch } = await req.json();
    const ans = await prisma.answers.findUnique({ where:{ consultation_id:id }});
    if (!ans?.locked_at) return NextResponse.json({ error:'Consulta não confirmada' }, { status: 400 });
    if ((ans.revision_used ?? 0) >= 1) return NextResponse.json({ error:'Revisão já utilizada' }, { status: 403 });

    const prev = ans.payload as any;
    const next = { ...prev, ...patch };
    const { ok, reason, diff } = validateReviewPatch(prev, next, ans.locked_at!.toISOString());

    await prisma.attempt_logs.create({ data:{ consultation_id:id, actor:'user', action:'review_attempt', diff_json: diff as any, allowed: ok }});
    if (!ok) return NextResponse.json({ error: reason, diff }, { status: 403 });

    await prisma.answers.update({ where:{ consultation_id:id }, data:{ payload: next, revision_used: (ans.revision_used??0)+1, updated_at: new Date() }});
    return NextResponse.json({ ok:true });
  } catch (e:any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
