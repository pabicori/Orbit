import assert from 'node:assert/strict'
import * as core from './core.js'
import * as lore from './history.js'
import {COLLECT,CARD,REVIEW} from './collection.js'
import {classifyPrompt} from './charm.js'
import {translate} from './translation.js'
import * as life from './life.js'
import {normalize,record} from './schema.js'
for(const prompt of [COLLECT,CARD,REVIEW,lore.instruction,classifyPrompt,life.instruction]){
 assert.doesNotMatch(prompt,/[가-힣]/)
 assert.match(prompt,/changes/)
}
const encode=(...changes)=>JSON.stringify({complete:true,changes,skips:[]})
const age={key:'민지 나이',type:'person',role:'age',who:'민지',text:'22세',en:'22 years old',quote:'민지는 22세다.',basis:'narration',source:0}
const rel={...age,key:'민지와 Jun',role:'relation',target:'Jun',relationType:'daughter',direction:'subject_to_target',text:'Jun의 딸',en:'daughter of Jun',quote:'민지는 Jun의 딸이다.'}
const chat=[{mes:age.quote+' '+rel.quote}]
let db=core.merge(core.fresh(),chat,[0],encode(age,rel))
assert.equal(db.facts.length,2)
const id=db.facts[0].personId
assert.ok(id)
assert.equal(db.facts[1].personId,id)
assert.notEqual(db.facts[1].targetId,id)
assert.equal(db.facts[1].direction,'subject_to_target')
assert.equal(db.facts[1].relationType,'daughter')
assert.equal(record(db.facts[0]).place,null)
const before=structuredClone(db.facts[1])
for(let i=1;i<7;i++){
 const quote='민지는 '+(22+i)+'세가 됐다.'
 chat.push({mes:quote})
 db=core.merge(db,chat,[i],encode({...age,source:i,basis:'change',quote,text:(22+i)+'세',en:(22+i)+' years old'}))
}
assert.equal(db.facts[0].prev.length,6)
assert.deepEqual(db.facts[1],before)
const restored=core.importData(core.fresh(),JSON.parse(JSON.stringify(core.exportData(db))),[]).facts
assert.equal(restored[0].prev.length,6)
assert.equal(restored[0].personId,id)
assert.equal(restored[1].targetId,before.targetId)
const rows=lore.candidates(core.parseReply(encode(age,rel)),[{content:chat[0].mes,uid:'1',book:'Test'}])
const imported=lore.prepare(core.fresh(),rows).next
assert.equal(imported.facts[1].relationType,'daughter')
assert.equal(imported.facts[1].en,rel.en)
assert.equal(imported.facts[0].en,age.en)
let card=core.mergeCard(core.fresh(),encode(age,{...age,key:'민지 직업',role:'occupation',text:'의사',en:'doctor'}),'1')
card=core.mergeCard(card,encode({...age,text:'23세',en:'23 years old'}),'2')
assert.equal(card.facts.length,2)
assert.equal(card.facts[0].prev[0].text,'22세')
assert.equal(card.facts[1].text,'의사')
const prompt=(await core.build(card,'민지',1000,x=>x.length,null,null,{useEnglish:true})).prompt
assert.match(prompt,/23 years old/)
assert.doesNotMatch(prompt,/23세|직업/)
const meta={}
assert.deepEqual(await translate(meta,['의사'],async()=>[{id:0,en:'doctor'}]),['doctor'])
assert.deepEqual(await translate(meta,['의사'],()=>assert.fail()),['doctor'])
const legacy=normalize({facts:[{who:'Jun',text:'친구',role:'관계',links:['민지']},{who:'민지',text:'22세',role:'나이'}]})
assert.equal(legacy.facts[0].targetId,legacy.facts[1].personId)
assert.equal(legacy.facts[0].direction,'mutual')
const routine=life.parse(JSON.stringify({complete:true,sleepStart:'00:00',sleepEnd:'08:00',changes:[{days:[1],start:'09:00',end:'10:00',text:'운동',en:'training',availability:'busy'}]}))
assert.equal(routine.schedule[0].en,'training')
console.log('Unified schema OK')
