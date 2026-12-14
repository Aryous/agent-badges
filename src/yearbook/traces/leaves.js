// 同一条阅读顺序驱动滚动、翻页和书签。窄屏只显示合印成品，分工具的整年图各占一页。
export const CAPACITY=49;
export const singlePage=(width,height)=>width/height<.92;

// 最后的铸币固定使用印版 7，未收获徽章时跟在明信片后，书上不跳号。
export function folioNumber(page,count){
  return String(!count&&page===7?6:page).padStart(2,'0');
}

export function readingOrder(phone,count){
  const pages=[];
  function add(page,fields={}){
    pages.push({page,side:0,fold:0,card:0,lid:0,tray:0,...fields});
  }
  function spread(page){
    add(page);
    if(phone)add(page,{side:1});
  }
  add(0);
  spread(1);
  spread(2);
  add(2,{side:+phone,fold:1});
  add(3,{side:+phone});
  spread(4);
  spread(5);
  add(5,{side:+phone,card:1});
  if(count)add(6);
  for(let tray=0;tray<Math.ceil(count/CAPACITY);tray++)add(6,{tray,lid:1});
  spread(7);
  return pages;
}

// 每盘近似等量，避免满盘之后只剩一枚。横竖屏切换不改变分盘与解锁顺序。
export function trayRange(count,tray){
  const n=Math.max(1,Math.ceil(count/CAPACITY));
  return [Math.round(count*tray/n),Math.round(count*(tray+1)/n)];
}
export function locate(pages,state){
  const matches=s=>s.page===state.page&&s.tray===state.tray&&s.fold===state.fold&&s.lid===state.lid&&s.card===state.card;
  const side=pages.findIndex(s=>matches(s)&&s.side===state.side);
  return side>=0?side:pages.findIndex(matches);
}
