import { Vector4 } from 'three';
import { canvasTexture, makeCanvas } from './textures.js';

// 同一枚章的多个网格可以共用材质。按材质叠加光照，并让着色器缓存区分不同工序。
// 尺寸、配色跟随材质，不为每一枚章编译单独的程序。
export function addFinish(material, name, patch) {
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey() + ':' + name;
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    patch(shader);
  };
}

// 局部坐标固定在章面，柔光箱固定在观察空间。法线取清漆的表面，
// 不让底下的高频纹路打散高光。频率接近像素间距时淡出细纹，避免小图和斜视时闪烁。
const common = /* glsl */ `
varying vec3 vDie;
uniform vec4 uDie;
float silk(float x) {
  return cos(x) * (1.0 - smoothstep(1.3, 3.6, fwidth(x)));
}
float stripLight(float x, float width) {
  return exp(-x*x / (width*width));
}
`;
const light = /* glsl */ `
  vec2 p = vDie.xy;
  vec3 R = reflect(-normalize(vViewPosition), nonPerturbedNormal);
  float lit = dot(R.xy, vec2(.82, .57)) + dot(p, vec2(.49,.22));
  float soft = stripLight(lit+.48,.24) + .75*stripLight(lit-.43,.17);
  float edge = 1.-smoothstep(.69,.997,abs(vDie.z));
  // 用光滑面的法线控制细纹。正视时露出底色，转到斜面再显出纹理。
  float tilt = smoothstep(.015,.36,1.-abs(nonPerturbedNormal.z));
`;

// 压印的字面保持缎光，滚边的亮暗交替沿倒角连续移动。圆章的珠边用极坐标
// 计算每颗珠子的局部球面反光，正反面共用，不新增网格或绘制调用。
const metal = /* glsl */ `
  float rail = stripLight(lit+.21,.047) + .68*stripLight(lit-.64,.058);
  float glint = stripLight(R.y-.42*R.x-.84,.14) + stripLight(R.y+.32*R.x+.72,.12);
  vec3 tint = diffuseColor.rgb;
  vec3 hot = mix(tint, vec3(1.), .46);
  vec3 satin = tint*(.79 + .63*soft) + hot*(.52*rail+.07*glint);
  vec3 polish = tint*(.12 + .87*soft) + hot*(1.62*rail + 2.25*glint);
  float bevel = 1.-smoothstep(.86,.998,abs(vDie.z));
  vec3 finish = mix(satin, polish, max(uDie.x,bevel));
  outgoingLight = outgoingLight*.31 + finish*.88;
  // 白瓷外盘上的字和象牙色内盘上的王冠压暗，深色背面的月桂保持明亮。
  float onPorcelain = uDie.w < 0. ? (1.-smoothstep(.48,.55,length(p)))*step(0.,vDie.z)
                                 : uDie.w*smoothstep(.53,.61,length(p));
  outgoingLight *= mix(1.,.49,onPorcelain*(1.-bevel));
  // 两道窄抛光面之间留一道暗槽，截面随外轮廓变化。
  float roll = abs(vDie.z);
  outgoingLight *= 1.-.65*stripLight(roll-.82,.067);
  outgoingLight += hot*1.23*stripLight(roll-.93,.042);
  outgoingLight += hot*.82*stripLight(roll-.36,.09);
  if (uDie.y>0.) {
    float r = length(p);
    float d = r-uDie.y;
    float px = max(.0001,fwidth(r));
    const float freq = 132./(2.*PI);
    float phase = atan(p.y,p.x)*freq;
    vec2 local = vec2((fract(phase+.5)-.5)*uDie.y/freq, d);
    float size = .011;
    vec2 ball = local/size;
    float dist = length(ball);
    float aa = clamp(px/size,.06,1.);
    float h = sqrt(max(0.,1.-dist*dist));
    vec2 sun = vec2(-.6,.8) + .36*R.xy;
    vec2 dir = p/max(r,.01);
    vec2 n = mat2(-dir.y,dir.x,dir.x,dir.y)*ball;
    float nl = dot(sun,n)+.25*h;
    vec3 bead = tint*(.09+1.49*max(nl,0.)) + hot*(2.62*stripLight(nl-.86,.16)+.23*h);
    float detail = 1.-smoothstep(.012,.033,px);
    float amount = (1.-smoothstep(1.-aa*.6,1.+aa*.6,dist))*detail;
    outgoingLight *= 1.-.45*stripLight(dist-1.,.3)*detail;
    outgoingLight = mix(outgoingLight,bead,amount);
    float ridge = abs(d)-uDie.z;
    outgoingLight += hot*.76*stripLight(ridge,max(.0025,px*.6)) * min(1.,.005/px);
  }
`;

