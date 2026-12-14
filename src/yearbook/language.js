// 地址栏只控制语言。临时预览以片段传递选项，不修改对象网址的资源标识。
const blob = location.protocol === 'blob:';
const lang = new URLSearchParams(blob ? location.hash.slice(1) : location.search).get('lang') || window.__TRACES__?.lang;
export const en = lang === 'en';
export const t = (zh, english) => en ? english : zh;
export function switchLanguage(){
  if (blob) {
    location.hash='lang='+t('en','zh');
    location.reload();
  } else {
    const u=new URL(location.href);
    u.searchParams.set('lang',t('en','zh'));
    location.href=u.href;
  }
}
