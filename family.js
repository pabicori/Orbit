import {matchesQuote} from './scene.js?v=0914'
import {family,relationKeys,relation,section} from './people.js?v=0914'
import {keyOf,pair} from './relation.js?v=0914'
/*
 * 대화에서 벌어진 일로 생긴 가족관계를 확정한다.
 * 누가 누구인지는 앞뒤 대화를 읽은 모델이 판단하고, 여기서는 지어낸 내용과 꿈·가정·거짓말만 걸러 낸다.
 */
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ')
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const children=['son','daughter','child','adopted_son','adopted_daughter'],parents=['father','mother','parent','adoptive_father','adoptive_mother'],couple=['spouse','husband','wife','partner']
const both=['friend','spouse','partner','colleague','enemy','sibling']
const sign=/낳|출산|태어|분만|산통|진통|득남|득녀|아기|아이|갓난|신생아|쌍둥이|결혼|혼인|신혼|부부|신랑|신부|서약|청첩|약혼|입양|양자|양녀|호적|여보|당신의 사람|아내|남편|마누라|와이프|배우자|딸|아들|자식|자녀|엄마|아빠|어머니|아버지|어미|아비|부모|할머니|할아버지|손자|손녀|손주|형제|자매|남매|오빠|누나|언니|동생|친형|삼촌|이모|고모|조카|사촌|연인|애인|사귀|사귄|교제|친구|절친|동료|상사|부하|후견|보호자|원수|\b(?:birth|born|bab(?:y|ies)|newborn|infant|twins?|deliver(?:ed|y)|labou?r|pregnan\w+|married|marry|marriage|wedding|wed|vows?|bride|groom|spouse|husband|wife|engaged|fianc[eé]e?|adopt\w*|son|daughter|child|children|kids?|mom|mum|mommy|mama|mother|dad|daddy|papa|father|parents?|grand\w+|brother|sister|siblings?|uncle|aunt|cousin|niece|nephew|lovers?|girlfriend|boyfriend|dating|couple|friends?|colleagues?|cowork\w+|boss|guardian|ward|enem(?:y|ies)|rivals?)\b/i
const naming=/이름|부르|불렀|불러|불린|짓|지었|named?\b|call(?:ed)?\b/i
// 사실이 아닐 수 있는 문장
const unreal=/꿈(?:에서|속|을 꾸|이었)|악몽|처럼|마치|듯(?:이|한|했)|같은 존재|만약|(?:으|이|하|했|였|었|다)?[라하했]면|(?:으)?면 (?:어떨|좋)|행세|위장|가짜|거짓|척(?:했|하|을)|연기(?:했|하)|소문|의심|착각|오해|상상|공상|농담|계획|예정|낳고 싶|결혼하고 싶|결혼할|낳을|입양할|태어날|(?:낳|결혼하|입양하|혼인하)지 (?:않|못|말)|아니(?:다|야|었|라|에요|지)|아닌|아닐|헤어|이혼|파혼|전 ?(?:남편|아내|부인|여자친구|남자친구|연인)|였던|\b(?:dream\w*|nightmare|as if|as though|like an? |like (?:his|her|their|my) |imagin\w+|pretend\w*|fake|plan(?:s|ned|ning)?|would|could|might|maybe|perhaps|if|wish\w*|hope[sd]?|want(?:s|ed)? to|someday|will (?:be|marry|have)|going to|not|never|isn['’]t|wasn['’]t|aren['’]t|ex|former|divorc\w+|broke up|rumou?r\w*|jok(?:e|ing|ed))\b/i
const address=/(?:여보|자기야|엄마|아빠|어머니|아버지|아들|딸|형|오빠|누나|언니)[,!~….]|\b(?:honey|darling|mom|mommy|dad|daddy|son)[,!.]/i
const child=/(?:의|['’]s) ?(?:아기|아이|딸|아들|첫째|둘째|셋째|막내|쌍둥이|baby|child|son|daughter)$/i
/** 아직 이름이 없는 아이: "민지의 아들" */
export const unnamed=s=>child.test(String(s||''))
const sentences=s=>String(s||'').split(/(?<=[.!?。！？…]["”」』]?)\s+|\n+/).filter(x=>x.trim())
const flat=s=>norm(s).replace(/[\s\p{P}\p{S}]/gu,'')
/** 이름이 대화나 이미 아는 인물에 실제로 나오는지 본다. */
function known(name,texts,people){
 const plain=String(name).replace(child,''),parts=[plain,...plain.split(/\s+/).filter(p=>p.length>1)]
 if(people.some(p=>norm(p)===norm(plain)))return true
 return texts.some(t=>parts.some(p=>/^[\x00-\x7f]+$/.test(p)?new RegExp('(?<![a-z])'+esc(p)+'(?![a-z])','i').test(t):t.includes(p)))
}
const group=type=>children.includes(type)?'child':parents.includes(type)?'parent':couple.includes(type)?'couple':type
const kin=Object.keys(keyOf).filter(w=>/[가-힣]/.test(w)&&!/·| /.test(w)).sort((a,b)=>b.length-a.length).join('|')
const en={son:'son',daughter:'daughter',father:'father',mother:'mother',wife:'wife',husband:'husband'}
/** 원문이 방향을 분명히 말하면 모델 답변보다 원문을 따른다. "딸 서아"의 서아는 딸이고, 아이를 낳은 사람은 부모다. */
function reversed(a,b,type,quote){
 const g=group(type)
 if(!['child','parent'].includes(g))return false
 const named=n=>{
  const w=quote.match(new RegExp('(?:^|[^가-힣])('+kin+') '+esc(n),'u'))?.[1]??quote.match(new RegExp('\\b(son|daughter|father|mother),? (?:named |called )?'+esc(n),'i'))?.[1]?.toLowerCase()
  return w?group(keyOf[w]||en[w]):''
 }
 const birth=n=>new RegExp(esc(n)+'(?:은|는|이|가) [^.!?]*낳|'+esc(n)+' (?:\\w+ )?(?:gave birth|delivered)','iu').test(quote)
 const other=g==='child'?'parent':'child'
 return named(a)===other||named(b)===g||(g==='child'?birth(a):birth(b))
}
const localChild={son:'아들',daughter:'딸',child:'아이',baby:'아이'}
/** 이름 없는 아이의 표기를 한 가지로 맞춘다: "민지's son" → "민지의 아들" */
export function nameless(f){
 const put=s=>String(s).replace(/['’]s (son|daughter|child|baby)$/i,(_,w)=>'의 '+localChild[w.toLowerCase()])
 const before=f.who;f.who=put(f.who);f.links=(f.links||[]).map(put)
 if(before!==f.who)f.key=f.who+' 관계'
}
/** 이혼이나 이별이 확인됐는지 본다. 결과 형식은 chatRelation과 같다. */
export function ended(f,quote,raw,texts,people){
 const b=f.links?.find(n=>norm(n)!==norm(f.who))
 if(!f.who||!b||!quote||!matchesQuote(raw,quote)||![f.who,b].every(n=>known(n,texts,people)))return null
 if(!/이혼|헤어졌|헤어진|파혼|갈라섰|결별|divorc|broke up|broken up|separated|ended (?:it|things)/i.test(quote))return null
 const rest=quote.replace(/이혼|헤어|파혼|divorc\w*|broke up|former|ex\b/gi,' ')
 if(unreal.test(rest)||/[?？]|하자|할까|싶|할 거|하겠/.test(quote))return '실제로 끝난 관계인지 확인 필요'
 f.evidence=quote
 return ''
}
/**
 * 확정할 수 있으면 entry를 정리해 ''를, 아니면 이유를 돌려준다. null은 근거가 없어 버린다는 뜻이다.
 * near는 근거 메시지와 그 앞뒤 메시지, people은 이미 아는 인물이다.
 */
export function chatRelation(f,quote,raw,near,texts,people){
 const a=f.who,b=f.links?.find(n=>norm(n)!==norm(a)),type=f.relationType
 if(!a||!b)return null
 const quoted=quote&&matchesQuote(raw,quote)
 if(![a,b].every(n=>known(n,texts,people)))return quoted?'대화에서 인물 이름을 확인할 수 없어요':null
 if(!sign.test(quote)&&!near.some(t=>sign.test(t)))return null
 if(!quoted)return '원문 인용이 정확하지 않아요'
 if([a,b].some(s=>s.length>70||/^(그|그녀|나|너|우리|아이|아기|he|she|they|i|you|baby)$/i.test(s)))return '실명 확인 필요'
 if(!type||!relationKeys.includes(type))return '관계 종류 확인 필요'
 const q=flat(quote),hosts=sentences(raw).filter(s=>{const c=flat(s);return c&&(c.includes(q)||q.includes(c))})
 const said=hosts.length?hosts:[quote]
 if(said.some(s=>unreal.test(s)))return '꿈·가정·거짓·끝난 관계인지 확인 필요'
 if(said.some(s=>/[?？]/.test(s)&&!address.test(s)))return '질문이라 사실 여부 확인 필요'
 const [who,target]=reversed(a,b,type,quote)?[b,a]:[a,b],label=family[relationKeys.indexOf(type)],mutual=both.includes(type)
 Object.assign(f,{who,target,links:[target],relationType:type,direction:mutual?'mutual':'subject_to_target',type:'인물',role:'관계',key:who+' · '+target+' 관계',place:'',text:target+'의 '+label,en:type.replace(/_[mf]$/,'').replaceAll('_',' ')+' of '+target,evidence:quote})
 return ''
}
/** 이야기가 진행되며 자연스럽게 바뀐 관계인지 본다. 연인이 부부가 되는 것은 바로 반영하고, 부모가 배우자가 되는 것은 확인한다. */
export function progresses(old,entry){
 if(!old||old.role!=='관계'||old.lock||old.pin)return false
 if(old.origin==='card')return true
 const a=relation(old),b=relation(entry)
 if(!a||!b)return false
 const A=section(old,entry.who),B=section(entry,entry.who)
 return A===B||A==='기타 관계'
}
/** "민지의 아들"로 적어 둔 아이에게 이름이 생기면 같은 아이로 합친다. */
export function christen(db,entry,near){
 if(entry.role!=='관계'||!children.includes(entry.relationType)||unnamed(entry.who)||!near.some(t=>naming.test(t)))return
 const parent=norm(entry.links[0]),mates=new Set([parent])
 for(const f of db.facts)if(pair(f)&&couple.includes(f.relationType)){const s=[norm(f.who),norm(f.links[0])];if(s.includes(parent))s.forEach(n=>mates.add(n))}
 if(db.facts.some(f=>norm(f.who)===norm(entry.who)&&pair(f)))return
 const rows=db.facts.filter(f=>pair(f)&&unnamed(f.who)&&children.includes(f.relationType)&&mates.has(norm(f.links[0]))&&(f.relationType===entry.relationType||[f.relationType,entry.relationType].includes('child')))
 const names=[...new Set(rows.map(f=>f.who))]
 if(names.length!==1)return
 const old=names[0],put=s=>typeof s==='string'?s.replaceAll(old,entry.who):s
 for(const f of db.facts)if(f.who===old||f.links?.includes(old)||f.key.includes(old)){f.who=put(f.who);f.links=(f.links||[]).map(put);f.key=put(f.key);f.text=put(f.text);f.target=put(f.target);if(f.en?.includes(old))f.en=put(f.en);delete f.personId;delete f.targetId}
}
