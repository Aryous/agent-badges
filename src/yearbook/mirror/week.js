import { disc, fbm, gleam, glow, line, pine, stops } from '../voyage/dawn.js';
import { clamp, tau } from '../voyage/calendar.js';

const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// 每个日期只留下一点星光。两款工具在同一天出现，仍然只是同一个星期几。
function select(book) {
  const { days } = book;
  const first = days.findIndex(d => d.active);
  const active = days.filter(d => d.active);
  if (active.length < 14 || days.findLastIndex(d => d.active) - first < 27) return null;
  const columns = names.map((_, i) => ({
    dates: active.filter(d => (d.weekday + 6) % 7 === i).map(d => d.date),
  }));
  const peak = Math.max(...columns.map(d => d.dates.length));
  return {columns,peak};
}

function describe(model,locale) {
  const en = locale === 'en', { peak } = model;
  const columns = model.columns.map(({dates},i) => ({dates, name: en ? names[i] : '周' + '一二三四五六日'[i]}));
  const highs = columns.filter(d => d.dates.length === peak);
  const leaders = highs.map(d => d.name).join(en ? ' and ' : '和');
  let caption;
  if (highs.length === 1) {
    caption = en ? ['You had conversations on ', peak + ' ' + leaders + 's.']
      : ['这一年，', '你在 ' + peak + ' 个' + leaders + '聊过天。'];
  } else if (highs.length === 2) {
    caption = en ? ['You talked on ' + peak + ' ' + highs[0].name + 's', ' and as many ' + highs[1].name + 's.']
      : [leaders + '，', '各有 ' + peak + ' 天留下了对话。'];
  } else {
    const weekends = columns[5].dates.length + columns[6].dates.length;
    caption = weekends
      ? (en ? [weekends + (weekends === 1 ? ' day' : ' days') + ' of conversation', ' fell on a weekend.']
        : ['有过对话的日子里，', weekends + ' 天落在周末。'])
      : (en ? ['All your conversations', ' fell on weekdays.'] : ['这一年的对话，', '都落在周一到周五。']);
  }
  const description = (en ? 'Days in conversation — ' : '有对话的天数，') +
    columns.map(d => d.name + ' ' + d.dates.length + (en ? '' : ' 天')).join(en ? ', ' : '，');
  return { title: en ? 'Seven Days' : '七日', caption, description, columns };
}

export const week = { id:'week', select, describe, paint:paintWeek };

export function weekWork(book, en = false) {
  const model=select(book);
  return model && {kind:week.id,...model,...describe(model,en?'en':'zh')};
}

// 由远及近的三道山脊，水面是七列星光共用的零点。
function lake({ c, w, h, rng }, water, rise) {
  glow(c, w * .5, water, w * .86, rise * .61, '#80d3d4bd', '#45a1bf57', '#2a498800');
  for (const [i, ink] of ['#17485ee3', '#0e2c48', '#06142c'].entries()) {
    const path = new Path2D();
    for (let x = 0; x < w + 3; x += 2) {
      const u = x / w;
      const y = water - rise * (Math.pow(2 * u - 1, 2) * .21 + .14 - i * .052 +
        fbm(u * 7, 10 * i, 5) * .15);
      path.lineTo(x, Math.min(water, y));
      if (i === 2 && y < water && (u < .18 || u > .82)) {
        pine(c, rng, x, y + 2, rise * (.008 + rng() * .049), ink);
      }
    }
    path.lineTo(w, water); path.lineTo(0, water);
    c.fillStyle = ink; c.fill(path);
  }
  c.fillStyle = stops(c.createLinearGradient(0, water, 0, h), '#1a5973', '#081b34', '#020b1d');
  c.fillRect(0, water, w, h - water);
  line(c, 0, water, w, water, '#c1f0ed8f');
  for (let i = 0; i < 1250; i++) {
    const x = rng() * w, y = water + (h - water) * rng() ** 1.7;
    line(c, x, y, x + rng() * w * .027, y, i % 4 ? '#05173243' : '#93d2df27', .7);
  }
}

// 七曜各有自己的版纹。月面和水星刻下陨石坑，土星的环前后分两层套印。
function craters(c, r, shade, edge, moon) {
  for (let j = 0; j < 58; j++) {
    const a = j * 2.4, t = Math.sqrt(j / 58) * .92;
    const x = r * t * Math.cos(a), y = r * t * Math.sin(a);
    const s = r * (.035 + (j % 5 === 1 ? .13 : .05) * Math.cos(j * 12) ** 2);
    disc(c, x, y, s, stops(c.createLinearGradient(x, y - s, x, y + s), shade + 'b2', edge + '5b'));
    disc(c, x, y, s, edge + '78', .38);
  }
  if (moon) disc(c, r * .54, r * .21, r * 1.06, '#041c36a8');
}

