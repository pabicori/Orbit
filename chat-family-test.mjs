// preview.14: 가족관계는 대화에서 벌어진 일로 정해진다. 출산, 결혼, 호칭, 입양을 읽고 꿈·가정·거짓은 걸러 낸다.
import assert from 'node:assert/strict'
import * as core from './core.js'
const R=(who,target,relationType,quote,source=0,basis='narration',role='relation')=>({key:who+'-'+target,type:'person',role,who,target,links:[target],relationType,direction:'subject_to_target',text:role==='relation'?relationType:'이혼',en:relationType+' of '+target,source,quote,basis})
const say=(...ms)=>ms.map(mes=>({mes,name:'RP',is_user:false}))
const go=(chat,rows,db=core.fresh(),mode='balanced',ids=chat.map((_,i)=>i))=>core.merge(db,chat,ids,JSON.stringify({complete:true,changes:rows}),false,{},false,['유저','RP'],mode)
const rel=db=>db.facts.filter(f=>f.role==='관계').map(f=>f.who+'>'+f.target+':'+f.relationType).sort()
const yes=(text,rows,want,...more)=>{const d=go(say(text,...more),rows);assert.deepEqual(rel(d),[want].flat().sort(),text+' / '+JSON.stringify((d.held||[]).map(h=>h.why)));return d}
const no=(text,row)=>assert.deepEqual(rel(go(say(text),[row])),[],text)
yes('민지는 진통 끝에 딸 서아를 낳았다. 남편 준이 아기를 안았다.',[R('서아','민지','daughter','민지는 진통 끝에 딸 서아를 낳았다.'),R('서아','준','daughter','남편 준이 아기를 안았다.'),R('민지','준','wife','남편 준이 아기를 안았다.')],['서아>민지:daughter','서아>준:daughter','민지>준:wife'])
yes('*마침내 그녀는* 아들을 낳았다. 민지가 울었다.',[R('도윤','민지','son','마침내 그녀는 아들을 낳았다.'),R('도윤','준','son','"도윤이라고 부르자."',1,'dialogue')],['도윤>민지:son','도윤>준:son'],'"도윤이라고 부르자." 준이 말했다.')
yes('민지와 준은 성당에서 결혼식을 올렸다.',[R('민지','준','spouse','민지와 준은 성당에서 결혼식을 올렸다.')],'민지>준:spouse')
yes('민지가 준을 불렀다. "여보, 오늘 늦어?"',[R('민지','준','wife','"여보, 오늘 늦어?"',0,'inference')],'민지>준:wife')
yes('Mina gave birth to a baby girl. Blake named her Lily.',[R('Lily','Mina','daughter','Mina gave birth to a baby girl.'),R('Lily','Blake','daughter','Blake named her Lily.')],['Lily>Blake:daughter','Lily>Mina:daughter'])
// 모델이 방향을 뒤집어도 원문을 따른다.
yes('준은 갓 태어난 딸 서아를 품에 안았다.',[R('준','서아','daughter','준은 갓 태어난 딸 서아를 품에 안았다.')],'서아>준:daughter')
yes('민지는 밤새 진통 끝에 서아를 낳았다.',[R('민지','서아','daughter','민지는 밤새 진통 끝에 서아를 낳았다.')],'서아>민지:daughter')
// 사실이 아닌 것
for(const t of ['민지는 꿈에서 딸 서아를 낳았다.','민지는 서아라는 딸을 낳고 싶었다.','준은 민지에게 결혼하자고 할 계획이었다. 둘은 결혼할 것이다.','민지는 준의 아내가 아니다.','민지는 준의 아내 행세를 했다.','민지와 준이 결혼하면 어떨까?'])no(t,R(t.includes('서아')?'서아':'민지',t.includes('서아')?'민지':'준',t.includes('서아')?'daughter':'wife',t.split('. ')[t.includes('할 계획')?1:0]))
no('민지는 웃었다.',R('민지','준','wife','준의 아내 민지'));no('민지는 딸을 낳았다.',R('서아','민지','daughter','민지는 딸을 낳았다.'))
assert.equal(rel(go(say('민지와 준은 결혼식을 올렸다.'),[R('민지','준','spouse','민지와 준은 결혼식을 올렸다.')],core.fresh(),'manual')).length,0)
// 이야기 진행: 연인 → 부부 → 이혼
let chat=say('민지는 준의 연인이다.','민지와 준은 결혼식을 올렸다.','민지와 준은 결국 이혼했다.')
let d=go(chat,[R('민지','준','partner','민지는 준의 연인이다.')],core.fresh(),'balanced',[0]);assert.deepEqual(rel(d),['민지>준:partner'])
d=go(chat,[R('민지','준','spouse','민지와 준은 결혼식을 올렸다.',1)],d,'balanced',[1]);assert.deepEqual(rel(d),['민지>준:spouse']);assert.equal(d.facts.length,1)
d=go(chat,[R('민지','준','spouse','민지와 준은 결국 이혼했다.',2,'narration','past_relation')],d,'balanced',[2]);assert.deepEqual(rel(d),[],JSON.stringify(d.held));assert.equal(d.facts[0].role,'과거 관계')
// 캐시트는 이야기 시작 전 설정이므로 대화가 이긴다.
d=core.mergeCard(core.fresh(),JSON.stringify({complete:true,changes:[{key:'민지 나이',type:'person',role:'age',who:'민지',text:'19',en:'19',links:[],quote:'나이: 19'}]}),1,['나이: 19'],[])
d=go(say('민지는 올해 스물넷, 24살이 되었다.'),[{key:'민지 나이',type:'person',role:'age',who:'민지',text:'24',en:'24',links:[],source:0,quote:'민지는 올해 스물넷, 24살이 되었다.',basis:'narration'}],d);assert.equal(d.facts.find(f=>f.role==='나이').text,'24')
// 이름 없는 아이에게 이름이 생기면 한 사람으로 합친다.
chat=say('민지는 건강한 아들을 낳았다.','둘은 아기의 이름을 도윤이라 지었다. 민지가 웃었다.')
d=go(chat,[R("민지's son",'민지','son','민지는 건강한 아들을 낳았다.')],core.fresh(),'balanced',[0]);assert.deepEqual(rel(d),['민지의 아들>민지:son'])
d=go(chat,[R('도윤','민지','son','둘은 아기의 이름을 도윤이라 지었다.',1)],d,'balanced',[1]);assert.deepEqual(rel(d),['도윤>민지:son'])
// 이름 없이 가족을 말해도 사용자의 가족을 주입한다.
{const k=(who,to,t)=>({key:who+to,who,type:'인물',role:'관계',links:[to],target:to,place:'',text:to+'의 '+t,relationType:t==='아들'?'son':'friend',direction:'subject_to_target',at:0})
const x={...core.fresh(),facts:[k('도윤','유저','아들'),k('하린','준','아들'),k('수아','유저','친구')]},ask=async q=>(await core.build(x,q,500,s=>s.length,null,0,{hubs:['유저']})).prompt
const p=await ask('우리 아들은 어디 갔어?');assert.match(p,/도윤/);assert.doesNotMatch(p,/하린|수아/);assert.doesNotMatch(await ask('밥 먹자'),/도윤/)}
console.log('chat family OK')
