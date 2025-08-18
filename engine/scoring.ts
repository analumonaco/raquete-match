// engine/scoring.ts
import type { EngineAnswers } from '@/types';

/**
 * Normaliza para [min,max]
 */
function clamp(x: number, min = 0, max = 10) {
  return Math.max(min, Math.min(max, x));
}

/**
 * Ajuste fino de score conforme frequência de jogo (A1)
 */
function frequencyTuning(score: number, rack: any, ans: EngineAnswers) {
  const f = ans.frequencia ?? '2-3x';
  let s = score;

  if (f === 'raramente' || f === '1x') {
    // favorecer conforto/perdão
    if (rack.espessura_mm === 20 || rack.espessura_mm === 21) s += 0.4;
    if (rack.eva === 'soft') s += 0.4;
    if (rack.balance === 'cabeca') s -= 0.5;
    if (rack.face === 'K18') s -= 0.4; // muito firme
  } else if (f === '4x+') {
    // aceitar mais estabilidade/potência
    if (rack.espessura_mm === 22 || rack.espessura_mm === 21) s += 0.3;
    if (rack.face === 'K12' || rack.face === 'K18') s += 0.3;
    if (rack.balance === 'cabeca') s += 0.2;
  }
  return s;
}

/**
 * Score de popularidade (0–10).
 * Usa pop_total se existir; senão popularidade_base; senão default 5.
 */
function popularityScore(rack: any): number {
  const val =
    rack.pop_total != null
      ? Number(rack.pop_total)
      : rack.popularidade_base != null
      ? Number(rack.popularidade_base)
      : 5;
  return clamp(val, 0, 10);
}

/**
 * Texto simples para specs-chave
 */
function specsFrom(r: any): string[] {
  const out: string[] = [];
  if (r.espessura_mm) out.push(`${r.espessura_mm} mm`);
  if (r.face) out.push(String(r.face));
  if (r.balance) out.push(String(r.balance));
  if (r.eva) out.push(`EVA ${r.eva}`);
  return out;
}

/**
 * Regras baselines por prioridade
 */
function applyPriorityRules(scoreIn: number, r: any, ans: EngineAnswers, motivos: string[]): number {
  let s = scoreIn;

  if (ans.prioridade === 'potencia') {
    // 21–22 mm, faces 12K/18K, balance à frente
    if (r.espessura_mm === 22) {
      s += 0.8;
      motivos.push('Espessura 22 mm favorece estabilidade e potência.');
    } else if (r.espessura_mm === 21) {
      s += 0.4;
    } else if (r.espessura_mm === 20) {
      s -= 0.6;
      motivos.push('20 mm prioriza controle/saída, não potência máxima.');
    }

    if (r.face === 'K18') {
      s += 0.7;
      motivos.push('Face 18K entrega toque firme para ataque.');
    } else if (r.face === 'K12') {
      s += 0.4;
    } else if (r.face === 'vidro') {
      s -= 0.8;
      motivos.push('Face em fibra de vidro não é a mais indicada p/ potência.');
    }

    if (r.balance === 'cabeca') {
      s += 0.5;
      motivos.push('Balance à frente ajuda no smash/ataque.');
    } else if (r.balance === 'cabo') {
      s -= 0.3;
    }
  } else if (ans.prioridade === 'controle') {
    // 20–21 mm, sweet spot amplo, texturas moderadas
    if (r.espessura_mm === 20) {
      s += 0.7;
      motivos.push('20 mm favorece controle e sensibilidade de face.');
    } else if (r.espessura_mm === 21) {
      s += 0.4;
    } else if (r.espessura_mm === 22) {
      s -= 0.4;
    }

    if (r.sweet_spot === 'grande' || r.sweet_spot === 'medio') {
      s += 0.4;
      motivos.push('Sweet spot amplo reduz erro não-forçado.');
    }

    if (r.textura === 'media') s += 0.2;
    if (r.textura === 'agressiva') s -= 0.2; // pode "segurar demais" para puro controle
  } else {
    // conforto
    if (r.espessura_mm === 21 || r.espessura_mm === 20) s += 0.5;
    if (r.eva === 'soft') {
      s += 0.6;
      motivos.push('EVA macio reduz vibração, ajuda no conforto.');
    }
    if (r.face === 'vidro') s += 0.3; // vidro costuma ser mais "gentil"
    if (r.face === 'K18') s -= 0.4;
    if (r.balance === 'central' || r.balance === 'cabo') s += 0.2;
  }

  // Toque preferido
  if (ans.toque === 'macio') {
    if (r.eva === 'soft') s += 0.3;
    if (r.face === 'K18') s -= 0.2;
  } else if (ans.toque === 'firme') {
    if (r.face === 'K18' || r.face === 'K12') s += 0.2;
    if (r.eva === 'soft') s -= 0.2;
  }

  return s;
}

/**
 * Regras de saúde (lesão)
 */
function applyInjuryRules(scoreIn: number, r: any, ans: EngineAnswers, motivos: string[]): number {
  if (!ans.lesoes?.length) return scoreIn;
  let s = scoreIn;

  // base
  if (r.espessura_mm === 20 || r.espessura_mm === 21) s += 0.5;
  if (r.eva === 'soft') {
    s += 0.8;
    motivos.push('EVA macio prioriza conforto para braço/ombro/punho.');
  }
  if (r.balance === 'central' || r.balance === 'cabo') s += 0.3;

  // evitar rigidez efetiva alta
  if (r.face === 'K18') {
    s -= 0.6;
    motivos.push('Face muito firme pode aumentar vibração em caso de lesão.');
  }
  if (typeof r.rigidez === 'number' && r.rigidez >= 75) {
    s -= 0.5;
  }

  return s;
}

