// 一块胡桃木板与窗外的树影。木纹只绘一次，叶片分层投影，呼吸由合成器驱动。
function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function sheet(w, h) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  return el;
}

function* walnut() {
  const w=matchMedia('(max-width: 700px)').matches?1152:1920, h=w*2/3, wood=sheet(w,h);
  const knots=[1080,380,1460,815];
  const ctx = wood.getContext('2d',{alpha:false}), img = ctx.createImageData(w,h);
  const rand = rng(2185);
  const field = Float32Array.from({length:65536},()=>rand()-.5);
  function noise(x,y){
    const i=Math.floor(x), j=Math.floor(y), k=i+j*521;
    const a=x-i, b=y-j, u=a*a*(3-2*a), v=b*b*(3-2*b);
    return (field[k&65535]*(1-u)+field[(k+1)&65535]*u)*(1-v)
      + (field[(k+521)&65535]*(1-u)+field[(k+522)&65535]*u)*v;
  }
  for(let j=0,index=0;j<h;j++){
    if(j&&j%16===0)yield;
    for(let i=0;i<w;i++,index+=4){
      const x=(i-.067*j)*(1920/w), y=(j+.067*i)*(1920/w);
      // 四条板的锯切角度稍有不同。沿纤维方向拉伸噪声，径向着色年轮，填入细长的导管。
      const board=Math.floor((y+39)/369);
      const offset=board*127;
      const knotX=(x-knots[board])*.0045, knotY=(y-board*369-170)*.023;
      const buckle=54*knotY/(1+knotX*knotX+knotY*knotY);
      const v=y+buckle+47*noise(.0014*x,.004*y)+8*noise(.0031*x,y*.016)
        +2.6*noise(.011*x,.07*y)+.5*noise(.061*x,.4*y);
      const depth=163+72*noise(x*.0016+offset,v*.0023);
      const r=v-(board*369+152)+51*noise(x*.00086,offset+5);
      const rings=Math.sqrt(r*r+depth*depth)*.099+.56*noise(x*.0029,v*.011);
      const spring=rings-Math.floor(rings);
      const stripe= Math.max(0,1-Math.abs(spring-.79)*4.9);
      const dark=43*noise(.001*x,v*.021)+18*noise(.007*x,v*.11)+13*noise(.024*x,v*.31)
        +15*noise(.071*x,v*.73)+10*noise(x*.29,v*.97);
      const pore=Math.max(0,noise(.059*x,v*.84)-.2);
      const gloss=noise(.004*x,.005*y)*6+(1-j/h)*17+33/(1+8*(i/w-.16)**2+12*(j/h-.07)**2);
      const dash=(rand()+rand()-1)*15;
      const seam=Math.max(0,1-1.1*Math.abs(y+39-board*369));
      const tone=dark+dash-stripe*(26+40*noise(x*.001,rings*1.5))-152*pore-33*seam;
      img.data[index]=156+tone+gloss;
      img.data[index+1]=86+tone*.79+gloss;
      img.data[index+2]=41+tone*.54+gloss*.85;
      img.data[index+3]=255;
    }
  }
  ctx.putImageData(img,0,0);
  wood.style.objectFit='cover';
  return wood;
}

