// 公开的网页统计标识，来自 Cloudflare 提供的嵌入代码。只在站点构建时使用。
const beacon = `<script>
(() => {
  if (location.origin !== 'https://aryous.github.io') return;
  const pages = ['/agent-badges/', '/agent-badges/index.html', '/agent-badges/demo/', '/agent-badges/demo/index.html', '/agent-badges/year.html'];
  if (!pages.includes(location.pathname) || document.querySelector('script[data-cf-beacon]')) return;
  const script = document.createElement('script');
  script.type = 'module';
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  script.dataset.cfBeacon = '{"token":"d46af0a48acc43858ec389c446c4ccac","spa":false}';
  document.head.append(script);
})();
</script>`;

export function withSiteAnalytics(html) {
  const end = html.lastIndexOf('</body>');
  if (end < 0) throw new Error('官网页面缺少 </body>');
  if (hasSiteAnalytics(html)) throw new Error('官网模板已含访问统计');
  return html.slice(0, end) + beacon + '\n' + html.slice(end);
}

export function hasSiteAnalytics(html) {
  return /cloudflareinsights\.com|data-cf-beacon/i.test(html);
}