// 两层珐琅。环带压细密的交织纹，内盘的太阳纹从自己的圆心向外展开。
// uDie.xy 是圆心，z 是半径或圆角矩形半宽，w 是圆角半径（负值表示外层环带）。
const enamel = /* glsl */ `
  vec2 q = p - uDie.xy;
  float r = length(q);
  float a = atan(q.y,q.x+.000001);
  float radial = cos(2.*a-1.52+R.x*1.3-R.y*.8);
  float glow = .21*radial + .064*cos(4.*a-2.7+R.y*1.4);
  float cut = silk(290.*r+3.3*sin(42.*a))*silk(290.*r-3.3*sin(42.*a));
  float wave = silk(120.*a+17.*r);
  float lathe = silk(890.*r);
  float detail = mix(.42,1.,tilt);
  float engineTurn = .065*cut+.022*lathe;
  float depth = .89 + glow*.70*detail + R.y*.085;
  float well = 1.;
  if (uDie.w>=0.) {
    vec2 corner = abs(q)-uDie.z+uDie.w;
    float sd = length(max(corner,0.))+min(max(corner.x,corner.y),0.)-uDie.w;
    well = .68+.32*smoothstep(0.,.037,-sd);
    engineTurn += .092*wave+.028*silk(77.*r-1.6*cos(36.*a));
    depth = .98+glow*detail+.08*R.y;
  } else if (uDie.z>0.) {
    well = .81+.19*smoothstep(0.,.026,uDie.z-r);
  }
  // 高亮的白珐琅保留层次，深色釉面仍能映出一线天空。
  float pale = smoothstep(.23,.95,dot(diffuse,vec3(.21,.72,.07)));
  vec3 base = mix(diffuseColor.rgb,outgoingLight,.52);
  vec3 glaze = base*(mix(depth,1.09,.68*pale)+engineTurn*detail*(1.-.62*pale));
  float sheen = stripLight(p.y-.32*p.x-.42-R.y*.56,.12);
  outgoingLight = (glaze + vec3(.08,.094,.12)*((.38+.52*tilt)*sheen+.07*soft+.1*edge))*well;
`;

// 月章日珠的托圈保留浅缎光，车纹随倾角浮现。
const satinTrack = /* glsl */ `
  float r = length(p);
  float a = atan(p.y,p.x+.000001);
  float spoke = cos(a*2.-1.1+R.x-R.y);
  float brush = .94+(.13+.09*tilt)*spoke+.08*cos(a*4.+1.5+R.y)+(.012+.03*tilt)*silk(956.*r);
  vec3 brushed = tint*brush+hot*(.51*rail+.23*soft);
  outgoingLight = mix(outgoingLight, brushed, smoothstep(.62,.65,r)*smoothstep(.95,.999,vDie.z));
`;

// 双面浮雕章的内盘。把玑镂织带留在外缘，中心只保留细放射纹和缎光。
const dial = /* glsl */ `
  float t = r / uDie.z;
  float braid = silk(a*64. + t*116.)*silk(a*64. - t*116.);
  float band = smoothstep(.845,.86,t)*(1.-smoothstep(.932,.948,t));
  float rule = stripLight(t-.842,.004)+stripLight(t-.95,.005);
  vec3 pearl = diffuseColor.rgb*(1.47+(.17*radial+.08*wave)*detail+.08*soft);
  outgoingLight = mix(outgoingLight,pearl*well,pale);
  outgoingLight *= 1. + (.21*braid-.04)*detail*band - .18*rule;
  outgoingLight += vec3(.008,.018,.06)*(.60+(.25*radial+wave*.25)*detail)*(1.-pale);
  outgoingLight += vec3(.24,.18,.095)*stripLight(t-.852,.004);
`;

