import assert from 'node:assert/strict'
import {parse,current,hint,jobs} from './life.js'
const raw={sleepStart:'03:00',sleepEnd:'09:00',schedule:[{start:'22:00',end:'02:00',days:[5],activity:'야간 근무',availability:'busy'}]}
const p=parse(JSON.stringify(raw)),now={date:'2026-12-26',t:'01:00'}
assert.match(current(p,now),/야간/)
assert.equal(current(p,{...now,t:'02:00'}),'')
assert.equal(current(p,{...now,t:'04:00'}),'수면')
assert.throws(()=>parse(JSON.stringify({...raw,sleepStart:'01:00'})))
const c={name2:'E',chatMetadata:{asIsNext:{facts:[]}}}
Object.assign(p,{enabled:true,name:'N',jobs:jobs(c,'N')})
assert.equal(hint(c,[p],now,[]),'')
assert.match(hint(c,[p],now,[{mes:'N'}]),/야간/)
c.chatMetadata.asIsNext.facts.push({role:'직업',who:'N',text:'변경'})
assert.equal(hint(c,[p],now,[{mes:'N'}]),'')
