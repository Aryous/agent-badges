// 墙页退出时浏览器会收回它创建的对象网址。仅在临时预览中随页携带原件，
// 使切换语言和另存不依赖墙或本机服务。下载只用原件，不包含运行中的 DOM。
export function previewURL(html) {
  const original = JSON.stringify(html).replace(/</g, '\\u003c');
  const wrapped = html.replace(/<meta charset=[^>]+>/i, tag => tag + '<script type="application/json" id="traces-file">' + original + '</script>');
  return URL.createObjectURL(new Blob([wrapped], {type:'text/html;charset=utf-8'}));
}
