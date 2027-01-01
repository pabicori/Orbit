import {pair} from './relation.js?v=0910'
export const basic=['나이','생년월일','출신지']
export const categories=[...basic,'직업','소속','근무지','거주지','과거 관계']
export const family=['아버지','어머니','부모','아들','딸','자녀','양아버지','양어머니','양자','양녀','형제자매','형','오빠','누나','언니','남동생','여동생','배우자','남편','아내','연인','친구','동료','상사','부하','보호자','피보호자','적대','할아버지','할머니','조부모','손자','손녀','손주']
export const relationKeys='father mother parent son daughter child adoptive_father adoptive_mother adopted_son adopted_daughter sibling older_brother_m older_brother_f older_sister_m older_sister_f younger_brother younger_sister spouse husband wife partner friend colleague boss subordinate guardian ward enemy grandfather grandmother grandparent grandson granddaughter grandchild'.split(' ')
const parents=family.slice(0,3).concat(family.slice(6,8))
const children=['아들','딸','자녀','양자','양녀']
const siblings=family.slice(10,17)
const clean=s=>String(s||'').normalize('NFKC').trim().toLowerCase()
export function peer(f){
 if(!pair({...f,role:'관계'}))return ''
 return f.links.find(n=>clean(n)!==clean(f.who))||''
}
export function relation(f){
 const b=peer(f),a=f.who
 if(!b)return ''
 if(f.direction&&f.relationType){
  const i=relationKeys.indexOf(f.relationType)
  if(i>=0)return family[i]
 }
 const t=clean(f.text).replace(/[.。]$/,'').replace(/(?:입니다|이다)$/,'')
 for(const label of family){
  const target=clean(b)+'의 '+label
  if(t===target||['은','는','이','가'].some(j=>t===clean(a)+j+' '+target))return label
 }
 return ''
}
export function section(f,name){
 if(f.role==='과거 관계')return '과거 관계'
 if(f.role!=='관계')return ''
 const label=relation(f),self=clean(name)===clean(f.who)
 if(['할아버지','할머니','조부모'].includes(label))return self?'손주':'조부모'
 if(['손자','손녀','손주'].includes(label))return self?'조부모':'손주'
 if(parents.includes(label))return self?'자녀':'부모'
 if(children.includes(label))return self?'부모':'자녀'
 if(siblings.includes(label))return '형제자매'
 if(['남편','아내','배우자'].includes(label))return '배우자'
 return '기타 관계'
}
export const order=['나이','생년월일','출신지','인물 별칭','부모','자녀','조부모','손주','형제자매','배우자','기타 관계','과거 관계','직업','소속','근무지','거주지','고용 상태','담당 업무','근무 시간','경력','현 위치','부재','기타 기록']
export function field(f,name){
 const kin=section(f,name)
 if(kin)return kin
 if(order.includes(f.role))return f.role
 if(f.who&&f.type!=='사건'){
  const k=clean(f.key).replace(clean(f.who),'').replace(/[ ·:_-]/g,'')
  if(['job','occupation','profession','직업'].includes(k))return '직업'
  if(['age','나이'].includes(k))return '나이'
  if(['dob','생년월일','birthdate'].includes(k))return '생년월일'
 }
 return '기타 기록'
}
export function cards(facts){
 const map=new Map()
 for(const f of facts){
  const names=[f.who]
  if(['관계','과거 관계'].includes(f.role))names.push(peer(f))
  for(const name of names.filter(Boolean)){
   const key=clean(name)
   if(!map.has(key))map.set(key,{name,rows:[]})
   map.get(key).rows.push({f,label:field(f,name)})
  }
 }
 for(const card of map.values())card.rows.sort((a,b)=>order.indexOf(a.label)-order.indexOf(b.label))
 return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name,'ko'))
}
