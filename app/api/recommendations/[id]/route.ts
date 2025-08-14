import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { rankRackets } from '@/engine/scoring';
import type { Prisma } from '@prisma/client';

// Converte o registro do Prisma para um objeto 100% JSON-serializável
function toRackDTO(r: any) {
  return {
    id: r.id,
    marca: r.marca,
    modelo: r.modelo,
    espessura_mm: r.espessura_mm,
    formato: r.formato ?? null,
    balance: r.balance ?? null,
    face: r.face ?? null,
    eva: r.eva ?? null,
    rigidez: r.rigidez ?? null,
    sweet_spot: r.sweet_spot ?? null,
    textura: r.textura ?? null,
    preco_centavos: r.preco_centavos != null ? Number(r.preco_centavos) : null,
    link_oficial: r.link_oficial ?? null,
    atualizado_em: r.atualizado_em ? new Date(r.atualizado_em).toISOString() : null,
  };
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;

    const c = await prisma.consultations.findUnique({ where: { id } });
    if (!c) {
      return NextResponse.json({ error: 'Consulta não encontrada' }, { status: 404 });
    }

    if (c.render_count >= 3) {
      await prisma.attempt_logs.create({
        data: { consultation_id: id, actor: 'user', action: 'rate_limit', allowed: false },
      });
      return NextResponse.json({ error: 'Limite de 3 visualizações por consulta atingido' }, { status: 429 });
    }

    const ans = await prisma.answers.findUnique({ where: { consultation_id: id } });
    if (!ans?.locked_at || !ans.mini_quiz_passed) {
      return NextResponse.json({ error: 'Respostas não confirmadas' }, { status: 400 });
    }

    const rackets = await prisma.rackets.findMany();
    const ranked = rankRackets(rackets as any, ans.payload as any);

    // Payload 100% JSON
    const jsonPayload: Prisma.InputJsonValue = {
      criterios: ranked.criterios,
      top3: ranked.top3.map((it: any) => ({
        score: it.score,
        ajusteTecnico: it.ajusteTecnico,
        pop: it.pop,
        motivos: it.motivos,
        alerta: it.alerta ?? null,
        specsChave: it.specsChave,
        rack: toRackDTO(it.rack),
      })),
      alternatives: ranked.alternatives.map((it: any) => ({
        score: it.score,
        ajusteTecnico: it.ajusteTecnico,
        pop: it.pop,
        motivos: it.motivos,
        alerta: it.alerta ?? null,
        specsChave: it.specsChave,
        rack: toRackDTO(it.rack),
      })),
    };

    await prisma.consultations.update({
      where: { id },
      data: { render_count: { increment: 1 } },
    });

    await prisma.recommendations.upsert({
      where: { consultation_id: id },
      update: { payload: jsonPayload },
      create: { consultation_id: id, payload: jsonPayload },
    });

    return NextResponse.json(jsonPayload);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

