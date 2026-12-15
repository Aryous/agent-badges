import {
  NeutralToneMapping,
  DirectionalLight,
  PMREMGenerator,
  PerspectiveCamera,
  PointLight,
  SRGBColorSpace,
  Scene,
  Vector2,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, ease, lerp } from './anim.js';

// 舞台：渲染器、相机、灯光与环境反射。
// 相机固定在 z 轴上看向原点；布局以 z=0 平面上的可见范围为准。

export const FOV = 26;
export const CAMERA_Z = 12;

export function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2'));
  } catch {
    return false;
  }
}

/** 只在实时陈列时改变光线。缩略图、海报和导出复用同一舞台，始终保留原来的标准灯光。 */
export function createDisplayLights(scene) {
  const key = new DirectionalLight(0xfff1e0);
  const rim = new DirectionalLight(0xc8d8ff);
  const fill = new DirectionalLight(0xffe4cc);
  rim.position.set(5, 2, -4);
  fill.position.set(0, -6, 4);
  scene.add(key, rim, fill);

  // 日光下正面补光更多，午夜用更斜的主光和稍亮的轮廓光勾出金属边缘。珐琅、金属和灯光本身都不改色。
  function apply(level) {
    key.position.set(-4 + 0.55 * level, 5 - 0.4 * level, 6);
    key.intensity = 2.2 - 0.08 * level;
    rim.intensity = 1.4 - 0.3 * level;
    fill.intensity = 0.5 + 0.1 * level;
  }
  apply(0);

  // 使用实际经过的时间，离屏、暂停或连续切换时不排队播放旧动效。
  let from = 0, to = 0, start = -Infinity;
  const progress = (now) => clamp((now - start) / 800, 0, 1);
  const value = (now) => lerp(from, to, ease.inOutSine(progress(now)));
  return {
    setTheme(theme, animate = false, now = performance.now()) {
      from = value(now);
      to = theme === 'light' ? 1 : theme === 'dark' ? -1 : 0;
      start = animate && from !== to ? now : -Infinity;
    },
    progress,
    draw(render, now = performance.now()) {
      const level = value(now);
      apply(level);
      try {
        return render(level);
      } finally {
        apply(0);
      }
    },
  };
}

export function createStage(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.035, 0.1, 100, { size: 512 }).texture;
  const ENV_INTENSITY = 0.9;
  scene.environment = envMap;
  scene.environmentIntensity = ENV_INTENSITY;
  // 让环境里的灯箱从左上方打来，金属上会出现斜向高光
  scene.environmentRotation.set(0.35, -0.6, 0);

  const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, CAMERA_Z);
  camera.lookAt(0, 0, 0);

  const lights = createDisplayLights(scene);

  // 获得动画里扫过表面的高光
  const sweep = new PointLight(0xfff6e8, 0, 6, 1.6);
  sweep.position.set(-3, 1, 2.2);
  scene.add(sweep);

  const view = { width: 1, height: 1, halfH: 1, halfW: 1, aspect: 1 };
  const size = new Vector2();

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return; // 画布隐藏时（陈列墙模式）不改尺寸
    // 给 canvas.width 赋值（哪怕值不变）会重新分配绘图缓冲，很慢；尺寸没变就不碰
    const now = renderer.getSize(size);
    if (now.x !== w || now.y !== h) renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    view.width = w;
    view.height = h;
    view.aspect = w / h;
    view.halfH = Math.tan(((FOV / 2) * Math.PI) / 180) * CAMERA_Z;
    view.halfW = view.halfH * view.aspect;
  }
  resize();

  /**
   * 场景环境贴图会覆盖材质自己的 envMapIntensity，
   * 所以给徽章材质显式挂上环境贴图，让珐琅、陶瓷可以单独调低反射。
   * 材质有了自己的环境贴图后，three.js 改用材质的 envMapRotation，
   * 不再读 scene.environmentRotation，所以要把场景的旋转抄过来，灯箱才会在左上方。
   */
  function applyEnvironment(object) {
    object.traverse((o) => {
      if (!o.isMesh || o.material.envMap) return;
      o.material.envMap = envMap;
      o.material.envMapRotation.copy(scene.environmentRotation);
      o.material.envMapIntensity *= ENV_INTENSITY;
      o.material.needsUpdate = true;
    });
  }

  /** 释放显卡资源并交还 WebGL 上下文（自带舞台的组件卸载时用）。场景里的徽章由调用方先释放；上下文已经丢了（lost）就不用再交还。 */
  function dispose({ lost = false } = {}) {
    envMap.dispose();
    pmrem.dispose();
    renderer.dispose();
    if (!lost) renderer.forceContextLoss();
  }

  return { renderer, scene, camera, lights, sweep, view, resize, applyEnvironment, dispose };
}
