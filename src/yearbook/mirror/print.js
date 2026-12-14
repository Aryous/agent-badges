// 版画只有像素和年份。特意不让输出函数拿到年册对象、日期序列或徽章。
import { t,previewFile } from '../language.js';
import { gleam, line, seeded } from '../voyage/dawn.js';

function frame(canvas, picture, year) {
  const w=canvas.width=picture.width+144;
  const h=canvas.height=picture.height+200;
  const c=canvas.getContext('2d');
  c.fillStyle='#f4eddc';
  c.fillRect(0,0,w,h);
  const rng=seeded(618);
  c.fillStyle='#82491d18';
  for(let j=0;j<90000;j++) c.fillRect(rng()*w,rng()*h,1,1);
  c.strokeStyle='#b99558';
  for(const d of [59,64]){
    c.lineWidth=d===59?1:2;
    c.strokeRect(d,d,w-2*d,h-56-2*d);
  }
  c.drawImage(picture,72,72);
  const y=h-61;
  c.textBaseline='middle';
  c.font='italic 56px Baskerville, Georgia, serif';
  c.fillStyle='#17344a';
  c.fillText('Traces',62,y);
  c.textAlign='right';
  c.font='44px Baskerville, Georgia, serif';
  c.fillText(year,w-61,y+1);
  for(const side of [-1,1]){
    line(c,w/2+side*46,y,w/2+side*202,y,'#b99558',1.5);
    gleam(c,w/2+side*28,y,5,'#98672a');
  }
  gleam(c,w/2,y,14,'#98672a');
}

export function mountPrint(picture,year) {
  const dialog=document.querySelector('#printDialog');
  const page=dialog.querySelector('canvas');
  const save=dialog.querySelector('#savePrint');
  const close=dialog.querySelector('#dismissPrint');
  const title=t('山河版画','Landscape print');
  dialog.setAttribute('aria-label',title);
  page.setAttribute('aria-label',title+' · '+year);
  save.setAttribute('aria-label',t('保存版画 PNG','Save print as PNG'));
  close.setAttribute('aria-label',t('关闭','Close'));
  let url,archive,disposed=false;
  if(location.protocol==='blob:'&&window.__TRACES__?.book){
    const book=document.createElement('button');
    book.id='saveBook';
    book.textContent=t('保存年册','Save book');
    archive=previewFile();
    if(archive)save.before(book);
    book.onclick=()=>{
      const link=document.createElement('a');
      link.download='traces-'+year+'.html';
      link.href=archive;
      link.click();
    };
  }
  for(const opener of document.querySelectorAll('#mark,#printBook')){
    opener.setAttribute('aria-label',title);
    opener.setAttribute('aria-haspopup','dialog');
    opener.onclick=()=>{
      // 预览和下载共用同一幅印面，第一次打开才装裱。
      if(!url){
        frame(page,typeof picture==='function'?picture():picture,year);
        save.disabled=true;
        page.toBlob(blob=>{
          if(disposed)return;
          if(blob)url=URL.createObjectURL(blob);
          else url=page.toDataURL();
          save.disabled=false;
        });
      }
      dialog.showModal();
    };
  }
  save.onclick=()=>{
    const link=document.createElement('a');
    link.href=url;
    link.download='Traces-'+year+'.png';
    link.click();
  };
  close.onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  return {dispose(){
    disposed=true;
    if(url)URL.revokeObjectURL(url);
    if(archive)URL.revokeObjectURL(archive);
    page.width=page.height=0;
  }};
}
