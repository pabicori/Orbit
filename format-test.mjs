// preview.9: 모양은 너그럽게, 근거는 엄격하게
import assert from 'node:assert/strict'
import * as core from './core.js'
import * as lore from './history.js'
import {read} from './reply.js'
import {english} from './schema.js'
import {translate,known} from './translation.js'
import {verifyRelation} from './relation.js'
const chat=[{mes:'나는 문을 열었다.',is_user:true},{mes:'민지는 중앙병원에서 간호사로 일한다. "수아는 준의 딸이야." 그녀가 말했다.'},{mes:'민지의 여동생 수아가 방에서 나왔다.'},{mes:'준은 부산에 산다.'}]
const ids=[0,1,2,3]
const job={key:'민지 직업',type:'person',role:'occupation',who:'민지',text:'간호사',en:'nurse',links:[],source:1,quote:'민지는 중앙병원에서 간호사로 일한다.',basis:'narration'}
const go=(raw,mode='auto')=>core.merge(core.fresh(),chat,ids,typeof raw==='string'?raw:JSON.stringify(raw),false,{},false,['민지'],mode)
const one=x=>go({complete:true,changes:[{...job,...x}]})
for(const raw of [{changes:[job]},[job],JSON.stringify({changes:[job]}).replace('}]','},]'),'결과 [1건]:\n```json\n'+JSON.stringify({complete:true,changes:[job]})+'\n```\n{끝}','<think>{"changes":[]}</think>'+JSON.stringify({changes:[job]})])assert.equal(go(raw).report.applied,1)
for(const x of [{type:'Person'},{type:'character'},{type:'occupation',role:undefined},{type:undefined},{basis:undefined},{basis:'Narrative'},{source:undefined},{source:'message #1'},{source:3},{links:[{name:'민지'}]},{text:null},{role:'Job Title'},{quote:'민지가 중앙병원에서 간호사로 일한다'},{quote:'민지는 중앙병원에서 ... 일한다.'}]){
 const d=one(x);assert.equal(d.report.applied,1,JSON.stringify(x));assert.equal(d.facts[0].role,'직업');assert.equal(d.facts[0].type,'인물');assert.equal(d.facts[0].source,1)
}
// 근거 없는 내용은 여전히 자동 저장하지 않는다.
for(const x of [{quote:undefined},{quote:'민지는 서울병원에서 간호사로 일한다.'},{quote:'민지를 중앙병원에서 간호사로 일한다.'},{quote:'민지는 간호사로 일하지 않는다.'},{basis:'inference'},{basis:undefined,quote:'수아는 준의 딸이야.'}])assert.equal(one(x).facts.length,0,JSON.stringify(x))
assert.equal(one({type:'zzz',role:'zzz'}).held[0].why,'기억 유형 확인 필요')
// 잘린 답변: 읽은 것은 저장하고 나머지 메시지는 미수집으로 남긴다.
const second={...job,key:'준 거주지',role:'residence',who:'준',text:'부산',en:'Busan',place:'부산',source:3,quote:'준은 부산에 산다.'}
const cut=go(JSON.stringify({complete:true,changes:[job,second]}).slice(0,-60))
assert.equal(cut.facts.length,1);assert.deepEqual(Object.keys(cut.done),['0']);assert.equal(cut.report.cut,1)
const broken=go('{"complete":true,"changes":[{"key":"a" "text":"b"},'+JSON.stringify(job)+']}')
assert.equal(broken.facts.length,1);assert.equal(broken.report.bad,1);assert.equal(Object.keys(broken.done).length,4)
assert.throws(()=>go('{"complete":false,"changes":[]}'));assert.throws(()=>go('죄송하지만 도와드릴 수 없어요.'))
assert.deepEqual(read('{"ids":[0,2]}').ids,[0,2])
// 관계: 소설체도 받되 부정, 가정, 대사, 비유, 끝난 관계는 보류
const rel=(mes,who='수아',to='민지')=>{const f={type:'인물',role:'관계',key:'k',who,links:[to],text:'x'};const why=verifyRelation(f,mes,[mes]);return why?'':f.who+'>'+f.links[0]+':'+f.relationType}
for(const [s,want] of [['민지의 여동생 수아가 방에서 나왔다.','수아>민지:younger_sister'],['수아는 민지의 여동생이었다.','수아>민지:younger_sister'],['그때 민지의 여동생인 수아를 만났다.','수아>민지:younger_sister'],['수아와 민지는 친구 사이다.','수아>민지:friend'],["수아, 민지's sister, smiled.",'수아>민지:sibling'],["민지's father 수아 sat down.",'수아>민지:father'],['수아의 언니 민지가 웃었다.','민지>수아:older_sister_f'],
 ['수아는 민지의 여동생이 아니다.',''],['수아는 민지의 여동생으로 변장했다.',''],['수아는 민지의 언니인 지아를 만났다.',''],['수아는 민지의 여동생을 만났다.',''],['수아는 민지의 친구로부터 편지를 받았다.',''],['민지의 여동생 친구 수아가 왔다.',''],['민지의 여동생과 수아가 왔다.',''],['수아는 민지의 여동생처럼 굴었다.',''],['민지의 전 남편 수아가 왔다.',''],['만약 수아가 민지의 딸이라면 좋겠다.',''],['"민지의 여동생 수아가 왔어."',''],['박민지의 여동생 수아가 왔다.',''],['민지의 여동생 수아린이 왔다.',''],["수아 is 민지's sister Jane's friend.",''],['수아 and 민지 once were friends.','']])assert.equal(rel(s),want,s)
