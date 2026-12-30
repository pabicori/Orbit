import assert from 'node:assert/strict'
import * as p from './people.js'
import * as h from './history.js'
import * as c from './core.js'
const quote='민지는 준의 딸이다.'
const rows=h.candidates({items:[
{id:0,kind:'인물 관계',people:['민지','준'],relation:'딸',text:quote,quote},
{id:0,kind:'나이',people:['민지'],text:'22세',quote:'민지는 22세다.'}
]},[{book:'가족',uid:'1',title:'민지',content:quote+' 민지는 22세다.'}])
const db=h.prepare(c.fresh(),rows).next
assert.equal(db.facts.length,2)
const field=name=>p.cards(db.facts).find(x=>x.name===name).rows.map(r=>r.label)
assert.deepEqual(field('준'),['자녀'])
assert.deepEqual(field('민지'),['나이','부모'])
assert.equal(h.prepare(db,rows).added.length,0)
const f=db.facts.find(x=>x.role==='관계')
assert.ok(c.lineOf(f).includes('민지 → 준'))
assert.equal(p.section({...f,relationType:null,direction:null,text:quote},'민지'),'부모')
assert.equal(p.section({...f,relationType:null,direction:null,text:'가족'},'준'),'기타 관계')
assert.equal(p.section({...f,role:'과거 관계'},'준'),'과거 관계')
assert.equal(p.section({...f,relationType:null,direction:null,text:'준의 어머니'},'준'),'부모')
assert.throws(()=>h.fact({...rows[0],people:'준, 준'}))

assert.equal(p.section({...f,text:'가족'},'준'),'자녀')
