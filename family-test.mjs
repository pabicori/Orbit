import assert from 'node:assert/strict'
import {fields,batches} from './card-fields.js'
import {cards} from './people.js'
import {fresh,mergeCard} from './core.js'
const input={characters:[{name:'Hunter',description:'x'.repeat(13000)+'\n'+`Richard: His grandpa, goes by grandaddy
- Nana: His grandma
- Elizabeth: His mom, goes by Bitsy by close friends
- Wade: His father
Occupation: NFL player`},{name:'Sanya',description:'Children: Aiden, Ben\nCole: Her husband'}],user:{}}
const db=mergeCard(fresh(),'{"complete":true,"changes":[]}',1,input.characters.map(c=>c.description),fields(input))
const labels=name=>cards(db.facts).find(x=>x.name===name).rows.map(x=>x.label)
assert.deepEqual(labels('Hunter'),['부모','부모','조부모','조부모','직업'])
assert.deepEqual(labels('Sanya'),['자녀','자녀','배우자'])
assert.ok(labels('Richard').includes('손주'))
assert.ok(!cards(db.facts).some(x=>x.name==='Bitsy'))
assert.ok(batches(input).length>=4)
