import { Answers } from '@/types/answers';
import { DEFAULT_WEIGHTS, WeightConfig } from './weights';
import { calcPopTotal } from './popularity';
import type { rackets as PRacket } from '@prisma/client';

type Racket = PRacket;

function matchPeso(r: Racket, pref: 'leve'|'medio'|'pesado'): boolean {
  if (r.peso_g_min == null || r.peso_g_max == null) return true;
  const medio = (r.peso_g_min + r.peso_g_max)/2;
  if (pref==='leve') return medio <= 335;
  if (pref==='medio') return medio > 335 && medio <= 350;
  return medio > 350;
}

function toFaceLabel(face?: string|null) {
  if (!face) return 'N/D';
  if (face === 'K3') return '3K';
  if (face === 'K12') return '12K';
  if (face === 'K18') return '18K';
  return face;
}

export function scoreRacket(r: Racket, a: Answers, W: WeightConfig = DEFAULT_WEIGHTS) {
  let s = 10;
  const b = W.bonus;

  const hasLesao = a.lesoes.length>0;
  if (hasLesao) {
    if ((r.espessura_mm ?? 21) <= 21) s += 1; else s -= 1;
    if (r.eva === 'soft') s += b.eva_lesao_soft; else if (r.eva === 'hard') s += b.eva_lesao_rigido;
    if (r.balance === 'cabo' || r.balance === 'central') s += 1; else s -= 1;
    if ((r.rigidez ?? 50) > W.rigidez_max_lesao) s -= 2;
  }

  const deltaEsp = Math.abs((r.espessura_mm ?? 21) - a.prefs.esp);
  s += deltaEsp===0 ? b.espessura_match : (deltaEsp>=2 ? b.espessura_destoante : 0);

  s += (r.balance === a.prefs.balance) ? b.balance_match : b.balance_destoante;

  if (a.prioridade==='potencia' && (r.face==='K12' || r.face==='K18' || r.face==='hibrido')) s += b.face_potencia;
  if (a.prioridade==='conforto' && (r.face==='K3' || r.face==='vidro')) s += b.face_conforto;

  s += matchPeso(r, a.prefs.peso) ? b.peso_match : b.peso_destoante;

  const ajusteTecnico = Math.max(0, Math.min(10, s));
  const pop = typeof r.pop_total === 'number' ? Number(r.pop_total) : calcPopTotal(r.pop_signals as any);
  const score = Number((W.final.ajusteTecnico*ajusteTecnico + W.final.popularidade*pop).toFixed(2));

  const specs = [`${r.espessura_mm ?? 'N/D'} mm`, toFaceLabel(r.face), r.balance ? `balance ${r.balance}` : 'balance N/D'];
  const motivos: string[] = [];
  if (hasLesao) motivos.push('Pacote focado em conforto (menor vibração)');
  if (a.prioridade==='potencia') motivos.push('Perfil e face favorecem transferência de energia');
  if (a.prioridade==='conforto') motivos.push('Toque mais macio e sweet-spot amigável');

  let alerta: string|undefined;
  if (r.balance==='cabeca' && a.prioridade!=='potencia') alerta = 'Cabeça à frente pode cansar em sessões longas';

  return { score, ajusteTecnico, pop, motivos: motivos.slice(0,5), alerta, specsChave: specs.slice(0,3) };
}

export function rankRackets(rackets: Racket[], a: Answers) {
  const items = rackets.map(r => {
    const { score, ajusteTecnico, pop, motivos, alerta, specsChave } = scoreRacket(r, a);
    return { rack: r, score, ajusteTecnico, pop, motivos, alerta, specsChave };
  }).sort((x,y)=>y.score-x.score);

  return {
    top3: items.slice(0,3),
    alternatives: items.slice(3,5),
    criterios:
      a.prioridade==='conforto' ? 'Você priorizou conforto → 20–21 mm + EVA mais macio + balance central/cabo.' :
      a.prioridade==='potencia' ? 'Você priorizou potência → 21–22 mm, faces 12K/18K/híbridas e possível balance à frente.' :
                                   'Você priorizou controle → 20–21 mm, sweet spot amplo e rigidez equilibrada.'
  };
}