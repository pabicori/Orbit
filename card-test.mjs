// preview.13: 캐시트 가족관계는 형식이 달라도 읽고, 남의 가족이나 불확실한 관계는 확정하지 않는다.
import assert from 'node:assert/strict'
import * as core from './core.js'
import {fields,fill} from './card-fields.js'
const R=(who,target,relationType,quote)=>({key:who+' 관계',type:'person',role:'relation',who,target,links:[target],relationType,direction:'subject_to_target',text:relationType,en:relationType+' of '+target,source:0,quote,basis:'narration'})
const run=(name,desc,rows,db=core.fresh(),opt={})=>{const input=fill({characters:[{name,description:desc}],user:{name:'Mina',persona:''}}),lines=[],ex=fields(input,lines);return core.mergeCard(db,JSON.stringify({complete:true,changes:rows}),'m',[input.characters[0].description],ex,{lines,...opt})}
const rel=db=>db.facts.filter(f=>f.role==='관계').map(f=>f.who+'>'+f.target+':'+f.relationType).sort()
const yes=(line,other,want,name='Blake',type='father')=>{for(const row of [R(other,name,type,line),R(name,other,type,line)])assert.ok(rel(run(name,line,[row])).includes(want),line+' '+rel(run(name,line,[row])))}
yes('Father: Hunter (48, CEO)','Hunter','Hunter>Blake:father')
yes('Family: Hunter (father), Sanya (mother)','Sanya','Sanya>Blake:mother')
yes('Siblings: Kyle (older brother, 21)','Kyle','Kyle>Blake:sibling')
yes('가족: 헌터(아버지, 48세), 산야(어머니)','산야','산야>블레이크:mother','블레이크')
yes('- 카일: 블레이크의 남동생','카일','카일>블레이크:younger_brother','블레이크')
yes('블레이크는 아버지 헌터와 산다.','헌터','헌터>블레이크:father','블레이크')
assert.deepEqual(rel(run('Blake',"Hunter is {{char}}'s father.",[R('Hunter','Blake','father',"Hunter is Blake's father.")])),['Hunter>Blake:father'])
yes('이름: 블레이크\n아버지: 헌터 (48세)','헌터','헌터>블레이크:father','블레이크')
// 확정하면 안 되는 것
const no=(desc,a,b,quote=desc,name='Blake',type='father')=>{for(const row of [R(a,b,type,quote),R(b,a,type,quote)])assert.ok(!rel(run(name,desc,[row])).some(r=>r.includes(a+'>'+b)||r.includes(b+'>'+a)),desc+' → '+rel(run(name,desc,[row])))}
no("Blake's friend Kyle lives with his father Bob.",'Bob','Blake')
no("Friends: Kyle (Kyle's father Bob is strict)",'Bob','Blake')
no('Family: Hunter (stepfather)','Hunter','Blake')
no('Wife: Ann (ex-wife)','Ann','Blake',undefined,'Blake','wife')
no('Father: not Hunter','Hunter','Blake')
no('Kyle lives with his father Bob.','Bob','Blake')
no('## Kyle Profile\nName: Kyle Reed\nFather: Bob','Bob','Blake','Father: Bob')
no('블레이크의 친구 카일은 아버지 밥과 산다.','밥','블레이크',undefined,'블레이크')
no('블레이크는 헌터를 존경한다.','헌터','블레이크',undefined,'블레이크')
// 인물 정보는 AI 답변이 비어도 바로 읽는다.
const plain=run('Blake','Age: 19\nBirthday: 2007-03-02\nOccupation: student\nMother: Sanya (45)',[])
assert.deepEqual(plain.facts.map(f=>f.role).sort(),['관계','나이','생년월일','직업'].sort())
// 틀린 관계를 지워도 올바른 관계는 다시 수집한다. 같은 내용은 막고, 허용하면 다시 넣는다.
const wrong=core.fresh();wrong.facts=[{key:'Hunter · Blake 관계',type:'인물',role:'관계',who:'Hunter',links:['Blake'],text:'Blake의 아들',place:''}];core.bury(wrong,wrong.facts[0])
assert.deepEqual(rel(run('Blake','Father: Hunter',[],wrong)),['Hunter>Blake:father'])
const gone=run('Blake','Father: Hunter\nAge: 19',[]);for(const f of [...gone.facts])core.bury(gone,f)
const blocked=run('Blake','Father: Hunter\nAge: 19',[],gone);assert.equal(blocked.facts.length,0);assert.equal(blocked.report.stopped.length,2)
const back=run('Blake','Father: Hunter\nAge: 19',[],gone,{revive:true});assert.equal(back.facts.length,2);assert.equal(back.report.stopped.length,0);assert.equal(back.blocked.length,0)
console.log('card family OK')
