// 使用独立的临时双工具记录，体验真实的墙页启动、跨年切换、工具筛选、保存和离线重开。
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchYearBrowser, readerTimeout, yearBin as bin } from './year-browser.mjs';
import { personalDataIn } from './demo-guard.mjs';

const root = mkdtempSync(join(tmpdir(), 'traces-wall-'));
const env = { ...process.env, CLAUDE_CONFIG_DIR: join(root,'cc'), CODEX_HOME: join(root,'cx'), AGENT_BADGES_HOME: join(root,'local') };
const cc = join(env.CLAUDE_CONFIG_DIR,'projects','test');
const cx = join(env.CODEX_HOME,'sessions');
const secret = 'SYNTHETIC-PRIVATE-1234';
const errors = [];
const snapshot = () => readdirSync(env.AGENT_BADGES_HOME, {recursive:true, withFileTypes:true})
  .filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name)).sort().map(name=>[name,readFileSync(name)]);
let browser, child;
async function selectCodex2023(page) {
  // 普通墙先挂日历，再填充展台。等布局稳定，将按钮移出吸顶栏范围后再点击。
  await page.waitForFunction(() => window.__badgeApp?.ready || !document.querySelector('[data-wall-empty]').hidden);
  await page.evaluate(() => document.fonts.ready.then(() =>
    document.querySelector('.heat-head').scrollIntoView({ block: 'center', behavior: 'instant' })));
  const previous = page.locator('.heat-step[data-d="-1"]');
  await previous.click();
  await page.locator('.heat-years[data-year="2023"] [data-d="-1"][aria-disabled="true"]').waitFor();
  assert.equal(await page.locator('.heat-year').textContent(), '2023');
  const claude = page.locator('[data-legend] [data-id="claude-code"]');
  await claude.click();
  assert.equal(await claude.getAttribute('aria-pressed'), 'false');
  assert.match(await page.getAttribute('.heat-traces', 'aria-label'), /2023/);
}

