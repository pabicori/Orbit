const DAY=86400000
const MONTHS='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const DECO='(?:<[^>\\n]{0,80}>|[*_~`\\s])*'
const WEEK='(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\\.?|[월화수목금토일]요일)'
const MON='('+MONTHS.join('|')+')[a-z]*\\.?'
// 2026-12-25 · 2026년 12월 25일 · December 25, 2026 · 25 December 2026
const DATE='(?:'+WEEK+'[,\\s]*)?(?:(\\d{4})\\s*(?:[./-]|년)\\s*(\\d\\d?)\\s*(?:[./-]|월)\\s*(\\d\\d?)(?!\\d)\\s*일?|'+MON+'\\s+(\\d\\d?)(?:st|nd|rd|th)?,?\\s+(\\d{4})|(\\d\\d?)(?:st|nd|rd|th)?\\s+'+MON+',?\\s+(\\d{4}))'
const TIME='(?:(오전|오후)\\s*)?(\\d\\d?)(?::([0-5]\\d)(?::[0-5]\\d)?|\\s*시(?!간)(?:\\s*([0-5]?\\d)\\s*분)?)(?!\\d)(?:\\s*([ap])\\.?m\\b\\.?)?'
// 날짜 바로 뒤의 요일과 시각
const TAIL='\\.?\\s*(?:[(\\[]\\s*(?:'+WEEK+'|[월화수목금토일])\\s*[)\\]]|'+WEEK+')?'
const INLINE=TAIL+'[\\s,|·•/@\\-\\p{Extended_Pictographic}\\uFE0F]*'+TIME
const LABEL=new RegExp('(?<![a-z])(?:Date|날짜|일자|일시)(?:\\s*[/&·]\\s*(?:Time|시간|시각))?'+DECO+'[:：]'+DECO+DATE,'gi')
const CLOCK=new RegExp('(?<![a-z])(?:Time|시간|시각)'+DECO+'[:：]'+DECO+TIME,'i')
const AFTER=new RegExp('^'+INLINE,'iu')
// 라벨이 없는 날짜는 첫 줄이 머리글 형태일 때만 인정한다. 본문 속 날짜는 과거 회상일 수 있다.
const HEADER=new RegExp('^[^\\p{L}\\p{N}]*'+DATE+'(?=(?:'+INLINE+'|'+TAIL+')\\s*(?:$|[|\\]·•/】」)*_~`]))','iu')

function readDate(m){
 const [y,mo,d]=m[1]?[m[1],m[2],m[3]]:m[4]?[m[6],MONTHS.indexOf(m[4].toLowerCase())+1,m[5]]:[m[9],MONTHS.indexOf(m[8].toLowerCase())+1,m[7]]
 const date=[y,String(mo).padStart(2,'0'),d.padStart(2,'0')].join('-')
 const n=Date.parse(date)
 return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===date?{date,n}:null
}
function readTime(m){
 if(!m)return ''
 let h=+m[2]
 const half=m[1]==='오전'||m[5]?.toLowerCase()==='a'?'a':m[1]||m[5]?'p':''
 if(half==='a'&&h>12||h>23)return ''
 if(half==='a'&&h===12)h=0
 if(half==='p'&&h<12)h+=12
 return String(h).padStart(2,'0')+':'+(m[3]||m[4]||'0').padStart(2,'0')
}
function read(s){
 let found,m
 for(m of s.matchAll(LABEL))if(found=readDate(m))break
 if(found){
  const rest=s.slice(m.index+m[0].length)
  const line=s.lastIndexOf('\n',m.index)
  const before=s.slice(line>0?s.lastIndexOf('\n',line-1)+1:0,m.index)
  return {...found,t:readTime(rest.match(CLOCK)||rest.match(AFTER)||before.match(CLOCK))}
 }
 const first=s.split('\n').map(x=>x.replace(/<[^>]{0,200}>/g,'').trim()).find(x=>/[\p{L}\p{N}]/u.test(x))
 m=first?.match(HEADER)
 if(!m||!(found=readDate(m)))return
 const rest=first.slice(m[0].length)
 return {...found,t:readTime(rest.match(CLOCK)||rest.match(AFTER))}
}
const cache=new Map()
export function stamp(s){
 if(!cache.has(s)){
  if(cache.size>8000)cache.clear()
  cache.set(s,read(s))
 }
 return cache.get(s)
}

