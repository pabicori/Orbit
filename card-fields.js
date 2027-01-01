import {family,relationKeys} from './people.js?v=0911'
const labels=new Map()
for(const [kind,words] of Object.entries({
 father:'father dad 아버지 아빠',mother:'mother mom 어머니 엄마',parent:'parents parent 부모 부모님',
 grandfather:'grandfather grandpa granddad grandaddy 할아버지 외할아버지',grandmother:'grandmother grandma 할머니 외할머니',grandparent:'grandparents 조부모 외조부모',
 child:'children kids child 자녀 자식',son:'son sons 아들',daughter:'daughter daughters 딸',
 spouse:'spouse 배우자',husband:'husband 남편',wife:'wife 아내',sibling:'siblings 형제자매',
 occupation:'occupation job profession 직업',affiliation:'affiliation 소속'
}))for(const word of words.split(' '))labels.set(word,kind)
const person=s=>/^(?:[A-ZÀ-Þ][\p{L}’'.-]*|[가-힣]{2,8})(?: [A-ZÀ-Þ][\p{L}’'.-]*){0,4}$/u.test(s)&&! /^(?:none|null|unknown|deceased|unnamed|미상|없음|불명|사망|미확인|비공개)$/i.test(s)
export function fields(input){
 const out=[]
 for(const c of [...input.characters,{name:input.user.name,description:input.user.persona}]){
  for(const raw of [c.description,c.personality,c.scenario]){
   let owner=c.name
   for(const line of String(raw||'').split(/\r?\n/)){
    const text=line.replace(/[*_`"]/g,'').replace(/^\s*[-•#>]+\s*/,'').trim()
    const m=text.match(/^([^:：]{1,65})[:：]\s*(.+)$/)
    if(!m){
     if(text===c.name||text==='['+c.name+']'){owner=c.name;continue}
     if(/^(?:#+\s|\[)/.test(line.trim())&&!/family|relatives|profile|personal|basic|relationships|가족|기본|인물 정보/i.test(text))owner=null
     continue
    }
    let key=m[1].trim(),value=m[2].replace(/[,;]$/,'').trim()
    if(/^(?:full name|name|이름|성명)$/i.test(key)){owner=person(value)?(value.split(' ').includes(c.name)?c.name:value):null;continue}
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
    if(['occupation','affiliation'].includes(type)){
     if(value.length<85)out.push({who,key:who+' '+(type==='occupation'?'직업':'소속'),type:'person',role:type,text:value,quote:line.trim(),links:[]})
     continue
    }
    for(const relative of value.split(/\s*(?:,|&|;|\/| and | 및 )\s*/)){
     if(!person(relative)||relative===who)continue
     const label=family[relationKeys.indexOf(type)]
     out.push({who:relative,target:who,links:[who],relationType:type,direction:['sibling','spouse'].includes(type)?'mutual':'subject_to_target',key:relative+' · '+who+' 관계',role:'relation',type:'person',text:who+'의 '+label,en:type+' of '+who,quote:line.trim()})
    }
   }
  }
 }
 return out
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
