import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from 'node:http';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { serve } from '../src/cli/server.js';
import { withYearPreview } from '../src/cli/year-preview.js';
import { buildYearbook } from '../src/data/yearbook.js';
import { personalDataIn } from '../scripts/demo-guard.mjs';

vi.mock('../src/cli/paths.js', async original => ({
  ...await original(),
  get YEAR(){ return join(folder,'year.html'); },
  get APP(){ return join(folder,'index.html'); },
}));

const template = '<html><head></head></html>';
const asOf = '2025-05-12';
const ledgers = {
  'claude-code': {days:{'2025-05-11':{humanTurns:21}}},
  codex: {days:{'2025-05-10':{turns:3,tokens:5,prompt:'PRIVATE'},'2025-05-13':{turns:8}}},
};
const input = {lang:'zh', year:2025, brands:['codex']};
let folder, server, port, nonce;

function send(data=input, headers={}, method='POST', path='/traces/preview'){
  return new Promise((resolve,reject)=>{
    const req=request({ hostname:'127.0.0.1', port, path, method,
      headers:{'content-type':'application/json',origin:'http://127.0.0.1:'+port,'x-traces-session':nonce??'',...headers},
    }, res=>{
      let html='';
      res.setEncoding('utf8');
      res.on('data',chunk=>html+=chunk);
      res.on('end',()=>resolve({status:res.statusCode,html,headers:res.headers}));
    });
    req.on('error',reject);
    req.end(method==='POST'?(typeof data==='string'?data:JSON.stringify(data)):undefined);
  });
}

beforeEach(async()=>{
  folder=mkdtempSync(join(tmpdir(),'traces-preview-'));
  for(const file of ['year.html','index.html'])writeFileSync(join(folder,file),template);
  const wall=withYearPreview(template,{ledgers,asOf});
  ({server,port}=await serve(wall.html,0,{handle:wall.handle}));
  const page=await send(input,{},'GET','/');
  nonce=page.html.match(/__TRACES_SESSION__ = "([^"]+)"/)[1];
});
afterEach(async()=>{
  await new Promise(resolve=>server.close(resolve));
  rmSync(folder,{recursive:true,force:true});
});

describe('仅本机临时年册',()=>{
  it('按本次快照、同一截止日和工具范围生成，与命令行同源，无个人标识与磁盘写入',async()=>{
    const {status,html,headers}=await send();
    expect(status).toBe(200);
    expect(headers['cache-control']).toBe('no-store');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(JSON.parse(html.match(/window\.__TRACES__ = (.*?);<\/script>/)[1])).toEqual({
      lang:'zh',book:buildYearbook({codex:ledgers.codex},2025,asOf),
    });
    for(const value of ['PRIVATE',nonce,'2025-05-13','claude-code'])expect(html).not.toContain(value);
    expect(readdirSync(folder).sort()).toEqual(['index.html','year.html']);
    const sample=await send(input,{},'GET','/?lang=en&source=mock');
    expect(personalDataIn(sample.html)).toBeNull();
    expect(sample.html).toBe(template);
  });
  it('错误的主机、来源和预览凭证都无法取得内容，拒绝跨会话复用',async()=>{
    const other=withYearPreview(template,{ledgers,asOf}).html.match(/__TRACES_SESSION__ = "([^"]+)"/)[1];
    for(const headers of [{host:'example.invalid'},{origin:'null'},{origin:'http://localhost:'+port},
      {'x-traces-session':''},{'x-traces-session':other}]){
      expect(await send(input,headers)).toMatchObject({status:403,html:''});
    }
    expect((await send(input,{host:'example.invalid'},'GET','/')).status).toBe(403);
    expect((await send(input,{},'GET')).status).toBe(405);
    expect((await send(input,{'content-type':'text/plain'})).status).toBe(415);
  });
  it('只接受小型固定字段请求，空年不生成示例或接受用户选择的路径',async()=>{
    for(const body of ['{',null,{...input,lang:'fr'},{...input,year:'2025'},{...input,out:'./a.html'},
      {...input,brands:['codex','codex']},{...input,brands:['__proto__']},{...input,brands:[]}]){
      expect((await send(body)).status).toBe(400);
    }
    expect((await send('a'.repeat(1025))).status).toBe(413);
    expect((await send({...input,year:2024})).status).toBe(404);
  });
});
