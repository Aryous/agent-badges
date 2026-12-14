// 仅由 open 注册。浏览器只能选择当前墙已有的年份、工具和语言，不接收文件名、目录或账本。
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { buildYearbook } from '../data/yearbook.js';
import { yearbookHtml } from './commands/year.js';
import { YEAR } from './paths.js';
import { appTemplate } from './page.js';

const route = '/traces/preview';
const limit = 1024;

function selection(value, ledgers) {
  if (!value || Object.keys(value).sort().join() !== 'brands,lang,year') return false;
  const { year, brands, lang } = value;
  return Number.isInteger(year) && year >= 1000 && year <= 9999 && ['zh', 'en'].includes(lang)
    && Array.isArray(brands) && brands.length > 0 && new Set(brands).size === brands.length
    && brands.every(id => typeof id === 'string' && Object.hasOwn(ledgers, id));
}

/** 每次启动生成新的会话凭证。只有本机墙收到它，导出的 HTML 不含该凭证。 */
export function withYearPreview(html, { ledgers, asOf }) {
  const nonce = randomUUID();
  const page = html.replace('</head>', () => `<script>window.__TRACES_SESSION__ = "${nonce}";</script></head>`);
  const handle = (req, res) => {
    const host = '127.0.0.1:' + req.socket.localPort;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    const stop = status => { res.writeHead(status).end(); return true; };
    if (req.headers.host !== host) return stop(403);
    if (req.method === 'GET' && req.url.startsWith('/?') && new URLSearchParams(req.url.slice(2)).get('source') === 'mock') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(appTemplate());
      return true;
    }
    if (req.url !== route) return false;
    if (req.method !== 'POST') return stop(405);
    if (req.headers.origin !== 'http://' + host || req.headers['x-traces-session'] !== nonce) return stop(403);
    if (req.headers['content-type'] !== 'application/json') return stop(415);
    if (Number(req.headers['content-length']) > limit) return stop(413);
    let body = '';
    req.setEncoding('utf8');
    req.on('data', chunk => {
      if (res.writableEnded) return;
      body += chunk;
      if (Buffer.byteLength(body) > limit) stop(413);
    });
    req.on('error', () => res.destroy());
    req.on('end', () => {
      if (res.writableEnded) return;
      let input;
      try { input = JSON.parse(body); } catch { return stop(400); }
      if (!selection(input, ledgers)) return stop(400);
      const chosen = Object.fromEntries(input.brands.map(id => [id, ledgers[id]]));
      try {
        const book = buildYearbook(chosen, input.year, asOf);
        if (!book) return stop(404);
        const result = yearbookHtml(readFileSync(YEAR, 'utf8'), { book, lang: input.lang });
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(result);
      } catch {
        stop(500);
      }
    });
    return true;
  };
  return { html: page, handle };
}
