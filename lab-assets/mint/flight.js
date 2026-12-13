import { Vector3 } from 'three';
import { disposeBadge } from '../../src/engine/badge.js';
import { createStage } from '../../src/viewer/scene.js';
import { buildBadge } from '../../src/engine/badge.js';
import { peakState } from '../../src/brands/shared/display-states.js';
import { mix, phase, track } from './medal.js';
import { threads } from './threads.js';

const { PI, cos, sin, exp, abs, min, max } = Math;
const clamp = (n, a, b) => max(a, min(n, b));
const bell = (x, width) => exp(-((x / width) ** 2));
const tau = PI * 2;
const cast = ['0/first-session', '1/first-thread', '1/night-owl', '0/marathon', '1/programmers-day', '0/anniversary'];
const peaks = [0.161, 0.228, 0.466, 0.579, 0.68, 0.777];

// 景深中的五枚近景均为各自的浮雕网格，材质、轮廓和反射取自项目中的实物。
function sculptures(surface, featured, lang) {
  const stage = createStage(surface);
  const { renderer, scene, camera, sweep } = stage;
  renderer.toneMappingExposure = 0.845;
  let models = [];
  function translate() {
    for (const model of models) {
      scene.remove(model);
      disposeBadge(model);
    }
    models = featured.slice(1).map(({ badge, brand }) => {
      const model = buildBadge(
        badge,
        brand,
        { ...peakState(badge), earnedAt: null },
        { engraving: 640, lang: lang() },
      );
      stage.applyEnvironment(model);
      scene.add(model);
      return model;
    });
  }
  translate();
  // 拾取每个倒角的实际外顶点。星芒随光源依次落在各自主体的轮廓上。
  const facets = models.map((m, i) => {
    const el = document.createElement('span');
    el.className = 'facet';
    surface.after(el);
    const attr = m.getObjectByName('rim').geometry.getAttribute('position');
    const dir = [0.73, 2.32, 1.19, 2.26, 0.89][i],
      pt = new Vector3();
    let extent = 0;
    for (let n = 0; n < attr.count; n++) {
      const x = attr.getX(n),
        y = attr.getY(n),
        z = attr.getZ(n);
      const reach = x * cos(dir) + y * sin(dir) + z * 0.35;
      if (reach > extent) {
        pt.set(x, y, z);
        extent = reach;
      }
    }
    return { el, pt };
  });
  const proj = new Vector3();
  const tangent = Math.tan((camera.fov * PI) / 360);
  const fit = (w, h) => {
    renderer.setPixelRatio(min(devicePixelRatio * 1.08, 1.85, 2200 / Math.max(w, h)));
    stage.resize();
  };
  function draw(frames, w, h, p, time, reduce) {
    for (const { el } of facets) el.style.opacity = 0;
    if (p < 0.08 || p >= 0.986) return false;
    let visible = false;
    for (const [i, model] of models.entries()) {
      const f = frames[i + 1];
      model.visible =
        f.d > 2 && f.x > -f.d * 0.64 && f.x < w + f.d * 0.64 && f.y > -f.d * 0.64 && f.y < h + f.d * 0.64;
      if (!model.visible) continue;
      visible = true;
      const depth = clamp((3.9 * h) / f.d, 4.2, 29);
      const step = (2 * depth * tangent) / h;
      model.position.set((f.x - w * 0.5) * step, (h * 0.5 - f.y) * step, camera.position.z - depth);
      model.scale.setScalar((f.d * step) / 2.12);
      model.lookAt(camera.position);
      model.rotateZ(f.roll);
      model.rotateX(f.rx);
      model.rotateY(f.ry);
    }
    if (!visible) return false;
    const focus = frames.slice(1).reduce((a, b) => (a.d > b.d ? a : b));
    const at = models[frames.indexOf(focus) - 1].position;
    sweep.position.set(at.x + 2.1 * sin(p * 48), at.y + 0.8 * cos(p * 36), at.z + 1.8);
    sweep.intensity = 1.72 * (1 - phase(p, 0.765, 0.83));

    renderer.render(scene, camera);
    if (!reduce)
      facets.forEach(({ el, pt }, i) => {
        if (!models[i].visible) return;
        const f = frames[i + 1];
        const intensity =
          bell(p - peaks[i + 1] - 0.012, 0.013) * 0.88 + 0.52 * Math.max(0, cos(time * 2.34 + 3 * i)) ** 20;
        const strength = min(1, intensity) * phase(f.d / Math.min(w, h), 0.14, 0.46) * (1 - phase(p, 0.866, 0.936));
        if (strength < 0.01) return;
        proj.copy(pt).applyMatrix4(models[i].matrixWorld).project(camera);
        const x = (1 + proj.x) * w * 0.5,
          y = (1 - proj.y) * h * 0.5;
        el.style.transform =
          'translate3d(' +
          x +
          'px,' +
          y +
          'px,0) scale(' +
          clamp(f.d / 555, 0.44, 1.75) * (0.65 + strength * 0.6) +
          ') rotate(' +
          f.roll +
          'rad)';
        el.style.opacity = strength;
      });
    return true;
  }
  return { fit, draw, translate };
}

