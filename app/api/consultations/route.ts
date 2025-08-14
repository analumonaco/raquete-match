import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const { paymentRef, email, phone, name, deviceFingerprint } = await req.json();
    if (!paymentRef || !email) return NextResponse.json({ error: 'paymentRef e email são obrigatórios' }, { status: 400 });

    const user = await prisma.users.upsert({
      where: { email },
      update: { phone, name },
      create: { email, phone, name },
    });

    const c = await prisma.consultations.create({
      data: {
        user_id: user.id, status: 'paid',
        device_fingerprint: deviceFingerprint ?? null,
        paid_at: new Date(),
        expires_at: new Date(Date.now()+48*3600*1000),
      },
    });

    return NextResponse.json({ consultationId: c.id, status: c.status }, { status: 201 });
  } catch (e:any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
