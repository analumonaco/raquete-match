import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;
    const { q1, q2 } = await req.json();
    if (!q1 || !q2) return NextResponse.json({ error:'Mini-quiz reprovado' }, { status: 400 });

    await prisma.answers.update({ where:{ consultation_id:id }, data:{ locked_at: new Date(), mini_quiz_passed: true }});
    await prisma.consultations.update({ where:{ id }, data:{ status:'confirmed' }});

    return NextResponse.json({ ok:true });
  } catch (e:any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
