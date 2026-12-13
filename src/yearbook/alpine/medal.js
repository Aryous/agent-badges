import { createCoin, drawFace } from '../traces/mint.js';

// 不支持 WebGL 的浏览器沿用同一份正反面画版，保留侧立时的厚度和边缘反光。
export function medal(canvas,book,enamel){
  if(canvas.getContext('webgl2',{alpha:true,antialias:true}))return createCoin(canvas,book,enamel);
  canvas.width=canvas.height=1086;
  const c=canvas.getContext('2d');
  const plates=[false,true].map(back=>{
    const plate=document.createElement('canvas');
    plate.width=plate.height=1200;
    const ctx=plate.getContext('2d');
    ctx.scale(1200,1200);
    drawFace(ctx,book,back,enamel);
    return plate;
  });
  const gold=c.createLinearGradient(0,31,0,1055);
  ['#df9f48','#fff1a8','#ba7a31','#fad688','#814b1a'].forEach((v,i)=>gold.addColorStop(i/4,v));
  function render(angle){
    c.clearRect(0,0,1086,1086);
    const cos=Math.cos(angle),w=Math.abs(cos)*1024,z=Math.sin(angle)*60;
    c.fillStyle=gold;
    c.beginPath();c.roundRect(543-(w+Math.abs(z))/2,31,w+Math.abs(z),1024,w/2);c.fill();
    c.drawImage(plates[cos<0?1:0],543-w*.5+z*Math.sign(cos)*.5,31,w,1024);
  }
  return {render};
}
