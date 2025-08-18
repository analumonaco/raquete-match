import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { rankRackets } from '@/engine/scoring';
import type { Prisma } from '@prisma/client';
import type { EngineAnswers } from '@/types';

/* =======================================================================================
 * Helpers
 * =======================================================================================
 */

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

/** Gera uma narrativa “tipo relatório” para PDF/e-mail */
function buildNarrative(
  ans: EngineAnswers,
  top3: Array<{
    rack: { marca: string; modelo: string };
    motivos?: string[];
    specsChave?: string[];
  }>
): { intro: string; sections: { title: string; text: string }[] } {
  const intro = [
    `Você indicou foco em ${ans.prioridade}, estilo ${ans.estilo.join(' / ')} e toque ${ans.toque}.`,
    ans.lesoes.length
      ? 'Como relatou dor/sensibilidade, priorizamos conforto (menor vibração) sem matar desempenho.'
      : 'Sem queixas de braço, aceitamos um pouco mais de rigidez quando isso traz estabilidade/potência.',
  ].join(' ');

  const secRegras = {
    title: 'Como traduzimos suas respostas em especificações',
    text: [
      ans.prioridade === 'potencia'
        ? 'Para potência, favorecemos 21–22 mm e, quando possível, leve tendência de peso à frente.'
        : ans.prioridade === 'controle'
        ? 'Para controle, priorizamos sweet-spot amplo e resposta previsível.'
        : 'Para conforto, reduzimos rigidez efetiva e priorizamos saída de bola fácil.',
      ans.toque === 'macio'
        ? 'Você prefere feedback macio: evitamos faces muito firmes.'
        : ans.toque === 'firme'
        ? 'Você tolera sensação mais sólida: aceitamos faces/estruturas um pouco mais rígidas.'
        : 'Você é neutra(o) quanto ao toque: buscamos equilíbrio entre saída e domínio.',
    ].join(' '),
  };

  const secDestaques = {
    title: 'O que cada escolha entrega pra você',
    text:
      top3
        .map((it, i) => {
          const nome = `${it.rack.marca} ${it.rack.modelo}`;
          const specs = it.specsChave?.join(' • ') || '';
          return `${i + 1}. ${nome}: ${specs}. Motivos: ${it.motivos?.slice(0, 2).join(' | ') ?? '—'}`;
        })
        .join('  ') || '—',
  };

  const secCuidados = ans.lesoes.length
    ? {
        title: 'Cuidados e ajustes finos',
        text:
          'Em treinos longos, reduza a tensão percebida (bola e empunhadura), aqueça melhor e evite overgrip muito fino para diminuir torque no punho.',
      }
    : {
        title: 'Como tirar mais dessas raquetes',
        text:
          'Trabalhe ponto de impacto à frente do corpo e finalize o swing completo para aproveitar melhor estabilidade e potência.',
      };

  return { intro, sections: [secRegras, secDestaques, secCuidados] };
}

/* =======================================================================================
 * Adaptador: formulário (página /consulta) -> EngineAnswers (esperado pelo scorer)
 * =======================================================================================
 */
function adaptToEngine(a: any): EngineAnswers {
  // Fase (nível)
  const faseMap = {
    iniciante: 'iniciante',
    intermediario: 'intermediario',
    avancado: 'avancado',
    pro: 'profissional',
  } as const;
  const fase = faseMap[a?.A_nivel as keyof typeof faseMap] ?? 'intermediario';

  // Prioridade: C_prioridade tem precedência; senão usa B_superpotencia
  const priMap = {
    conforto: 'conforto',
    controle: 'controle',
    potencia: 'potencia',
    spin: 'controle',
  } as const;
  const prioridade =
    priMap[a?.C_prioridade as keyof typeof priMap] ??
    priMap[a?.B_superpotencia as keyof typeof priMap] ??
    'conforto';

  // Lesões
  const lesoes: EngineAnswers['lesoes'] = Array.isArray(a?.A_lesoes)
    ? (a.A_lesoes.filter((x: string) => x !== 'nada') as EngineAnswers['lesoes'])
    : [];

  // Estilo (onde rende mais)
  const estilo: EngineAnswers['estilo'] =
    a?.B_ondeRende === 'all'
      ? (['rede', 'fundo'] as ['rede', 'fundo'])
      : a?.B_ondeRende === 'rede' || a?.B_ondeRende === 'fundo'
      ? ([a.B_ondeRende] as EngineAnswers['estilo'])
      : (['rede'] as EngineAnswers['estilo']);

  // Peso/balance
  const peso = a?.C_pesoSwing === 'leve' ? 'leve' : a?.C_pesoSwing === 'equilibrada' ? 'medio' : 'pesado';
  const balance = a?.C_pesoSwing === 'leve' ? 'cabo' : a?.C_pesoSwing === 'equilibrada' ? 'central' : 'cabeca';

  // Espessura
  const esp: 20 | 21 | 22 = a?.C_espessura === '20' ? 20 : a?.C_espessura === '22' ? 22 : 21;

  // Sensação/toque
  const toque: EngineAnswers['toque'] =
    a?.B_sensacao === 'macio' ? 'macio' : a?.B_sensacao === 'solida' ? 'firme' : 'neutro'; // 'saida' => 'neutro'

  // Orçamento (tupla) — valores batendo com o form da page.tsx
  const ORC_DEFAULT: [number, number] = [0, 999999];
  const orcMap: Record<string, [number, number]> = {
    '0-1000': [0, 1000],
    '1001-2000': [1001, 2000],
    '2001-3000': [2001, 3000],
    '3001+': [3001, 999999],
  };
  const orcamento: [number, number] = orcMap[a?.D_orcamento as string] ?? ORC_DEFAULT;

  // Ambiente
  let vento: 'baixo' | 'medio' | 'alto' = 'medio';
  let bola: 'leve' | 'padrao' | 'pesada' = 'padrao';
  if (a?.D_condicoes === 'lenta' || a?.D_condicoes === 'macia_lenta') {
    vento = 'baixo';
    bola = 'leve';
  } else if (a?.D_condicoes === 'dura_vento') {
    vento = 'alto';
    bola = 'pesada';
  }
  const areia: 'fofa' | 'compacta' = 'compacta';

  // NOVO: frequência (A1)
  const frequencia: EngineAnswers['frequencia'] =
    a?.A_frequencia === 'raramente' ||
    a?.A_frequencia === '1x' ||
    a?.A_frequencia === '2-3x' ||
    a?.A_frequencia === '4x+'
      ? a.A_frequencia
      : '2-3x';

  return {
    fase,
    prioridade,
    lesoes,
    estilo,
    prefs: { peso, esp, balance },
    toque,
    orcamento,
    ambiente: { vento, bola, areia },
    frequencia, // 👈 novo
  };
}

