import { prisma } from '@/lib/prisma';
import { renderRecommendationPdf } from '@/src/lib/pdf';
import fs from 'node:fs';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;

    const rec = await prisma.recommendations.findUnique({ where: { consultation_id: id } });
    if (!rec?.payload) {
      return new Response(JSON.stringify({ error: 'Sem recomendações' }), { status: 404 });
    }

    // ajuste se o template estiver em outro lugar
    const templatePath = path.join(process.cwd(), 'src', 'templates', 'recommendation.hbs');
    const htmlTemplate = fs.readFileSync(templatePath, 'utf-8');

    const payload = rec.payload as any;

    // Buffer gerado pelo Puppeteer
    const pdfBuffer = await renderRecommendationPdf(htmlTemplate, {
      consultationId: id,
      criterios: payload.criterios,
      top3: payload.top3,
      alternatives: payload.alternatives ?? [],
      generatedAt: new Date().toLocaleString('pt-BR'),
    });

    // ✅ Converter Buffer em ReadableStream (BodyInit garantido)
    const bytes = pdfBuffer instanceof Uint8Array ? pdfBuffer : new Uint8Array(pdfBuffer);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="RaqueteMatch_${id}.pdf"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500 });
  }
}
