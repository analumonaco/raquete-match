'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

/* ========= Schema ========= */
const AnswersSchema = z.object({
  fase: z.enum(['iniciante', 'intermediario', 'avancado', 'profissional']),
  prioridade: z.enum(['conforto', 'controle', 'potencia']),
  lesoes: z.array(z.enum(['cotovelo', 'ombro', 'punho'])),
  estilo: z.array(z.enum(['rede', 'fundo', 'contraataque', 'spin'])).min(1).max(2),
  prefs: z.object({
    peso: z.enum(['leve', 'medio', 'pesado']),
    esp: z.union([z.literal(20), z.literal(21), z.literal(22)]),
    balance: z.enum(['cabo', 'central', 'cabeca']),
  }),
  toque: z.enum(['macio', 'neutro', 'firme']),
  orcamento: z.tuple([z.number(), z.number()]),
  ambiente: z.object({
    vento: z.enum(['baixo', 'medio', 'alto']),
    bola: z.enum(['leve', 'padrao', 'pesada']),
    areia: z.enum(['fofa', 'compacta']),
  }),
});
type FormValues = z.infer<typeof AnswersSchema>;

/* ========= Tipos do payload de recomendações ========= */
type RecItem = {
  score: number;
  ajusteTecnico: number;
  pop: number;
  motivos: string[];
  alerta: string | null;
  specsChave: string[];
  rack: {
    id: string;
    marca: string;
    modelo: string;
    face: string | null;
    espessura_mm: number | null;
    balance: string | null;
    preco_centavos: number | null;
  };
};
type RecsPayload = { criterios: string; top3: RecItem[]; alternatives: RecItem[] };

