'use client';

import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

/** ====================== SCHEMA (Zod) ====================== */
const FormSchema = z.object({
  // Dados do atleta
  nome: z.string().min(1, 'Informe seu nome'),
  emailContato: z.string().email('E-mail inválido'),
  whatsapp: z.string().min(6, 'WhatsApp inválido'),

  // Bloco A
  A_frequencia: z.enum(['raramente', '1x', '2-3x', '4x+']),
  A_nivel: z.enum(['iniciante', 'intermediario', 'avancado', 'pro']),
  A_lesoes: z.array(z.enum(['ombro', 'cotovelo', 'punho'])).optional().default([]),

  // Bloco B
  B_ondeRende: z.enum(['rede', 'fundo', 'all']),
  B_superpotencia: z.enum(['conforto', 'potencia', 'controle']),
  B_sensacao: z.enum(['macio', 'saida', 'solida']),

  // Bloco C
  C_prioridade: z.enum(['conforto', 'controle', 'potencia', 'spin']),
  C_textura: z.enum(['lisa', 'leve', 'aspera', 'indiferente']),
  C_pesoSwing: z.enum(['leve', 'equilibrada', 'frente']),
  C_espessura: z.enum(['20', '21', '22', 'sem']),
  C_spin: z.enum(['muito', 'moderado', 'pouco']),

  // Bloco D
  D_usou_gostou: z.string().optional().default(''),
  D_nao_curtiu: z.string().optional().default(''),
  D_condicoes: z.enum(['lenta', 'padrao', 'dura_vento']).optional().default('padrao'),
  // orçamento — opções atualizadas (substitui 3k–4k e 4k+ por 3k+)
  D_orcamento: z.enum(['0-1000', '1001-2000', '2001-3000', '3001+']),
  D_evitar_marca: z.string().optional().default(''),
});

type FormValues = z.infer<typeof FormSchema>;

/** Tipos de recomendações (exibição) */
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
type RecsPayload = {
  criterios: string;
  top3: RecItem[];
  alternatives: RecItem[];
  narrative?: {
    intro: string;
    sections: { title: string; text: string }[];
  };
};

