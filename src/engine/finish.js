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
`;

// 压印的字面保持缎光，滚边的亮暗交替沿倒角连续移动。圆章的珠边用极坐标
// 计算每颗珠子的局部球面反光，正反面共用，不新增网格或绘制调用。
const metal = /* glsl */ `
  float rail = stripLight(lit+.21,.047) + .68*stripLight(lit-.64,.058);
  float glint = stripLight(R.y-.42*R.x-.84,.14) + stripLight(R.y+.32*R.x+.72,.12);
  vec3 tint = diffuseColor.rgb;
  vec3 hot = mix(tint, vec3(1.), .46);
  vec3 satin = tint*(.79 + .63*soft) + hot*(.32*rail+.07*glint);
  vec3 polish = tint*(.056 + .96*soft) + hot*(1.41*rail + 2.25*glint);
  float bevel = 1.-smoothstep(.86,.998,abs(vDie.z));
  vec3 finish = mix(satin, polish, max(uDie.x,bevel));
  outgoingLight = outgoingLight*.31 + finish*.88;
  float onPorcelain = uDie.w*smoothstep(.53,.61,length(p));
  outgoingLight *= mix(1.,.49,onPorcelain*(1.-bevel));
  // 两道窄抛光面之间留一道暗槽，截面随外轮廓变化。
  float roll = abs(vDie.z);
  outgoingLight *= 1.-.80*stripLight(roll-.82,.094);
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
  float engineTurn = .088*cut+.036*lathe;
  float depth = .54 + glow*.76 + R.y*.20;
  float well = 1.;
  if (uDie.w>=0.) {
    vec2 corner = abs(q)-uDie.z+uDie.w;
    float sd = length(max(corner,0.))+min(max(corner.x,corner.y),0.)-uDie.w;
    well = .39+.61*smoothstep(0.,.076,-sd);
    engineTurn += .115*wave+.044*silk(77.*r-1.6*cos(36.*a));
    depth = .66+glow+.16*R.y;
  } else if (uDie.z>0.) {
    well = .56+.44*smoothstep(0.,.054,uDie.z-r);
  }
  // 高亮的白珐琅保留层次，深色釉面仍能映出一线天空。
  float pale = smoothstep(.23,.95,dot(diffuse,vec3(.21,.72,.07)));
  vec3 base = .36*outgoingLight + .64*diffuseColor.rgb;
  vec3 glaze = base*(mix(depth,.83,.43*pale)+engineTurn*(1.-.64*pale));
  float sheen = stripLight(p.y-.32*p.x-.42-R.y*.56,.17);
  outgoingLight = (glaze + vec3(.086,.115,.16)*(.75*sheen+.15*soft+.12*edge))*well;
`;

// 烧制图案保留色板和顶点渐变，只在斜面挂亮线，根部压暗。
const reliefGlaze = /* glsl */ `
  float shoulder = stripLight(abs(vDie.z)-.92,.066);
  float catchLight = max(0.,dot(nonPerturbedNormal,vec3(-.6,.75,.21)));
  float reflectance = smoothstep(.012,.18,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b));
  float shine = stripLight(p.y-.24*p.x-.26-R.y*.48,.14);
  outgoingLight *= .93+.12*p.y-.23*edge;
  outgoingLight += vec3(.95,.95,1.)*(shoulder*.44*catchLight+.075*shine)*reflectance;
`;

// 用同一张字模取两侧切口的明暗，位移按章面尺寸给出，不随贴图分辨率改变。
// 低频光瓣表现拉丝方向，细车纹和字槽都在章面上，翻转时只移动反光。
const reverse = /* glsl */ `
  #ifdef USE_MAP
    float r = length(p);
    float a = atan(p.y,p.x+.000001);
    float brush = .8+.32*cos(2.*a+1.33+1.7*R.x)+.11*cos(4.*a+3.1+R.y);
    float turn = .034*silk(1330.*r)+.023*silk(590.*r);
    float lip = 0.;
    if (uDie.x>0.) {
      float d = uDie.x-r;
      float band = smoothstep(.019,.024,d)*(1.-smoothstep(.071,.076,d));
      lip = band*(.32+.20*silk(132.*a+3.2*sin(66.*r)));
      lip += .44*stripLight(d-.015,.0026)+.4*stripLight(d-.080,.0028)+.27*stripLight(d-.094,.0015);
    }
    vec2 bevelUV = vec2(.0017,.0021);
    float slope = texture2D(map,vMapUv+bevelUV).r - texture2D(map,vMapUv-bevelUV).r;
    vec3 base = diffuse*(brush+.11*soft+turn)+vec3(.12,.11,.084)*soft;
    // 全息背板沿用自身的薄膜干涉色，只共用切口。
    vec3 plate = uDie.y>0. ? outgoingLight : (.24*outgoingLight+.83*base)*(1.-lip);
    float ink = 1.-sampledDiffuseColor.r;
    outgoingLight = max(vec3(0.),plate*(1.-1.10*ink)+slope*mix(diffuse,vec3(1.),.36)*.73);
  #endif