// 深蓝底上的月份和月桂。留出干净的中心，细纹只在明暗交界处显现。
const matteDial = /* glsl */ `
  float rays = .5+.5*silk(144.*a+7.*r);
  float reach = smoothstep(.08,.54,r);
  outgoingLight += vec3(.012,.028,.075)*(.58+detail*(radial*.35+rays*.36))*reach;
  outgoingLight *= 1.-.36*stripLight(r-.588,.012);
  outgoingLight += vec3(.04,.045,.055)*stripLight(r-.575,.0025);
`;

// 拼片弹出时几何体在原点，落定后会并入盘面。用观察方向取光，
// 让每一粒的釉色和高光在网格合并前后都连续。
const mosaic = /* glsl */ `
  float shoulder = stripLight(abs(vDie.z)-.91,.081);
  float facet = max(0.,dot(nonPerturbedNormal,vec3(-.64,.76,.15)));
  float lightBar = stripLight(R.y-.42*R.x-.08,.055);
  float sheen = .53*shoulder*facet+.15*edge*facet+.024*lightBar;
  outgoingLight = (.56*outgoingLight+.58*diffuseColor.rgb)*(1.-.23*edge);
  outgoingLight += sheen * smoothstep(.02,.22,max(diffuseColor.r,diffuseColor.b));
`;

// 火珐琅珠共用整圆坐标。弧面反射随观察方向移动，珠底留一弯透光的颜色。
const jewel = /* glsl */ `
  float radius = length(p);
  float z = sqrt(max(0.,1.-dot(p,p)));
  vec2 sun = vec2(-.32,.43)+.29*R.xy;
  float gloss = stripLight(length((p-sun)*vec2(.8,1.)),.16);
  float reflection = stripLight(length(p-sun),.48);
  float caustic = stripLight(length(p+sun*.38)-.58,.18)*smoothstep(.04,.6,-p.y);
  float shade = (.68+.64*z+.46*caustic)*(1.-.31*smoothstep(.86,1.,radius));
  outgoingLight = diffuseColor.rgb*shade + vec3(.95,.98,1.)*(.58*gloss+.115*reflection);
`;

// 烧制图案保留色板和顶点渐变，只在斜面挂亮线，根部压暗。
const reliefGlaze = /* glsl */ `
  float shoulder = stripLight(abs(vDie.z)-.92,.066);
  float catchLight = max(0.,dot(nonPerturbedNormal,vec3(-.6,.75,.21)));
  float reflectance = smoothstep(.012,.18,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b));
  float shine = stripLight(p.y-.24*p.x-.26-R.y*.48,.14);
  // 浅色字面的漫反射保留瓷白，暗部只留在侧面和倒角。
  float porcelain = smoothstep(.34,.76,dot(diffuseColor.rgb,vec3(.21,.72,.07)));
  outgoingLight = mix(outgoingLight,1.24*diffuseColor.rgb,.64*porcelain*(1.-edge));
  outgoingLight *= 1.+.06*p.y-.17*edge;
  outgoingLight += vec3(.95,.95,1.)*(shoulder*.44*catchLight+.075*shine)*reflectance;
`;

// 用同一张字模取两侧切口的明暗，位移按章面尺寸给出，不随贴图分辨率改变。
// 低频光瓣表现拉丝方向，细车纹和字槽都在章面上，翻转时只移动反光。
const reverse = /* glsl */ `
  #ifdef USE_MAP
    float r = length(p);
    float a = atan(p.y,p.x+.000001);
    float axis = cos(2.*a+1.33+1.7*R.x);
    float brush = .93+(.26+.06*tilt)*axis+.09*cos(4.*a+3.1+R.y);
    float turn = (.45+.55*tilt)*(.034*silk(1330.*r)+.023*silk(590.*r));
    float lip = 0.;
    if (uDie.x>0.) {
      float d = uDie.x-r;
      float band = smoothstep(.019,.024,d)*(1.-smoothstep(.071,.076,d));
      lip = band*(.19+.14*silk(132.*a+3.2*sin(66.*r)));
      lip += .44*stripLight(d-.015,.0026)+.4*stripLight(d-.080,.0028)+.27*stripLight(d-.094,.0015);
    }
    vec2 bevelUV = vec2(.0017,.0021);
    float slope = texture2D(map,vMapUv+bevelUV).r - texture2D(map,vMapUv-bevelUV).r;
    vec3 base = diffuse*(brush+.11*soft+turn)+vec3(.12,.11,.084)*(soft+1.55*smoothstep(.84,1.,axis));
    // 全息背板沿用自身的薄膜干涉色，只共用切口。
    vec3 plate = uDie.y>0. ? outgoingLight : (.24*outgoingLight+.83*base)*(1.-lip);
    float ink = 1.-sampledDiffuseColor.r;
    outgoingLight = max(vec3(0.),plate*(1.-1.10*ink)+slope*mix(diffuse,vec3(1.),.36)*.73);
  #endif
`;