export default function ConsultaPage() {
  /** ============== STATE PRINCIPAL ============== */
  const [consultationId, setConsultationId] = useState<string | null>(null);
  const [step, setStep] = useState<'start' | 'form' | 'confirm' | 'result'>('start');
  const [mini1, setMini1] = useState(false);
  const [mini2, setMini2] = useState(false);
  const [recs, setRecs] = useState<RecsPayload | null>(null);
  const [showCompare, setShowCompare] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailMsg, setEmailMsg] = useState<string | null>(null);

  /** ============== FORM ============== */
  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    getValues,
  } = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      nome: '',
      emailContato: '',
      whatsapp: '',
      A_frequencia: '2-3x',
      A_nivel: 'intermediario',
      A_lesoes: [],
      B_ondeRende: 'all',
      B_superpotencia: 'conforto',
      B_sensacao: 'macio',
      C_prioridade: 'conforto',
      C_textura: 'leve',
      C_pesoSwing: 'equilibrada',
      C_espessura: '21',
      C_spin: 'moderado',
      D_usou_gostou: '',
      D_nao_curtiu: '',
      D_condicoes: 'padrao',
      D_orcamento: '1001-2000',
      D_evitar_marca: '',
    },
  });

  const prioridade = watch('C_prioridade');

  /** ============== AÇÕES ============== */
  async function startConsultation() {
    // Você pode preferir usar os dados já informados (nome/email) — mas como só aparecem no form,
    // aqui fazemos o "pagamento simulado" e seguimos para o form.
    const r = await fetch('/api/consultations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paymentRef: 'DEV_TEST',
        email: 'dev@example.com',
        name: 'Consulta Demo',
      }),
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

  /** Converte um ArrayBuffer em base64 (para anexar PDF no e-mail) */
  function arrayBufferToBase64(ab: ArrayBuffer) {
    let binary = '';
    const bytes = new Uint8Array(ab);
    const len = bytes.length;
    for (let i = 0; i < len; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  async function sendEmailWithPdf() {
    if (!consultationId) return;
    const to = getValues('emailContato');
    if (!to) {
      setEmailMsg('Informe um e-mail válido no topo do formulário.');
      return;
    }
    try {
      setSendingEmail(true);
      setEmailMsg(null);

      const pdfRes = await fetch(`/api/export/${consultationId}/pdf`);
      if (!pdfRes.ok) throw new Error('Falha ao gerar PDF');

      const ab = await pdfRes.arrayBuffer();
      const base64 = arrayBufferToBase64(ab);

      const subject = `Raquete Match – Resultado da sua consulta`;
      const text =
        'Anexamos o PDF com suas recomendações de raquete. Obrigado por usar o Raquete Match!';
      const html =
        '<p>Anexamos o PDF com suas recomendações de raquete. Obrigado por usar o <b>Raquete Match</b>!</p>';

      const resp = await fetch('/api/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to,
          subject,
          text,
          html,
          attachments: [
            {
              filename: `RaqueteMatch_${consultationId}.pdf`,
              contentBase64: base64, // o route converte para Buffer
              contentType: 'application/pdf',
            },
          ],
        }),
      });

      if (!resp.ok) throw new Error('Falha ao enviar e-mail');
      setEmailMsg('E-mail enviado com sucesso ✅');
    } catch (e: any) {
      setEmailMsg(`Falha ao enviar: ${e.message}`);
    } finally {
      setSendingEmail(false);
    }
  }

  /** ====================== UI ====================== */
  return (
    <div className="max-w-[820px] mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-semibold">Raquete Match — Consulta</h1>

      {/* ====== Passo 1: Start ====== */}
      {step === 'start' && (
        <div className="rounded-xl border p-5 space-y-3">
          <p className="opacity-80">
            Vamos iniciar uma consulta de teste (pagamento simulado).
          </p>
          <button
            onClick={startConsultation}
            className="px-4 py-2 rounded-lg bg-black text-white"
          >
            Iniciar consulta
          </button>
        </div>
      )}

      {/* ====== Passo 2: Formulário ====== */}
      {step === 'form' && (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 rounded-xl border p-5">
          {/* DADOS DO ATLETA */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Dados do Atleta</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label className="font-medium">Nome completo</label>
                <input className="mt-1 w-full border p-2 rounded" {...register('nome')} />
              </div>
              <div className="sm:col-span-1">
                <label className="font-medium">E-mail</label>
                <input className="mt-1 w-full border p-2 rounded" {...register('emailContato')} />
              </div>
              <div className="sm:col-span-1">
                <label className="font-medium">WhatsApp (com DDD)</label>
                <input className="mt-1 w-full border p-2 rounded" {...register('whatsapp')} />
              </div>
            </div>
            <p className="text-sm opacity-70">
              Usaremos para enviar seu resultado e contato da consultoria. Nada de spam. 😉
            </p>
          </section>

          {/* BLOCO A */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">BLOCO A — Seu jogo hoje</h2>

            <div>
              <label className="font-medium">A1. Frequência de jogo</label>
              <select className="mt-1 w-full border p-2 rounded" {...register('A_frequencia')}>
                <option value="raramente">Só nas férias e raramente</option>
                <option value="1x">1× por semana</option>
                <option value="2-3x">2–3× por semana</option>
                <option value="4x+">4× ou mais por semana</option>
              </select>
            </div>

            <div>
              <label className="font-medium">A2. Seu nível atual</label>
              <select className="mt-1 w-full border p-2 rounded" {...register('A_nivel')}>
                <option value="iniciante">Iniciante (ainda pegando o jeito)</option>
                <option value="intermediario">Intermediário (jogo direitinho)</option>
                <option value="avancado">Avançado (posiciono bem e acelero)</option>
                <option value="pro">Competitivo/Pró (treinos e torneios)</option>
              </select>
            </div>

            <div>
              <label className="font-medium">A3. Dores/lesões</label>
              <div className="mt-2 flex flex-wrap gap-4">
                {(['ombro', 'cotovelo', 'punho'] as const).map((l) => (
                  <label key={l} className="flex items-center gap-2">
                    <input type="checkbox" value={l} {...register('A_lesoes')} /> {l}
                  </label>
                ))}
                <span className="text-sm opacity-70">Se não tiver, deixe em branco.</span>
              </div>
            </div>
          </section>

          {/* BLOCO B */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">BLOCO B — Como você gosta de jogar</h2>

            <div>
              <label className="font-medium">B1. Onde você rende mais?</label>
              <select className="mt-1 w-full border p-2 rounded" {...register('B_ondeRende')}>
                <option value="rede">Rede/voleios</option>
                <option value="fundo">Fundo/defesa</option>
                <option value="all">All-court (equilibrado)</option>
              </select>
            </div>

            <div>
              <label className="font-medium">B2. Sua “superpotência” desejada</label>
              <select className="mt-1 w-full border p-2 rounded" {...register('B_superpotencia')}>
                <option value="conforto">Defender tudo (conforto e manobrabilidade)</option>
                <option value="potencia">Atacar como míssil (estabilidade e potência)</option>
                <option value="controle">Obedecer ao comando (controle e precisão)</option>
              </select>
            </div>

            <div>
              <label className="font-medium">B3. Sensação ao bater na bola</label>
              <select className="mt-1 w-full border p-2 rounded" {...register('B_sensacao')}>
                <option value="macio">Toque macio e feedback claro</option>
                <option value="saida">Saída rápida (menos esforço)</option>
                <option value="solida">Sólida na mão (sem “chacoalhar”)</option>
              </select>
            </div>
          </section>

          {/* BLOCO C */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">BLOCO C — Preferências técnicas</h2>

            <div>
              <label className="font-medium">C1. Prioridade nº1</label>
              <div className="mt-2 flex gap-2 flex-wrap">
                {(['conforto', 'controle', 'potencia', 'spin'] as const).map((p) => (
                  <label
                    key={p}
                    className={`px-3 py-2 rounded border cursor-pointer ${
                      prioridade === p ? 'bg-black text-white' : ''
                    }`}
                  >
                    <input type="radio" className="mr-2" value={p} {...register('C_prioridade')} />
                    {p}
                  </label>
                ))}
              </div>
              <p className="text-sm opacity-70 mt-1">
                {prioridade === 'conforto' && 'Conforto = cansa menos o braço; vibração reduzida.'}
                {prioridade === 'controle' && 'Controle = precisão; pode perder potência máxima.'}
                {prioridade === 'potencia' && 'Potência = bola mais pesada; tolera mais rigidez.'}
                {prioridade === 'spin' && 'Spin = textura e aderência para efeito consistente.'}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="font-medium">C2. Textura da face</label>
                <select className="mt-1 w-full border p-2 rounded" {...register('C_textura')}>
                  <option value="lisa">Lisa (saída limpa)</option>
                  <option value="leve">3D leve (meio-termo)</option>
                  <option value="aspera">Áspera/grit (ajuda spin)</option>
                  <option value="indiferente">Indiferente</option>
                </select>
              </div>

              <div>
                <label className="font-medium">C3. Peso na mão (swing)</label>
                <select className="mt-1 w-full border p-2 rounded" {...register('C_pesoSwing')}>
                  <option value="leve">Leve e ágil</option>
                  <option value="equilibrada">Equilibrada</option>
                  <option value="frente">Com “alavanca” na frente</option>
                </select>
              </div>

              <div>
                <label className="font-medium">C4. Espessura preferida</label>
                <select className="mt-1 w-full border p-2 rounded" {...register('C_espessura')}>
                  <option value="20">20 mm</option>
                  <option value="21">21 mm</option>
                  <option value="22">22 mm</option>
                  <option value="sem">Sem preferência</option>
                </select>
              </div>
            </div>

            <div>
              <label className="font-medium">C5. Você curte spin?</label>
              <select className="mt-1 w-full border p-2 rounded" {...register('C_spin')}>
                <option value="muito">Muito</option>
                <option value="moderado">Moderado</option>
                <option value="pouco">Quase nada</option>
              </select>
            </div>
          </section>

          {/* BLOCO D */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">BLOCO D — Experiência e contexto</h2>

            <div className="grid gap-4">
              <div>
                <label className="font-medium">D1. Já usou raquetes de que gostou?</label>
                <textarea className="mt-1 w-full border p-2 rounded" rows={2} {...register('D_usou_gostou')} />
              </div>
              <div>
                <label className="font-medium">D2. Alguma que não curtiu? Por quê?</label>
                <textarea className="mt-1 w-full border p-2 rounded" rows={2} {...register('D_nao_curtiu')} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="font-medium">D3. Bolas/condições mais comuns</label>
                <select className="mt-1 w-full border p-2 rounded" {...register('D_condicoes')}>
                  <option value="lenta">Bola macia/quadra lenta</option>
                  <option value="padrao">Padrão</option>
                  <option value="dura_vento">Bola dura/vento forte</option>
                </select>
              </div>

              <div>
                <label className="font-medium">D4. Orçamento</label>
                <select className="mt-1 w-full border p-2 rounded" {...register('D_orcamento')}>
                  <option value="0-1000">Até R$ 1.000</option>
                  <option value="1001-2000">R$ 1.001–2.000</option>
                  <option value="2001-3000">R$ 2.001–3.000</option>
                  <option value="3001+">R$ 3.001 + (tudo pela raquete ideal)</option>
                </select>
              </div>

              <div>
                <label className="font-medium">D5. Alguma marca que prefere evitar?</label>
                <input className="mt-1 w-full border p-2 rounded" {...register('D_evitar_marca')} />
              </div>
            </div>
          </section>

          {/* Erros globais */}
          {Object.keys(errors).length > 0 && (
            <p className="text-red-600 text-sm">
              Revise os campos: {Object.keys(errors).join(', ')}
            </p>
          )}

          <button type="submit" className="px-4 py-2 rounded-lg bg-black text-white">
            Enviar respostas
          </button>
        </form>
      )}

      {/* ====== Passo 3: Confirmação ====== */}
      {step === 'confirm' && (
        <div className="rounded-xl border p-5 space-y-3">
          <h2 className="font-medium">Mini-quiz (2 passos)</h2>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={mini1} onChange={(e) => setMini1(e.target.checked)} />
            Você prioriza conforto/controle/potência conforme indicado. Pode abrir mão de um
            aspecto em troca de outro. Tudo bem?
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={mini2} onChange={(e) => setMini2(e.target.checked)} />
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

      {/* ====== Passo 4: Resultados ====== */}
      {step === 'result' && recs && (
        <div className="space-y-4">
          {/* Narrativa (se disponível) */}
          {recs.narrative?.intro && (
            <div className="rounded-xl border p-4">
              <p className="opacity-90">{recs.narrative.intro}</p>
              {recs.narrative.sections?.map((s, i) => (
                <div key={i} className="mt-3">
                  <h4 className="font-semibold">{s.title}</h4>
                  <p className="opacity-80 mt-1">{s.text}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2 flex-wrap">
            <button onClick={() => setShowCompare(true)} className="px-3 py-2 rounded-lg border">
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

            <button
              disabled={sendingEmail}
              onClick={sendEmailWithPdf}
              className="px-3 py-2 rounded-lg border disabled:opacity-50"
              title="Usa o e-mail do bloco 'Dados do Atleta'"
            >
              {sendingEmail ? 'Enviando…' : 'Enviar por e-mail'}
            </button>

            {emailMsg && <span className="text-sm opacity-80 self-center">{emailMsg}</span>}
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
                    {it.rack.marca} {it.rack.modelo} — Specs: {it.specsChave.join(' • ')} (Score{' '}
                    {it.score})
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
                          ...recs.top3.map((x) =>
                            x.rack.espessura_mm ? `${x.rack.espessura_mm} mm` : 'N/D',
                          ),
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
