// types/types.ts
export type EngineAnswers = {
  fase: 'iniciante' | 'intermediario' | 'avancado' | 'profissional';
  prioridade: 'conforto' | 'controle' | 'potencia';
  lesoes: Array<'cotovelo' | 'ombro' | 'punho'>;
  estilo: Array<'rede' | 'fundo'>; // 1 ou 2 valores
  prefs: {
    peso: 'leve' | 'medio' | 'pesado';
    esp: 20 | 21 | 22;
    balance: 'cabo' | 'central' | 'cabeca';
  };
  toque: 'macio' | 'firme' | 'neutro';
  orcamento: [number, number]; // [min, max] em R$
  ambiente: {
    vento: 'baixo' | 'medio' | 'alto';
    bola: 'leve' | 'padrao' | 'pesada';
    areia: 'fofa' | 'compacta';
  };
  /** NOVO: frequência de jogo (A1) */
  frequencia?: 'raramente' | '1x' | '2-3x' | '4x+';
};
