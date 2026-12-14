import { Fog, Vector3 } from 'three';
import { badgeTitle } from '../../brands/shared/text.js';
import { disposeBadge, setEngravingSize } from '../../engine/badge.js';
import { addFinish } from '../../engine/finish.js';
import { mountBadge } from '../../viewer/mount-badge.js';
import { createStage } from '../../viewer/scene.js';

const language = () => document.documentElement.lang.startsWith('en') ? 'en' : 'zh';
const density = (w,h) => Math.min(Math.max(devicePixelRatio,1.4),2,Math.sqrt(3400000/(w*h)));

// 星轨的斜向柔光箱。光斑从轮廓边缘扫过，深刻的背面铭文压低反光。
function softbox(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec2 deck = vViewPosition.xy / vViewPosition.z;
    float edgeLight = dot(deck, vec2(.88, -.48));
    float sparkle = exp(-pow(abs(edgeLight - .17)*17., 2.));
    float falloff = smoothstep(-.17,.17,deck.y + deck.x*.54);
    outgoingLight *= mix(vec3(.61,.70,.90),vec3(1.12,1.04,.94),falloff);
    outgoingLight += vec3(.24,.19,.13) * sparkle * (metalnessFactor + .07);
    #if defined(USE_MAP) && defined(USE_ROUGHNESSMAP)
      outgoingLight *= mix(.18,1.,smoothstep(.22,.95,sampledDiffuseColor.r));
    #endif
    #include <opaque_fragment>
  `);
}

// 每个月章自己的日珠、背面珠饰可以共用轮廓。完整的文字、月桂和刻纹不变。
function medal(config) {
  const bead = item => item.kind === 'circle' && item.radius < .08 ?
    { ...item, share:true, segments:{ curve:item.radius < .02 ? 5 : 10, bevel:2 } } : item;
  return { ...config, relief:config.relief.map(bead), backRelief:config.backRelief.map(bead) };
}

// 坐标、直径均为画布左上角起算的 CSS 像素。size=0 可在入场前每次预热一个模型。
export function createEnamel(canvas) {
  if (!canvas.getContext('webgl2', { alpha:true, antialias:true })) return foil(canvas);
  const stage = createStage(canvas);
  const { scene, view, renderer, camera, sweep } = stage;
  scene.fog = new Fog(0x172b53,12.15,18.7);
  const [key,rim,fill] = scene.children.filter(o=>o.isDirectionalLight);
  key.position.set(-5,6,4.5);
  key.intensity = 1.83;
  fill.intensity = .37;
  rim.intensity = 2.3;
  const pool = new Map();
  const eye = new Vector3(), normal = new Vector3();
  let disposed = false, clear = true, lang = language(), budget = 2;

  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (disposed || !w || !h) return;
    const ratio = Math.min(budget,density(w,h));
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    stage.resize();
  }

  function mount(entry) {
    if (pool.has(entry)) return pool.get(entry);
    const config = entry.month ? medal(entry.config) : entry.config;
    const node = mountBadge(config,entry.brand,entry.progress,{stage,lang,engraving:0});
    node.front = [];
    node.back = [];
    node.engraving = 0;
    const lit = new Set();
    for (const part of node.badge.children) {
      if (!part.isMesh) continue;
      if (!lit.has(part.material)) {
        addFinish(part.material, 'orbit', softbox);
        lit.add(part.material);
      }
      if (part.name==='rim' || part.name==='reeding') continue;
      if (part.name==='back' || part.userData.side==='back') node.back.push(part);
      else node.front.push(part);
    }
    scene.add(node.holder);
    pool.set(entry,node);
    return node;
  }

  function drop(entry,node) {
    scene.remove(node.holder);
    disposeBadge(node.badge);
    pool.delete(entry);
  }

  function place(node,p) {
    const {x,y,size,ax=0,ay=0,roll=0,z=0} = p;
    const { holder,pivot,badge } = node;
    const distance = camera.position.z;
    const pixel = 2*view.halfH/view.height * (distance-z)/distance;
    holder.position.set((x-view.width/2)*pixel,(view.height/2-y)*pixel,z);
    holder.scale.setScalar(size*pixel*.5);
    holder.visible = true;
    pivot.rotation.set(ax,ay,roll,'YXZ');

    // 斜视时还要计入镜头到物件的方向。侧身留出浮雕高度，转过边缘后才藏起另一面。
    eye.subVectors(camera.position,holder.position).normalize();
    const facing = normal.set(0,0,1).applyQuaternion(pivot.quaternion).dot(eye);
    for (const mesh of node.front) mesh.visible = facing > -.45;
    for (const mesh of node.back) mesh.visible = facing < .45;
    if (node.engraving && facing > .58) {
      setEngravingSize(badge,0);
      node.engraving=0;
    } else if (!p.entry.month && facing < .28 && size>32) {
      const px = size > 290 ? 1024 : size > 110 ? 384 : 192;
      if (px > node.engraving && setEngravingSize(badge,px)) node.engraving = px;
    }
  }

  function draw(poses,t=0) {
    if (disposed || renderer.getContext().isContextLost()) return;
    if (lang!==language()) {
      for (const [entry,node] of pool) drop(entry,node);
      lang=language();
    }
    for (const node of pool.values()) node.holder.visible=false;
    let queued, seen=false;
    for (const p of poses) {
      if (!p.entry) continue;
      if (!(p.size > 0)) {
        if (!pool.has(p.entry)) queued ??= p.entry;
        continue;
      }
      const r=p.size*.63;
      if (p.x < -r || p.x > view.width+r || p.y < -r || p.y > view.height+r) continue;
      place(mount(p.entry),p);
      seen = true;
    }
    if (queued && !pool.has(queued)) {
      const node=mount(queued);
      node.holder.visible=false;
      renderer.compile(node.holder,camera,scene);
    }
    // 留出近景切换余量，始终让位给本帧的可见对象。
    for (const [entry,node] of pool) {
      if (node.holder.visible) continue;
      if (pool.size>16 && entry!==queued) drop(entry,node);
      else if (node.engraving) {
        setEngravingSize(node.badge,0);
        node.engraving=0;
      }
    }
    if (seen) {
      const glint=poses.length===1?(poses[0].glint||0):0;
      sweep.intensity=2.5+glint*3;
      sweep.position.set(2*Math.cos(.38*t)-glint*3,1.3+.44*Math.sin(.61*t),4.7+glint);
      renderer.render(scene,camera);
    } else if (!clear) renderer.clear();
    clear=!seen;
  }

  function dispose() {
    if (disposed) return;
    disposed=true;
    for (const [entry,node] of pool) drop(entry,node);
    stage.dispose({lost:renderer.getContext().isContextLost()});
  }
  resize();
  return {resize,draw,dispose,three:true,reduce(){budget=1;resize()}};
}

// 无 WebGL 时，以双色烫金圆签保留同一位置、名称和日期。
export function foil(canvas) {
  const c=canvas.getContext('2d');
  let disposed=false;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (disposed || !w || !h) return;
    const d=density(w,h);
    canvas.width=w*d; canvas.height=h*d;
    c.setTransform(d,0,0,d,0,0);
  }
  function draw(poses) {
    if (disposed) return;
    c.clearRect(0,0,canvas.clientWidth,canvas.clientHeight);
    for (const {entry,x,y,roll=0,size,ay=0,ax=0} of [...poses].sort((a,b)=>a.z-b.z)) {
      if (!entry || !(size>0)) continue;
      const font = entry.brand.engraving.fontFamily;
      c.save();
      c.translate(x,y);
      c.rotate(roll);
      c.scale(size*.005*Math.max(.12,Math.abs(Math.cos(ay))),size*.005*Math.max(.12,Math.abs(Math.cos(ax))));
      const metal=c.createLinearGradient(-64,-90,72,80);
      ['#ffefb2','#af7639','#fbe0a3','#865523','#edc580'].forEach((col,i)=>metal.addColorStop(i*.25,col));
      for(const [r,color] of [[100,metal],[91,'#163456'],[85,metal],[83,'#102648']]){
        c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.fill();
      }
      // 无硬件渲染时也能把玩两面，背面的放射刻纹与手记的日刻呼应。
      if(Math.cos(ay)<0){
        c.save();
        for(let i=0;i<72;i++){
          c.rotate(Math.PI/36);
          c.fillStyle=metal;
          c.fillRect(-.8,58,1.6,i%6?10:19);
        }
        c.restore();
        c.textAlign='center';c.fillStyle=metal;c.font='italic 30px '+font;
        c.fillText('Traces',0,10,102);
        c.restore();continue;
      }
      const name=entry.month ? entry.config.title : badgeTitle(entry.config,language(),entry.progress.tier);
      const date=entry.month ? entry.activeDays+(entry.activeDays===1?' DAY':' DAYS') : entry.date;
      c.textAlign='center';c.fillStyle='#ffdfae';c.font='bold 24px '+font;
      c.fillText(name,0,0,146);c.font='17px '+font;c.fillText(date||'',0,32,130);
      c.restore();
    }
  }
  resize();
  return {resize,draw,dispose(){disposed=true;canvas.width=0}};
}