// 영문 문장에 장소와 시기를 남긴다.
const mk=o=>({key:'k',type:'인물',role:'기타',links:[],place:'',...o})
assert.match(english(mk({who:'민지',type:'부재',role:'부재',text:'출장',en:'business trip',place:'부산',phase:'진행 중'})),/business trip · place: 부산/)
assert.match(english(mk({who:'민지',type:'사건',text:'화재',en:'house fire',history:{kind:'과거 사건',when:'어린 시절'}})),/^\[past record, 어린 시절\] 민지 · event · house fire$/)
assert.doesNotMatch(english(mk({who:'민지',role:'거주지',text:'부산',en:'lives in 부산',place:'부산'})),/place:/)
// 번역: 기다리는 시간에 상한을 두고, 실패는 쉬었다 다시 하며, 늦은 결과도 다음에 쓴다.
const meta={};let calls=0
const slow=async rows=>{calls++;await new Promise(r=>setTimeout(r,120));return rows.map(r=>({id:r.id,en:'EN'}))}
const t0=Date.now();assert.deepEqual(await translate(meta,['가나'],slow,30),['가나']);assert.ok(Date.now()-t0<100)
await translate(meta,['가나'],slow,30);assert.equal(calls,1)
await new Promise(r=>setTimeout(r,150));assert.equal(known(meta,'가나'),'EN');assert.deepEqual(await translate(meta,['가나'],slow),['EN']);assert.equal(calls,1)
let bad=0;for(let i=0;i<3;i++)await translate(meta,['실패'],async()=>{bad++;throw Error('x')});assert.equal(bad,1)
// 로어북
const e=[{content:'x',uid:'0',book:'B'},{content:'Minji was born in Seoul.\nShe   works at Central Hospital.',uid:'1',book:'B'}]
const L=x=>lore.candidates(core.parseReply(JSON.stringify({changes:[{key:'k',type:'person',role:'occupation',who:'Minji',text:'간호사',en:'nurse',source:1,quote:'She works at Central Hospital.',...x}]})),e)
assert.equal(L({}).length,1);assert.equal(L({source:0}).length,1);assert.equal(L({role:'other'})[0].kind,'중요 사실');assert.equal(L({quote:'She works at Seoul Hospital.'}).length,0)
console.log('format tolerance OK')
