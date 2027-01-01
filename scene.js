import {findDate} from './time.js?v=0911';
import {stamp as readClock} from './engine.js?v=0911';


const iso=d=>d.toISOString().slice(0,10);
export function readScene(m,id){
 if(!m?.mes || (m.is_system&&!m.extra?.asIsHidden))return;
 const raw=String(m.mes).split(/<scene_info\b[^>]*>/i).at(-1);
 const header=raw.split(/<\/small>|<\/scene_info>/i)[0].replace(/<[^>]*>/g,' ');
 // 일정과 같은 시계를 쓴다. 9:30 PM을 9:30으로 기록하지 않도록 시각은 일정 쪽 판독을 먼저 따른다.
 const found=findDate(header),clock=readClock(header);
 let date;
 if(found?.y){
  const d=new Date(Date.UTC(found.y,found.mo-1,found.d));
  if(d.getUTCDate()===found.d)date=iso(d);
 }
 date??=clock?.date;
 if(!date)return;
 return {id,date,time:clock?.date===date&&clock.t||header.match(/(?:Time|시간)\s*[:：]\s*(\d{1,2}:\d\d)(?!\s*[ap]\.?m)/i)?.[1],
   loc:header.match(/(?:^|[|\n])\s*(?:Loc(?:ation)?|장소)\s*[:：]\s*([^|\n]+)/i)?.[1].trim().slice(0,160)};
}
export function latest(chat,i=chat.length-1){
 for(;i>=0;i--){const s=readScene(chat[i],i);if(s)return s;}
}
export function context(chat,ids){
 const previousScene=latest(chat,ids[0]-1);
 let prior=previousScene;
 const messages=ids.map((id,n)=>{
  const scene=readScene(chat[id],id);
  if(n && ids[n-1]+1!==id)prior=latest(chat,id-1);
  prior=scene||prior;
  return {id,name:chat[id].name,text:chat[id].mes,scene,date:prior?.date};
 });
 return {latestScene:latest(chat),previousScene,messages};
}
export function absolute(text,date){
 if(!date)return text;
 return text.replace(/다음\s*주\s*([월화수목금토일])요일|오늘|내일|모레|다음\s*주(?!\s*[월화수목금토일])/g,(word,day)=>{
  const d=new Date(date+'T00:00:00Z');
  const delta=day?7-(d.getUTCDay()+6)%7+'월화수목금토일'.indexOf(day):({오늘:0,내일:1,모레:2})[word];
  if(delta==null){
   d.setUTCDate(d.getUTCDate()+7-(d.getUTCDay()+6)%7);
   const start=iso(d);d.setUTCDate(d.getUTCDate()+6);return start+'~'+iso(d);
  }
  d.setUTCDate(d.getUTCDate()+delta);return iso(d);
 });
}
const temporal=/오늘|내일|모레|다음\s*주|\d{1,2}월\s*\d{1,2}일|\d{1,2}시|예정|예약|약속|\d{4}[-./]\d{1,2}[-./]\d{1,2}/;
const action=/면접|방문|만남|출발|도착|귀국|복귀|출장|수술|진료|검진|약속|예약|예정|회의|배송|출근|이사|여행|interview/i;
export function splitPlans(db,chat,candidates=[...db.facts]){
 const changes=[];
 for(const f of candidates){
  if(f.lock||f.source==null||!chat[f.source])continue;
  if(f.type==='일정' && /오늘|내일|모레|다음\s*주/.test(f.text)){
   const before=f.text;
   f.text=absolute(before,latest(chat,f.source)?.date);
   if(before!==f.text)changes.push({source:f.source,key:f.key,before,after:f.text,phase:f.phase||'예정',quote:before});
  }
  if(f.phase||!['인물','설정','현재'].includes(f.type)||/별칭/.test(f.role))continue;
  const parts=f.text.split(/[,，;；\n]|\.\s+/).map(s=>s.trim()).filter(Boolean);
  const plans=parts.filter(s=>temporal.test(s)&&action.test(s)&&!/(매일|매주|평소|정기적|취소|마쳤|완료|끝났|성공|합격|않았|했음|했다)/.test(s));
  if(!plans.length)continue;
  const rest=parts.filter(s=>!plans.includes(s)).join(', '), before=f.text;
  const date=latest(chat,f.source)?.date;
  if(rest){f.text=rest;f.en=null}
  for(const [i,s] of plans.entries()){
   const topic=s.match(action)[0], key=(f.who||f.key)+' '+topic;
   const text=absolute(s,date);
   const when=text.match(/\d{4}-\d\d-\d\d/)?.[0];
   const due=date&&when?(Date.parse(when)-Date.parse(date))/86400000:undefined;
   const item={...f,en:null,type:'일정',role:'기타',phase:'예정',text,due:due>=0?due:undefined,links:[...new Set([...f.links,topic])]};
   if(!rest&&!i)Object.assign(f,item);
   else {
    delete item.prev;delete item.pin;item.key=key;
    if(db.facts.some(x=>x.type==='일정'&&x.who===item.who&&x.text===text))continue;
    for(let n=2;db.facts.some(x=>x.key===item.key);n++)item.key=key+' '+n;
    db.facts.push(item);
   }
   changes.push({source:f.source,key:item.key,before,after:text,phase:'예정',quote:s});
  }
 }
 return changes;
}
// 조사만 다른 인용은 같은 문장으로 본다. 주어와 목적어 조사는 서로 바꾸지 않는다.
const stem=w=>w.replace(/(?:은|는|이|가)$/,'~s').replace(/(?:을|를)$/,'~o').replace(/(?:이랑|랑|와|과)$/,'~w')
const words=s=>s.normalize('NFKC').replace(/[\p{P}\p{S}]/gu,' ').trim().split(/\s+/).filter(Boolean).map(stem)
export function matchesQuote(raw,quote){
 if(!raw||!quote)return false
 const compact=s=>s.normalize('NFKC').replace(/[\s\p{P}]/gu,'')
 const q=compact(quote),source=compact(raw)
 if(!q)return false
 if(raw.includes(quote)||q.length>=3&&source.includes(q))return true
 // 가운데를 ... 으로 줄인 인용은 조각이 순서대로 있어야 한다.
 const parts=quote.split(/\.{3,}|…+/).map(compact).filter(Boolean)
 if(parts.length>1){
  let at=0
  return parts.every(p=>{const i=p.length>=2?source.indexOf(p,at):-1;at=i+p.length;return i>=0})&&parts.join('').length>=8
 }
 const a=words(quote),b=words(raw)
 return a.length>=3&&b.some((_,i)=>a.every((w,n)=>b[i+n]===w))
}
/** 따옴표 속 대사를 뺀 서술 */
export const narration=raw=>String(raw||'').replace(/["“”][^"“”\n]*["“”]|「[^」\n]*」|『[^』\n]*』/g,' ')
