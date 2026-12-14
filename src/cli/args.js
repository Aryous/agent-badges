// 命令行参数和帮助文本。所有 --flag 字面量都在这里。
import { BRAND_IDS } from '../brands/index.js';
import { pkg } from './paths.js';
import { t } from './i18n.js';

export const LANGS = ['en', 'zh'];
export const YEAR_SAMPLE = 'npx agent-badges year --sample';
export const yearReadError = brandId => t(
  `${brandId} 读取失败，未生成年册。请检查本机记录，或用 --brand 选择可用工具、--from-ledger 仅读账本。`,
  `${brandId} could not be read. No yearbook was saved. Check local records, select an available tool with --brand or read saved records with --from-ledger.`,
);

export const HELP = t(
  `agent-badges ${pkg.version} —— 把你的 AI 编程记录变成 3D 成就徽章

用法
  npx agent-badges                 采集本机数据，打开徽章墙
  npx agent-badges collect         只采集，在终端打印汇总
  npx agent-badges year [YYYY]     生成并打开离线年度画册《留痕》（默认最近有记录的一年）
  npx agent-badges export <目录>   导出可离线打开的静态网页
  npx agent-badges shelf           生成 GitHub 主页图：今年的热力图、累计用量和已解锁的徽章（在浏览器里渲染，深浅两张 PNG）
  npx agent-badges publish         一条命令部署到 GitHub 主页：徽章图 + 公开版徽章墙（需要 gh）
  npx agent-badges profile <目录>  只往主页仓库目录写入徽章图和公开版徽章墙，不提交
  npx agent-badges avatar          在分享海报上显示你的 GitHub 头像（先问你同意；需要 gh）

选项
  --brand <${BRAND_IDS.join('|')}>      只采集 / 只看某个工具
  --port <端口>                    本地页面端口（默认 4747）
  --no-open                        不自动打开浏览器
  --json                           以 JSON 输出汇总（collect）
  --out <文件>                     year 的新文件（.html，默认在数据目录的 yearbooks 下）或 shelf 的保存位置（默认 agent-badges-shelf.png，浅色版在旁边加 -light）
  --from-ledger                    year 仅读已有账本，跳过采集
  --sample                         year 查看 2026 示例，不读取个人记录
  --name <名字>                    主页图和公开版徽章墙上的名字
  --yes                            publish / avatar：确认执行（不带时只检查或询问）
  --remove                         avatar：删除已存的头像
  --lang <en|zh>                   输出语言（主页图默认 en，汇总默认跟随系统）
  -v, --version / -h, --help

数据只读本机、只存 ~/.agent-badges（可用 AGENT_BADGES_HOME 修改），不上传任何内容。`,
  `agent-badges ${pkg.version} — turn your AI coding history into 3D achievement badges

Usage
  npx agent-badges                 collect local stats and open the badge wall
  npx agent-badges collect         collect only and print a summary
  npx agent-badges year [YYYY]     save and open Traces, your offline yearbook (latest year with records by default)
  npx agent-badges export <dir>    export a static page you can open offline
  npx agent-badges shelf           make the image for your GitHub profile: this year's heatmap, totals and unlocked badges (rendered in the browser, dark and light PNGs)
  npx agent-badges publish         put your badges on your GitHub profile, with a public badge wall (needs gh)
  npx agent-badges profile <dir>   only write the badge image and public badge wall into a profile repo folder
  npx agent-badges avatar          show your GitHub avatar on the share poster (asks first; needs gh)

Options
  --brand <${BRAND_IDS.join('|')}>      only one tool
  --port <port>                    local page port (default 4747)
  --no-open                        don't open the browser
  --json                           print the summary as JSON (collect)
  --out <file>                     new yearbook .html file (defaults to yearbooks in your data folder) or shelf image (default agent-badges-shelf.png with a -light version)
  --from-ledger                    year only: use saved ledgers without collecting
  --sample                         year only: preview the 2026 sample without reading personal records
  --name <name>                    name shown on the profile image and the public badge wall
  --yes                            publish / avatar: go ahead (without it, only checks or asks)
  --remove                         avatar: delete the saved avatar
  --lang <en|zh>                   output language (the profile image defaults to en, the summary to your system)
  -v, --version / -h, --help

Everything stays on this machine: data is read locally and stored in ~/.agent-badges
(override with AGENT_BADGES_HOME). Nothing is uploaded.`,
);

