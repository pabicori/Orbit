import assert from 'node:assert/strict'
import * as a from './history.js'
import * as core from './core.js'
const book={book:'학교',uid:'8',title:'졸업',content:'민지는 2019년에 졸업했다.'}
const x={id:0,title:'졸업',text:book.content,people:['민지'],kind:'과거 사건',date:'2019',quote:book.content}
assert.equal(a.candidates({items:[{...x,quote:'오류'},{...x,id:2,quote:'오류'}]},[book]).length,0)
// 번호가 틀려도 인용이 한 자료에만 있으면 검토 후보로 남긴다.
assert.equal(a.candidates({items:[{...x,id:2}]},[book])[0].source.uid,'8')
const r=a.candidates({items:[x]},[book])
assert.equal(r.length,1)
assert.equal(r[0].approved,false)
const m=core.fresh(),one=a.prepare(m,[...r,...r])
assert.equal(one.added.length,1);assert.equal(m.facts.length,0)
assert.equal(a.prepare(one.next,r).added.length,0)
assert.equal(a.prepare({...m,blocked:['졸업']},r).added.length,0)
const rel={...r[0],kind:'인물 관계',people:'민지, 다인',text:'민지와 다인은 친구다.'}
const db=a.prepare(m,[rel]).next
assert.equal(a.prepare(db,[{...rel,people:'다인,민지',text:'다인과 민지는 친구다.'}]).skipped,1)
assert.equal(a.validDate('2019-02-29'),false)
assert.equal(a.validDate('2024-02-29'),true)
const row=one.added[0]
assert.match(core.lineOf(row),/2019/)
assert.deepEqual(core.importData(m,core.exportData(one.next),[]).facts[0].history,row.history)
assert.deepEqual(a.timeline([{type:'사건'},{history:{date:'2020-05'}},row,{history:{date:'2019-02'}}]).map(x=>x.history?.date),['2019','2019-02','2020-05',undefined])
assert.equal(a.batches([{content:'a'.repeat(14000)}]).length,3)
console.log('history OK')
for(const [date,quote,expected] of [['2019-03-01','2019년 3월 1일','2019-03-01'],['2019-03','2019-03','2019-03'],['2024','대학 시절',''],['2019-04-02','2019년 4월','']]){
 assert.equal(a.candidates({items:[{...x,date,quote}]},[{...book,content:quote}])[0].date,expected)
}
