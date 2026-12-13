import { ShaderMaterial, Vector3 } from 'three';

// 以章面坐标定义车纹、珐琅和刻痕；以观察空间定义柔光箱。
// 章面转动时，只有光斑相对金属移动。所有工序都能按滚动位置精确复原。
const vertex = /* glsl */ `
varying vec3 vP, vN, vEye;
void main() {
  vP=position;
  vN=normalize(normalMatrix*normal);
  vec4 local=vec4(position,1.);
  #ifdef USE_INSTANCING
    local=instanceMatrix*local;
    vP=local.xyz;
  #endif
  vec4 eye=modelViewMatrix*local;
  vEye=eye.xyz;
  gl_Position=projectionMatrix*eye;
}
`;
const fragment = /* glsl */ `
varying vec3 vP, vN, vEye;
uniform vec3 uBase;
uniform float uFinish, uFill, uCut, uLight, uRole, uIntro, uStrike;
uniform sampler2D uInk;
const float PI=3.14159265;

float strip(float x,float centre,float width){
  float t=(x-centre)/width;
  return exp(-t*t);
}
float grain(vec2 p){
  vec3 b=fract(p.xyx*vec3(.1031,.1030,.0973));
  b+=dot(b,b.yzx+33.33);
  return fract((b.x+b.y)*b.z);
}
float groove(float x) {
  return cos(x)*clamp(1.-.22*fwidth(x),0.,1.);
}
float etch(vec2 p) {
  return texture2D(uInk,p*.5+.5).r;
}
// 一道斜光依次通过四段铭文；每行反射和切口跟随字形。
float nib(vec2 p){
  float t=p.y>.31 ? .0 : p.y>.005 ? .23 : p.y>-.235 ? .51 : .74;
  float d=p.y>.31 ? .23 : p.y>.005 ? .28 : p.y>-.235 ? .23 : .26;
  float w=p.y>.31 ? .40 : p.y>.005 ? .66 : p.y>-.235 ? .51 : .53;
  return ((uCut-t)/d*2.-1.)*w - p.x;
}
// 打光既有大面积的天空反射，也有摄影棚灯带在抛光倒角处留下的窄高光。
float studio(vec3 R,vec2 p,float rough){
  float k=.85*R.x+.52*R.y+p.x*.46+p.y*.15+uLight*.27;
  float bands=.09+.64*strip(k,-.54,.25+rough)+1.26*strip(k,.33,.23+rough);
  bands+=1.14*strip(k,-1.18,.2)+.47*strip(k,1.15,.27);
  bands+=.84*strip(k,-.21,.026+rough*.3)+.52*strip(k,.74,.045+rough*.3);
  bands+=2.8*strip(R.y-R.x*.42,.88,.16)+2.4*strip(R.y+R.x*.28,-.71,.125);
  return bands;
}
void main(){
  vec2 p=vP.xy;
  float r=length(p);
  float a=atan(p.y,p.x);
  vec3 N=normalize(vN);
  vec3 L=normalize(vec3(-.45,.58,.79));
  vec3 R=reflect(normalize(vEye),N);
  float top=max(0.,dot(L,N));
  float rim=pow(clamp(1.-N.z,0.,1.),3.);
  float g=grain(floor(p*1640.))-.5;
  float turned=groove(1530.*r+.8*sin(7.*a))*0.042+groove(584.*r)*.024;
  float rose=groove(300.*r+3.7*cos(48.*a))*groove(300.*r-3.7*cos(48.*a));
  float wheel=groove(a*120.+r*20.);
  float flare=strip(p.x+.44*p.y,uLight, .083);
  float spec=studio(R,p,.0);
  float burnish=.67+.19*cos(2.*a-1.45+R.x*1.2)+.15*cos(4.*a-3.+R.y*1.8);
  vec3 gilt=vec3(1.,.565,.165);
  vec3 bright=vec3(1.,.958,.763);
  float fine=1.+g*.08+turned;
  float s=pow(max(.01,spec*.708+.212*top+.38*flare+rim*.28),1.38);
  vec3 gold=mix(gilt,bright,smoothstep(1.17,2.85,s))*s*fine;
  gold+=vec3(.037,.015,.008);
  vec3 metal=gold;
  if(uFinish>1.5)metal=gold*mix(vec3(1.),uBase/gilt,.9);
  vec3 face=uBase*(.55+.58*top+g*.065)+vec3(.046)*pow(max(0.,R.y),3.);
  if(uRole==1. || uRole==2.){
    // 珐琅下面压有两组互相交织的扭索纹，中央是放射式机刻。
    float rel=uRole==1. ? (r-.56)*3.125 : r/.56;
    float shade=smoothstep(0.,.078,rel)*smoothstep(0.,.08,1.-rel);
    vec3 blue=uRole==1. ? vec3(.007,.019,.066) : vec3(.009,.056,.225);
    if(uIntro<.5) blue*=vec3(1.2,1.36,1.47);
    float depth=uRole==1. ? .93+turned+rose*.13 : .95+wheel*.17+rose*.22+.16*groove(70.*r-1.2*cos(a*36.));
    blue*=depth*(.65+1.46*burnish+R.y*.48)*(.50+.5*shade);
    blue+=vec3(.075,.11,.18)*strip(p.y-.27*p.x,.44+R.y*.42,.16)*(.52+.4*R.y);
    blue+=vec3(.095,.16,.29)*(.4*flare+rim)+.003*g;
    face=blue;
    metal=gilt*(.19+.62*burnish+.154*spec+.021*rose+turned+g*.057);
    metal+=bright*.2*flare;
  }
  // 高光从冲印中心向外扩散。
  float shock=strip(r,1.6*uStrike-.23,.043)*smoothstep(0.,.2,uStrike)*(1.-smoothstep(.79,1.,uStrike));
  vec3 c=uFinish>.5?metal:face;
  if(uRole==1.||uRole==2.||uRole==3.){
    float f=1.38-2.76*uFill - .52*p.x - p.y*(-.84)
        +.019*sin(19.*p.x+7.*p.y+8.*uFill)+.008*cos(34.*a+18.*uFill)+.026*sin(12.*r-21.*uFill);
    float h=1.-smoothstep(-.016,.016,f);
    c=mix(metal,face,h);
    c+=vec3(1.,.41,.085)*strip(f,.0,.045)*.92+vec3(1.8,.81,.24)*strip(f,.0,.009);
    c+=bright*.78*shock;
  }
  if(uRole==4.){
    // 各向异性拉丝、玑镂边饰与凹刻。背面视角需要水平镜像。
    vec2 q=vec2(-p.x,p.y);
    float pin=strip(r,.784,.003)+strip(r,.853,.003)+strip(r,.757,.0018);
    float band=smoothstep(.785,.79,r)*(1.-smoothstep(.847,.853,r));
    float edge=band*(.32+.24*groove(136.*a+sin(r*69.)*3.));
    float brush=.65+.42*cos(a*2.+1.3+R.x*2.+uLight*.52)+.12*cos(a*4.+3.2+R.x);
    vec3 plate=gilt*(.36+brush*.61+turned*1.8+g*.086+.08*spec)+bright*(.22*flare+.095*brush);
    c=plate*(1.-edge-.47*pin);
    float cut=nib(q);
    float mask=etch(q);
    float reveal=smoothstep(-.004,.002,cut);
    float relief=(etch(q+vec2(.003,-.004))-etch(q-vec2(.003,-.004)));
    c*=1.-.84*mask*reveal;
    c+=vec3(.52,.4,.23)*relief*reveal;
    c+=vec3(3.4,1.4,.46)*strip(cut,.0,.028)*mask;
    c+=vec3(.38,.094,.025)*strip(cut,.0,.09)*mask;
  }
  if(uRole==5.){
    // 浮雕字母顶面以哑金为主，斜边保留镜面高光。
    c=mix(c,gilt*(1.05+.3*burnish)+.23*bright*flare,smoothstep(.83,1.,N.z)*.74);
  }
  // 沟槽在内圈形成柔和接触阴影。
  if(uRole==1.) c*=1.-uStrike*(.3-.3*smoothstep(.56,.588,r));
  if(uRole==2.&&uIntro<.5){
    vec2 d=abs(p-vec2(.019,-.046))-vec2(.27,.179);
    c*=.5+.5*smoothstep(-.01,.073,length(max(d,0.)));
  }

  c+=.14*rim*bright;
  c=max(c,vec3(.001));
  // 在高光区压缩，保留较暗的香槟金。
  c=min(c,vec3(.78))+.22*(1.-exp(-max(c-.78,0.)*3.));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}
`;

// 刻刀实际沿走过的像素发亮；透明处没有横贯整个盘面的扫描条。
export function alloy(mesh, role, clock) {
  const m = mesh.material,
    preset = m.userData.preset;
  const metal = ['polished-metal', 'brushed-metal', 'anodized', 'holographic'].includes(preset);
  const gold = m.userData.colorKey === 'gold';
  const base = new Vector3(m.color.r, m.color.g, m.color.b);
  if (m.userData.colorKey === 'primary') base.set(1, 0.235, 0.079);
  return new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      ...clock,
      uRole: { value: role },
      uBase: { value: base },
      uFinish: { value: metal ? (gold ? 1 : 2) : 0 },
    },
  });
}
