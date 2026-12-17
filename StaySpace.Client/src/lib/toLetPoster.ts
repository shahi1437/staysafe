import QRCode from 'qrcode';
import { printHtml } from './receipt';

const escape = (value: string) => value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** A page for the gate. The code opens the listing, so the rent and free rooms on it are always today's. */
export async function printToLet(home: { id: string; title: string; area: string }) {
  const svg = await QRCode.toString(`${window.location.origin}/property/${home.id}`, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
  printHtml(
    `<!doctype html><html lang="bn"><head><meta charset="utf-8"/><title>To-Let ${escape(home.title)}</title><style>@page{size:A4;margin:14mm}body{font-family:system-ui,"Noto Sans Bengali",sans-serif;text-align:center;color:#0f172a;margin:0}h1{font-size:84px;margin:24px 0 0;letter-spacing:2px}h2{font-size:30px;margin:6px 0 28px}svg{width:330px;height:330px}p{font-size:22px;margin:26px 0 0}small{display:block;margin-top:28px;font-size:16px;color:#475569}</style></head><body><h1>TO-LET</h1><h2>${escape(home.title)}, ${escape(home.area)}</h2>${svg}<p>স্ক্যান করে খালি রুম, ভাড়া ও দেখার সময় জানুন</p><small>StaySpace Bangladesh, দালাল ছাড়া</small></body></html>`,
    'stayspace-to-let.html',
  );
}
