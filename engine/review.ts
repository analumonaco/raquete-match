import { Answers } from '@/types/answers';

export function validateReviewPatch(prev: Answers, next: Answers, confirmedAtISO: string) {
  const confirmedAt = new Date(confirmedAtISO);
  const within24h = (Date.now() - confirmedAt.getTime()) <= 24*60*60*1000;
  if (!within24h) return { ok:false, reason:'Fora da janela de 24h' };

  const diffs: string[] = [];
  const A = JSON.parse(JSON.stringify(prev));
  const B = JSON.parse(JSON.stringify(next));

  const walk = (p:string, a:any, b:any) => {
    if (typeof a !== 'object' || a===null) { if (a!==b) diffs.push(p); return; }
    for (const k of new Set([...Object.keys(a), ...Object.keys(b??{})])) walk(`${p}.${k}`, a[k], b?.[k]);
  };
  walk('root', A, B);

  const effective = diffs.filter(k=>!k.includes('orcamento')); // orçamento não conta
  if (effective.length>2) return { ok:false, reason:'Mais de 2 campos alterados', diff: effective };
  return { ok:true, diff: effective };
}