// 横屏沿横轴行进，竖屏则沿纵轴展开。章面文字始终正立。
function lane(u, p) {
  return 0.5 + 0.216 * sin((u - 0.5) * 6.15 + (p - 0.43) * 18.7) + 0.052 * sin(10.7 * u - p * 12);
}
function frameAt(index, p) {
  if (index === 0) {
    const u = track(p, [
      [0, 0.5],
      [0.143, 0.5],
      [0.222, 0.304],
      [0.248, 0.295],
      [0.315, 0.5],
      [0.366, 0.5],
      [0.441, 0.185],
      [0.518, -0.153],
    ]);
    const v = track(p, [
      [0, 0.49],
      [0.146, 0.49],
      [0.221, 0.438],
      [0.249, 0.429],
      [0.316, 0.49],
      [0.37, 0.49],
      [0.443, 0.698],
      [0.512, 1.19],
    ]);
    const d = track(p, [
      [0, 1],
      [0.143, 1],
      [0.224, 0.711],
      [0.247, 0.689],
      [0.31, 0.964],
      [0.359, 0.996],
      [0.443, 0.464],
      [0.506, 0],
    ]);
    return { u, v, d, rx: 0, ry: 0, roll: 0 };
  }
  if (index === 1) {
    return {
      u: track(p, [
        [0, 1.13],
        [0.137, 0.91],
        [0.235, 0.692],
        [0.252, 0.687],
        [0.321, 0.897],
        [0.414, 1.13],
      ]),
      v: track(p, [
        [0, 0.21],
        [0.135, 0.259],
        [0.237, 0.558],
        [0.254, 0.579],
        [0.31, 0.72],
        [0.402, 1.06],
      ]),
      d: track(p, [
        [0, 0],
        [0.082, 0],
        [0.147, 0.189],
        [0.231, 0.541],
        [0.254, 0.516],
        [0.313, 0.137],
        [0.409, 0],
      ]),
      rx: track(p, [
        [0, -0.54],
        [0.15, -0.34],
        [0.24, 0.21],
        [0.35, -0.41],
      ]),
      ry: track(p, [
        [0, 1.35],
        [0.187, 0.91],
        [0.225, 0.235],
        [0.274, -0.433],
        [0.37, -1.28],
      ]),
      roll: track(p, [
        [0, -0.63],
        [0.14, -0.39],
        [0.251, 0.155],
        [0.39, 0.55],
      ]),
    };
  }
  const dt = p - peaks[index],
    step = phase(abs(dt), 0.007, 0.106);
  const pass = index === 3 ? phase(dt, 0.017, 0.092) : 0;
  const u = 0.5 - dt * (2.69 + step * 3) - 0.233 * pass;
  const variant = index % 2 ? 1 : -1;
  const weight = bell(dt, 0.049);
  const v = mix(lane(u, p), 0.5 + variant * 0.041, weight * 0.89) + pass * 0.05;
  const close = index === 4 ? 0.837 : index === 5 ? 0.653 : 0.707;
  const d =
    (0.086 + (close - 0.086) * bell(dt, 0.063) + 0.64 * bell(dt - 0.063, 0.025) * (index === 3 ? 1 : 0)) *
    (1 - phase(abs(dt), 0.111, 0.15));
  return {
    u,
    v,
    d,
    rx: 0.4 * sin(27 * dt + variant * 0.45),
    ry: clamp(variant * 0.14 + dt * 10.35 + variant * 0.14 * cos(36 * dt), -1.265, 1.255),
    roll: variant * (0.13 + dt * 3.1) + 0.18 * sin(dt * 23),
  };
}

// 放慢最后一拍，六枚主章在同一条曲线上重逢，镜头再向后拉开。
const tableau = [
  [0.391, 0.398, 0.267],
  [0.765, 0.708, 0.214],
  [0.083, 0.489, 0.177],
  [0.918, 0.487, 0.182],
  [0.235, 0.266, 0.211],
  [0.604, 0.585, 0.264],
];