/* =======================================================================================
 * GET /api/recommendations/[id]
 * =======================================================================================
 */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;

    // 1) Consulta existe?
    const c = await prisma.consultations.findUnique({ where: { id } });
    if (!c) {
      return NextResponse.json({ error: 'Consulta não encontrada' }, { status: 404 });
    }

    // 2) Rate-limit muito simples
    if (c.render_count >= 3) {
      await prisma.attempt_logs.create({
        data: { consultation_id: id, actor: 'user', action: 'rate_limit', allowed: false },
      });
      return NextResponse.json({ error: 'Limite de 3 visualizações por consulta atingido' }, { status: 429 });
    }

    // 3) Respostas confirmadas?
    const ans = await prisma.answers.findUnique({ where: { consultation_id: id } });
    if (!ans?.locked_at || !ans.mini_quiz_passed) {
      return NextResponse.json({ error: 'Respostas não confirmadas' }, { status: 400 });
    }

    // 4) Adapta payload do formulário para o formato do motor
    const engineAns = adaptToEngine(ans.payload);

    // 👇 LOGA O QUE VAI ENTRAR NO MOTOR (em dev)
    if (process.env.NODE_ENV !== 'production') {
      console.log('[engineAns]', JSON.stringify(engineAns, null, 2));
    }

    // 5) Ranqueia
    const rackets = await prisma.rackets.findMany();
    const ranked = rankRackets(rackets as any, engineAns);

    // 6) Monta JSON para salvar e devolver
    const [minPrice, maxPrice] = engineAns.orcamento;

    const top3Json = ranked.top3.map((it: any, idx: number) => {
      const price = it.rack?.preco_centavos != null ? Number(it.rack.preco_centavos) : null;
      const foraOrc = price != null ? price < minPrice * 100 || price > maxPrice * 100 : false;
      const alertaExtra =
        idx === 0 && foraOrc
          ? 'Esta é a melhor recomendação para o seu estilo de jogo, mas está fora do orçamento informado.'
          : foraOrc
          ? 'Fora do orçamento informado.'
          : null;

      return {
        score: it.score,
        ajusteTecnico: it.ajusteTecnico,
        pop: it.pop,
        motivos: it.motivos,
        alerta: it.alerta ?? alertaExtra,
        specsChave: it.specsChave,
        rack: toRackDTO(it.rack),
      };
    });

    const alternativesJson = ranked.alternatives.map((it: any) => {
      const price = it.rack?.preco_centavos != null ? Number(it.rack.preco_centavos) : null;
      const foraOrc = price != null ? price < minPrice * 100 || price > maxPrice * 100 : false;
      const alertaExtra = foraOrc ? 'Opção fora do orçamento informado.' : null;

      return {
        score: it.score,
        ajusteTecnico: it.ajusteTecnico,
        pop: it.pop,
        motivos: it.motivos,
        alerta: it.alerta ?? alertaExtra,
        specsChave: it.specsChave,
        rack: toRackDTO(it.rack),
      };
    });

    const jsonPayload: Prisma.InputJsonValue = {
      criterios: ranked.criterios,
      top3: top3Json,
      alternatives: alternativesJson,
    };

    const narrative = buildNarrative(engineAns, top3Json as any);
    const payload: Prisma.InputJsonValue = { ...(jsonPayload as any), narrative };

    // 7) Persistência e retorno
    await prisma.consultations.update({
      where: { id },
      data: { render_count: { increment: 1 } },
    });

    await prisma.recommendations.upsert({
      where: { consultation_id: id },
      update: { payload },
      create: { consultation_id: id, payload },
    });

    return NextResponse.json(payload);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
