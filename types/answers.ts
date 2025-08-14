export type Nivel = 'iniciante' | 'intermediario' | 'avancado' | 'profissional';
export type Prioridade = 'conforto' | 'controle' | 'potencia';
export type Lesao = 'cotovelo' | 'ombro' | 'punho';
export type Estilo = 'rede' | 'fundo' | 'contraataque' | 'spin';
export type PesoPref = 'leve' | 'medio' | 'pesado';
export type EspessuraPref = 20 | 21 | 22;
export type BalancePref = 'cabo' | 'central' | 'cabeca';
export type Toque = 'macio' | 'neutro' | 'firme';

export interface Answers {
  fase: Nivel;
  prioridade: Prioridade;
  lesoes: Lesao[];
  estilo: Estilo[]; // max 2
  prefs: { peso: PesoPref; esp: EspessuraPref; balance: BalancePref };
  toque: Toque;
  orcamento: [number, number];
  ambiente: { vento: 'baixo' | 'medio' | 'alto'; bola: 'leve'|'padrao'|'pesada'; areia: 'fofa'|'compacta' };
}