// 날짜 반복: "15" 매월 15일, "말일" 매월 말일, "12-25" 매년 12월 25일, "a~b" 구간
export function normalizeDates(s=''){
 const one=x=>{
  if(/^(?:매월)?말일$/.test(x))return '말일'
  let m=x.match(/^(?:매월)?(\d\d?)일?$/)
  if(m)return +m[1]>=1&&+m[1]<=31?m[1].padStart(2,'0'):null
  m=x.match(/^(?:매년)?(\d\d?)(?:[-/.]|월)(\d\d?)일?$/)
  if(!m||+m[1]<1||+m[1]>12||+m[2]<1||+m[2]>new Date(Date.UTC(2024,+m[1],0)).getUTCDate())return null
  return m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0')
 }
 const out=[]
 for(const token of String(s).replace(/\s/g,'').split(',').filter(Boolean)){
  const ends=token.split('~').map(one)
  if(ends.length>2||ends.includes(null)||ends.length===2&&ends[0].includes('-')!==ends[1].includes('-'))return null
  out.push(ends.join('~'))
 }
 return out.join(',')
}
export function applies(r,date){
 if(!r.on||r.from&&date<r.from||r.to&&date>r.to)return false
 if(r.days&&!r.days.includes('일월화수목금토'[new Date(date).getUTCDay()]))return false
 if(r.months&&!r.months.split(',').map(Number).includes(+date.slice(5,7)))return false
 if(!r.dates)return true
 const last=String(new Date(Date.UTC(+date.slice(0,4),+date.slice(5,7),0)).getUTCDate())
 return r.dates.split(',').some(token=>{
  const [a,b=a]=token.split('~')
  const x=a.includes('-')?date.slice(5):date.slice(8),from=a==='말일'?last:a
  if(b==='말일')return x>=from
  return from<=b?x>=from&&x<=b:x>=from||x<=b
 })
}