// 云纹沿经线向边缘压缩，让相同大小的星体呈现不同的表面。
function clouds(c, r, i, shade, edge) {
  const relief = i === 5 ? .05 : i === 1 ? .75 : .32;
  for (let j = 1; j < 64; j++) {
    const v = j / 32 - 1, reach = Math.sqrt(1 - v * v);
    c.beginPath();
    for (let k = -30; k <= 30; k++) {
      const u = k / 30, depth = Math.sqrt(1 - u * u);
      const z = fbm(u * 1.3 + i * 5, v * 2.7, 3);
      const bend = i === 4 ? .57 - .85 * u : .17;
      c.lineTo(r * u * reach, r * (v + depth * reach * (bend + z * relief)));
    }
    c.strokeStyle = j % 9 === 0 ? edge + 'a1' : j % 4 ? edge + '60' : shade + '65';
    c.lineWidth = j % 4 ? .55 : 1.85; c.stroke();
  }
  if (i === 3) {
    for (let j = 8; j > 0; j--) {
      c.beginPath();
      c.ellipse(r * .34, r * .28, r * j * .037, r * j * .02, -.04, 0, tau);
      c.strokeStyle = j % 2 ? edge : shade; c.lineWidth = .86; c.stroke();
    }
  }
}

function orb(c, x, y, r, i, [light, shade, edge], hot) {
  c.save(); c.translate(x, y); c.rotate([-.16, .52, .28, .04, .22, -.45, 0][i]);
  glow(c, 0, 0, r * 3.1, r * 3.1, light + 'cf', light + '30', shade + '00');
  disc(c, 0, 0, r * 1.17, edge + '75', .66);
  if (i === 6) {
    for (let j = 0; j < 72; j++) {
      const a = j * tau / 72, m = j % 4 ? 1.21 : 1.48;
      const u = Math.cos(a) * r, v = Math.sin(a) * r;
      line(c, u, v, u * m, v * m, edge + 'af', .68);
    }
  }
  const orbit = start => {
    if (i !== 5) return;
    for (const k of [1.36, 1.48, 1.54]) {
      c.beginPath();
      c.ellipse(0, 0, r * k, r * k * .22, 0, start, start + Math.PI);
      c.strokeStyle = k === 1.48 ? edge : edge + '91';
      c.lineWidth = k === 1.48 ? 1.1 : .48;
      c.stroke();
    }
  };
  orbit(Math.PI);
  disc(c, 0, 0, r, stops(c.createLinearGradient(0, -r, 0, r), edge, light, shade, '#03172b'));
  c.save(); c.clip();
  if (i === 0 || i === 2) craters(c, r, shade, edge, i === 0);
  else if (i === 6) glow(c, 0, 0, r, r, edge, edge, light);
  else clouds(c, r, i, shade, edge);
  glow(c, -r * .5, -r * .32, r * 1.21, r * 1.21, '#fffddaab', '#ffe9ca00');
  disc(c, 0, 0, r, stops(c.createRadialGradient(0, 0, r * .64, 0, 0, r), shade + '00', shade + '47', light + 'b2'));
  c.restore();
  disc(c, 0, 0, r, edge, 1);
  orbit(0);
  gleam(c, -r * .65, -r * .76, r * (hot ? .27 : .15), '#ffffe4');
  c.restore();
}

const cool = ['#8aeaff', '#0d5680', '#d4fffa'];
const gold = ['#ffbf54', '#ab4618', '#fff6bf'];
const lilac = ['#b8befd', '#3a418a', '#edeeff'];

export function paintWeek(view, work) {
  const { c, w, h, top, bottom, font, rng, label, nodes, en } = view;
  const span = bottom - top;
  if (span <= 0 || w <= 0) return;
  const step = w / (w < 700 ? 7.5 : 8.4);
  const radius = Math.min(step * .27, span * .114);
  const water = top + span * .8;
  const rise = water - top - 2.55 * radius;
  const unit = rise / work.peak;
  const size = clamp(unit * .21, .67, Math.min(2.4, step * .04));
  lake(view, water, rise);
  for (const [i, { name, dates }] of work.columns.entries()) {
    const count = dates.length, high = count === work.peak;
    const x = w / 2 + (i - 3) * step;
    const palette = high ? gold : i < 5 ? cool : lilac;
    const [light, , edge] = palette;
    const ink = high ? '#ffdc85' : count ? '#e5f7ff' : '#8198ac';
    label(en ? name.slice(0, 3).toUpperCase() : name, x, bottom - font * .44, font, ink);
    label(count + (en ? (count === 1 ? ' day' : ' days') : ' 天'), x,
      bottom + font * 1.21, Math.min(font * 1.19, step * (en ? .227 : .285)), ink);
    if (!count) continue;
    const y = water - count * unit - radius;
    glow(c, x, water, step * .34, (h - water) * .72, light + '88', light + '00');
    for (let j = 0; j < 120; j++) {
      const t = rng(), yy = water + (bottom - water) * .74 * t;
      const xx = x + step * (rng() - .5) * (.05 + t * .5);
      const len = step * rng() * (.033 + t * .11);
      c.globalAlpha = (1 - t) * rng() * .85;
      line(c, xx - len, yy, xx + len, yy, j % 3 ? light : edge, .5 + rng());
    }
    c.globalAlpha = 1;
    glow(c, x, water, step * .36, radius * .22, edge, light + '00');
    glow(c, x, (y + water) / 2, radius * .61, water - y, light + '48', light + '00');
    line(c, x, y, x, water, light + 'b9', .8);
    for (let j = 0; j < count; j++) {
      const yy = water - (j + .5) * unit;
      nodes.push({ x, y: yy, r: size, c: edge });
      if (j % 5 === 4) gleam(c, x, yy, size * 2.36, edge);
    }
    orb(c, x, y, radius, i, palette, high);
  }
}
