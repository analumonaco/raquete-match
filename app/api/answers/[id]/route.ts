import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(_: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;
    const body = await _.json();
    const answers = body.answers;
    if (!answers) return NextResponse.json({ error: 'answers obrigatórios' }, { status: 400 });

    const existing = await prisma.answers.findUnique({ where:{ consultation_id:id } });
    if (existing?.locked_at) return NextResponse.json({ error:'Respostas já confirmadas' }, { status: 409 });

    await prisma.consultations.update({ where:{ id }, data:{ status:'answers_submitted' }});
    await prisma.answers.upsert({
      where:{ consultation_id:id },
      update:{ payload: answers, updated_at: new Date() },
      create:{ consultation_id:id, payload: answers }
    });

    return NextResponse.json({ ok:true });
  } catch (e:any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