/**
 * Penalidade para vidro como 1ª escolha em intermediário+
 */
function glassPenaltyForIntermediatePlus(scoreIn: number, r: any, ans: EngineAnswers, motivos: string[]): number {
  if (ans.fase === 'iniciante') return scoreIn;
  if (r.face === 'vidro') {
    motivos.push('Para seu nível, evitar fibra de vidro como 1ª opção (buscamos mais resposta/estabilidade).');
    return scoreIn - 0.5;
  }
  return scoreIn;
}

/**
 * Penalidade/bonificação por "match" de balance declarado
 */
function balanceMatch(scoreIn: number, r: any, ans: EngineAnswers): number {
  let s = scoreIn;
  if (!ans?.prefs?.balance || !r?.balance) return s;
  if (ans.prefs.balance === r.balance) s += 0.4;
  else s -= 0.2;
  return s;
}

/**
 * Penalidade/bonificação por "match" de espessura declarada
 */
function thicknessMatch(scoreIn: number, r: any, ans: EngineAnswers): number {
  let s = scoreIn;
  if (!ans?.prefs?.esp || !r?.espessura_mm) return s;
  if (ans.prefs.esp === r.espessura_mm) s += 0.5;
  else if (Math.abs(ans.prefs.esp - r.espessura_mm) === 1) s += 0.1; // adjacente
  else s -= 0.3;
  return s;
}

/**
 * (Opcional) Match aproximado de "peso na mão"
 * - leve: penaliza balance em cabeça; valoriza 20–21 mm
 * - pesado: valoriza cabeça/22 mm
 */
function weightPreference(scoreIn: number, r: any, ans: EngineAnswers): number {
  let s = scoreIn;
  const p = ans?.prefs?.peso;
  if (!p) return s;
  if (p === 'leve') {
    if (r.balance === 'cabeca') s -= 0.3;
    if (r.espessura_mm === 20 || r.espessura_mm === 21) s += 0.2;
  } else if (p === 'pesado') {
    if (r.balance === 'cabeca') s += 0.2;
    if (r.espessura_mm === 22) s += 0.2;
  }
  return s;
}

/**
 * Monta alerta contextual (além do orçamento que é tratado na rota)
 */
function contextualAlert(r: any, ans: EngineAnswers): string | null {
  if (ans.lesoes?.length) {
    if (r.face === 'K18' || (typeof r.rigidez === 'number' && r.rigidez >= 80)) {
      return 'Atenção: pode ser firme para quem está em reabilitação — avalie o conforto no primeiro uso.';
    }
  }
  if (ans.prioridade === 'potencia' && r.espessura_mm === 20) {
    return 'Perfil de 20 mm tende a priorizar controle/saída; potência máxima pode ser menor.';
  }
  return null;
}

/**
 * Monta argumentos (motivos) com base no que foi aplicado
 */
function collectMotivos(baseMotivos: string[]): string[] {
  return Array.from(new Set(baseMotivos)).slice(0, 5);
}

/**
 * Texto "critérios" para mostrar no topo da tela
 */
function criteriosText(ans: EngineAnswers): string {
  const foco =
    ans.prioridade === 'potencia'
      ? 'Potência'
      : ans.prioridade === 'controle'
      ? 'Controle'
      : 'Conforto';
  const les = ans.lesoes?.length ? ' (priorizando menor vibração)' : '';
  return `Você priorizou ${foco}${les}. Consideramos ${ans.prefs.esp} mm, balance ${ans.prefs.balance} e toque ${ans.toque}.`;
}

/**
 * Função principal: recebe lista de raquetes (do banco) e respostas do motor
 * Retorna { criterios, top3, alternatives }
 */
export function rankRackets(rackets: any[], ans: EngineAnswers) {
  const scored = rackets.map((r) => {
    let score = 10; // começa em 10 e aplica bônus/penalidades
    const motivos: string[] = [];

    // Regras por prioridade
    score = applyPriorityRules(score, r, ans, motivos);

    // Regras de lesão
    score = applyInjuryRules(score, r, ans, motivos);

    // Match direto com preferências declaradas
    score = balanceMatch(score, r, ans);
    score = thicknessMatch(score, r, ans);
    score = weightPreference(score, r, ans);

    // Intermediário+: evitar vidro como 1a
    score = glassPenaltyForIntermediatePlus(score, r, ans, motivos);

    // Ajuste por frequência de jogo
    score = frequencyTuning(score, r, ans);

    // Normaliza ajuste técnico 0–10
    const ajusteTecnico = clamp(score, 0, 10);

    // Popularidade 0–10
    const pop = popularityScore(r);

    // Score final
    const finalScore = 0.8 * ajusteTecnico + 0.2 * pop;

    // Motivos e alerta
    const alerta = contextualAlert(r, ans);
    const motivosFinais = collectMotivos(motivos);
    const specsChave = specsFrom(r);

    return {
      rack: r,
      ajusteTecnico,
      pop,
      score: Number(finalScore.toFixed(2)),
      motivos: motivosFinais,
      alerta,
      specsChave,
    };
  });

  // Ordena do maior para o menor
  scored.sort((a, b) => b.score - a.score);

  // Seleção
  const top3 = scored.slice(0, 3);
  const alternatives = scored.slice(3, 5); // simples: próximas 2

  // Texto critérios
  const criterios = criteriosText(ans);

  return { criterios, top3, alternatives };
}
