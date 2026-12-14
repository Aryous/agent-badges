import './mint.css';
import { lang as initialLang } from '../../src/viewer/i18n.js';
import { flight } from './flight.js';
import { BRANDS } from '../../src/brands/index.js';
import sampleClaude from '../../src/data/mock-claude-code.js';
import { makeMint, phase, mix, track } from './medal.js';
import { etching, paperGrain, sparks, stardust } from './print.js';
import { collection, subject, thumbnail } from './gallery.js';

const text = {
  zh: {
    tag: '和 AI 并肩的日子，值得收藏。',
    play: '播放徽章铸造过程',
    step: '下一幕',
    pause: '暂停',
    more: '展开全部徽章',
    less: '收起',
    ctaTitle: '你的第一枚，会是哪天？',
    ctaText: '用本机的 Claude Code 与 Codex 记录，生成你的徽章。',
    demo: '示例收藏',
    traces: '留痕 · 2026',
    yearbook: '2026 年度画册',
    guide: '插件安装',
    replay: '重新铸造',
    copied: '已复制 npx agent-badges',
    unavailable: '请手动复制命令',
    fallback: '此浏览器无法使用 3D，当前展示静态徽章。',
  },
  en: {
    tag: 'Time with your agent, cast in gold.',
    play: 'Play minting sequence',
    step: 'Next scene',
    pause: 'Pause',
    more: 'Show all badges',
    less: 'Show fewer',
    ctaTitle: 'When did you earn your first?',
    ctaText: 'Turn your local Claude Code and Codex history into badges.',
    demo: 'Sample collection',
    traces: 'Traces · 2026',
    yearbook: '2026 Yearbook',
    guide: 'Plugin setup',
    replay: 'Mint again',
    copied: 'Copied npx agent-badges',
    unavailable: 'Select the command to copy',
    fallback: '3D is unavailable. Showing a still preview.',
  },
};

const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
let lang = initialLang;
const siteBase = location.protocol === 'file:' ? 'https://aryous.github.io/agent-badges/' : './';
const state = (await sampleClaude())[subject.id];
const pin = $('.pin'),
  stage = $('#stage'),
  metal = $('#metal'),
  dust = $('#dust'),
  orbit = $('#orbit'),
  shadow = $('#shadow');
const vault = $('#vault'),
  hero = $('#hero'),
  header = $('header'),
  watch = $('#watch'),
  sky = $('#sky'),
  eclipse = $('.umbra'),
  night = $('#night');
const compactGrid = matchMedia('(max-width:760px), (max-aspect-ratio:9/10)');
const media = matchMedia('(prefers-reduced-motion: reduce)');
let dragged = false;
let mobile = false,
  w,
  h,
  end,
  size,
  parade,
  capacity,
  turn = 0,
  auto = 0,
  from = 0,
  mouse = [0, 0],
  aim = [0, 0],
  elapsed = 0;
let p = 0,
  target = 0,
  drag = null,
  raf = 0,
  last = 0,
  mint,
  gallery,
  toast;
const stops = [0, 0.145, 0.231, 0.344, 0.466, 0.579, 0.68, 0.777, 0.868, 1];
const words = () => text[lang];
const rate = () => Math.max(0, Math.min(1, scrollY / end));
const mono = (t) => (media.matches ? stops.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a)) : t);
const op = (el, t) => {
  el.style.opacity = t;
  if (t === 0) el.style.visibility = 'hidden';
  else el.style.visibility = 'visible';
};
const transform = (el, s) => (el.style.transform = s);
const pixels = (x) => x.toFixed(2) + 'px';
const hot = () => !media.matches && !document.hidden && p < 0.986;
const bloom = (t, at, width) => Math.exp(-(((t - at) / width) ** 2));
let measured = {};
const background = $('.ivory'),
  plate = $('#paper'),
  grain = $('.grain'),
  flaring = $('#flare');