function shadows(n){
  // 每一层分别失焦，越靠近玻璃的枝叶轮廓越清楚。
  const c=sheet(900,600),ctx=c.getContext('2d');
  const rand=rng(126+809*n);
  function leaf(x,y,a,length){
    const wide=length*(.09+.25*rand());
    ctx.save();ctx.translate(x,y);ctx.rotate(a);
    ctx.beginPath();ctx.moveTo(0,0);
    ctx.bezierCurveTo(.39*length,wide*1.6,.71*length,wide*.86,length,0);
    ctx.bezierCurveTo(.72*length,-wide*.66,.25*length,-wide*1.6,0,0);
    ctx.fill();ctx.restore();
  }
  function twig(x,y,a,len,d){
    const X=x+Math.cos(a)*len, Y=y+Math.sin(a)*len;
    const w=1+d*d*len*.006;
    ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);
    ctx.quadraticCurveTo((x+X)/2+len*(rand()-.5)*.27,(y+Y)/2+len*(rand()-.5)*.27,X,Y);
    ctx.stroke();
    if(d===0){
      for(let k=0;k<5;k++){
        const p=k/5;
        leaf(x+p*(X-x),y+p*(Y-y),a+(k%2?1:-1)*(.55+rand()*.94),len*(.5+rand()));
      }
      leaf(X,Y,a+rand()-.5,len*1.4);return;
    }
    const dir=rand()<.5?1:-1;
    twig(X,Y,a+rand()-.5,len*(.63+rand()*.28),d-1);
    twig(X,Y,a+dir*(.47+rand()*.78),len*(.6+rand()*.24),d-1);
    if(rand()>.47)twig(X,Y,a-dir*(.44+rand()*.8),len*(.56+rand()*.19),d-1);
  }
  const canopy=[
    [[-30,360,-.58,129,3],[275,-30,1.19,108,3],[920,180,2.18,134,3],[170,630,-.6,114,3]],
    [[-25,75,.37,114,3],[730,-15,2.06,101,3],[955,540,3.49,128,3],[34,682,-1.32,97,3]],
    [[-10,192,.12,118,3],[891,345,-2.32,139,3],[465,629,-.74,104,3],[77,580,-.96,98,2],[23,282,.32,89,1],[831,361,-1.98,80,1],[77,47,.82,73,1]],
  ];
  ctx.lineCap='round';ctx.fillStyle=ctx.strokeStyle='#131420';
  for(const branch of canopy[n])twig(...branch);
  const result=sheet(c.width,c.height),out=result.getContext('2d');
  const blur='blur('+[14,6.9,3.8][n]+'px)';
  if ('filter' in out)out.filter=blur;
  else result.style.filter=blur;
  out.drawImage(c,0,0);
  result.style.cssText+=';inset:-9%;width:118%;height:118%';
  result.style.opacity=[.58,.49,.53][n];
  return result;
}

export function createDesk(wood, light) {
  // 树影与动效偏好一起就绪。昂贵的板材靠近手记才逐帧打磨，直达封面时补完剩余行。
  const rows=walnut();
  let grain,frame=0;
  function prepare(immediate=false){
    if(grain||frame&&!immediate)return;
    if(frame){cancelAnimationFrame(frame);frame=0}
    const until=performance.now()+5;
    do{
      const next=rows.next();
      if(next.done){grain=next.value;wood.prepend(grain);return}
    }while(immediate||performance.now()<until);
    frame=requestAnimationFrame(()=>{frame=0;prepare()});
  }
  const edge=document.createElement('div');
  edge.style.cssText='position:absolute;inset:0;pointer-events:none;background:radial-gradient(83% 85% at 39% 28%,#ffca742a 0,#42180008 57%,#190e1a94 92%),linear-gradient(117deg,#121422b0 8%,transparent 11%,transparent 22%,#17122b47 23.2%,#17122b47 25.2%,transparent 26.4%,transparent 75%,#21142368 77.5%)';
  wood.append(edge);
  const shade=document.createElement('div');
  const prev=light.style.pointerEvents;
  shade.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;mask-image:radial-gradient(ellipse 62% 84%,#0004 0%,#0006 56%,#000e 85%)';
  const layers=Array.from({length:3},(_,i)=>shadows(i));
  const sky=document.createElement('div');
  sky.style.cssText='position:absolute;inset:0;pointer-events:none';
  sky.append(...layers);shade.append(sky);
  function fit(){
    const {clientWidth:w,clientHeight:h}=shade;
    sky.style.transform=w>0&&w<h?'rotate(90deg) scale('+(h/w)+','+(w/h)+')':'';
  }
  light.style.pointerEvents='none';light.append(shade);
  const observer=new ResizeObserver(fit);observer.observe(shade);fit();
  const breeze=layers.map((layer,i)=>layer.animate([
    {transform:'translate(-1.8%,.6%) rotate(-1.5deg)'},
    {transform:'translate(0,1.3%) rotate(.3deg)'},
    {transform:'translate(-.3%,.7%) rotate(-.4deg)'},
    {transform:'translate(1.8%,-.7%) rotate(1deg)'},
    {transform:'translate(1.2%,-1%) rotate(.8deg)'},
  ].map(frame=>({...frame,easing:'ease-in-out'})),
    {iterations:Infinity,duration:19200-3950*i,direction:'alternate',delay:-8132*i}));
  return {prepare,dispose(){
    cancelAnimationFrame(frame);rows.return();
    for (const a of breeze)a.cancel();
    observer.disconnect();shade.remove();edge.remove();grain?.remove();light.style.pointerEvents=prev;
  }};
}
