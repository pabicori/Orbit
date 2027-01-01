// preview.10: 지난 기억 접기와 영문 주입
import assert from 'node:assert/strict'
import * as core from './core.js'
const day=n=>new Date(Date.UTC(2026,0,1+n)).toISOString().slice(0,10)
const count=s=>Math.ceil(s.length/4)
function make(gap){
 const chat=[{mes:`Date: ${day(0)} | Time: 10:00\n시작`}];for(let i=1;i<6;i++)chat.push({mes:`Date: ${day(gap)} | Time: 1${i}:00\n걸었다.`})
 const F=(key,o)=>({key,who:'민지',type:'인물',role:'기타',links:['민지'],place:'',source:0,proof:core.stamp(chat[0]),...o}),db=core.fresh()
 db.facts=[F('민지 거주지',{role:'직업',text:'의사',en:'doctor'}),F('민지 출장',{type:'부재',role:'부재',text:'출장 중',en:'on a trip',due:2}),F('민지 면접',{type:'일정',text:'면접 예정',en:'interview planned',due:1}),F('민지 모임',{type:'일정',text:'동창회 예정',en:'reunion planned'}),F('민지 계약',{type:'일정',text:'2026-03-01 계약',en:'contract on 2026-03-01'}),F('민지 퇴사',{type:'사건',phase:'완료',impact:'고용',text:'그만둠',en:'quit'}),F('민지 택배',{type:'사건',phase:'완료',text:'택배 받음',en:'received a parcel'}),F('고정',{type:'사건',phase:'완료',text:'반지 수령',en:'picked up a ring',pin:true})]
 return {db,chat}
}
async function sent(gap,scene='민지가 걸었다.',opt={}){const {db,chat}=make(gap);return (await core.build(db,scene,4000,count,chat,null,{useEnglish:true,...opt})).picked}
const has=(list,...keys)=>keys.every(k=>list.includes(k))
assert.ok(has(await sent(6),'민지 면접','민지 택배','민지 모임'))
let p=await sent(10)
assert.ok(!p.includes('민지 면접')&&!p.includes('민지 택배'));assert.ok(has(p,'민지 모임','민지 계약','민지 퇴사','고정','민지 출장'))
assert.ok(!(await sent(40)).includes('민지 모임'));assert.ok((await sent(40)).includes('민지 계약'));assert.ok(!(await sent(70)).includes('민지 계약'))
assert.ok(has(await sent(200),'민지 퇴사','고정','민지 출장','민지 거주지'))
assert.ok((await sent(200,'민지가 그때 그 택배를 꺼냈다.')).includes('민지 택배'));assert.ok((await sent(200,'민지의 면접은 어떻게 됐지?')).includes('민지 면접'))
assert.ok(has(await sent(200,undefined,{fade:0}),'민지 택배','민지 면접'))
{const {db,chat}=make(40);assert.equal(db.facts.length,8)
 assert.ok(!core.relevantFacts(db,chat,[5]).existing.some(f=>f.key==='민지 면접'))
 chat[5].mes+=' 민지가 면접에 붙었다.';assert.ok(core.relevantFacts(db,chat,[5]).existing.some(f=>f.key==='민지 면접'))}
// 위치의 이전 값은 3개, 다른 기억은 더 길게 남긴다.
{let d=core.fresh();const chat=[];for(let i=0;i<8;i++){chat.push({mes:`민지는 ${i}번 가게에 도착했다. 민지는 ${i}번 일을 한다.`})
 const c=(key,role,type,text,quote)=>({key,type,role,who:'민지',place:role==='location'?i+'번 가게':null,text,en:'x'+i,source:i,quote,basis:'change'})
 d=core.merge(d,chat,[i],JSON.stringify({changes:[c('민지 위치','location','current',i+'번 가게에 있음',`민지는 ${i}번 가게에 도착했다.`),c('민지 직업','occupation','person',i+'번 일',`민지는 ${i}번 일을 한다.`)]}),false,{},false,['민지'],'auto')}
 assert.equal(d.facts.find(f=>f.role==='현 위치').prev.length,3);assert.equal(d.facts.find(f=>f.role==='직업').prev.length,7)}
// 영문 주입: 번역을 저장하고, 같은 인물은 한 줄로 묶고, 이름 외의 한글은 남기지 않는다.
{const db=core.fresh();db.facts=[{key:'a',who:'민지',type:'인물',role:'직업',text:'의사',en:'doctor',links:[],place:''},{key:'b',who:'민지',type:'인물',role:'기타',text:'녹차를 좋아한다',links:[],place:''},{key:'c',who:'민지',type:'사건',role:'기타',text:'불이 남',en:'house fire',links:[],place:'',history:{kind:'과거 사건',when:'어린 시절'}}]
 db.secrecy={enabled:true,topic:'마법',known:'민지',allowed:'마법사끼리만'}
 const dict={'녹차를 좋아한다':'likes green tea','어린 시절':'childhood',마법:'magic','마법사끼리만':'only among mages',민지:'민지'};let calls=0
 const run=()=>core.build(db,'민지',4000,count,null,null,{useEnglish:true,translate:async l=>{calls++;return l.map(t=>dict[t]||t)}})
 const r=await run();assert.doesNotMatch(r.prompt.replaceAll('민지',''),/[가-힣]/);assert.match(r.prompt,/민지: .*doctor.*; .*likes green tea|민지: .*likes green tea.*; .*doctor/);assert.match(r.prompt,/childhood/)
 assert.equal(db.facts[1].en,'likes green tea');await run();assert.ok(calls<=2)
 db.secrecy.topic='주술';assert.match(core.secrecy(db.secrecy),/주술/)}
console.log('past memories and English injection OK')
