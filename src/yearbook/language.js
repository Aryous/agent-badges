import { previewURL } from '../viewer/traces-preview.js';

const file = location.protocol === 'blob:' && document.getElementById('traces-file');
const source = file ? JSON.parse(file.textContent) : null;
if(file)file.remove();
const lang = new URLSearchParams(location.search).get('lang') || window.__TRACES__?.lang;
export const en = lang === 'en';
export const t = (zh, english) => en ? english : zh;

export function previewFile(){
  return source && URL.createObjectURL(new Blob([source], {type:'text/html;charset=utf-8'}));
}

export function switchLanguage(){
  const language=t('en','zh');
  if (source) {
    // 只改注入块中的语言。同一份快照与该语言的 CLI 成品逐字节相同。
    const updated=source.replace(/,"lang":"(?:zh|en)"};<\/script>/,
      ()=>',"lang":'+JSON.stringify(language)+'};</script>');
    location.replace(previewURL(updated));
  } else {
    const u=new URL(location.href);
    u.searchParams.set('lang',language);
    location.href=u.href;
  }
}
