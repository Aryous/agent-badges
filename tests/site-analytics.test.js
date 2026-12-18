import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { withSiteAnalytics } from '../scripts/site-analytics.mjs';

const template = '<html><body><main></main></body></html>';
const html = withSiteAnalytics(template);
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const home = 'https://aryous.github.io/agent-badges/';

// 执行构建时插入的原始脚本，用内存节点代替浏览器网络请求。
function load(url) {
  const scripts = [];
  const document = {
    querySelector: selector => selector === 'script[data-cf-beacon]' && scripts.find(s => s.dataset.cfBeacon),
    createElement: tag => ({ tag, dataset: {} }),
    head: { append: el => scripts.push(el) },
  };
  const location = new URL(url);
  runInNewContext(script, { location, document });
  runInNewContext(script, { location, document });
  return scripts;
}

describe('官网访问统计', () => {
  it.each(['', 'index.html', 'demo/', 'demo/index.html', 'year.html'])('正式入口 %s 只加载一次，站内切换不计新浏览', path => {
    const scripts = load(home + path + '?lang=zh&theme=light#first-session');
    expect(scripts).toHaveLength(1);
    expect(scripts[0]).toMatchObject({
      tag: 'script', type: 'module', src: 'https://static.cloudflareinsights.com/beacon.min.js',
    });
    expect(JSON.parse(scripts[0].dataset.cfBeacon)).toEqual({ token: expect.stringMatching(/^[0-9a-f]{32}$/), spa: false });
  });

  it.each([
    home + 'guide.html', home + 'other', 'https://aryous.github.io/Aryous/',
    'https://aryous.github.io/agent-badges-copy/demo/', 'https://aryous.github.io.example.org/agent-badges/',
    'http://aryous.github.io/agent-badges/', 'https://aryous.github.io:8443/agent-badges/',
    'http://127.0.0.1:5199/agent-badges/', 'https://localhost/agent-badges/demo/',
    'file:///agent-badges/year.html', 'blob:https://aryous.github.io/agent-badges/year.html',
  ])('在 %s 不发起统计请求', url => {
    expect(load(url)).toEqual([]);
  });

  it('离线模板已混入统计或缺少插入位置时中止构建', () => {
    expect(() => withSiteAnalytics(html)).toThrow('已含访问统计');
    expect(() => withSiteAnalytics('<body><script src="https://static.cloudflareinsights.com/beacon.min.js"></script></body>')).toThrow('已含访问统计');
    expect(() => withSiteAnalytics('<body>')).toThrow('缺少');
  });
});