// AI 답변에서 JSON 배열만 골라낸다. 앞뒤 설명, 코드 블록, 사고 과정은 무시한다.
export function parseList(answer){
 const s=answer.replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi,'')
 let empty=false
 for(let i=s.indexOf('[');i>=0;i=s.indexOf('[',i+1)){
  let depth=0,quoted=false
  for(let j=i;j<s.length;j++){
   const c=s[j]
   if(quoted){if(c==='\\')j++;else if(c==='"')quoted=false;continue}
   if(c==='"')quoted=true
   else if(c==='[')depth++
   else if(c===']'&&!--depth){
    try{
     const list=JSON.parse(s.slice(i,j+1))
     if(!list.length)empty=true
     else if(list.every(x=>x&&typeof x==='object'&&!Array.isArray(x)))return list
    }catch{}
    break
   }
  }
 }
 if(empty)return []
 throw Error('AI 답변에서 일정 목록을 읽지 못했어요. 답변이 중간에 잘렸다면 최대 응답 길이를 늘리거나 원문을 나눠서 다시 분석해 주세요.')
}
export function expand(rules){
 return rules.flatMap(r=>r.people?.length?r.people.map(person=>({...r,id:r.id+'@'+encodeURIComponent(person),target:person+' · '+r.target,person})): [r])
}
export function instant(now){
 return now?.t?Date.parse(now.date+'T'+now.t+'Z'):NaN
}
// 이어 온 기록은 새 채팅의 첫 메시지에 붙고, 인사말을 바꾸거나 고쳐도 남는다.
const on=(x,i,m)=>x.i===i&&(x.text===m.mes||x.carried&&i===0)
export function timeAt(marks,i,m){
 const mine=marks.filter(x=>x.clock&&on(x,i,m))
 return stamp(mine.findLast(x=>!x.carried)?.clock||m.mes||'')||stamp(mine.findLast(x=>x.carried)?.clock||'')
}
/** 이전 채팅에서 아직 유효한 일정 기록만 골라 새 채팅의 첫 메시지로 옮긴다. */
export function carryOver(marks,chat){
 let now
 const live=new Map()
 chat.forEach((m,i)=>{
  now=timeAt(marks,i,m)||now
  for(const x of marks)if(x.key&&on(x,i,m)){live.delete(x.key);live.set(x.key,x)}
 })
 const since=now&&new Date(Date.parse(now.date)-2*DAY).toISOString().slice(0,10)
 const keep=[...live.values()].filter(x=>['진행','연기'].includes(x.status)||since&&x.key.split('/')[1]>=since)
 const w=marks.at(-1)?.w
 return [...(now?[{w,clock:'Date: '+now.date+(now.t?' Time: '+now.t:'')}]:[]),...keep].map(x=>({...structuredClone(x),i:0,text:'',carried:true}))
}
export function evaluate(rules,chat,marks=[],history=[]){
 rules=expand(rules)
 let floor=0,now,events=new Map(),running=new Map()
 for(const [i,m] of chat.entries()){
  const a=marks.filter(x=>on(x,i,m))
  const next=timeAt(a,i,m)
  if(!m.is_user&&!m.is_system&&i>0&&now){for(const [k,v] of events)if(v.time)events.delete(k)}
  if(next&&(!now||next.date+next.t!==now.date+now.t)){
   if(now&&next.date+next.t<now.date+now.t){floor=i;events.clear();running.clear()}
   const prev=now;now=next
   const {date,t}=now
   for(const [k,v] of events)if(!v.time||prev?.date!==date)events.delete(k)
   // 24시간 이내로 흐른 경우 자정을 넘더라도 그 사이의 시각을 모두 확인한다. 더 큰 도약은 정각만 인정한다.
   const end=instant(now),begin=instant(prev),near=end>begin&&end-begin<=DAY
   for(const day of near&&prev.date!==date?[prev.date,date]:[date])for(const r of rules){
    if(!applies(r,day))continue
    for(const time of r.times?r.times.split(','):['']){
     const at=time&&Date.parse(day+'T'+time+'Z')
     if(time?!(near?at>begin&&at<=end:day===date&&time===t):day!==date)continue
     const key=[r.id,day,time].join('/')
     events.set(key,{key,r,status:time?'시각 도달':'조건 확인',time:day===date?time:day+' '+time})
    }
   }
  }
  for(const x of a.filter(x=>x.key)){
   if((x.status==='진행'||x.status==='연기'&&x.until)&&now)running.set(x.key,x)
   else running.delete(x.key)
  }
 }
 if(!now)return []
 const all=chat.flatMap((m,i)=>marks.filter(x=>i>=floor&&on(x,i,m)&&x.key))
 for(const [key,x] of running){
  const r=rules.find(r=>r.on&&key.startsWith(r.id+'/'))
  if(!r)continue
  if(x.status==='연기'){
   events.delete(key)
   if(instant(now)>=x.until)events.set(key,{key,r,status:'연기 시각 도달',time:new Date(x.until).toISOString().slice(0,16)})
   continue
  }
  const ended=x.end&&now.t&&Date.parse(now.date+'T'+now.t+'Z')>=x.end
  if(ended&&x.autoEnd){
   events.delete(key)
   history.push({...x,status:'시간 만료',at:new Date(x.end).toISOString().slice(0,16)})
   continue
  }
  events.set(key,{key,r,status:ended?'종료 예정 시각 경과 · 확인 필요':'진행',end:x.end})
 }
 for(const [key,e] of events){
  const x=all.findLast(x=>x.key===key)
  if(x&&!running.has(key))events.delete(key)
 }
 history.unshift(...all)
 return [...events.values()].sort((a,b)=>Number(!!running.has(b.key))-Number(!!running.has(a.key))||Number(!!b.r.must)-Number(!!a.r.must)||Number(!!b.time)-Number(!!a.time))
}
// 메시지를 편집했을 때 그 메시지에 붙은 기록을 새 본문으로 옮긴다. 편집으로 RP 시각이 바뀌면 수동 시각은 옮기지 않는다.
export function carry(marks,i,before,after){
 if(before===undefined||before===after)return false
 const a=stamp(before),b=stamp(after),moved=a?.date!==b?.date||a?.t!==b?.t
 let changed=false
 for(const x of marks)if(x.i===i&&x.text===before&&!(x.clock&&moved)){x.text=after;changed=true}
 return changed
}
export function prompt(rows){
 if(!rows.length)return ''
 return ['[RP schedule | world facts only] Check eligibility, location and knowledge first. A duty is not a completed action. Do not invent times, penalties, movement or user actions. Respect active durations and conflicts. Mention only when relevant. Never replay an event.',
 ...rows.map(({r,status,time,end})=>[({'시각 도달':'due','조건 확인':'check conditions','연기 시각 도달':'postponed time reached','종료 예정 시각 경과 · 확인 필요':'expected end passed, verify','진행':'ongoing'})[status]||status,time,r.en||r.name,r.must?'required':'context',r.targetEn||r.target,r.noteEn||r.note,r.hours? r.hours+'h':'',end?new Date(end).toISOString().slice(0,16):''].filter(Boolean).join(' | '))].join('\n').slice(0,2400)
}

// 화면 표시용 분류와 반복 설명
export function kind(r){
 if(r.from&&r.from===r.to)return 'once'
 if(r.from||r.to)return 'period'
 if(r.days||r.dates||r.months||r.times)return 'regular'
 return r.must?'rule':'custom'
}
export function describe(r){
 const out=[],dot=x=>x.replaceAll('-','.'),months=r.months&&r.months.split(',').map(Number).join(', ')+'월'
 const one=x=>x==='말일'?x:x.includes('-')?+x.slice(0,2)+'월 '+ +x.slice(3)+'일':+x+'일'
 for(const token of r.dates?r.dates.split(','):[])out.push((token.includes('-')?'매년':months||'매월')+' '+token.split('~').map(one).join('~'))
 if(r.days)out.push((r.months&&!r.dates?months+' ':'')+'매주 '+[...r.days].join(', '))
 else if(r.months&&!r.dates)out.push(months)
 if(kind(r)==='once')out.push(dot(r.from))
 else if(r.from||r.to)out.push(dot(r.from||'')+'~'+dot(r.to||''))
 if(!out.length)out.push(r.times?'매일':'상시')
 if(r.times)out.push(r.times.split(',').join(', '))
 if(r.hours)out.push(r.hours+'시간 소요')
 return out
}