function finish(material, name, fragment, dimensions, coords = 'position.xy') {
  addFinish(material, name, (shader) => {
    if (dimensions) shader.uniforms.uDie = { value: dimensions };
    shader.vertexShader = 'varying vec3 vDie;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>\nvDie = vec3(${coords}, normal.z);`,
    );
    shader.fragmentShader = common + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `{\n${light}\n${fragment}\n}\n#include <opaque_fragment>`,
    );
  });
}

// 只取浮雕朝上的三角面，保留图标镂空和字腔。把弧形字和内盘图案烘在同一张
// 低分辨率阴影图里，翻转、导出均无需阴影渲染通道。顶点已在章面坐标系中。
function contactMap(art, items, panel, { back, duplex }) {
  if (typeof document === 'undefined' || typeof Path2D === 'undefined') return null;
  const path = new Path2D();
  const sign = back ? -1 : 1;
  let count = 0;
  for (const [i, item] of items.entries()) {
    if (item.castShadow === false) continue;
    const lettering = item.kind === 'text-arc' || (duplex && item.kind === 'text');
    const onDial = panel && (item.z ?? 0) >= (panel.height ?? 0.04);
    if (!lettering && !onDial && !(back && item.kind === 'path')) continue;
    const { geometry, position: offset } = art[i];
    const { position, normal } = geometry.attributes;
    for (let v = 0; v < position.count; v += 3) {
      if (sign * normal.getZ(v) < 0.9999 || sign * normal.getZ(v + 1) < 0.9999 || sign * normal.getZ(v + 2) < 0.9999) continue;
      path.moveTo(position.getX(v) + offset.x, position.getY(v) + offset.y);
      path.lineTo(position.getX(v + 1) + offset.x, position.getY(v + 1) + offset.y);
      path.lineTo(position.getX(v + 2) + offset.x, position.getY(v + 2) + offset.y);
      path.closePath();
      count++;
    }
  }
  if (!count) return null;
  const canvas = makeCanvas(256);
  const c = canvas.getContext('2d');
  c.fillStyle = 'white';
  c.fillRect(0, 0, 256, 256);
  c.setTransform(128, 0, 0, -128, 128, 128);
  // 只在浮雕根部留一条接触阴影，图案叠放处也只投影一次。
  c.fillStyle = '#adadad';
  c.shadowColor = 'rgba(0,0,0,.34)';
  c.shadowOffsetX = back ? -.4 : .4;
  c.shadowOffsetY = .85;
  c.shadowBlur = 2;
  c.fill(path);
  return canvasTexture(canvas);
}

