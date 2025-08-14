export type WeightConfig = {
  final: { ajusteTecnico: number; popularidade: number };
  rigidez_max_lesao: number;
  bonus: {
    espessura_match: number; espessura_destoante: number;
    eva_lesao_soft: number; eva_lesao_rigido: number;
    balance_match: number; balance_destoante: number;
    face_potencia: number; face_conforto: number;
    peso_match: number; peso_destoante: number;
    furacao_aero_qd_agilidade: number;
  };
};

export const DEFAULT_WEIGHTS: WeightConfig = {
  final: { ajusteTecnico: 0.8, popularidade: 0.2 },
  rigidez_max_lesao: 65,
  bonus: {
    espessura_match: +1, espessura_destoante: -1,
    eva_lesao_soft: +2, eva_lesao_rigido: -3,
    balance_match: +1, balance_destoante: -1,
    face_potencia: +1, face_conforto: +1,
    peso_match: +1, peso_destoante: -1,
    furacao_aero_qd_agilidade: +1,
  }
};
