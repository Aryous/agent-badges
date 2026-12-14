// 公开站点直接使用无注入的构建产物。连 CLI 的显式示例文件也不能替代空白模板。
const fields = {
  __AGENT_BADGES_DATA__: '本机数据',
  __AGENT_BADGES_IDENTITY__: '头像或用户名',
  __AGENT_BADGES_PUBLIC__: '个人主页信息',
  __TRACES__: '年册数据',
  __TRACES_SESSION__: '本机年册预览凭证',
};
export const injectedGlobals = Object.keys(fields);

export function personalDataIn(html) {
  // 模板中会读这些变量；仅拦截赋值，兼容压缩和括号写法。
  for (const [, key] of html.matchAll(/\b(__\w+__)\b(?:["'`]\s*\])?\s*=(?!=|>)/g)) {
    if (Object.hasOwn(fields, key)) return '演示页里混进了' + fields[key];
  }
  return null;
}
