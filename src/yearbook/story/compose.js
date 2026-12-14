import { analyze } from './insights.js';
import { worksFor } from './registry.js';
import { pad, monthTag } from '../voyage/calendar.js';
import { badgeTitle } from '../../brands/shared/text.js';

const maxIndex = values => values.indexOf(Math.max(...values));
const mmdd = day => pad(day.month)+'.'+pad(day.day);

/** 先选材再本地化。全年只采用一组日期、章节和收藏。 */
export function compose(book,en=false,insights=analyze(book)) {
  const t=(zh,english)=>en?english:zh;
  const month=m=>t(m+' 月',monthTag(m));
  const {months,badges,totals,first}=book;
  const {memoryDay,earned,meeting,run}=insights;
  const count=earned.length;
  const title=count?badgeTitle(earned[0].config,en?'en':'zh',earned[0].progress.tier):'';
  const memoryCaption=count>1?t('这一天，收下了 '+count+' 枚徽章。',count+' badges on a single day.'):
    count?t('收下了「'+title+'」。','“'+title+'”'):
    meeting?t('同一天，两种笔迹。','Two inks on the same day.'):
    run.length>=3?t('连续对话的第 '+run.length+' 天。','Day '+run.length+' in a row.'):
    t('这一年的第一笔记录。','The first entry on record this year.');

  // 一次全景、一个日子、一段节奏、最后是整套收藏。日期只占一个位置，明信片与星环呼应。
  const moments=[];
  if(totals.observedDays>1){
    const total=totals.activeDays===totals.observedDays;
    moments.push({value:String(totals.observedDays),unit:t('天','days'),
      text:total?t('留下了对话','in conversation'):t('留下了足迹','on record')});
  }
  if(count){
    // 特写取一枚章的名字，数量留到最后。章名加引号，避免把“初次启动”读成人生第一次。
    moments.push({value:mmdd(memoryDay),focus:memoryDay.month,entry:earned[0],
      text:t('收下了「'+title+'」','“'+title+'”')});
  }else{
    const day=meeting&&totals.both===1?meeting:first;
    moments.push({value:mmdd(day),focus:day.month,text:day===meeting?
      t('两种笔迹在这里交汇','Two inks on the same day'):t('这一年的第一笔记录','First entry on record')});
  }
  if(run.length>=4&&run.length<totals.observedDays){
    moments.push({value:String(run.length),unit:t('天','days'),focus:run.end.month,
      text:t('每天都有对话','of daily conversation')});
  }else{
    const active=months.filter(m=>m.activeDays);
    if(active.length>=3){
      const peak=active[maxIndex(active.map(m=>m.activeDays))];
      if(active.filter(m=>m.activeDays===peak.activeDays).length===1){
        moments.push({value:t(String(peak.month),month(peak.month)),unit:t('月',''),focus:peak.month,
          parts:t(['有 '+peak.activeDays+' 天','留下了对话'],[peak.activeDays+' days',' in conversation'])});
      }else if(active.length<totals.activeDays){
        moments.push({value:String(active.length),unit:t('个月','months'),text:t('都有对话','in conversation')});
      }
    }
  }
  if(badges.length)moments.push({value:String(badges.length),unit:t('枚徽章',badges.length===1?'badge':'badges'),
    text:t('收进这本手记','in your collection')});

  const works=worksFor(book,insights,en?'en':'zh');
  return {memoryDay,memoryCaption,moments,works};
}
