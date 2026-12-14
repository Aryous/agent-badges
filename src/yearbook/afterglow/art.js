// 《潮汐》木刻底版。景物与数据分层，天体外的一圈日刻来自当年的日记录。
export const tau=Math.PI*2;
export const mix=(a,b,f)=>a+(b-a)*f;
export const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
export const rad=(d)=>d*Math.PI/180;
export const paper='#f1e5c9', foil='#ffda92', jade='#80ded1', copper='#a13e23', blue='#0c6270';
export function random(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export function line(c,x,y,u,v,color,width=1) {
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
export function dot(c,x,y,r,color) {
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
export function arc(c,x,y,r,col,width=1,a=0,b=tau){
  c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.arc(x,y,r,a,b);c.stroke();
}
export function pen(c,x,y,t,a,b,col,width=1){
  const co=Math.cos(t),si=Math.sin(t);
  line(c,x+co*a,y+si*a,x+co*b,y+si*b,col,width);
}