try {
  mkdirSync(cc,{recursive:true});
  mkdirSync(cx,{recursive:true});
  const jsonl = rows => rows.map(row=>JSON.stringify(row)).join('\n')+'\n';
  const timestamps = ['2023-03-10T03:00:00Z','2024-04-12T09:10:11Z'];
  writeFileSync(join(cc,'test.jsonl'),jsonl(timestamps.map(timestamp=>({
    type:'user', timestamp, sessionId:'user', message:{content:secret},
  }))));
  const log = join(cx,'rollout-test.jsonl');
  writeFileSync(log,jsonl([{type:'session_meta',timestamp:timestamps[0],payload:{source:'cli'}},
    ...timestamps.map(timestamp=>({type:'event_msg', timestamp, payload:{type:'task_started'}}))]));
  child = spawn(process.execPath,[bin,'open','--port','0','--lang','zh','--no-open'],{env,stdio:['ignore','pipe','pipe']});
  const url = await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('徽章墙启动超时')),30000);
    child.once('error',reject);
    child.once('exit',code=>{ clearTimeout(timer); reject(new Error('徽章墙提前退出 '+code)); });
    child.stderr.on('data', data=>process.stderr.write(data));
    let out='';
    child.stdout.on('data',data=>{
      out+=data;
      const address=out.match(/http:\/\/127\.0\.0\.1:\d+\/\?lang=zh/);
      if(address){ clearTimeout(timer); resolve(address[0]); }
    });
  });
  const before = snapshot();
  const target=join(root,'CLI 原件.html');
  execFileSync(process.execPath,[bin,'year','2023','--brand','codex','--lang','en','--from-ledger','--out',target,'--no-open'],{env});
  const expected=readFileSync(target,'utf8');
  // 墙页启动后改变源文件，预览必须继续呈现墙上的原有记录。
  writeFileSync(log,'');
  browser=await launchYearBrowser();
  const context=await browser.newContext({reducedMotion:'reduce',viewport:{width:1366,height:850}});
  context.setDefaultTimeout(readerTimeout);
  const origin=new URL(url).origin;
  await context.route('**/*',route=>{
    const href=route.request().url();
    if(href.startsWith(origin+'/')||/^(file|blob|data):/.test(href))return route.continue();
    errors.push('非本机请求 '+href);
    return route.abort();
  });
  context.on('weberror',issue=>errors.push(issue.error().message));
  // 仅屏蔽此页的三维上下文。正常墙页和后面打开的年册仍按浏览器实际能力渲染。
  const flat=await context.newPage();
  await flat.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return /webgl/.test(type)?null:get.call(this,type,...args);
    };
  });
  await flat.goto(url);
  await flat.waitForSelector('.heat-traces');
  assert(await flat.isHidden('.wall-bar') && await flat.isVisible('[data-wall-empty]'));
  await selectCodex2023(flat);
  const [preview]=await Promise.all([flat.waitForEvent('popup'),flat.click('.heat-traces')]);
  await preview.waitForSelector('body[data-ready="true"]');
  assert.deepEqual(await preview.evaluate(()=>Object.keys(window.__TRACES__.book.tools)),['codex']);
  await preview.close();
  await flat.close();
  console.log('PASS 无 WebGL 的本机墙仍可换年并预览年册');
  const page=await context.newPage();
  await page.goto(url);
  await page.waitForSelector('.heat-traces');
  console.log('PASS 墙页装载');
  assert.equal(await page.locator('.heat-year').textContent(),'2024');
  assert.equal(personalDataIn(await (await fetch(origin+'/?source=mock')).text()),null);
  await selectCodex2023(page);
  for(const width of [1366,375,320]){
    await page.setViewportSize({width,height:850});
    assert(await page.evaluate(()=>{
      const [title,link,years]=['.heat-title','.heat-traces','.heat-years'].map(s=>document.querySelector(s).getBoundingClientRect());
      return title.right<=link.left&&link.right<=years.left&&years.right<=innerWidth&&link.height>0;
    }), '年份、年册入口与热力图标题重叠 '+width);
  }
  const [book]=await Promise.all([page.waitForEvent('popup'),page.click('.heat-traces')]);
  await book.waitForSelector('body[data-ready="true"]');
  assert.match(book.url(),/^blob:/);
  assert.equal(await book.title(),'留痕 · 2023 — Agent Badges');
  assert.deepEqual(await book.evaluate(()=>Object.keys(window.__TRACES__.book.tools)),['codex']);
  assert.deepEqual(snapshot(),before);
  const exit=once(child,'exit');
  child.kill();
  await exit;
  await context.setOffline(true);
  await page.close();
  console.log('PASS 关闭徽章墙与服务，继续离线操作');
  await book.click('#language');
  await book.waitForSelector('html[lang="en"] body[data-ready="true"]');
  await book.click('#mark');
  assert(await book.locator('#saveBook').isVisible(),'预览未能保留可保存的年册');
  const [download]=await Promise.all([book.waitForEvent('download'),book.click('#saveBook')]);
  assert.equal(download.suggestedFilename(),'traces-2023.html');
  const file=join(root,'保存 2023.html');
  await download.saveAs(file);
  const html=readFileSync(file,'utf8');
  assert(!html.includes(secret)&&!html.includes(root)&&!html.includes('__TRACES_SESSION__'));
  assert(html===expected,'保存文件和 CLI 同一快照输出不同');
  await book.close();
  const reopened=await context.newPage();
  await reopened.goto(pathToFileURL(file).href);
  await reopened.waitForSelector('html[lang="en"] body[data-ready="true"]');
  assert.equal(await reopened.locator('#saveBook').count(),0);
  assert.equal(await reopened.title(),'Traces · 2023 — Agent Badges');
  await reopened.click('#skip');
  await reopened.waitForSelector('#open');
  assert.deepEqual(errors,[]);
  console.log('PASS 本机热力图切年和筛选、同一快照、关闭服务和墙页、离线切换语言、保存、与 CLI 逐字节核对、离线重开');
} finally {
  if(errors.length)console.error(errors);
  if(child && child.exitCode===null&&!child.killed)child.kill();
  await browser?.close();
  rmSync(root,{recursive:true,force:true});
}
