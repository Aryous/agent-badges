import { monthTag, clamp } from '../voyage/calendar.js';
import { bitmap, disc, fbm, gleam, glow, line, stops } from '../voyage/dawn.js';

// 一枚章只入图一次。整月没有收章就保留空白，不能把无章的月份挤出星图。
function select({ badges }) {
  if (badges.length < 6) return null;
  const dates = badges.map(b => b.date).sort();
  if (new Set(dates).size < 3) return null;
  const year = Number(dates[0].slice(0, 4));
  const first = Number(dates[0].slice(5, 7)), last = Number(dates.at(-1).slice(5, 7));
  if (first === last) return null;
  let days = 0;
  const months = Array.from({ length: last - first + 1 }, (_, i) => {
    const month = i + first, start = days;
    const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
    days += length;
    return { month, start, length, dates: [] };
  });
  for (const date of dates) months[Number(date.slice(5, 7)) - first].dates.push(date);
  const peak = Math.max(...months.map(m => m.dates.length));
  return {months,peak,days};
}

function describe({months,peak},locale) {
  const en = locale === 'en';
  const leaders = months.filter(m => m.dates.length === peak);
  const name = m => en ? monthTag(m.month) : m.month + ' 月';
  const span = months.filter(m => m.dates.length).length;
  const best = name(leaders[0]);
  const caption = [en ? 'One star for each badge. ' : '一枚徽章，一颗星。'];
  if (leaders.length === 1) {
    caption.push(en ? best + ' shone brightest with ' + peak + '.' : best + '亮起了 ' + peak + ' 颗。');
  } else {
    caption.push(en ? 'Stars lit up in ' + span + ' months.' : '星光落在了 ' + span + ' 个月里。');
  }
  const description = (en ? 'Badges by month. ' : '每月获得的徽章，') +
    months.map(m => name(m) + ' ' + m.dates.length + (en ? '' : ' 枚')).join(en ? ', ' : '，');
  return { title: en ? 'Star Atlas' : '星图', caption, description };
}

export const constellations = {id:'constellations',select,describe,paint:paintConstellations};

export function constellationWork(book, en = false) {
  const model=select(book);
  return model && {kind:constellations.id,...model,...describe(model,en?'en':'zh')};
}

const curve = t => .27 + .43 * (2 * t - 1) ** 2;

// 把长轴弯成天球纬线。窄屏旋转图版，让时间从上往下流，月份文字仍然正立。
function atlas({ w, top, bottom, font }, { days }) {
  const vertical = bottom - top > w * .83;
  const long = vertical ? bottom - top : w * .894;
  const width = Math.max(1, vertical ? w - font * 4.7 : bottom - top - font * 2);
  const point = (t, v = 0) => {
    const x = long * t, y = width * (curve(t) + v);
    return vertical ? [w - font - y, top + x] : [w * .053 + x, top + y];
  };
  return { point, width, long, vertical, step: long / days };
}

// 以日期为锚点，重叠的章先向纬线两侧排，再在当月内错开。格距按最密的一月调小。
export function starPositions(view, work) {
  const { width, step, long, point } = atlas(view, work);
  const height = width * .38;
  const gap = Math.min(height, view.font * 1.34, ...work.months.map(m =>
    Math.min(m.length * step * .55, Math.sqrt(height * step * m.length / (m.dates.length || 1)) * .65)));
  const radius = Math.min(view.font * .244, gap * .182);
  const rows = Math.max(1, Math.floor(height / gap));
  return work.months.map(m => {
    const stars = [];
    for (const [i, date] of m.dates.entries()) {
      const target = Number(date.slice(8)) - .5;
      const v = ((m.month * .721 + i * .618 + target * step / long) % 1 - .5) * .38;
      const inset = gap / (2 * step);
      const anchor = clamp(target, inset, m.length - inset);
      let best = Infinity, chosen;
      // 尽量贴着真实日期放置。少数同日收章很密的月份再扩成多列。
      for (let k = 0; k <= Math.ceil(m.length / inset); k++) {
        const u = anchor + k * inset * (k % 2 ? -1 : 1);
        if (u < inset || u > m.length - inset) continue;
        const dx = (anchor - u) * step;
        if (dx * dx * 20 > best) break;
        const t = (m.start + u) / work.days;
        for (let row = -1; row < rows; row++) {
          const yOffset = row === -1 ? v : ((row + .5) / rows - .5) * .38;
          const [x, y] = point(t, yOffset);
          const cost = dx * dx * 20 + ((yOffset - v) * width) ** 2;
          if (cost >= best || stars.some(s => Math.hypot(s.x - x, s.y - y) < gap * .9)) continue;
          best = cost;
          chosen = { x, y, date, r: radius };
        }
      }
      if (!chosen) {
        // 比如横屏下一天获得全套徽章。按日期收成月内的星团，确保每个星核都有独立的位置。
        const columns = Math.ceil(m.dates.length / rows);
        const packed = m.dates.map((date, j) => {
          const t = (m.start + (Math.floor(j / rows) + .5) / columns * m.length) / work.days;
          const [x, y] = point(t, ((j % rows + .5) / rows - .5) * .38);
          return { date, x, y, r: radius };
        });
        return { ...m, stars: packed, hot: packed.length === work.peak };
      }
      stars.push(chosen);
    }
    return { ...m, stars, hot: stars.length === work.peak };
  });
}