export function parseArgs(argv) {
  const opts = { command: 'open', dir: null, brand: null, port: 4747, open: true, json: false, out: null, name: '', imageLang: 'en', outLang: null, yes: false, remove: false };
  // 缺参数时不吞掉后面的开关，尤其不能把示例或只读模式误当作一个值。
  function value(i) {
    if (!argv[i] || argv[i].startsWith('--')) throw new Error(t(`${argv[i - 1]} 缺少参数`, `${argv[i - 1]} needs a value`));
    return argv[i];
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') opts.command = 'help';
    else if (a === '-v' || a === '--version') opts.command = 'version';
    else if (a === '--brand') opts.brand = value(++i);
    else if (a === '--port') opts.port = Number(value(++i));
    else if (a === '--no-open') opts.open = false;
    else if (a === '--sample') opts.sample = true;
    else if (a === '--from-ledger') opts.fromLedger = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--yes' || a === '-y') opts.yes = true;
    else if (a === '--remove') opts.remove = true;
    else if (a === '--out') opts.out = value(++i);
    else if (a === '--name') opts.name = value(++i);
    else if (a === '--lang') opts.imageLang = opts.outLang = value(++i);
    else if (opts.command === 'year' && !opts.year && /^[1-9]\d{3}$/.test(a)) opts.year = Number(a);
    else if (opts.command === 'year') throw new Error(t('year 只接受一个四位年份', 'year accepts one four-digit year'));
    else if (a === 'year' && opts.command === 'open') opts.command = a;
    else if (a === 'collect' || a === 'export' || a === 'open' || a === 'shelf' || a === 'profile' || a === 'publish' || a === 'avatar') opts.command = a;
    else if ((opts.command === 'export' || opts.command === 'profile') && !opts.dir) opts.dir = a;
    else throw new Error(t(`不认识的参数：${a}`, `Unknown argument: ${a}`));
  }
  if (opts.brand && !BRAND_IDS.includes(opts.brand)) throw new Error(t(`不支持的工具：${opts.brand}`, `Unsupported tool: ${opts.brand}`));
  if (!LANGS.includes(opts.imageLang)) throw new Error(t(`不支持的语言：${opts.imageLang}`, `Unsupported language: ${opts.imageLang}`));
  if ((opts.sample || opts.fromLedger) && opts.command !== 'year' && opts.command !== 'help')
    throw new Error(t('--sample 和 --from-ledger 只适用于 year', '--sample and --from-ledger only work with year'));
  if (opts.command === 'year') {
    if (opts.sample && (opts.fromLedger || opts.brand || (opts.year && opts.year !== 2026)))
      throw new Error(t('示例仅支持 2026 年，不能指定账本或单个工具', 'The 2026 sample cannot use another year, a ledger or a specific tool'));
    if (opts.out && !/\.html$/i.test(opts.out)) throw new Error(t('请指定一个新的 .html 文件', 'Choose a new .html file'));
    if (opts.json || opts.yes || opts.name || opts.port !== 4747)
      throw new Error(t('year 不支持此选项', 'Unsupported option for year'));
  }
  if (opts.remove && opts.command !== 'avatar') throw new Error(t('--remove 只能和 avatar 一起用', '--remove only works with avatar'));
  if (opts.command === 'export' && !opts.dir) throw new Error(t('export 需要一个目录', 'export needs a directory'));
  if (opts.command === 'profile' && !opts.dir) throw new Error(t('profile 需要主页仓库的目录', 'profile needs the directory of your profile repository'));
  return opts;
}
