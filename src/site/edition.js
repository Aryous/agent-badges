import { bindYear, sampleYear } from '../yearbook/afterglow/data.js';
import { terrain, daylight } from '../yearbook/alpine/terrain.js';
import { proof } from '../yearbook/alpine/landscape.js';
import { analyze } from '../yearbook/story/insights.js';
import { rivers } from '../yearbook/mirror/confluence.js';
import { etch } from '../yearbook/mirror/etchings.js';
import { makePlates, slips } from '../yearbook/traces/plates.js';
import { mix, phase } from '../yearbook/voyage/calendar.js';
import { gleam, glow } from '../yearbook/voyage/dawn.js';
import { createSeal } from './seal.js';

function copy(canvas, image, left = 0, width = image.width) {
  canvas.width = width;
  canvas.height = image.height;
  const c = canvas.getContext('2d');
  c.drawImage(image, left, 0, width, image.height, 0, 0, width, image.height);
  return c;
}

// 内页和封面同绕左侧书脊翻动。把同一张双页热力图分印到书芯和扉页背后。
function bind(root, book, en) {
  const plates = makePlates(book, (zh, eng) => en ? eng : zh, en);
  copy(root.querySelector('.board'), plates.get(0));
  const calendar = plates.get(4);
  for (const [index, side] of ['.verso', '.recto'].entries()) {
    const w = calendar.width / 2;
    const c = copy(root.querySelector(side), calendar, index * w, w);
    const at = index ? 0 : w;
    const shadow = c.createLinearGradient(at, 0, at + (index ? 88 : -88), 0);
    shadow.addColorStop(0, '#311a0877');
    shadow.addColorStop(.15, '#311a0833');
    shadow.addColorStop(1, '#311a0800');
    c.fillStyle = shadow;
    c.fillRect(0, 0, w, calendar.height);
  }
  return plates.coin;
}

// 每颗光点从当前实际展位飞向一处共同对话日，筛选、展开再收起都与原来的徽章对齐。
function sparkTrail(c, {items, offset}, nodes, u, h) {
  if (u > .235 || !nodes.length) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const [i, piece] of items.entries()) {
    const y = piece.y - offset;
    if (y < -piece.d || y > h) continue;
    const to = nodes[(i * 17) % nodes.length];
    const t = phase(u, .014 + piece.r * .045, .159 + (i % 9) * .008);
    if (!t || t === 1) continue;
    const color = piece.tool === '0' ? '#ffcc72' : '#5df3ff';
    const path = fraction => {
      const wave = Math.sin(Math.PI * fraction);
      return [mix(piece.x, to.x, fraction) + Math.sin(i * 7) * wave * h * .12,
        mix(y, to.y, fraction) - wave * h * (.14 + .12 * Math.sin(i * 2))];
    };
    c.globalAlpha = Math.sin(t * Math.PI);
    const [x, cy] = path(t);
    c.beginPath();
    for (let j = 0; j <= 12; j++) c.lineTo(...path(Math.max(0, t - (12 - j) * .014)));
    c.strokeStyle = color + '70';
    c.lineWidth = .85;
    c.stroke();
    glow(c, x, cy, 19, 19, color + 'ca', color + '00');
    gleam(c, x, cy, 2.5 + i % 4, '#fff6cf');
  }
  c.restore();
}

export async function printEdition(root, preview) {
  const facts = bindYear(await sampleYear(), true);
  const insights = analyze(facts);
  const mountain = root.querySelector('#range');
  const data = terrain(facts, daylight(facts.hours));
  proof(mountain, data);
  copy(preview, mountain);
  const book = {
    ...facts, memoryDay: insights.memoryDay, landscape: mountain,
    // 年册珐琅的取景框以 1.3 倍印版为准，这里使用同一幅山景的原幅。
    enamel: c => c.drawImage(mountain, 698 / 1.3, 60, 940, 940, 63, 63, 874, 874),
  };
  const [photo, ticket] = slips(book);
  copy(root.querySelector('.bookmark'), photo);
  copy(root.querySelector('.stub'), ticket);
  const canvas = root.querySelector('#currents');
  const c = canvas.getContext('2d');
  const work = { kind: rivers.id, ...rivers.select(facts, insights) };
  let language, chart, face;
  const seal = createSeal(root, book, data, () => face);

  function setLanguage(lang) {
    if (language === lang) return;
    language = lang;
    face = bind(root, book, lang === 'en');
    canvas.setAttribute('aria-label', rivers.describe(work, lang).description);
    chart = null;
  }

  function current(w, h, u, pieces, time, aim) {
    const dpr = Math.min(2, devicePixelRatio, Math.sqrt(3100000 / (w * h)));
    if (!chart || canvas.width !== Math.ceil(w * dpr) || canvas.height !== Math.ceil(h * dpr)) {
      canvas.width = Math.ceil(w * dpr);
      canvas.height = Math.ceil(h * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      chart = etch(work, data.seed, w, h, dpr, language === 'en', h * .27);
    }
    // 水道的几何与标签来自正式年册。整幅版只刻一次，动画逐帧点亮水上的光。
    c.save();
    c.clearRect(0, 0, w, h);
    c.globalAlpha = phase(u, .075, .197);
    c.drawImage(chart.plate, 0, 0, w, h);
    if (u >= .18 && u < .49) {
      const pointer = aim && [(aim[0] + 1) * w / 2, (aim[1] + 1) * h / 2];
      if (time) chart.animate(c, time, pointer);
      c.globalAlpha = phase(u, .18, .24) * (1 - phase(u, .361, .435));
      chart.inscribe(c);
    }
    c.restore();
    sparkTrail(c, pieces, chart.nodes, u, h);
  }
  return { setLanguage, current, seal };
}
