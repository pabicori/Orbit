import assert from 'node:assert/strict';
import * as core from './core.js';
const normalized = core.parseReply(JSON.stringify({complete:true,changes:[
 {who:'민지',type:'인물 정보',text:'민지는 서울에서 태어났다.',source:'2',quote:'민지는 서울에서 태어났다.',basis:'narration'},
 {key:'대학 졸업',type:'사건',text:'민지는 2020년에 졸업했다.',source:3,links:[],quote:'민지는 2020년에 졸업했다.',basis:'서술'}
]}));
assert.equal(normalized.changes[0].type,'인물');
assert.equal(normalized.changes[0].source,2);
assert.deepEqual(normalized.changes[0].links,[]);
const db=core.fresh();
const chat=[{mes:'x',is_user:true},{mes:'y',is_user:true},{mes:'민지는 서울에서 태어났다.',is_user:true},{mes:'민지는 2020년에 졸업했다.',is_user:true}];
const merged=core.merge(db,chat,[2,3],JSON.stringify({complete:true,changes:normalized.changes}),false,{},false,['민지']);
assert.equal(merged.facts.length,2);
assert.equal(merged.report.applied,2);
console.log('format regression OK');