export function flight({ items, live, lang }) {
  const flock = document.querySelector('#flock'),
    fleet = document.querySelector('#fleet');
  const filament = threads(document.querySelector('#stream'));
  const featured = cast.map((key) => items.find((entry) => entry.key === key));
  const satellites = items.filter((entry) => !cast.includes(entry.key));
  let solid,
    places,
    w,
    h,
    unit,
    vertical,
    active = [],
    selected = -1;
  try {
    if (live) solid = sculptures(fleet, featured, lang);
  } catch (error) {
    console.warn('3D', error);
  }
  const extras = solid ? satellites : satellites.concat(featured.slice(1));
  const lights = extras.map((entry, i) => {
    const img = entry.node.querySelector('img').cloneNode(false);
    img.alt = '';
    flock.append(img);
    // 每枚章有独立的相位。保留固定种子，保证滚动往返一致。
    const seed = (k) => {
      const n = sin((i + 12) * 64.237 + k * 179.217) * 3971.725;
      return n - Math.floor(n);
    };
    return {
      img,
      key: entry.key,
      index: cast.indexOf(entry.key),
      z: seed(1),
      speed: seed(2),
      twist: seed(3),
      a: seed(4) * tau,
    };
  });
  function fit(width, height, panorama) {
    w = width;
    h = height;
    vertical = w / h < 0.92;
    unit = min(w, h);
    places = new Map(panorama.map((cell) => [cell.key, cell]));
    solid?.fit(w, h);
    filament.fit(w, h, vertical);
  }
  function point(u, v, d) {
    return { x: (vertical ? v : u) * w, y: (vertical ? u : v) * h, d: d * unit };
  }
  function align(key, f, t, arc = 0) {
    const slot = places.get(key);
    if (!t) return f;
    const lift = sin(t * PI);
    f.x = mix(f.x, slot.x, t) + arc * lift * unit;
    f.y = mix(f.y, slot.y, t) - lift * unit * 0.043;
    f.d = mix(f.d, slot.d, 1 - (1 - t) ** 1.58) * (1 + 0.022 * sin(phase(t, 0.79, 1) * tau));
    return f;
  }
  function draw(p, base, mouse, time, turn, reduced) {
    const home = phase(p, 0.88, 0.975);
    const flow = phase(p, 0.122, 0.214) * (1 - phase(p, 0.861, 0.969));
    const dissolve = phase(p, 0.969, 0.986);
    const breathing = reduced ? 0 : sin(time * 0.88);
    const aspect = Math.max(w, h) / unit;
    const s = Math.min(p, 0.87);
    const frames = featured.map((entry, i) => {
      // 在近景离开镜头之后才从远处收束。收束时，朝向也随距离回正。
      const [toU, toV, toD] = tableau[i];
      const enter = [0.778, 0.769, 0.739, 0.742, 0.707, 0.748][i];
      const arrive = [0.855, 0.85, 0.834, 0.839, 0.826, 0.855][i];
      const f = frameAt(i, Math.min(s, i === 4 ? 0.747 : i === 5 ? 0.79 : 0.794));
      const appear = phase(p, enter, arrive);
      if (i < 4 && p > enter) {
        f.u = toU + (toU - 0.5) * 0.265;
        f.v = toV + 0.109 * cos(i * 2.85);
        f.rx = 0.625 * cos(i * 2.4);
        f.ry = 0.909 * sin(2.5 * i + 0.75);
        f.roll = 0.54 * cos(2 * i);
        f.d = 0;
      }
      const du = toU - f.u;
      f.u += du * appear;
      f.v = mix(f.v, toV, appear);
      f.d = mix(f.d, toD * clamp(aspect / 1.57, 0.6, 1.145), appear);
      const pt = point(f.u, f.v, f.d * (vertical ? 1.07 : 1));
      if (i === 0) {
        const open = phase(p, 0.024, 0.085);
        pt.x = mix(base.x, pt.x, open);
        pt.y = mix(base.y, pt.y, open);
        pt.d = f.d * mix(base.d, unit, appear);
      }
      if (i < 2) pt.d *= mix(1, clamp(aspect / 1.42, 0.68, 1), phase(p, 0.139, 0.206) * (1 - phase(p, 0.259, 0.302)));
      const float = (1 - home) * (reduced ? 0 : 1);
      pt.x += float * (mouse[0] * (i === 0 ? 7 : 11) + sin(time * 0.57 + i * 3) * unit * 0.004);
      pt.y += float * (mouse[1] * 6 + sin(time * 0.95 + i) * unit * 0.005);
      const smooth = appear;
      const back = 1 - home;
      const target = selected === i ? turn : 0;
      pt.rx =
        back *
        (mix(f.rx, [0, 0.11, 0.16, 0.15, -0.174, 0.043][i], smooth) + float * (0.091 * mouse[1] + 0.047 * breathing));
      pt.ry =
        back *
        (mix(f.ry, [-0.2, 0.185, 0.25, 0.29, -0.13, 0.14][i], smooth) +
          float * (0.164 * mouse[0] + 0.06 * breathing) +
          target);
      pt.roll = back * mix(f.roll, 0.19 * sin(i * 2.441), smooth);
      return align(entry.key, pt, home, 0.009 * cos(i * 2.4));
    });
    active = frames;
    if (solid) {
      const show = solid.draw(frames, w, h, p, time, reduced);
      fleet.style.visibility = show ? 'visible' : 'hidden';
      fleet.style.opacity = 1 - dissolve;
    } else fleet.hidden = true;
    const within = p > 0.08 && p < 0.986;
    flock.style.visibility = within ? 'visible' : 'hidden';
    filament.draw(p, time, flow, frames, lane, reduced);
    if (within) {
      const river = phase(p, 0.248, 0.473) * (1 - phase(p, 0.75, 0.831));
      for (const [i, item] of lights.entries()) {
        const { img, key, z, twist, speed, a, index } = item;
        // 两排稀疏的远景有不同的角速度。与主体相遇时隐入焦外。
        const slot = places.get(key);
        const rank = slot.r;
        const birth = 0.817 + 0.069 * (0.8 - rank) + 0.023 * z;
        const found = phase(p, birth, birth + 0.039);
        const gather = phase(p, birth + 0.02, 0.945 + 0.024 * speed);
        const travelling = i < 14;
        let pt, alpha, bank, tilt;
        if (index !== -1) {
          pt = frames[index];
          alpha = 1;
          bank = pt.roll;
          tilt = pt.ry;
        } else if (p < 0.834 && travelling && river > 0) {
          const rail = i % 2;
          const timeOffset = reduced ? 0 : time * 0.014;
          const u = (((Math.floor(i / 2) / 7) * 1.39 + rail * 0.092 + (1 - p) * (0.77 + 0.33 * rail)) % 1.39) - 0.195;
          const v =
            (rail ? 0.83 : 0.175) + (0.07 + 0.073 * z) * sin(a + p * 7 + timeOffset) + 0.049 * cos(u * 7 + p * 3);
          const r = (0.056 + 0.091 * speed) * mix(0.68, 1, river);
          pt = point(u, v, r);
          pt.x += mouse[0] * (speed - 0.5) * 18;
          pt.y += mouse[1] * (speed - 0.5) * 15;
          alpha = (0.22 + 0.46 * speed) * river;
          bank = sin(a + 4 * p) * 0.45;
          tilt = 0.63 * cos(8 * p + a);
        } else if (found > 0) {
          const k = 1 - gather;
          const theta = k * (0.11 + 0.16 * twist);
          const ex = slot.x / w - 0.5,
            ey = slot.y / h - 0.5;
          const zoom = 1 + k * 0.197;
          pt = {
            x: w * (0.5 + zoom * (ex * cos(theta) - ey * sin(theta))),
            y: h * (0.5 + zoom * (ey * cos(theta) + ex * sin(theta))),
          };
          pt.d = slot.d * (0.12 + 0.88 * gather) * found * (1 + 0.03 * sin(phase(gather, 0.82, 1) * tau));
          alpha = found * (0.49 + 0.51 * gather);
          bank = k * (twist - 0.5) * 0.82;
          tilt = k * (0.66 + 0.16 * sin(a));
        } else {
          img.style.opacity = 0;
          continue;
        }
        if (index === -1) {
          let clear = 1;
          for (const f of frames) {
            if (f.d < 2) continue;
            const dist = Math.hypot(f.x - pt.x, f.y - pt.y);
            clear = Math.min(clear, phase(dist, (f.d + pt.d) * 0.46, (f.d + pt.d) * 0.77));
          }
          alpha *= mix(0.05 + 0.95 * clear, 1, phase(p, 0.955, 0.972));
        }
        img.style.opacity = alpha * (1 - dissolve);
        img.style.transform =
          'translate3d(' +
          pt.x.toFixed(2) +
          'px,' +
          pt.y.toFixed(2) +
          'px,0) scale(' +
          (pt.d / 128).toFixed(5) +
          ') rotate(' +
          bank +
          'rad) rotateY(' +
          tilt +
          'rad)';
      }
    }
    return frames[0];
  }
  function pick(x, y) {
    let best = Infinity;
    for (const [i, f] of active.entries()) {
      const d = Math.hypot(x - f.x, y - f.y) / Math.max(1, f.d);
      if (d < best) {
        best = d;
        selected = i;
      }
    }
  }
  return { fit, draw, pick, translate: () => solid?.translate() };
}
