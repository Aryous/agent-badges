import { orbitShape } from './sky.js';

export const TAU = Math.PI * 2;
export const mix = (a,b,t) => a+(b-a)*t;
export const clamp = (v,min=0,max=1) => Math.min(max, Math.max(min,v));
export const mod = (v,n) => ((v%n)+n)%n;
export const ease = (t) => t*t*t*(10+t*(6*t-15));

// 沿顺时针走一周。每枚的屏幕坐标、相对短边直径、纵深与三个倾角。
const wide = [
  [.238,.388,.305, 1.5,-.31,.65,.26],
  [.325,.123,.125,-1.8,.48,-.36,-.38],
  [.49,.204,.084,-3.2,.06,.55,-.21],
  [.656,.135,.163,-.2,-.29,-.51,.23],
  [.809,.275,.211,.8,.61,.27,-.32],
  [1.004,.362,.325,3,.05,-.92,.26],
  [.755,.634,.3,2,-.35,-.64,-.18],
  [.635,.828,.117,-1,.45,.56,.36],
  [.511,.764,.082,-3.4,-.45,.52,.22],
  [.35,.804,.165,.3,.13,.46,-.35],
  [.177,.67,.145,-1.4,.4,-.4,-.12],
  [.009,.572,.349,3.1,.27,1.02,-.24],
];
const tall = [
  [.238,.321,.305,1.3,-.24,.32,.26],
  [.144,.166,.143,-1.8,.48,-.36,-.38],
  [.405,.204,.127,-2,.06,.55,-.21],
  [.663,.149,.244,-.2,-.29,-.51,.23],
  [.78,.32,.205,.8,.47,-.21,-.32],
  [1.015,.44,.265,3,.05,-.9,.26],
  [.707,.65,.33,1.8,-.2,-.42,-.2],
  [.8,.799,.118,-1,.45,.56,.36],
  [.48,.759,.101,-3.4,-.45,.52,.22],
  [.249,.72,.23,.3,.13,.46,-.35],
  [.185,.556,.119,-1.4,.4,-.4,-.12],
  [.01,.456,.195,2,.27,1.02,-.24],
];

export function orbitPose(index, count, view, motion) {
  const { width:w, height:h } = view;
  const { t, spin, ring, offset, dx, dy, hover, turn } = motion;
  const short = Math.min(w,h);
  const portrait = w<h;
  const guide = portrait ? tall : wide;
  const u = mod((index+offset)*12/count,12);
  const k = Math.floor(u);
  // 用闭合样条串起散落位置，快速拨动时路径在每个锚点保持相切。
  const f = u-k;
  const [x,y,diam,z,ax,ay,roll] = guide[k].map((v,i) => {
    if (f === 0) return v;
    const next = guide[(k+1)%12][i];
    const slope = .5*(next-guide[(k+11)%12][i]);
    const endSlope = .5*(guide[(k+2)%12][i]-v);
    return mix(v,next,f*f*(3-2*f)) + f*(1-f)*((1-f)*slope-f*endSlope);
  });
  const {rx,ry,tilt} = orbitShape(w,h);
  const phaseAngle = index*TAU/count + spin + offset*TAU/count + (portrait ? -.38 : -2.64);
  // 在长轴两端拉开角距，使旋转到边缘的徽章仍留有间隙。
  const a = phaseAngle + .135*Math.sin(phaseAngle*2);
  const cos = Math.cos(a), sin = Math.sin(a);
  const angle = tilt + .012*Math.sin(.17*t);
  const X = cos*rx*Math.cos(angle) - sin*ry*Math.sin(angle);
  const Y = sin*ry*Math.cos(angle) + cos*rx*Math.sin(angle);
  const depth = mix(z, sin*3, ring);
  const phase = .43*t + index*4.13;
  const size = Math.min(short,portrait ? h*.64 : w*.77);
  const diameter = mix(size*diam,Math.min(short*(portrait?.152:.14),rx*.27)*(1+sin*.31),ring);
  const parallax = (.018 + depth*.011)*short;
  const rock = Math.sin(phase);
  return {
    x:mix(w*(x-.5)+short*.012*rock,X,ring) - dx*parallax,
    y:mix(h*(y-.5)+short*.014*Math.cos(phase*.8),Y,ring) - dy*parallax,
    diameter:diameter*(1+hover*.13),
    z:depth+hover*.55,
    ax:mix(ax+.15*rock,.34*sin,ring) - .13*dy,
    ay:mix(ay+.22*Math.sin(phase*.85),-.69*cos,ring) + .14*dx + turn,
    roll:mix(roll+.1*Math.cos(phase),.16*cos,ring),
  };
}

export function timelinePose(distance, { width:w, height:h }) {
  const wide = w>h;
  const size = Math.min(h*.403,w*.546);
  const d = Math.abs(distance);
  const side = Math.sign(distance);
  const fraction = Math.min(1,d);
  return {
    x: side*(fraction*(wide ? Math.min(.365*w,.63*h) : w*.509) + Math.max(0,d-1)*size*.85),
    y: h*(-.09+d*d*.024) + (wide ? 0 : size*fraction*.29),
    diameter: size*Math.max(.2,1-.44*fraction-.2*Math.max(0,d-1)),
    z: 2-3.9*d,
    ax: -.08 + .15*fraction,
    ay: -side*.73*fraction,
    roll: -side*fraction*.09,
  };
}

export function closePose({width:w,height:h}, ax, ay) {
  return {x:0,y:-.09*h,diameter:Math.min(w*.62,h*.482),z:5,ax,ay,roll:0};
}

// 位置在屏幕空间插值，纵深只影响透视。飞行会先离开展柜的平面，再落稳。
export function between(from,to,p,arc=0) {
  const r = ease(p), curve = 4*r*(1-r);
  const result = {};
  for(const key of Object.keys(to)) result[key] = mix(from[key],to[key],r);
  result.y -= curve*arc;
  result.z += curve*Math.abs(arc)*.015;
  result.ay += curve*arc*.009;
  return result;
}
