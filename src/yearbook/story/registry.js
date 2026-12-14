import { light, branch, tideWork } from '../mirror/ink.js';
import { week } from '../mirror/week.js';
import { bridges } from '../mirror/bridges.js';
import { rivers } from '../mirror/confluence.js';
import { blueprint } from '../mirror/blueprint.js';
import { constellations } from '../mirror/constellations.js';

/**
 * @typedef {{id:string,select:Function,describe:Function,paint:Function}} Artwork
 * 固定画版编号以复现 2026 版纹理。插入新作品只分配新编号，不改变已有画版的种子。
 */
export const registry = [
  [light,0], [week,1], [bridges,2], [rivers,3], [blueprint,4], [branch,5],
  [tideWork,7,'fallback'], [constellations,6,'finale'],
].map(([work,plate,role='main'])=>({...work,plate,role}));

const byId=new Map(registry.map(work=>[work.id,work]));
export const artwork=id=>byId.get(id);

/** 各画版先按数据入选，再处理题材重复和短篇补位。最后一步才按语言排字。 */
export function worksFor(book,insights,locale) {
  const selected=[];
  const context={...insights,hasBlueprint:false};
  for(const work of registry){
    if(work.role==='fallback')continue;
    const model=work.select(book,context);
    if(!model)continue;
    selected.push({work,model});
    if(work.id===blueprint.id)context.hasBlueprint=true;
  }
  if(selected.length<2){
    const work=registry.find(entry=>entry.role==='fallback');
    const model=work.select(book,context);
    if(model)selected.push({work,model});
  }
  selected.sort((a,b)=>Number(a.work.role==='finale')-Number(b.work.role==='finale'));
  return selected.map(({work,model})=>({kind:work.id,...model,...work.describe(model,locale)}));
}
