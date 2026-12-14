// 星光收束、过渡中的纪念币和纸面镶嵌都使用这组尺寸，屏幕以 CSS 像素计。
export const inlay = Object.freeze({ x:764, y:342, r:121 });

export function coverCoin({w,h,angle,scale,center}) {
  const u=(inlay.x-center)*scale, v=(inlay.y-340)*scale;
  return {
    x:w/2+u*Math.cos(angle)-v*Math.sin(angle),
    y:h*.49+u*Math.sin(angle)+v*Math.cos(angle),
    diameter:inlay.r*2*scale,
  };
}

// WebGL 画布不能改绑二维上下文。替换画布时保留投影、可访问名称与操作焦点。
export function replaceCanvas(canvas) {
  const flat=canvas.cloneNode(false);
  const focused=canvas===document.activeElement;
  for(const name of ['onclick','onkeydown','onpointerdown','onpointermove','onpointerup','onpointercancel','onlostpointercapture']){
    flat[name]=canvas[name];
  }
  canvas.replaceWith(flat);
  if(focused)flat.focus({preventScroll:true});
  return flat;
}
