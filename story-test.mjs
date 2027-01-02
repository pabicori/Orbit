// preview.12: 새 채팅은 분기가 아니라 같은 이야기의 다음 채팅이다.
import assert from 'node:assert/strict'
import * as core from './core.js'
import {forkWorld,joinStory} from './branch.js'
import {carryOver,evaluate,timeAt,instant} from './engine.js'
const say=(mes,is_user=false)=>({mes,is_user})
const old=[say('인사말'),say('Date: 2026-01-10 | Time: 10:00\n민지는 카페에 있다.'),say('Date: 2026-01-10 | Time: 11:00\n그들은 웃었다.')]
const F=(key,o)=>({key,who:'민지',type:'인물',role:'기타',links:['민지'],place:'',source:1,proof:core.stamp(old[1]),...o})
const state={...core.fresh(),worldName:'본편',facts:[F('직업',{role:'직업',text:'의사'}),F('위치',{type:'현재',role:'현 위치',place:'카페',text:'카페에 있음'}),F('면접',{type:'일정',text:'면접 예정',due:2})],done:{0:core.stamp(old[0]),1:core.stamp(old[1])},held:[{entry:F('취미',{text:'등산'}),why:'확인',quote:'민지'}],secrecy:{enabled:true,topic:'비밀',known:'a',allowed:'b'}}
const go=(chat,cur=core.fresh())=>forkWorld(state,old,cur,chat,{key:'old',name:'이름없음'},true)
const st=(d,k,chat)=>core.status(d.facts.find(f=>f.key===k),chat,core.clock(d,chat))
// 날짜가 아직 없는 새 채팅: 시간이 흐르지 않은 상태로 그대로 이어진다.
let chat=[say('새 인사말')],d=go(chat)
assert.equal(d.worldName,'본편');assert.equal(d.forkFrom,undefined);assert.equal(d.story.from,'old');assert.equal(d.secrecy.topic,'비밀')
for(const k of ['직업','위치','면접'])assert.equal(st(d,k,chat).state,'ok',k)
// 첫 날짜가 나오면 이전 채팅의 마지막 날짜부터 흐른 날을 센다.
chat=[...chat,say('안녕',true),say('Date: 2026-01-13 | Time: 09:00\n사흘 뒤였다.')]
assert.equal(st(d,'위치',chat).state,'unsure');assert.equal(st(d,'위치',chat).days,3);assert.equal(st(d,'면접',chat).state,'unsure');assert.equal(st(d,'직업',chat).state,'ok')
// 새 채팅에서 새로 확인한 값은 지난 날짜를 물려받지 않는다.
d=core.merge(d,chat,[2],JSON.stringify({changes:[{key:'민지 위치',type:'current',role:'location',who:'민지',place:'병원',text:'병원에 있음',en:'at hospital',source:2,quote:'사흘 뒤였다.',basis:'change'}]}),false,{},false,['민지'],'auto')
const moved=d.facts.find(f=>f.role==='현 위치');assert.equal(moved.place,'병원');assert.equal(moved.forkDate,undefined);assert.equal(core.status(moved,chat,core.clock(d,chat)).state,'ok')
// 인사말은 수집하지 않고, 고치면 수집한다. 그 뒤 대화는 수집 대상이다.
chat=[say('새 인사말')];d=go(chat);assert.deepEqual(core.pending(d,chat),[]);assert.deepEqual(core.pending(d,[say('지난 이야기 요약')]),[0]);assert.deepEqual(core.pending(d,[...chat,say('안녕',true)]),[1])
// 검토함도 이어지고 새 채팅에서 받아들일 수 있다.
assert.equal(d.held.length,1);core.acceptHeld(d,chat,0);assert.ok(d.facts.some(f=>f.text==='등산'))
// 세 번째 채팅까지 이어도 날짜 기준을 잃지 않는다.
const third=forkWorld(go([say('둘째')]),[say('둘째')],core.fresh(),[say('셋째')],{key:'two',name:'x'},true);assert.equal(third.storyDate,'2026-01-10');assert.equal(third.worldName,'본편')
// 이미 분기로 저장된 채팅 되돌리기
const fork=forkWorld(state,old,core.fresh(),chat,{key:'old',name:'본편'});assert.equal(fork.worldName,'본편 분기')
const joined=joinStory(fork);assert.equal(joined.worldName,'본편');assert.equal(joined.forkFrom,undefined);assert.equal(joined.facts.length,3);assert.equal(joinStory({...fork,worldName:'A세계 분기'}).worldName,'본편');assert.equal(forkWorld(state,old,{...core.fresh(),worldName:'A세계 분기'},chat,{key:'old',name:'본편'}).worldName,'본편 분기');assert.equal(go(chat,{...core.fresh(),worldName:'A세계 분기'}).worldName,'본편');assert.equal(forkWorld(fork,chat,core.fresh(),chat,{key:'k',name:'z'},true).worldName,'본편');assert.equal(joinStory({...fork,worldName:'내가 지은 이름'}).worldName,'내가 지은 이름')
// 일정: RP 시각과 진행 중인 일정이 이어지고, 인사말을 바꿔도 남는다.
const rules=[{id:'r',name:'캡슐',days:'토',hours:24,on:true},{id:'t',name:'방송',times:'10:00',on:true}],now=timeAt([],2,old[2])
const marks=[{w:'w',i:2,text:old[2].mes,key:'r/2026-01-10/',status:'진행',end:instant(now)+864e5},{w:'w',i:1,text:old[1].mes,key:'t/2026-01-10/10:00',status:'완료'}]
const moved2=carryOver(marks,old)
for(const greet of ['새 인사말','바꾼 인사말']){const rows=evaluate(rules,[say(greet)],moved2);assert.equal(rows.length,1);assert.equal(rows[0].status,'진행');assert.equal(rows[0].end,marks[0].end)}
assert.equal(timeAt(moved2,0,say('x')).date,'2026-01-10');assert.equal(timeAt(moved2,0,say('Date: 2026-02-01')).date,'2026-02-01')
console.log('story continuation OK')