function say(s) {
  clearTimeout(toast);
  $('output').textContent = s;
  toast = setTimeout(() => ($('output').textContent = ''), 2500);
}
function translate() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = lang === 'zh' ? 'Agent Badges · AI 编程工具的 3D 成就徽章' : 'Agent Badges · 3D achievement badges for AI coding agents';
  $('#lang').textContent = lang === 'zh' ? 'EN' : '中文';
  $('[data-demo-link]').href = import.meta.env.DEV ? `./?source=mock&lang=${lang}` : `${siteBase}demo/?lang=${lang}`;
  $('[data-year-link]').href = `${siteBase}year.html?lang=${lang}`;
  $('[data-year-guide]').href = `${siteBase}guide.html?lang=${lang}#year`;
  $('[data-guide-link]').href = `${siteBase}guide.html?lang=${lang}#agent`;
  $$('[data-t]').forEach((el) => (el.innerHTML = words()[el.dataset.t]));
  describeBadge();
  mint?.translate(lang);
  parade?.translate();
}
function locate() {
  measured.height = vault.offsetHeight;
  measured.head = header.offsetHeight;
  request();
}
function layout() {
  mobile = compactGrid.matches && !matchMedia('(max-height:535px) and (orientation:landscape)').matches;
  w = pin.clientWidth;
  h = pin.clientHeight;
  end = $('#story').offsetHeight - h;
  size = Math.round(mobile ? Math.min(1.14 * w, h * 0.9) : Math.min(w * 0.83, h * 0.97));
  stage.style.width = stage.style.height = pixels(size);
  dust.width = dust.height = Math.min(1100, Math.ceil(size * 1.4));
  capacity = Math.min(w * 0.42, h * 0.68);
  etching($('#paper'), w, h, false, mobile);
  etching(night, w, h, true, mobile);
  stardust(sky, w, h);
  etching($('#endprint'), w, $('#cta').offsetHeight, false, mobile, true);
  mint?.fit();
  gallery.fit(w, h, end);
  parade.fit(w, h, gallery.panorama);
  describeBadge();
  target = p = mono(rate());
  paint();
  request();
}
function paint() {
  const q = Math.min(p / 0.465, 1);
  const intro = 1 - phase(q, 0, 0.14),
    shade = phase(q, 0.049, 0.134);
  const dark = q > 0.092 && scrollY < end + measured.height - measured.head * 0.5;
  pin.classList.toggle('dark', dark);
  header.classList.toggle('dark', dark);
  const heading = 1 - phase(q, 0.004, 0.081);
  op(hero, heading);
  transform(hero, 'translateY(' + (mobile ? 0 : -50) + '%) translateY(' + pixels((heading - 1) * h * 0.072) + ')');
  const controls = 1 - phase(q, 0, 0.047) + phase(p, 0.975, 1);
  op(header, controls);
  header.inert = controls < 0.5;
  if (p < 0.947 && !gallery.active) gallery.reset();
  const wall = phase(p, 0.969, 0.986);
  transform(vault, 'translate3d(0,' + pixels(Math.min(0, scrollY - end)) + ',0)');
  vault.inert = p < 0.986;
  // 藏品在同一位置接替飞行模型，背景保留至墙面完全显影。
  op(vault, phase(p, 0.944, 0.959));
  $('#grid').style.opacity = phase(p, 0.968, 0.978);
  $('.wallHead').style.opacity = phase(p, 0.969, 0.994);
  $('.fold').style.opacity = phase(p, 0.97, 0.997);
  op(background, 1 - phase(q, 0.15, 0.18));
  op(plate, 1 - phase(q, 0.15, 0.18));
  op(eclipse, 1 - phase(p, 0.944, 0.969));
  const drift = phase(p, 0.186, 0.41);
  eclipse.style.setProperty('--drift', drift);
  op(grain, 0.036 * (1 - wall));
  const heroX = mobile ? w * 0.5 : Math.min(w * 0.731, w * 0.5 + 430);
  const heroY = mobile ? h * 0.59 : h * 0.493;
  const focus = phase(q, 0.032, 0.182);
  const ax = mix(heroX, w / 2, focus),
    ay = mix(heroY, h * 0.49, focus);
  const radius = Math.hypot(Math.max(ax, w - ax), Math.max(ay, h - ay));
  eclipse.style.clipPath =
    shade === 1 ? 'none' : 'circle(' + pixels(shade * radius) + ' at ' + pixels(ax) + ' ' + pixels(ay) + ')';
  const breath = media.matches ? 0 : Math.sin(elapsed * 1.05);
  const sweep = media.matches ? 0 : Math.sin((p - 0.41) * 4.6);
  op(sky, 0.58 + 0.34 * bloom(q, 0.27, 0.068) + 0.39 * bloom(q, 0.698, 0.065) - 0.3 * drift);
  op(night, 1 - 0.82 * drift);
  transform(sky, `translate(${-mouse[0] * 1.3}%,${-mouse[1] * 1.3}%) rotate(${sweep * 12}deg) scale(1.23)`);
  transform(night, `translate(${sweep * 3 - mouse[0] * 0.7}%, ${breath * 0.44 + drift * 9}%) scale(1.09)`);
  const rimSize = mobile ? Math.min(w * 0.79, h * 0.425) : capacity;
  const workshop = mobile ? Math.min(w * 0.875, h * 0.66) : Math.min(w * 0.68, h * 0.755);
  const rise = track(q, [
    [0, 1],
    [0.095, 0.86],
    [0.18, 0.99],
    [0.291, 1.076],
    [0.459, 0.997],
    [0.555, 1.03],
    [0.701, 1.048],
    [0.79, 0.955],
    [0.95, 0.91],
  ]);
  const large = mix(rimSize, workshop, 1 - intro) * rise;
  const pose = parade.draw(p, { x: heroX, y: heroY, d: large }, mouse, elapsed, turn, media.matches);
  const { x, y, d } = pose;
  const dia = d * 1.164;
  transform(
    stage,
    'translate3d(' + pixels(x - dia / 2) + ',' + pixels(y - dia / 2) + ',0) scale(' + dia / size + ')',
  );
  op(stage, d > 1 ? 1 - wall : 0);
  watch.inert = p >= 0.986;
  const orbitD = large * (1.24 + 0.04 * breath);
  orbit.style.width = orbit.style.height = pixels(orbitD);
  orbit.style.left = pixels(x - mouse[0] * 11);
  orbit.style.top = pixels(y - mouse[1] * 11);
  transform(orbit, 'translate(-50%,-50%) rotate(' + (q * 112 + breath * 1.4) + 'deg)');
  op(orbit, (0.82 - 0.36 * shade) * (1 - phase(p, 0.135, 0.211)) + 0.28 * bloom(p, 0.345, 0.045));
  shadow.style.width = pixels(d * 0.9);
  shadow.style.height = pixels(d * 0.12);
  transform(shadow, 'translate(' + pixels(x - d * 0.45) + ',' + pixels(ay + large * 0.476) + ')');
  op(shadow, intro);
  const glint = Math.max(0, 1 - Math.abs(q - 0.087) * 44);
  op(flaring, glint * glint);
  if (pose.d < 1 || wall === 1) return;
  // 印模转到正侧面时切换成同半径、同齿距的圆胚，后续一直由同一个模型完成。
  const yaw = track(q, [
    [0, -0.47],
    [0.087, Math.PI / 2],
    [0.166, -0.33],
    [0.31, 0.27],
    [0.465, -0.18],
    [0.502, -0.23],
    [0.596, Math.PI - 0.13],
    [0.75, Math.PI + 0.1],
    [0.87, 2 * Math.PI + 0.18],
    [0.996, 2 * Math.PI],
  ]);
  const pitch = track(q, [
    [0, 0.244],
    [0.087, 0.14],
    [0.177, -0.93],
    [0.267, -0.512],
    [0.439, 0.185],
    [0.49, 0.097],
    [0.545, -0.183],
    [0.612, -0.084],
    [0.763, 0.087],
    [0.846, -0.46],
    [0.993, 0],
  ]);
  const roll = track(q, [
    [0, -0.207],
    [0.09, -0.17],
    [0.162, -0.54],
    [0.39, -0.065],
    [0.493, 0.067],
    [0.56, 0.26],
    [0.623, -0.025],
    [0.745, 0.012],
    [0.84, 0.343],
    [0.986, 0],
  ]);
  const light = track(q, [
    [0, -0.45],
    [0.17, 0.81],
    [0.26, -0.61],
    [0.46, 0.435],
    [0.506, -0.59],
    [0.602, -0.88],
    [0.745, 0.87],
    [0.845, -0.52],
    [1, -0.15],
  ]);
  const hand = 1 - phase(q, 0.044, 0.086) * (1 - phase(q, 0.088, 0.126));
  const frame = mint?.draw(q, pitch + hand * pose.rx, yaw + hand * pose.ry, roll + pose.roll, light + 0.25 * breath);
  if (!mint) $('#still').style.filter = 'saturate(' + phase(q, 0.22, 0.47) + ')';
  sparks(dust, frame, !media.matches, q, elapsed);
}