/* ========= Página ========= */
export default function ConsultaPage() {
  const [consultationId, setConsultationId] = useState<string | null>(null);
  const [step, setStep] = useState<'start' | 'form' | 'confirm' | 'result'>('start');
  const [mini1, setMini1] = useState(false);
  const [mini2, setMini2] = useState(false);
  const [recs, setRecs] = useState<RecsPayload | null>(null);
  const [showCompare, setShowCompare] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<FormValues>({
    resolver: zodResolver(AnswersSchema) as any,
    defaultValues: {
      fase: 'intermediario',
      prioridade: 'conforto',
      lesoes: [],
      estilo: ['rede'],
      prefs: { peso: 'medio', esp: 21, balance: 'central' },
      toque: 'macio',
      orcamento: [500, 1500],
      ambiente: { vento: 'medio', bola: 'padrao', areia: 'compacta' },
    },
  });

  const prioridade = watch('prioridade');

  async function startConsultation() {
    const r = await fetch('/api/consultations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentRef: 'DEV_TEST', email: 'ana@example.com', name: 'Ana' }),
    }).then((x) => x.json());
    if (r.consultationId) {
      setConsultationId(r.consultationId);
      setStep('form');
    }
  }

  const onSubmit = async (data: FormValues) => {
    if (!consultationId) return;
    const r = await fetch(`/api/answers/${consultationId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: data }),
    }).then((x) => x.json());
    if (r.ok) setStep('confirm');
  };

  async function confirmAndRecommend() {
    if (!consultationId) return;
    const ok = mini1 && mini2;
    const r1 = await fetch(`/api/answers/${consultationId}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q1: ok, q2: ok }),
    }).then((x) => x.json());
    if (r1.ok) {
      const r2 = await fetch(`/api/recommendations/${consultationId}`).then((x) => x.json());
      setRecs(r2);
      setStep('result');
    }
  }

  return (
    <div className="max-w-[720px] mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-semibold">Raquete Match — Consulta</h1>

      {/* ====== Passo 1: start ====== */}
      {step === 'start' && (
        <div className="rounded-xl border p-5 space-y-3">
          <p className="opacity-80">Vamos iniciar uma consulta de teste (pagamento simulado).</p>
          <button onClick={startConsultation} className="px-4 py-2 rounded-lg bg-black text-white">
            Iniciar consulta
          </button>
        </div>
      )}

      {/* ====== Passo 2: formulário ====== */}
      {step === 'form' && (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 rounded-xl border p-5">
          <div>
            <label className="font-medium">Fase no Beach Tennis</label>
            <select {...register('fase')} className="mt-1 w-full border p-2 rounded">
              <option value="iniciante">Iniciante</option>
              <option value="intermediario">Intermediário</option>
              <option value="avancado">Avançado</option>
              <option value="profissional">Profissional</option>
            </select>
          </div>

          <div>
            <label className="font-medium">Prioridade</label>
            <div className="mt-2 flex gap-2">
              {['conforto', 'controle', 'potencia'].map((p) => (
                <label
                  key={p}
                  className={`px-3 py-2 rounded border cursor-pointer ${
                    prioridade === p ? 'bg-black text-white' : ''
                  }`}
                >
                  <input type="radio" value={p} {...register('prioridade')} className="mr-2" />
                  {p}
                </label>
              ))}
            </div>
            <p className="text-sm opacity-70 mt-1">
              {prioridade === 'conforto' && 'Conforto = menos vibração; pode reduzir agressividade no smash.'}
              {prioridade === 'controle' && 'Controle = precisão de bola; pode perder potência máxima.'}
              {prioridade === 'potencia' && 'Potência = golpe mais pesado; tolera vibração um pouco maior.'}
            </p>
          </div>

          <div>
            <label className="font-medium">Lesões / Sensibilidade</label>
            <div className="mt-2 flex flex-wrap gap-3">
              {['cotovelo', 'ombro', 'punho'].map((l) => (
                <label key={l} className="flex items-center gap-2">
                  <input type="checkbox" value={l} {...register('lesoes')} /> {l}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="font-medium">Estilo de jogo (máx. 2)</label>
            <div className="mt-2 flex flex-wrap gap-3">
              {['rede', 'fundo', 'contraataque', 'spin'].map((e) => (
                <label key={e} className="flex items-center gap-2">
                  <input type="checkbox" value={e} {...register('estilo')} /> {e}
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="font-medium">Peso</label>
              <select {...register('prefs.peso')} className="mt-1 w-full border p-2 rounded">
                <option value="leve">Leve</option>
                <option value="medio">Médio</option>
                <option value="pesado">Pesado</option>
              </select>
            </div>
            <div>
              <label className="font-medium">Espessura</label>
              <select {...register('prefs.esp', { valueAsNumber: true })} className="mt-1 w-full border p-2 rounded">
                <option value={20}>20 mm</option>
                <option value={21}>21 mm</option>
                <option value={22}>22 mm</option>
              </select>
            </div>
            <div>
              <label className="font-medium">Balance</label>
              <select {...register('prefs.balance')} className="mt-1 w-full border p-2 rounded">
                <option value="cabo">Cabo</option>
                <option value="central">Central</option>
                <option value="cabeca">Cabeça</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-medium">Toque</label>
            <div className="mt-2 flex gap-3">
              {['macio', 'neutro', 'firme'].map((t) => (
                <label key={t} className="flex items-center gap-2">
                  <input type="radio" value={t} {...register('toque')} /> {t}
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="font-medium">Vento</label>
              <select {...register('ambiente.vento')} className="mt-1 w-full border p-2 rounded">
                <option value="baixo">Baixo</option>
                <option value="medio">Médio</option>
                <option value="alto">Alto</option>
              </select>
            </div>
            <div>
              <label className="font-medium">Bola</label>
              <select {...register('ambiente.bola')} className="mt-1 w-full border p-2 rounded">
                <option value="leve">Leve</option>
                <option value="padrao">Padrão</option>
                <option value="pesada">Pesada</option>
              </select>
            </div>
            <div>
              <label className="font-medium">Areia</label>
              <select {...register('ambiente.areia')} className="mt-1 w-full border p-2 rounded">
                <option value="fofa">Fofa</option>
                <option value="compacta">Compacta</option>
              </select>
            </div>
          </div>

          {Object.keys(errors).length > 0 && (
            <p className="text-red-600 text-sm">Revise os campos: {Object.keys(errors).join(', ')}</p>
          )}

          <button type="submit" className="px-4 py-2 rounded-lg bg-black text-white">
            Enviar respostas
          </button>
        </form>
      )}

      {/* ====== Passo 3: confirmação ====== */}
      {step === 'confirm' && (
        <div className="rounded-xl border p-5 space-y-3">
          <h2 className="font-medium">Mini-quiz (2 passos)</h2>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={mini1}
              onChange={(e) => setMini1(e.target.checked)}
            />
            Você prioriza conforto. Isso significa abrir mão de um pouco de potência em troca de menos vibração. Tudo bem?
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={mini2}
              onChange={(e) => setMini2(e.target.checked)}
            />
            Entendo que mudanças relevantes nas respostas geram nova consulta.
          </label>
          <button
            disabled={!(mini1 && mini2)}
            onClick={confirmAndRecommend}
            className="px-4 py-2 rounded-lg bg-black text-white disabled:opacity-40"
          >
            Confirmar e ver recomendações
          </button>
        </div>
      )}

      {/* ====== Passo 4: resultados ====== */}
      {step === 'result' && recs && (
        <div className="space-y-4">
          <p className="opacity-80">{recs.criterios}</p>

          <div className="flex gap-2">
            <button
              onClick={() => setShowCompare(true)}
              className="px-3 py-2 rounded-lg border"
            >
              Comparar lado a lado
            </button>

            {consultationId && (
              <button
                onClick={() => window.open(`/api/export/${consultationId}/pdf`, '_blank')}
                className="px-3 py-2 rounded-lg border"
              >
                Salvar PDF
              </button>
            )}
          </div>

          <div className="grid gap-4">
            {recs.top3.map((it, i) => (
              <div key={i} className="rounded-xl border p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">
                    {i + 1}. {it.rack.marca} {it.rack.modelo}
                  </h3>
                  <span className="text-sm">Score {it.score}</span>
                </div>
                <p className="text-sm opacity-70">Specs: {it.specsChave.join(' • ')}</p>
                <ul className="list-disc ml-5 mt-2 text-sm">
                  {it.motivos.map((m, idx) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ul>
                {it.alerta && <p className="text-xs mt-2 text-amber-700">⚠️ {it.alerta}</p>}
              </div>
            ))}
          </div>

          {recs.alternatives?.length > 0 && (
            <div className="rounded-xl border p-4">
              <h3 className="font-medium mb-2">Alternativas</h3>
              <ul className="list-disc ml-5 text-sm">
                {recs.alternatives.map((it, idx) => (
                  <li key={idx}>
                    {it.rack.marca} {it.rack.modelo} — Specs: {it.specsChave.join(' • ')} (Score {it.score})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Modal de comparação */}
          {showCompare && (
            <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
              <div className="bg-white rounded-2xl shadow-xl p-4 max-w-[960px] w-full">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-semibold">Comparar lado a lado</h4>
                  <button onClick={() => setShowCompare(false)} className="px-2 py-1 border rounded">
                    Fechar
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full border">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="p-2 text-left border">Atributo</th>
                        {recs.top3.map((it, i) => (
                          <th key={i} className="p-2 text-left border">
                            {it.rack.marca} {it.rack.modelo}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ['Score', ...recs.top3.map((x) => String(x.score))],
                        ['Specs', ...recs.top3.map((x) => x.specsChave.join(' • '))],
                        ['Face', ...recs.top3.map((x) => x.rack.face ?? 'N/D')],
                        [
                          'Espessura',
                          ...recs.top3.map((x) => (x.rack.espessura_mm ? `${x.rack.espessura_mm} mm` : 'N/D')),
                        ],
                        ['Balance', ...recs.top3.map((x) => x.rack.balance ?? 'N/D')],
                        [
                          'Preço (R$)',
                          ...recs.top3.map((x) =>
                            x.rack.preco_centavos != null ? (x.rack.preco_centavos / 100).toFixed(2) : 'N/D',
                          ),
                        ],
                      ].map((row, idx) => (
                        <tr key={idx}>
                          {row.map((cell, cidx) => (
                            <td key={cidx} className="p-2 border align-top">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