`;

function finish(material, name, fragment, dimensions) {
  addFinish(material, name, (shader) => {
    if (dimensions) shader.uniforms.uDie = { value: dimensions };
    shader.vertexShader = 'varying vec3 vDie;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvDie = vec3(position.xy, normal.z);',
    );
    shader.fragmentShader = common + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `{\n${light}\n${fragment}\n}\n#include <opaque_fragment>`,
    );
  });
}

// 只取浮雕朝上的三角面，保留图标镂空和字腔。把弧形字和内盘图案烘在同一张
// 低分辨率阴影图里，翻转、导出均无需阴影渲染通道。顶点已在章面坐标系中。
function contactMap(art, items, panel) {
  if (typeof document === 'undefined' || typeof Path2D === 'undefined') return null;
  const letters = new Path2D();
  const icons = new Path2D();
  let count = 0;
  for (const [i, item] of items.entries()) {
    if (item.kind !== 'text-arc' && (!panel || (item.z ?? 0) < (panel.height ?? 0.04))) continue;
    const path = item.kind === 'text-arc' ? letters : icons;
    const { geometry, position: offset } = art[i];
    const { position, normal } = geometry.attributes;
    for (let v = 0; v < position.count; v += 3) {
      if (normal.getZ(v) < 0.9999 || normal.getZ(v + 1) < 0.9999 || normal.getZ(v + 2) < 0.9999) continue;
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
  c.fillStyle = '#505050';
  c.shadowColor = 'rgba(0,0,0,.72)';
  c.shadowOffsetX = 1.8;
  c.shadowOffsetY = 4;
  c.shadowBlur = 10;
  c.fill(icons);
  c.shadowColor = 'rgba(0,0,0,.52)';
  c.shadowOffsetX = 0.5;
  c.shadowOffsetY = 1;
  c.shadowBlur = 3;
  c.fill(icons);
  c.fill(letters);
  return canvasTexture(canvas);
}

export function finishBadge(group, config, face) {
  const { shape, relief = [] } = config;
  const { inset } = face;
  const radius = shape.type === 'circle' ? (shape.radius ?? 1) : 0;
  const plateRadius = Math.max(0, radius - inset);
  const rim = group.getObjectByName('rim').material;
  const front = group.getObjectByName('face').material;
  const back = group.getObjectByName('back').material;
  // 组装顺序为机身、背面浮雕、正面浮雕。内盘有自己的底纹材质。
  const art = group.children.slice(group.children.length - relief.length);
  const panel = relief.findIndex(item => item.pattern && (item.kind === 'circle' || item.kind === 'rounded-rect'));
  if (rim.userData.preset === 'polished-metal') {
    finish(rim, 'metal', metal, new Vector4(1, radius ? radius - inset / 2 : 0, inset * 0.29, 0));
  }
  front.map = contactMap(art, relief, relief[panel]);
  if (face.material === 'enamel' && face.pattern) {
    front.bumpScale = 0.09;
    finish(front, 'enamel', enamel, new Vector4(0, 0, plateRadius, -1));
  }
  if (panel >= 0) {
    const item = relief[panel];
    const m = art[panel].material;
    const [x, y] = item.center ?? [0, 0];
    // 共用同一份图像源，各材质持有自己的贴图句柄，仍由 disposeMaterial 释放。
    m.map = front.map?.clone() ?? null;
    if (m.userData.preset === 'enamel') {
      m.bumpScale = 0.09;
      const corner = item.pattern === 'rings' ? -1 : (item.radius ?? 0);
      finish(m, 'enamel', enamel, new Vector4(x, y, item.half ?? item.radius, corner));
    }
  }
  const holographic = back.userData.preset === 'holographic';
  if (back.userData.preset === 'brushed-metal' || holographic) {
    back.bumpScale = 0.23;
    finish(back, 'engraved', reverse, new Vector4(plateRadius, Number(holographic), 0, 0));
  }
  // 浅色瓷板上压暗缎面，避免白瓷金的铭文和底色融在一起。
  const porcelain = face.material === 'ceramic' && front.color.g > 0.6;
  for (const m of new Set(art.map(mesh => mesh.material))) {
    const preset = m.userData.preset;
    if (preset === 'polished-metal') finish(m, 'metal', metal, new Vector4(0, 0, 0, Number(porcelain)));
    if ((preset === 'enamel' || preset === 'ceramic') && m !== art[panel]?.material) {
      finish(m, 'glaze', reliefGlaze);
    }
  }
}
