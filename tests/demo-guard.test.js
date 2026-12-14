import { describe, expect, it } from 'vitest';
import { injectedGlobals, personalDataIn } from '../scripts/demo-guard.mjs';
import { yearbookHtml } from '../src/cli/commands/year.js';

describe('公开站点的数据边界', () => {
  const template = '<head><meta charset="utf-8"></head><script>const book = window.__TRACES__?.book</script>';

  it('年册必须是无注入的模板，连 CLI 生成的示例也不当作站点入口', () => {
    expect(personalDataIn(template)).toBeNull();
    for (const payload of [{ book: { year: 2025 }, lang: 'en' }, { sample: true, lang: 'zh' }]) {
      expect(personalDataIn(yearbookHtml(template, payload))).toMatch(/年册数据/);
    }
  });

  it('拦截徽章墙、身份、个人主页和年册的赋值，允许模板判断变量是否存在', () => {
    for (const key of ['__AGENT_BADGES_DATA__', '__AGENT_BADGES_IDENTITY__', '__AGENT_BADGES_PUBLIC__', '__TRACES__', '__TRACES_SESSION__']) {
      expect(injectedGlobals).toContain(key);
      expect(personalDataIn(`window.${key}={}`)).not.toBeNull();
      expect(personalDataIn(`globalThis["${key}"] = null`)).not.toBeNull();
      expect(personalDataIn(`window.${key} === undefined || window['${key}'] == null`)).toBeNull();
    }
  });
});