function request() {
  if (!raf) raf = requestAnimationFrame(tick);
}
function tick(ms) {
  raf = 0;
  const dt = Math.max(1 / 240, Math.min(0.066, (ms - (last || ms - 16)) * 0.001));
  last = ms;
  elapsed += dt;
  if (auto) {
    const t = auto.playing
      ? Math.max(0, Math.min(1, (ms - from) / auto.duration))
      : phase(ms, from, from + auto.duration);
    scrollTo(0, mix(auto.y, auto.dest, t));
    if (t >= 1) stop();
  }
  target = mono(rate());

  p = mix(p, target, media.matches ? 1 : 1 - Math.exp(-dt * 18));
  if (Math.abs(p - target) < 0.00016) p = target;
  const k = 1 - Math.exp(-dt * 7);
  if (!drag) turn = mix(turn, 0, k);
  mouse[0] = mix(mouse[0], aim[0], k);
  mouse[1] = mix(mouse[1], aim[1], k);
  paint();
  if (auto || hot() || target !== p || (Math.abs(turn) > 0.002 && !drag)) request();
}
// 自动演绎只移动原生滚动条。滚轮、键盘和触摸随时接管。
function describeBadge() {
  const label = auto?.playing ? 'pause' : media.matches || !mint ? 'step' : 'play';
  watch.setAttribute('aria-label', words()[label]);
}
function stop() {
  if (!auto) return;
  auto = null;
  describeBadge();
}
function play() {
  if (auto?.playing) return stop();
  if (!mint) return go(1);
  if (media.matches) return go(stops.find((x) => x > target + 0.015) ?? 1);
  auto = { playing: true, y: scrollY, dest: end, duration: Math.max(800, 28700 * (1 - rate())) };
  describeBadge();
  from = performance.now();
  request();
}
function go(point) {
  stop();
  const dest = point * end;
  if (media.matches) {
    scrollTo(0, dest);
    request();
    return;
  }
  const y = scrollY;
  auto = { y, dest, duration: Math.min(4200, Math.max(650, (Math.abs(y - dest) / h) * 1050)) };
  from = performance.now();
  request();
}

