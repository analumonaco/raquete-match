import handlebars from 'handlebars';
import puppeteer from 'puppeteer';

handlebars.registerHelper('inc', (v: number) => (v ?? 0) + 1);
handlebars.registerHelper('join', (arr: any[], sep: string) => Array.isArray(arr) ? arr.join(sep) : '');

export async function renderRecommendationPdf(htmlTemplate: string, data: any) {
  const tpl = handlebars.compile(htmlTemplate, { noEscape: true });
  const html = tpl(data);

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'networkidle0' });
  const pdf = await page.pdf({
    format: 'A4',
    printBackground: true,
    margin: { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' },
  });
  await browser.close();
  return pdf; // Buffer
}
