export function calcPopTotal(signals?: {
  estoque?: number; ranking?: number; mencoes?: number; atleta?: number; preco?: number; tempo?: number;
}): number {
  if (!signals) return 5;
  const {estoque=0, ranking=0, mencoes=0, atleta=0, preco=0, tempo=0} = signals;
  const total = 0.20*estoque + 0.25*ranking + 0.15*mencoes + 0.20*atleta + 0.10*preco + 0.10*tempo;
  return Math.max(0, Math.min(10, Number(total.toFixed(2))));
}