// 叠两层不同尺度的云气。星云只是暗底，徽章才会有清晰的实心星核与十字芒。
function nebula({ c, w, h, rng, top }, { point, width, long, vertical }) {
  const size = Math.min(1, 520 / Math.max(w, h));
  const veil = bitmap(w * size, h * size), ctx = veil.getContext('2d');
  const image = ctx.createImageData(veil.width, veil.height);
  const offset = rng() * 84;
  const zero = point(0, -.7);
  for (let y = 0, i = 0; y < veil.height; y++) {
    for (let x = 0; x < veil.width; x++, i += 4) {
      const u = vertical ? (y / size - top) / long : (x / size - zero[0]) / long;
      const v = vertical ? (zero[0] - x / size) / width : (y / size - top) / width;
      const a = u * long / width + offset, b = v * 1.6;
      const cloud = fbm(a * 3, b * 3, 5);
      const dust = fbm(a * 10 + cloud * 3, b * 7 + cloud, 4);
      const d = Math.abs(v - curve(u) + cloud * .21 + dust * .04);
      const light = clamp(.43 + cloud * .62 + dust * .37) * Math.exp(-d * 5.5);
      image.data[i] = 155 + cloud * 166;
      image.data[i + 1] = 135 + dust * 104;
      image.data[i + 2] = 238 - cloud * 52;
      image.data[i + 3] = light * 171;
    }
  }
  ctx.putImageData(image, 0, 0);
  c.save();
  c.globalCompositeOperation = 'screen';
  c.drawImage(veil, 0, 0, w, h);
  for (let i = 0; i < 5700; i++) {
    const t = rng() * 1.24 - .12;
    const [x, y] = point(t, (rng() + rng() + rng() - 1.5) * .21);
    c.globalAlpha = clamp((.62 - Math.abs(t - .5)) / .12);
    c.fillStyle = i % 4 ? '#badaff65' : '#ffdc966c';
    c.fillRect(x, y, rng() + .23, .9);
  }
  c.restore();
}

function graticule({ c, label, font, en }, { point, width, vertical, long }, groups, days) {
  const [startX, startY] = point(0), [endX, endY] = point(1);
  const fade = vertical ? c.createLinearGradient(0, startY - font * 3, 0, endY + font * 3) :
    c.createLinearGradient(0, 0, endX + startX, 0);
  const ink = '#fbdba4';
  for (const [t, alpha] of [[0, '00'], [.065, '80'], [.935, '80'], [1, '00']]) fade.addColorStop(t, ink + alpha);
  c.save();
  for (const v of [-.25, -.235, -.124, 0, .124, .235, .25]) {
    c.beginPath();
    for (let i = -80; i <= 280; i++) c.lineTo(...point(i / 200, v));
    c.lineWidth = v === .25 ? .97 : .6;
    c.strokeStyle = fade;
    c.globalAlpha = Math.abs(v) === .25 ? 1 : .39;
    c.stroke();
  }
  c.restore();
  const compact = !vertical && long / groups.length < font * 2.9;
  for (const { month, length, start, hot, stars } of groups) {
    const t = (start + length / 2) / days;
    const [x, y] = point(t, .25);
    const name = compact ? String(month) : en ? monthTag(month) : month + '月';
    label(name, x - (vertical ? font * 1.58 : 0), y + (vertical ? 0 : font * 1.77),
      hot ? font * 1.1 : font, hot ? '#ffde91' : stars.length ? '#d7e6fd' : '#8296ae', vertical ? 'right' : 'center');
    if (hot) {
      const [a, b] = point(t);
      glow(c, a, b, width * .36, width * .36, '#ffd38057', '#e5781700');
    }
    for (let i = 0; i < length; i++) {
      const u = (start + i) / days;
      line(c, ...point(u, .235), ...point(u, i % 5 ? .25 : .262), '#ffdd9975', .67);
    }
  }
  for (const t of [...groups.map(g => g.start / days), 1]) {
    line(c, ...point(t, -.26), ...point(t, .26), '#ddc5a350', .68);
    for (const v of [-.25, .25]) {
      disc(c, ...point(t, v), 1.7, '#051123');
      disc(c, ...point(t, v), 1.7, '#f3d194ba', .92);
    }
  }
}

export function paintConstellations(view, work) {
  const { c, nodes, w, h } = view;
  const grid = atlas(view, work);
  const groups = starPositions(view, work);
  c.fillStyle = stops(c.createLinearGradient(0, 0, 0, h), '#16134613', '#2014527f', '#160b3f2c');
  c.fillRect(0, 0, w, h);
  nebula(view, grid);
  graticule(view, grid, groups, work.days);
  for (const { hot, stars } of groups) {
    const ink = hot ? '#ffcc68' : '#9adfff';
    for (const [i, star] of stars.entries()) {
      if (!i) continue;
      const distance = s => Math.hypot(s.x - star.x, s.y - star.y);
      const near = stars.slice(0, i).reduce((a, b) => distance(a) < distance(b) ? a : b);
      line(c, star.x, star.y, near.x, near.y, ink + 'd5', 1.15);
    }
    for (const { x, y, r } of stars) {
      const core = hot ? '#fff7c2' : '#f2fcff';
      glow(c, x, y, r * 9, r * 9, ink + 'bb', ink + '3c', ink + '00');
      disc(c, x, y, r * 2.14, '#091a427e');
      disc(c, x, y, r * 2.14, ink + 'b0', .79);
      c.save();
      c.translate(x, y);
      c.rotate(Math.PI * .25);
      gleam(c, 0, 0, r * 1.95, ink + 'd7');
      c.restore();
      gleam(c, x, y, r * 2.7, core);
      nodes.push({ x, y, r, c: core });
    }
  }
}
