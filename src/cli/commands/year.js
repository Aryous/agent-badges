// 年度画册是独立的本地文件，只嵌入所选年份的展示数据，离线打开无需启动服务。
import { randomUUID } from 'node:crypto';
import { constants, copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BRAND_IDS } from '../../brands/index.js';
import { dataHome, readLedger } from '../../collect/common.js';
import { buildYearbook } from '../../data/yearbook.js';
import { YEAR_SAMPLE } from '../args.js';
import { lang, t } from '../i18n.js';
import { YEAR } from '../paths.js';
import { openBrowser } from '../server.js';

async function personalBook(opts) {
  const home = dataHome();
  const ledgers = {};
  if (!opts.fromLedger) {
    const { collectAll } = await import('../../collect/index.js');
    const { results } = await collectAll({ home, only: opts.brand });
    for (const r of results) {
      if (r.error) throw new Error(t(`${r.brandId} 采集失败，未生成年册。`, `${r.brandId} collection failed. No yearbook was saved. `) + r.error.message);
      if (r.ledger) ledgers[r.brandId] = r.ledger;
    }
  }
  // 工具已卸载也能找回当年保存的记录。
  for (const id of opts.brand ? [opts.brand] : BRAND_IDS) {
    if (ledgers[id]) continue;
    const file = join(home, `${id}.ledger.json`);
    if (!existsSync(file)) continue;
    const ledger = readLedger(file);
    if (!ledger?.days || typeof ledger.days !== 'object' || Array.isArray(ledger.days))
      throw new Error(t(`${id} 的账本格式不正确，未生成年册。`, `Invalid ledger for ${id}. No yearbook was saved.`));
    ledgers[id] = ledger;
  }
  const book = buildYearbook(ledgers, opts.year);
  if (!book) {
    throw new Error(t(`${opts.year ? opts.year + ' 年' : ''}没有可用记录。预览示例可运行 ${YEAR_SAMPLE}`,
      `No records found${opts.year ? ' for ' + opts.year : ''}. Preview a sample with ${YEAR_SAMPLE}`));
  }
  return book;
}

export function yearbookHtml(template, payload) {
  // 字符集声明必须留在开头。用回调插入，避免 $& 等片段被当成替换模式。
  const head = /<head\b[^>]*>(?:\s*<meta\s+charset=[^>]*>)?/i;
  if (!head.test(template)) throw new Error(t('年册模板不完整，请重新构建', 'Rebuild the incomplete yearbook template'));
  const json = JSON.stringify(payload).replace(/</g, '\\u003c');
  return template.replace(head, (prefix) => `${prefix}\n<script>window.__TRACES__ = ${json};</script>`);
}

function conflict(file) {
  return new Error(t(`文件已存在，请换一个文件名：${file}`, `File already exists. Choose a different name: ${file}`));
}

// 同目录写完再创建硬链接。不支持硬链接的文件系统仍以独占方式保存，不覆盖旧年册。
function install(tmp, file) {
  try {
    linkSync(tmp, file);
  } catch (error) {
    if (!['ENOSYS', 'ENOTSUP', 'EPERM', 'EOPNOTSUPP'].includes(error.code)) throw error;
    copyFileSync(tmp, file, constants.COPYFILE_EXCL);
  }
}

function save(html, out, stem) {
  const folder = out ? dirname(resolve(out)) : resolve(dataHome(), 'yearbooks');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const tmp = join(folder, `.${randomUUID()}.tmp`);
  try {
    writeFileSync(tmp, html, { mode: 0o600, flag: 'wx' });
    for (let n = 1; ; n++) {
      const file = out ? resolve(out) : join(folder, `${stem}${n === 1 ? '' : '-' + n}.html`);
      try {
        install(tmp, file);
        return file;
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        if (out) throw conflict(file);
      }
    }
  } finally {
    if (existsSync(tmp)) unlinkSync(tmp);
  }
}

export async function runYearbook(opts) {
  if (!existsSync(YEAR)) throw new Error(t('没有找到年册模板，请先运行 npm run build', 'Yearbook not built. Run npm run build first.'));
  if (opts.out && existsSync(opts.out)) throw conflict(resolve(opts.out));
  const template = readFileSync(YEAR, 'utf8');
  const payload = opts.sample ? { sample: true } : { book: await personalBook(opts) };
  payload.lang = opts.outLang ?? lang;
  const stem = opts.sample ? 'traces-2026-sample' : `traces-${payload.book.year}`;
  const file = save(yearbookHtml(template, payload), opts.out, stem);
  const label = opts.sample ? t('示例年册', 'Sample yearbook') : t('私人年册（含年度统计）', 'Private yearbook (contains personal statistics)');
  console.log(`${label} · ${file}`);
  if (opts.open) openBrowser(pathToFileURL(file).href);
}