translate();
await document.fonts.ready;
paperGrain();
size = Math.round(Math.min(innerWidth, innerHeight) * 0.85);
stage.style.width = stage.style.height = pixels(size);
try {
  if (metal.getContext('webgl2', { antialias: true, alpha: true }))
    mint = makeMint(metal, subject, BRANDS[0].brand, state, lang);
} catch (error) {
  console.warn(error);
}
if (!mint) {
  metal.hidden = true;
  $('#story').classList.add('static');
  $('#still').hidden = false;
  $('#still').src = thumbnail(BRANDS[0].brand, subject);
  say(words().fallback);
}
gallery = collection({
  lang: () => lang,
  words,
  state,
  live: () => !!mint,
  reduce: () => media.matches,
  onChange: locate,
});
parade = flight({ items: gallery.items, live: !!mint, lang: () => lang });
layout();
window.addEventListener('scroll', request, { passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
  else request();
});
// 章面是唯一的播放入口。点按和横向拖动分开处理，纵向手势始终交给页面。
for (const input of ['wheel', 'touchmove']) window.addEventListener(input, stop, { passive: true });
window.addEventListener('keydown', (e) => {
  if (e.target === watch && ['Enter', ' '].includes(e.key)) return;
  stop();
});
window.addEventListener('pointerdown', (e) => {
  if (!watch.contains(e.target)) stop();
});
watch.onclick = (e) => {
  if (e.detail === 0 || !dragged) play();
};
let resizeFrame = 0;
window.addEventListener('resize', () => {
  if (resizeFrame) return;
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = 0;
    if (pin.clientWidth === w && pin.clientHeight === h) return;
    stop();
    layout();
  });
});
media.addEventListener('change', () => {
  stop();
  aim = [0, 0];
  mouse = [0, 0];
  turn = 0;
  layout();
});
window.addEventListener('pointermove', (e) => {
  if (!media.matches && e.pointerType === 'mouse') aim = [(e.clientX / w) * 2 - 1, (e.clientY / h) * 2 - 1];
});
watch.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  dragged = false;
  parade.pick(e.clientX, e.clientY);
  watch.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, angle: turn };
};
watch.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return;
  const dx = e.clientX - drag.x;
  if (!dragged && Math.hypot(dx, e.clientY - drag.y) < 6) return;
  dragged = true;
  stop();
  turn = drag.angle + dx * 0.012;
  request();
};
watch.onlostpointercapture = (e) => {
  if (drag?.id !== e.pointerId) return;
  turn -= Math.round(turn / (2 * Math.PI)) * Math.PI * 2;
  drag = null;
  request();
};
for (const b of $$('[data-go]')) b.onclick = () => go(+b.dataset.go);
$('#lang').onclick = () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.set('lang', lang);
    history.replaceState(history.state, '', url);
  }
  translate();
  layout();
};
for (const el of $$('.copy')) {
  el.onclick = async () => {
    let done = false;
    try {
      await navigator.clipboard.writeText('npx agent-badges');
      done = true;
    } catch {
      const a = document.createElement('textarea');
      a.value = 'npx agent-badges';
      a.style = 'position:fixed;top:0;left:-99vw';
      document.body.append(a);
      a.select();
      try {
        done = document.execCommand('copy');
      } finally {
        a.remove();
      }
    }
    say(done ? words().copied : words().unavailable);
    if (done) {
      el.classList.add('ok');
      el.querySelector('use').setAttribute('href', '#check');
      setTimeout(() => {
        el.classList.remove('ok');
        el.querySelector('use').setAttribute('href', '#copy');
      }, 1800);
    }
  };
}
window.mintReady = true;
