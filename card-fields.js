import {family,relationKeys} from './people.js?v=0913'
import {keyOf} from './relation.js?v=0913'
const labels=new Map()
for(const [kind,words] of Object.entries({
 father:'father dad 아버지 아빠',mother:'mother mom 어머니 엄마',parent:'parents parent 부모 부모님',
 grandfather:'grandfather grandpa granddad grandaddy 할아버지 외할아버지',grandmother:'grandmother grandma 할머니 외할머니',grandparent:'grandparents 조부모 외조부모',
 child:'children kids child 자녀 자식',son:'son sons 아들',daughter:'daughter daughters 딸',
 spouse:'spouse 배우자',husband:'husband 남편',wife:'wife 아내',sibling:'siblings 형제자매',
 age:'age 나이',birthday:'birthday birthdate dob 생일 생년월일',birthplace:'birthplace hometown 출신지 고향',
 occupation:'occupation job profession 직업',affiliation:'affiliation 소속'
}))for(const word of words.split(' '))labels.set(word,kind)
const person=s=>/^(?:[A-ZÀ-Þ][\p{L}’'.-]*|[가-힣]{2,8})(?: [A-ZÀ-Þ][\p{L}’'.-]*){0,4}$/u.test(s)&&! /^(?:none|null|unknown|deceased|unnamed|미상|없음|불명|사망|고인|별세|이혼|미확인|비공개|회사원|사업가|의사|변호사|교사|교수|주부|공무원|군인|경찰|요리사|농부|작가|가수|배우)$/i.test(s)
const single={age:'나이',birthday:'생년월일',birthplace:'출신지',occupation:'직업',affiliation:'소속'}
const uncertain=/\b(?:step|adoptive|adopted|foster|ex|former|late)\b|양부|양모|양아|의붓|새(?:아버지|어머니|아빠|엄마)|전 ?(?:남편|아내)|이혼/i
// 괄호 안의 나이·직업 설명은 이름이 아니다. 양부모나 전 배우자 같은 단서가 있으면 건드리지 않는다.
const bare=s=>uncertain.test(s)?s:s.replace(/\s*\([^()]*\)/g,'')
/** lines를 주면 줄마다 누구에 대한 내용인지도 적는다. */
export function fields(input,lines=[]){
 const out=[]
 for(const c of [...input.characters,{name:input.user.name,description:input.user.persona}]){
  for(const raw of [c.description,c.personality,c.scenario]){
   let owner=c.name
   const known=new Set([c.name])
   for(const line of String(raw||'').split(/\r?\n/)){
    const text=line.replace(/[*_`"]/g,'').replace(/^\s*[-•#>]+\s*/,'').trim()
    const m=text.match(/^([^:：]{1,65})[:：]\s*(.+)$/)
    const at={text:line.trim(),names:[]};lines.push(at);at.names=owner?owner===c.name?known:[owner]:[]
    if(!m){
     if(text===c.name||text==='['+c.name+']'){owner=c.name;continue}
     if(/^(?:#+\s|\[)/.test(line.trim())&&!/family|relatives|profile|personal|basic|relationships|가족|기본|인물 정보/i.test(text))owner=null
     continue
    }
    let key=m[1].trim(),value=m[2].replace(/[,;]$/,'').trim()
    if(/^(?:full name|name|이름|성명)$/i.test(key)){const v=bare(value);owner=person(v)?(v.split(' ').includes(c.name)?c.name:v):null;if(owner&&known.size===1&&lines.filter(l=>l.names===known).length<=2){known.add(owner)};continue}
    const reversed=value.match(/^(?:his|her|their|my)\s+([a-z]+)(?=\s*[,.;(–—-]|$)/i)
    if(reversed&&owner&&person(key)&&labels.has(reversed[1].toLowerCase())){
     const alias=value.match(/\bgoes by\s+([A-Za-z’'-]+)/i)?.[1]
     if(alias)out.push({who:key,type:'person',role:'alias',key:key+' 별칭',links:[alias],text:alias,en:'also called '+alias,quote:line.trim()})
     value=key;key=reversed[1]
    }
    const named=key.match(/^(.+?)(?:['’]s |의 )(.+)$/)
    const who=named?named[1]:owner
    const type=labels.get((named?.[2]||key).toLowerCase())
    if(!who||!type||/unknown|none|미상|미확인|없음|\?|\{\{|\[|\]/i.test(value))continue
    if(single[type]){
     if(value.length<85)out.push({who,key:who+' '+single[type],type:'person',role:type,text:value,quote:line.trim(),links:[]})
     continue
    }
    for(const relative of bare(value).split(/\s*(?:,|&|;|\/| and | 및 )\s*/)){
     if(!person(relative)||relative===who)continue
     const label=family[relationKeys.indexOf(type)]
     out.push({who:relative,target:who,links:[who],relationType:type,direction:['sibling','spouse'].includes(type)?'mutual':'subject_to_target',key:relative+' · '+who+' 관계',role:'relation',type:'person',text:who+'의 '+label,en:type+' of '+who,quote:line.trim()})
    }
   }
  }
 }
 return out
}
const words={...Object.fromEntries([...labels].filter(([,t])=>!single[t]))}
for(const [w,t] of Object.entries(keyOf))words[w]??=t
Object.assign(words,{'older brother':'sibling','younger brother':'younger_brother','older sister':'sibling','younger sister':'younger_sister',brother:'sibling',sister:'sibling',friend:'friend','best friend':'friend',boyfriend:'partner',girlfriend:'partner',partner:'partner',친형:'older_brother_m',친오빠:'older_brother_f',친누나:'older_sister_m',친언니:'older_sister_f',친아버지:'father',친어머니:'mother',친부:'father',친모:'mother'})
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const kinWords=Object.keys(words).sort((a,b)=>b.length-a.length).map(esc).join('|')
const kinRx=()=>new RegExp('(?<![\\p{L}])('+kinWords+')(?![A-Za-z])(?=$|[^\\p{L}]|은|는|이|가|인|와|과|랑|의|을|를|도|이자)','giu')
const shaky=/아니|않|아닌|없|처럼|만약|소문|가짜|행세|추정|의심|옛|예전|한때|[?？]|\b(?:not|never|no|maybe|perhaps|possibly|like|ex|former|formerly|once|fake|might|rumou?red|allegedly|claims?|unknown)\b/i
const same=(a,b)=>a.toLowerCase()===b.toLowerCase()||a.length>1&&b.toLowerCase().split(' ').includes(a.toLowerCase())||b.length>1&&a.toLowerCase().split(' ').includes(b.toLowerCase())
/** 캐시트 안에서는 "Family: Hunter (father)"처럼 주인 이름을 생략한다. 줄의 주인이 분명하고 이름 옆에 관계가 적혀 있을 때만 원문의 관계로 확정한다. */
export function cardRelation(f,quote,lines){
 const q=String(quote||'').trim(),b=f.links?.find(n=>n!==f.who)
 if(!q||!f.who||!b)return null
 const hits=lines.filter(l=>l.text.includes(q)||q.includes(l.text)&&l.text.length>5&&(l.text.includes(f.who)||l.text.includes(b)))
 if(!hits.length||new Set(hits.map(l=>[...l.names].join('|'))).size!==1)return null
 const line=hits[0],names=[...line.names]
 const mine=n=>names.some(o=>same(n,o)),other=mine(f.who)&&!mine(b)?b:mine(b)&&!mine(f.who)?f.who:null
 if(!other)return null
 const owner=other===b?f.who:b
 const masked=line.text.replace(/[*_`"'’]/g,c=>/['’]/.test(c)?"'":' ').replace(/\([^()]*\)/g,s=>s.replace(/[,;]/g,' '))
 const colon=masked.search(/[:：]/),head=colon>=0?masked.slice(0,colon):''
 const listed=colon>=0&&colon<40||/^\s*(?:[-•#>\[]|\S+(?: \S+){0,2} ?\()/.test(line.text)
 const part=(listed?(colon>=0?masked.slice(colon+1):masked):masked).split(listed?/[,;/|+]|\.\s|(?<=\))\s+(?:and|및)\s+/:/[.!?;]\s*/).find(s=>s.includes(other))??(head.includes(other)?masked:null)
 if(part==null||shaky.test(part)||uncertain.test(part))return null
 const at=part.indexOf(other),found=[...part.replace(other,' '.repeat(other.length)).matchAll(kinRx())]
 let word
 if(listed){
  const set=new Set(found.map(m=>words[m[1].toLowerCase()]))
  if(set.size>1)return null
  word=found[0]
  // "Kyle's father Bob"처럼 다른 사람의 가족이면 이 캐릭터의 가족이 아니다.
  if(word){const pre=part.slice(0,word.index).match(/([\p{L}]+)(?:'s|의)\s*$/u)?.[1];if(pre&&!mine(pre)&&!/^(?:his|her|their|그|그녀|본인|자신)$/i.test(pre))return null}
  if(word&&new RegExp(esc(other)+"(?:'s|의) ").test(part))return null
  if(!word&&head){const t=words[head.trim().toLowerCase()];if(t)word=[head,head.trim()]}
 }else{
  const who=names.map(esc).join('|')
  const m=part.match(new RegExp('(?:'+who+')(?:은|는|이|가|의)? *(?:그의 |자신의 |친)?('+kinWords+')(?:인)? +'+esc(other),'iu'))||part.match(new RegExp('(?:'+who+")(?: [a-z]+){0,6} (?:his|her|their) ("+kinWords+'),? '+esc(other),'u'))
  word=m&&[m[0],m[1]]
 }
 const type=word&&words[word[1].toLowerCase()]
 return type?{who:other,target:owner,type}:null
}
/** 저장하기 전에 {{char}}, {{user}}를 실제 이름으로 바꾼다. */
export function fill(input){
 const user=input.user?.name||'',main=input.characters[0]?.name||''
 const sub=(s,char)=>String(s||'').replace(/\{\{char\}\}|<char>|<bot>/gi,char).replace(/\{\{user\}\}|<user>/gi,user||'{{user}}')
 return {characters:input.characters.map(c=>({...c,description:sub(c.description,c.name),personality:sub(c.personality,c.name),scenario:sub(c.scenario,c.name)})),user:{...input.user,persona:sub(input.user?.persona,main)}}
}
export function batches(input){
 const parts=[]
 for(const c of [...input.characters,{name:input.user.name,persona:input.user.persona}]){
  let block={name:c.name},size=0
  function flush(){
   if(size)parts.push({characters:'persona' in c?[]:[block],user:'persona' in c?block:{name:input.user.name}})
   block={name:c.name};size=0
  }
  for(const [k,v] of Object.entries(c)){
   if(k==='name')continue
   let s=v||''
   while(s){
    let n=Math.min(6000-size,s.length)
    if(n<s.length)n=s.lastIndexOf('\n',n-1)+1||n
    block[k]=s.slice(0,n);size+=n;s=s.slice(n)
    if(s||size>=6000)flush()
   }
  }
  flush()
 }
 return parts
}
