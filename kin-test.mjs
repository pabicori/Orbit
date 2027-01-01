// preview.11: 저장된 관계 종류가 문장과 어긋나면 문장을 따른다.
import assert from 'node:assert/strict'
import {normalize,english} from './schema.js'
import {section,relation} from './people.js'
const make=(who,to,text,relationType,en=null,direction='subject_to_target')=>normalize({facts:[{key:'k',type:'인물',role:'관계',who,links:[to],place:'',text,relationType,direction,en}]}).facts[0]
for(const type of ['son','child',null,'father']){
 const f=make('Hunter','Blake','Blake의 아빠',type,'son of Blake',type?undefined:null)
 assert.equal(f.relationType,'father');assert.equal(section(f,'Blake'),'부모');assert.equal(section(f,'Hunter'),'자녀')
 if(type!=='father')assert.equal(english(f),'Hunter · father of Blake')
}
assert.equal(section(make('Sanya','Blake','Blake의 엄마','son'),'Blake'),'부모')
assert.equal(section(make('Blake','Hunter','Hunter의 아들','father'),'Blake'),'부모')
// 같은 묶음이면 더 자세한 종류를 지킨다. 문장에서 못 읽으면 저장된 종류를 쓴다.
assert.equal(make('Kyle','Blake','Blake의 형제자매','younger_brother').relationType,'younger_brother')
assert.equal(make('Kyle','Blake','늘 챙겨 주는 사이','guardian').relationType,'guardian')
assert.equal(relation(make('민지','수아','민지 · 수아 — 부부',null)),'배우자')
console.log('kinship direction OK')
