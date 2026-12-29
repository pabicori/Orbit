import assert from 'node:assert/strict'
import {stamp,evaluate,prompt,normalizeDates,applies,parseList,carry,kind,describe} from './engine.js'
const f={id:'f',name:'capsule',days:'금',hours:24,must:true,on:true}
const b={id:'b',name:'TV',times:'10:00,17:00,20:00',on:true}
const msg=(day,t='')=>({mes:'Date: 2026.12.'+day+' (Day) | Time: '+t})
const run=(chat,marks)=>evaluate([b,f],chat,marks)
const a=msg(25,'09:59'),c=msg(25,'10:01')
assert.equal(stamp(msg(32).mes),undefined)
assert.equal(run([]).length,0)
assert.equal(run([msg(24)]).length,0)
assert.equal(run([msg(25)]).length,1)
assert.equal(run([a,c]).length,2)
assert.equal(run([a,c,{mes:'reply'}]).length,1)
for(const t of b.times.split(','))assert.equal(run([msg(25,t)])[1].time,t)
const mark={i:0,text:a.mes,key:'f/2026-12-25/',status:'진행',end:Date.parse('2026-12-26T09:59Z')}
assert.equal(run([a,msg(26,'08:00')],[mark])[0].status,'진행')
assert.match(run([a,msg(26,'10:01')],[mark])[0].status,/경과/)
assert.equal(run([a,msg(24)],[mark]).length,0)
assert.equal(run([msg(24),msg(26)],[mark]).length,0)
assert.equal(run([a],[{...mark,status:'완료'}]).length,0)
assert.equal(prompt([]),'')
assert.equal(evaluate([{...f,months:'1,2'}],[a]).length,0)
console.log('16 checks passed')
const pair={...f,people:['유진','민아']}
const individual={...mark,key:'f@'+encodeURIComponent('유진')+'/2026-12-25/'}
assert.equal(evaluate([pair],[a],[individual]).length,2)
assert.equal(evaluate([pair],[a],[individual])[0].r.person,'유진')
assert.equal(evaluate([pair],[a],[{...individual,status:'완료'}])[0].r.person,'민아')
const history=[]
const auto={...mark,autoEnd:true}
assert.equal(evaluate([f],[a,msg(26,'09:59')],[auto],history).length,0)
assert.equal(history.at(-1).status,'시간 만료')
assert.equal(evaluate([f],[a,msg(26,'09:58')],[auto])[0].status,'진행')
const later={...mark,status:'연기',until:mark.end}
assert.equal(evaluate([f],[a,c],[later]).length,0)
assert.equal(evaluate([f],[a,msg(26,'10:00')],[later])[0].status,'연기 시각 도달')
assert.equal(evaluate([f],[a,msg(26,'10:00')],[later,{i:1,text:msg(26,'10:00').mes,key:mark.key,status:'완료'}]).length,0)
assert.equal(run([a,c,{...msg(25,'10:03'),is_user:true}]).length,2)
assert.equal(run([a,c,{mes:'system',is_system:true}]).length,2)
assert.equal(run([a,c,msg(25,'10:03')]).length,1)
assert.equal(evaluate([f],[a,c],[{...mark,text:'replaced'}])[0].status,'조건 확인')
console.log('13 additional checks passed')
// 0.2.1
const at=s=>{const x=stamp(s);return x&&x.date+' '+x.t}
for(const [s,want] of [
 ['Date: 2026.12.25 (Fri) | Time: 09:59','2026-12-25 09:59'],
 ['Date: Friday, December 25, 2026 Time: 10:00','2026-12-25 10:00'],
 ['Date: 25th Dec 2026, 9:05 pm','2026-12-25 21:05'],
 ['**Date:** 2026-12-25\n**Time:** 10:00 PM','2026-12-25 22:00'],
 ['<b>날짜</b>: 2026년 12월 25일 금요일\n시간: 오전 12시 5분','2026-12-25 00:05'],
 ['날짜: 2026년 12월 25일','2026-12-25 '],
 ['Time: 10:00 | Date: 2026-12-25','2026-12-25 10:00'],
 ['Date/Time: 2026-12-25 10:00','2026-12-25 10:00'],
 ['2026년 12월 25일 10:00\n본문','2026-12-25 10:00'],
 ['[2026.12.25 (금) 10:00]','2026-12-25 10:00'],
 ['```\n📅 2026년 12월 25일 금요일 | 오후 3시 | 거실\n```','2026-12-25 15:00'],
 ['December 25, 2026','2026-12-25 '],
 ['Date: 2026-12-25 Time: 25:00','2026-12-25 '],
 ['Date: 2026-02-30',undefined],
 ['2020년 3월 1일에 그는 태어났다.',undefined],
 ['2020년 3월 1일, 그는 태어났다.',undefined],
 ['그는 말했다.\n2020.03.01\n그날이었다.',undefined],
 ['update: 2020-03-01',undefined],
])assert.equal(at(s),want,s)
const tv=times=>[{id:'t',name:'TV',times,on:true}],keys=(r,...c)=>evaluate(r,c).map(x=>x.key)
assert.deepEqual(keys(tv('00:00,10:00'),msg(24,'23:50'),msg(25,'00:10')),['t/2026-12-25/00:00'])
assert.deepEqual(keys(tv('23:00'),msg(24,'22:50'),msg(25,'00:10')),['t/2026-12-24/23:00'])
assert.deepEqual(keys(tv('10:00'),msg(23,'09:00'),msg(25,'10:05')),[])
assert.deepEqual(keys(tv('10:00'),msg(23,'09:00'),msg(25,'10:00')),['t/2026-12-25/10:00'])
assert.deepEqual(keys([{...tv('23:00')[0],days:'금'}],msg(24,'22:50'),msg(25,'00:10')),[])
for(const [s,want] of [['15','15'],['매월 5일','05'],['12/25, 말일','12-25,말일'],['매년 12월 25일','12-25'],['12-20~1-3','12-20~01-03'],['02-29','02-29'],['',''],['32',null],['13-01',null],['02-30',null],['5~12-25',null],['Friday',null]])assert.equal(normalizeDates(s),want,s)
const hit=(dates,d,x={})=>applies({on:true,dates,...x},d)
for(const [r,d,want] of [['15','2026-03-15',1],['15','2026-03-16',0],['12-25','2030-12-25',1],['12-25','2026-12-03',0],['말일','2026-02-28',1],['말일','2028-02-28',0],['31','2026-04-30',0],['12-28~01-03','2027-01-02',1],['12-28~01-03','2026-12-27',0],['25~05','2026-07-03',1],['29~말일','2026-02-10',0],['20~말일','2026-02-28',1]])assert.equal(hit(r,d),!!want,r+' '+d)
assert.equal(hit('15','2026-03-15',{months:'6'}),false)
const row=[{name:'a',quote:'[x] "y"'}],json=JSON.stringify(row)
for(const s of [json,'```json\n'+json+'\n```','결과입니다 [총 1건]:\n'+json+'\n끝','<think>[{"name":"draft"}]</think>'+json,'{"schedules":'+json+'}'])assert.deepEqual(parseList(s),row)
assert.deepEqual(parseList('없음: []'),[])
assert.throws(()=>parseList(json.slice(0,-3)),/잘렸다면/)
const kept=[{i:0,text:'Date: 2026-12-25 a',key:'k'},{i:0,text:'other',key:'o'},{i:0,text:'Date: 2026-12-25 a',clock:'Date: 2026-12-25 Time: 10:00'}]
assert.equal(carry(kept,0,'Date: 2026-12-25 a','Date: 2026-12-26 b'),true)
assert.deepEqual(kept.map(x=>x.text),['Date: 2026-12-26 b','other','Date: 2026-12-25 a'])
assert.equal(carry(kept,0,undefined,'x'),false)
console.log('0.2.1 checks passed')
for(const [r,k,text] of [
 [{days:'금',hours:'24',must:true},'regular','매주 금 / 24시간 소요'],[{times:'10:00,17:00'},'regular','매일 / 10:00, 17:00'],
 [{dates:'15,말일,12-25'},'regular','매월 15일 / 매월 말일 / 매년 12월 25일'],[{dates:'12-20~12-31'},'regular','매년 12월 20일~12월 31일'],
 [{months:'3,6',dates:'15'},'regular','3, 6월 15일'],[{months:'3,4'},'regular','3, 4월'],[{must:true},'rule','상시'],[{},'custom','상시'],
 [{from:'2026-12-25',to:'2026-12-25'},'once','2026.12.25'],[{from:'2026-03-01',to:'2026-06-30'},'period','2026.03.01~2026.06.30'],
]){assert.equal(kind(r),k);assert.equal(describe(r).join(' / '),text)}
console.log('0.3.0 checks passed')
