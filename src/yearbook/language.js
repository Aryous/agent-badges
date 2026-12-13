// 地址栏只控制语言，不能把私人版本切换成示例或反向读取私人内容。
const lang = new URLSearchParams(location.search).get('lang') || window.__TRACES__?.lang;
export const en = lang === 'en';
export const t = (zh, english) => en ? english : zh;
