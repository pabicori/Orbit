import {matchesQuote} from './scene.js?v=0911'
import {pair} from './relation.js?v=0911'
import {plan} from './charm.js?v=0911'
import {categories,family} from './people.js?v=0911'
export const kinds=[...categories,'과거 사건','인물 관계','과거 경험','배경 설정','중요 사실','연대기']
export {loreRules as instruction} from './schema.js?v=0911'
const str=x=>typeof x==='string'?x.trim():''
const norm=x=>str(x).normalize('NFKC').toLowerCase().replace(/[\p{P}\s]/gu,'')
export function validDate(s){
 if(!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(s))return false
 const iso=(s+'-01-01').slice(0,10),d=new Date(iso)
 return Number.isFinite(+d)&&d.toISOString().slice(0,10)===iso
}
export function batches(entries){
 const groups=[]
 let group=[],size=0
 for(const entry of entries)for(let i=0;i<entry.content.length;){
  const content=entry.content.slice(i,i+6000)
  if(group.length>=6||size+content.length>6500){groups.push(group);group=[];size=0}
  group.push({...entry,content});size+=content.length
  if(i+6000>=entry.content.length)break
  i+=5700
 }
 if(group.length)groups.push(group)
 return groups
}
function dated(value,quote){
 const d=str(value)
 if(!validDate(d))return ''
 const nums=quote.match(/\d+/g)||[]
 if(!nums.includes(d.slice(0,4)))return ''
 const [year,month,day]=d.split('-')
 if(!month)return year
 const match=quote.match(new RegExp('(?:^|[^0-9])'+year+'(?:년|[-./])\\s*0?'+Number(month)+'(?![0-9])(?:[월./-]\\s*([0-9]{1,2})(?![0-9]))?'))
 if(!match)return ''
 if(day&&Number(day)!==Number(match[1]))return ''
 return d
}
export function candidates(data,entries){
 if(!Array.isArray(data?.items))throw Error('추출 결과 목록을 읽지 못했어요.')
 const rows=[]
 for(const x of data.items){
  const quote=str(x?.quote),has=e=>!!e&&matchesQuote(e.content,quote)
  // 번호가 틀려도 인용이 한 자료에만 있으면 그 자료로 본다.
  let src=Number.isInteger(x?.id)&&entries[x.id]
  if(quote&&!has(src)){const hits=entries.filter(has);src=hits.length===1?hits[0]:null}
  if(!src||!quote||!str(x.text)||!kinds.includes(x.kind))continue
  const people=[...new Set((Array.isArray(x.people)?x.people:[]).map(str).filter(Boolean))]
  const {book,uid,title}=src
  rows.push({detail:str(x.detail),en:str(x.en)||null,initial:[x.text,people[0],people[1],x.relation||'',x.kind].join('|'),relation:family.includes(x.relation)?x.relation:'',kind:x.kind,title:str(x.title)||str(x.text).slice(0,36),text:str(x.text),people:people.join(', '),when:str(x.when),date:dated(x.date,quote),source:{book,uid,title,quote},approved:false})
 }
 return rows
}
export function fact(r){
 const [who='',...others]=[...new Set(r.people.split(/[,，]/).map(str).filter(Boolean))]
 const rel=r.kind==='인물 관계',past=r.kind==='과거 관계',profile=categories.includes(r.kind)&&!past
 if(profile&&(!who||others.length))throw Error('인물 정보에는 대상 한 명을 지정하세요.')
 if((rel||past)&&(!who||others.length!==1||who.toLowerCase()===others[0].toLowerCase()))throw Error('관계에는 서로 다른 두 사람이 필요해요.')
 if(!str(r.title)||!str(r.text))throw Error('제목과 내용을 채워주세요.')
 if(rel&&others.length!==1)throw Error('인물 관계에는 두 이름을 쉼표로 구분해 주세요.')
 if(r.date&&!validDate(r.date))throw Error('날짜는 YYYY, YYYY-MM, YYYY-MM-DD 중 하나로 입력하세요.')
 const label=rel&&family.includes(r.relation)?r.relation:''
 const text=label?others[0]+'의 '+label:str(r.text)
 const en=r.initial===[r.text,who,others[0],r.relation||'',r.kind].join('|')?r.en:null
 return {en,key:profile?who+' '+r.kind:str(r.title),text,who,links:others,place:['거주지','근무지'].includes(r.kind)?text:'',role:rel?'관계':past||profile?r.kind:'기타',type:rel||profile?'인물':['배경 설정','중요 사실'].includes(r.kind)?'설정':'사건',origin:'lore',lock:true,pin:false,history:{...r.source,detail:label?(en&&r.detail||str(r.text)):'',kind:r.kind,date:r.date,when:str(r.when)}}
}
export function duplicate(f,existing){
 const p=pair(f)
 return existing.find(x=>{
  if(p&&p===(x.pair||pair(x)))return true
  if(norm(f.text)===norm(x.text)&&(!x.who||!f.who||norm(x.who)===norm(f.who)))return true
  return x.history&&x.history.book===f.history.book&&x.history.uid===f.history.uid&&x.history.quote===f.history.quote&&norm(x.key)===norm(f.key)
 })
}
export function prepare(db,rows){
 const seen=[...db.facts,...(db.tombs||[])],unique=[]
 for(const r of rows){
  const f=fact(r)
  if(duplicate(f,seen))continue
  unique.push({f});seen.push(f)
 }
 const result=plan(db,unique)
 result.skipped=rows.length-result.added.length
 return result
}
export function timeline(facts){
 return facts.filter(f=>f.type==='사건'||f.history?.date||f.history?.when).sort((a,b)=>(a.history?.date||'99999').localeCompare(b.history?.date||'99999','en',{numeric:true}))
}