// 每一面独立生成投影。机身背板只沿 Z 平移，背面内盘却旋转了半圈，
// 因此内盘的 UV 需要左右翻转，才能和背面的浮雕对准。
function finishFace(plate, art, items, { plateRadius, duplex, back = false, pattern }) {
  const panel = items.findIndex(item => item.pattern && (item.kind === 'circle' || item.kind === 'rounded-rect'));
  plate.map = contactMap(art, items, items[panel], { back, duplex });
  const matte = plate.userData.preset === 'enamel-matte';
  if (duplex || (plate.userData.preset === 'enamel' && pattern)) {
    plate.bumpScale = 0.09;
    finish(plate, matte ? 'matte' : 'enamel', matte ? enamel + matteDial : enamel, new Vector4(0, 0, plateRadius, -1));
  }
  if (panel < 0) return null;
  const item = items[panel];
  const m = art[panel].material;
  const [x, y] = item.center ?? [0, 0];
  // 共用同一份图像源，各材质持有自己的贴图句柄，仍由 disposeMaterial 释放。
  m.map = plate.map?.clone() ?? null;
  if (back && m.map) {
    m.map.repeat.x = -1;
    m.map.offset.x = 1;
  }
  if (m.userData.preset === 'enamel') {
    m.bumpScale = 0.09;
    const corner = item.pattern === 'rings' ? -1 : (item.radius ?? 0);
    finish(m, duplex ? 'dial' : 'enamel', duplex ? enamel + dial : enamel, new Vector4(back ? -x : x, y, item.half ?? item.radius, corner));
  }
  return m;
}

// 用日珠自身的坐标计算高光。同色珠子可共用材质，星环共用几何体时只需计算一次。
function jewelCoordinates(mesh, item) {
  const { position, uv } = mesh.geometry.attributes;
  const [x, y] = item.center ?? [0, 0];
  const radius = item.radius ?? item.scale;
  const sign = mesh.userData.side === 'back' ? -1 : 1;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (sign * (position.getX(i) + mesh.position.x) - x) / radius, (position.getY(i) + mesh.position.y - y) / radius);
  }
}

export function finishBadge(group, config, face) {
  const { shape, relief = [], backRelief = [] } = config;
  const { inset } = face;
  const radius = shape.type === 'circle' ? (shape.radius ?? 1) : 0;
  const plateRadius = Math.max(0, radius - inset);
  const rim = group.getObjectByName('rim').material;
  const front = group.getObjectByName('face').material;
  const back = group.getObjectByName('back').material;
  const duplex = config.back.engraving === false;
  // 组装顺序为机身、背面浮雕、正面浮雕。
  const split = group.children.length - relief.length;
  const obverse = group.children.slice(split);
  const reverseArt = group.children.slice(split - backRelief.length, split);
  if (rim.userData.preset === 'polished-metal') {
    finish(rim, 'metal', metal, new Vector4(1, radius ? radius - inset / 2 : 0, inset * 0.29, 0));
  }
  const frontDial = finishFace(front, obverse, relief, { plateRadius, duplex, pattern: face.pattern });
  const backDial = duplex && backRelief.length ? finishFace(back, reverseArt, backRelief, { plateRadius, duplex, back: true }) : null;
  const holographic = back.userData.preset === 'holographic';
  if (!duplex && (back.userData.preset === 'brushed-metal' || holographic)) {
    back.bumpScale = 0.23;
    finish(back, 'engraved', reverse, new Vector4(plateRadius, Number(holographic), 0, 0));
  }

  // 两面的金属与图案经常共用材质，只叠加一次。内盘已经单独处理。
  const ivory = duplex && frontDial?.color.g > 0.6 ? -1 : Number(face.material === 'ceramic' && front.color.g > 0.6);
  const track = duplex && face.material === 'enamel-matte';
  const finished = new Set([frontDial, backDial]);
  const jewels = new Set();
  function finishArt(art, items) {
    for (const [i, mesh] of art.entries()) {
      const m = mesh.material;
      const preset = m.userData.preset;
      if (preset === 'fired-enamel' && !jewels.has(mesh.geometry)) {
        jewelCoordinates(mesh, items[i]);
        jewels.add(mesh.geometry);
      }
      if (finished.has(m)) continue;
      finished.add(m);
      if (preset === 'polished-metal') finish(m, track ? 'track' : 'metal', track ? metal + satinTrack : metal, new Vector4(0, 0, 0, ivory));
      if (preset === 'fired-enamel') finish(m, 'jewel', jewel, null, 'uv');
      if (duplex && (preset === 'enamel' || preset === 'ceramic')) finish(m, 'mosaic', mosaic);
      else if (preset === 'enamel' || preset === 'ceramic' || preset === 'enamel-matte') finish(m, 'glaze', reliefGlaze);
    }
  }
  finishArt(obverse, relief);
  finishArt(reverseArt, backRelief);
}
