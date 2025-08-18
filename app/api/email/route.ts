import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const { to, subject, text, html, attachments = [] } = body as {
      to?: string;
      subject?: string;
      text?: string;
      html?: string;
      attachments?: Array<{ filename: string; contentBase64?: string; contentType?: string }>;
    };

    if (!to) {
      return NextResponse.json({ error: 'Campo "to" (destinatário) é obrigatório.' }, { status: 400 });
    }

    const host = process.env.MAILTRAP_HOST || 'smtp.mailtrap.io';
    const port = Number(process.env.MAILTRAP_PORT || 2525);
    const user = process.env.MAILTRAP_USER;
    const pass = process.env.MAILTRAP_PASS;

    if (!user || !pass) {
      return NextResponse.json({ error: 'MAILTRAP_USER/MAILTRAP_PASS não configurados no .env' }, { status: 500 });
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      auth: { user, pass },
    });

    const atts = attachments.map((a) => ({
      filename: a.filename,
      content: a.contentBase64 ? Buffer.from(a.contentBase64, 'base64') : undefined,
      contentType: a.contentType || 'application/octet-stream',
    }));

    const info = await transporter.sendMail({
      from: process.env.MAIL_FROM || 'Raquete Match <no-reply@raquetematch.app>',
      to,
      subject: subject || 'Raquete Match – Resultado',
      text: text || 'Seu resultado está em anexo.',
      html: html || '<p>Seu resultado está em anexo.</p>',
      attachments: atts,
    });

    return NextResponse.json({ ok: true, messageId: info.messageId });
  } catch (e: any) {
    console.error('EMAIL_ROUTE_ERROR', e);
    return NextResponse.json({ error: e?.message || 'Erro ao enviar e-mail' }, { status: 500 });
  }
}

// opcional: evita “Method Not Allowed”
export function GET() {
  return NextResponse.json({ ok: true, hint: 'Use POST para enviar e-mail.' });
}
