import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Mesh,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  TorusGeometry,
  SphereGeometry,
  InstancedMesh,
  Matrix4,
  Vector3,
} from 'three';
import { buildBadge, disposeBadge, disposeMaterial } from '../../src/engine/badge.js';
import { logoBrand, logoBadge, LOGO_STATE } from '../../src/project/logo.js';
import { createStage } from '../../src/viewer/scene.js';
import { alloy } from './alloy.js';

export const mix = (a, b, t) => a + (b - a) * t;
export function phase(t, a, b) {
  const p = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return p * p * (3 - 2 * p);
}
export function track(t, points) {
  let [a, v] = points[0];
  for (const [b, w] of points.slice(1)) {
    if (t <= b) return mix(v, w, phase(t, a, b));
    a = b;
    v = w;
  }
  return v;
}

function inscription(date, lang, fontFamily) {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 1536;
  const c = surface.getContext('2d');
  c.fillStyle = 'black';
  c.fillRect(0, 0, 1536, 1536);
  c.translate(768, 768);
  c.fillStyle = 'white';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  function row(string, y, font, spacing, width) {
    c.font = font;
    c.letterSpacing = spacing + 'px';
    c.fillText(string, spacing / 2, y * 768, width * 768);
  }
  // 中文沿用徽章墙的刻字字体。英数首选 Outfit，未加载时回退到同一组字体。
  const latin = 'Outfit, ' + fontFamily;
  row('CLAUDE CODE', -0.423, '500 52px ' + latin, 12, 0.81);
  const zh = lang === 'zh';
  row(
    zh ? '初次相遇' : 'First Session',
    -0.144,
    zh ? '600 178px ' + fontFamily : '500 144px ' + latin,
    zh ? 12 : -5,
    1.18
  );
  row(zh ? 'FIRST SESSION' : 'ACHIEVEMENT', 0.092, '500 46px ' + latin, 15, 0.94);
  row(date.replaceAll('-', '.'), 0.407, '500 99px ' + latin, 8, 0.95);
  c.lineWidth = 2;
  c.strokeStyle = 'white';
  for (const d of [-1, 1]) {
    c.beginPath();
    c.moveTo(34 * d, 181);
    c.lineTo(175 * d, 181);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(0, 165);
  c.lineTo(14, 181);
  c.lineTo(0, 197);
  c.lineTo(-14, 181);
  c.fill();
  return new CanvasTexture(surface);
}

// 两颗主星采用切面镶嵌，由顶点和四道弧形山脊向外收束。
function jewel(x, y, r, z, material) {
  const xyz = [];
  for (let j = 0; j < 4; j++) {
    const corner = (t) => {
      const k = ((j + t) * Math.PI) / 2;
      const l = r / (1 + 2.9 * Math.sin(Math.PI * t));
      return [x + Math.cos(k) * l, y + Math.sin(k) * l, z];
    };
    const crest = [x, y, z + 0.21 * r];
    for (let i = 0; i < 48; i++) {
      const a = corner(i / 48),
        b = corner((i + 1) / 48);
      xyz.push(
        ...crest,
        ...a,
        ...b,
        ...a,
        a[0],
        a[1],
        z - 0.024,
        ...b,
        ...b,
        a[0],
        a[1],
        z - 0.024,
        b[0],
        b[1],
        z - 0.024
      );
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geo.computeVertexNormals();
  return new Mesh(geo, material);
}

function edition(b, logo, clock) {
  const rim = b.getObjectByName('rim');
  const originals = new Set(b.children.map((m) => m.material));
  const polished = alloy(rim, 0, clock);
  const plate = b.userData.plate;
  const elements = [];
  function stroke(o, offset = 0) {
    b.add(o);
    elements.push([o, offset, o.position.z]);
  }
  // 凸印从内芯向字圈展开，最后升起金珠和滚边。
  let index = 0;
  for (const m of [...b.children]) {
    if (m.name === 'back') {
      m.material = alloy(m, 4, clock);
      continue;
    }
    if (m.name === 'rim' || m.name === 'reeding') {
      m.material = polished;
      continue;
    }
    if (m.name === 'face') {
      m.material = alloy(m, 1, clock);
      continue;
    }
    const item = (logo ? logoBadge.relief : b.userData.art)[index++];
    if (logo && item.kind === 'path') {
      b.remove(m);
      m.geometry.dispose();
      continue;
    }
    const role =
      item.kind === 'circle'
        ? 2
        : item.kind === 'text-arc'
          ? 5
          : item.color === 'primary' || item.color === 'ink'
            ? 3
            : 0;
    m.material = alloy(m, role, clock);
    elements.push([m, role === 3 ? 0.02 : role === 2 ? 0 : role === 5 ? 0.35 : 0.21, 0]);
  }
  originals.forEach(disposeMaterial);
  const band = (r, w, z, back = false) => {
    const o = new Mesh(new TorusGeometry(r, w, 10, 224), polished);
    o.position.z = z;
    if (back) b.add(o);
    else stroke(o, 0.39);
  };
  band(0.975, 0.009, 0.089);
  band(0.973, 0.012, -0.087, true);
  band(0.891, 0.008, 0.097);
  band(0.898, 0.009, -0.093, true);
  band(0.584, 0.008, 0.09);
  band(0.531, 0.006, 0.1);
  const mat = new Matrix4();
  for (const side of [1, -1]) {
    const beads = new InstancedMesh(new SphereGeometry(0.0125, 10, 7), polished, 132);
    for (let i = 0; i < 132; i++) {
      const a = (i * Math.PI * 2) / 132;
      mat.makeTranslation(0.932 * Math.cos(a), 0.932 * Math.sin(a), 0);
      beads.setMatrixAt(i, mat);
    }
    beads.position.z = side * 0.11;
    if (side > 0) stroke(beads, 0.42);
    else b.add(beads);
  }
  if (logo) {
    const star = polished;
    b.add(jewel(-0.015, -0.019, 0.455, 0.127, star), jewel(0.281, 0.284, 0.13, 0.125, star));
  }
  return (p) => {
    for (const [o, offset, z] of elements) {
      const h = phase(p, offset, offset + 0.54);
      o.visible = h > 0.002;
      o.scale.z = Math.max(h, 0.001);
      o.position.z = mix(plate - 0.002, z, h);
    }
  };
}

function die(config, brand, state) {
  const design = {
    ...config,
    shape: { type: 'circle', radius: 1, depth: 0.22, bevel: 0.036, reeded: { count: 180, depth: 0.021 } },
    layers: config.layers.map((o) => (o.kind === 'face' ? { ...o, inset: 0.122 } : o)),
    relief: config.relief.map((o) => (o.kind === 'text-arc' ? { ...o, tracking: 0.32, height: 0.034 } : o)),
  };
  const b = buildBadge(design, brand, state, { engraving: 0 });
  b.userData.art = design.relief;
  return b;
}
function rendererFor(canvas) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0);
  const scene = new Scene(),
    camera = new PerspectiveCamera(22, 1, 0.1, 36);
  camera.position.z = 6;
  function fit() {
    const px = Math.min(1640, Math.ceil(canvas.clientWidth * Math.min(devicePixelRatio * 1.24, 2.3)));
    if (px > 0 && canvas.width !== px) renderer.setSize(px, px, false);
  }
  fit();
  return { scene, camera, renderer, fit };
}
export function makeMint(canvas, config, brand, state, language, context) {
  const { scene, camera, renderer, fit } = context ?? rendererFor(canvas);
  const engrave = lang => inscription(state.earnedAt, lang, brand.engraving.fontFamily);
  const clock = {
    uFill: { value: 1 },
    uCut: { value: 0 },
    uStrike: { value: 1 },
    uLight: { value: 0 },
    uIntro: { value: 0 },
    uInk: { value: engrave(language) },
  };
  const seal = die(logoBadge, logoBrand, LOGO_STATE);
  const medal = die(config, brand, state);
  edition(seal, true, clock);
  const strike = edition(medal, false, clock);
  scene.add(seal, medal);
  const vector = new Vector3();
  const project = (x, y, z) => {
    vector
      .set(x, y, z)
      .applyMatrix4((seal.visible ? seal : medal).matrixWorld)
      .project(camera);
    return [(1 + vector.x) / 2, (1 - vector.y) / 2];
  };
  function translate(lang) {
    clock.uInk.value.dispose();
    clock.uInk.value = engrave(lang);
  }
  function draw(p, rx, ry, rz, light) {
    const opening = p < 0.087;
    seal.visible = opening;
    medal.visible = !opening;
    clock.uIntro.value = opening ? 1 : 0;
    clock.uFill.value = opening ? 1 : phase(p, 0.305, 0.469);
    clock.uStrike.value = phase(p, 0.17, 0.315);
    clock.uCut.value = phase(p, 0.595, 0.704);
    clock.uLight.value = light;
    strike(clock.uStrike.value);
    const die = opening ? seal : medal;
    die.rotation.set(rx, ry, rz, 'ZXY');
    renderer.render(scene, camera);
    return { project, fill: clock.uFill.value, cut: clock.uCut.value, press: clock.uStrike.value };
  }
  return { draw, fit, translate };
}

// 藏品在独立的近看视图中仍可翻动，隐藏款仅展示问号。
export function inspector(canvas) {
  const { scene, camera, renderer, resize: fit, applyEnvironment } = createStage(canvas);
  camera.position.z = 5.35;
  let model, hero, focus;
  const portrait = new PerspectiveCamera(22, 1, 0.1, 36);
  portrait.position.z = 6;
  function mount(config, brand, state, lang, special) {
    if (model) {
      scene.remove(model);
      disposeBadge(model);
      model = null;
    }
    focus = special;
    if (special) {
      if (!hero)
        hero = makeMint(canvas, config, brand, state, lang, { scene: new Scene(), camera: portrait, renderer, fit });
      else hero.translate(lang);
      fit();
      return;
    }
    model = buildBadge(config, brand, state, { lang, engraving: 1024 });
    applyEnvironment(model);
    scene.add(model);
    fit();
  }
  function draw(theta) {
    if (focus) {
      hero.draw(1, -0.08, theta, 0.025, -0.12);
      return;
    }
    model.rotation.set(-0.08, theta, 0.025);
    renderer.render(scene, camera);
  }
  return { draw, mount, fit };
}
