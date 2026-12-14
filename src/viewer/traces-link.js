import { previewURL } from './traces-preview.js';
import { lang, t } from './i18n.js';

// 本机墙提供临时预览。网络示例、开发模式、导出墙和公开页没有凭证。
export function mountTraces(heatmap) {
  const nonce = window.__TRACES_SESSION__;
  if (!nonce || location.hostname !== '127.0.0.1' || location.protocol !== 'http:') return;
  const head = heatmap.plate.querySelector('.heat-head');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'heat-traces';
  button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 7C9 5 6 4 2 5v13c4-1 7 0 10 2 3-2 6-3 10-2V5c-4-1-7 0-10 2Zm0 0v13"/></svg>';
  button.append(t('year.open'));
  const status = document.createElement('span');
  status.className = 'heat-traces-error';
  status.setAttribute('role', 'status');
  head.querySelector('.heat-years').before(button);
  head.append(status);
  heatmap.onChange(({year, enabled}) => {
    button.hidden = !heatmap.series.some(({id,daily}) =>
      enabled.includes(id) && Object.keys(daily).some(date => date.startsWith(year + '-')));
    button.setAttribute('aria-label', t('year.open') + ' · ' + year);
    status.textContent = '';
  });
  button.onclick = async () => {
    // 点击时同步打开标签页，避免异步生成完成后被浏览器拦截。
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    status.textContent = '';
    button.disabled = true;
    try {
      const response = await fetch('/traces/preview', {
        method: 'POST', cache: 'no-store', redirect: 'error',
        headers: { 'Content-Type': 'application/json', 'X-Traces-Session': nonce },
        body: JSON.stringify({ year: heatmap.year, brands: heatmap.enabled, lang }),
      });
      if (!response.ok) {
        tab?.close();
        status.textContent = t(response.status === 404 ? 'year.empty' : 'year.error');
        return;
      }
      const url = previewURL(await response.text());
      if (!tab) {
        location.assign(url);
        return;
      }
      tab.location.replace(url);
      const timer = setInterval(() => {
        if (!tab.closed) return;
        clearInterval(timer);
        URL.revokeObjectURL(url);
      }, 1500);
    } catch {
      tab?.close();
      status.textContent = t('year.error');
    } finally {
      button.disabled = false;
    }
  };
}
