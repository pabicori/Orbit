import {matchesQuote,narration} from './scene.js?v=0911'
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
export function pair(f){
 if(f?.role!=='관계'||!f.who)return '';
 const a=norm(f.who),others=[...new Set((f.links||[]).map(norm).filter(b=>b&&b!==a))];
 return others.length===1?JSON.stringify([a,others[0]].sort()):'';
}
const names={friend:'친구',friends:'친구',siblings:'남매·형제자매',brother:'남자 형제',sister:'여자 형제',mother:'어머니',father:'아버지',daughter:'딸',son:'아들',wife:'아내',husband:'남편',partner:'파트너',girlfriend:'여자친구',boyfriend:'남자친구',cousin:'사촌',cousins:'사촌',coworkers:'직장 동료',colleagues:'동료',married:'부부',dating:'연인',twins:'쌍둥이',spouse:'배우자',boss:'상사'};
const terms='부모|자녀|아들|딸|양아버지|양어머니|양자|양녀|보호자|피보호자|적대|친구|절친|소꿉친구|동료|직장 동료|동창|가족|형제|자매|남매|쌍둥이|사촌|부부|연인|결혼한 사이|배우자|형|오빠|누나|언니|남동생|여동생|동생|아버지|어머니|아빠|엄마|남편|아내|딸|아들|상사|부하|여자친구|남자친구';
const cue=new RegExp('(?:'+terms+'|약혼|결혼|교제|사귀|친족|가족|친부|친모|친딸|친아들|삼촌|이모|고모|조카|동반자|동업자|제자|스승|선후배|선배|후배|애인|동성친구|절친|'+Object.keys(names).join('|')+'|parent|aunt|uncle|fiancé|fiance|nephew|niece|child|family|relationship|mentor|teacher|student|lover|couple|relative)','i');
export const hasRelationCue=q=>cue.test(q);
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function relationLike(f){
 return f.role==='관계'||['관계','가족'].includes(f.impact)||['설정','인물'].includes(f.type)&&/인물 관계|가족관계|연인|친구|남매|쌍둥이|부부|형제|자매|친족|사촌|배우자|아내|남편|약혼자|아버지|어머니|남동생|여동생|의 (?:딸|아들|형|오빠|누나|언니|동생)|\b(?:friends?|siblings?|wife|husband|boyfriend|girlfriend|sister|brother|mother|father)\b/i.test(f.text)&&['기타','인물 별칭'].includes(f.role);
}
/** 원문 표현 → 관계 종류 */
export const keyOf={아버지:'father',아빠:'father',어머니:'mother',엄마:'mother',부모:'parent',아들:'son',딸:'daughter',자녀:'child',양아버지:'adoptive_father',양어머니:'adoptive_mother',양자:'adopted_son',양녀:'adopted_daughter',형:'older_brother_m',오빠:'older_brother_f',누나:'older_sister_m',언니:'older_sister_f',남동생:'younger_brother',여동생:'younger_sister',동생:'sibling',형제:'sibling',자매:'sibling',남매:'sibling',쌍둥이:'sibling','남매·형제자매':'sibling','남자 형제':'sibling','여자 형제':'sibling',배우자:'spouse',부부:'spouse','결혼한 사이':'spouse',남편:'husband',아내:'wife',연인:'partner',여자친구:'partner',남자친구:'partner',파트너:'partner',친구:'friend',절친:'friend',소꿉친구:'friend',동료:'colleague','직장 동료':'colleague',상사:'boss',부하:'subordinate',보호자:'guardian',피보호자:'ward',적대:'enemy'}
const both=['friend','spouse','partner','colleague','enemy','sibling']
// 부정, 가정, 비유, 끝난 관계, 속임수는 자동 저장하지 않는다.
const doubt=/아니|않|아닌|아닐|없|처럼|듯|같은|만약|(?<!친)척|꿈|였던|이던|되고|(?:^|\s)전\s?(?:남편|아내|여자친구|남자친구|연인)|헤어|이혼|소문|가짜|행세|위장|변장|착각|오해|오인|속이|속여|여겼|여기|알려|옛|예전|한때|과거|라고|라면|될|[?？]|\b(?:not|never|no|maybe|perhaps|possibly|like|if|ex|former|formerly|once|used|pretend\w*|fake|would|could|might|rumou?rs?|thought|claims?|claimed|says?|said|dream\w*)\b|n['’]t\b/i
const B0='(?:^|[^\\p{L}\\p{N}])',E0='(?![\\p{L}\\p{N}])'
/** 원문 문장에 두 이름과 관계가 직접 적혀 있을 때만 자동 저장한다. 이름과 관계는 모델 표현이 아니라 원문에서 다시 만든다. */
function relationIn(s,a,b){
 const A=escape(norm(a)),B=escape(norm(b)),en=Object.keys(names).join('|'),end='(?=\\s*(?:$|[.,;!]|and |who |whom ))'
 const rx=(t)=>s.match(new RegExp(t,'u'))?.[1]
 const one=rx(B0+A+'(?:은|는|이|가) *'+B+'의 *('+terms+')(?:이다|다|입니다|이었다|였다|이며|이고|이자|(?:으로|로)(?=[,\\s])|(?=\\s*(?:$|[.,])))')
  ||rx(B0+B+'의 *('+terms+')(?:인|이자)? +'+A+'(?:은|는|이|가|을|를|의|와|과|도|에게|한테|께서|랑|만)?'+E0)
  ||rx(B0+B+'의 *('+terms+')(?:은|는|이|가) *'+A+'(?:이다|다|입니다|이었다|였다)'+E0)
  ||rx(B0+A+" (?:is|was) "+B+"['’]s (?:\\w+ )?("+en+')'+end)
  ||rx(B0+A+", "+B+"['’]s ("+en+')(?=[,.])')
  ||rx(B0+B+"['’]s ("+en+') (?:(?:is|was) )?'+A+E0)
 if(one)return {label:one,mutual:false}
 const two=rx(B0+A+' (?:and|&) '+B+' (?:are|were) ('+en+')'+end)
  ||rx(B0+A+'(?:와|과|랑|이랑) *'+B+'(?:은|는|이|가) *('+terms+')(?:이다|다|입니다|이었다|였다| *사이)')
 return two?{label:two,mutual:true}:null
}
export function verifyRelation(f,quote,sources){
 if(!relationLike(f))return '';
 if(!pair(f)||f.phase||f.type==='사건')return '관계 당사자 또는 사건 확인 필요';
 let a=f.who,b=f.links.find(x=>norm(x)!==norm(a));
 if([a,b].some(s=>s.length>70||/^(그|그녀|나|너|우리|he|she|they|i|you)$/i.test(s)))return '실명 확인 필요';
 const q=norm(quote);
 const raw=q&&sources.find(s=>s&&matchesQuote(String(s),quote));
 if(!raw)return '관계 원문 전체 확인 필요';
 const told=narration(raw);
 if(!matchesQuote(told,quote))return '인물의 대사라 사실 여부 확인 필요';
 // 모델이 잘라 낸 앞뒤의 부정과 가정도 보도록 문장 전체를 확인한다.
 const hosts=told.split(/(?<=[.!?。！？])\s+|\n+/).filter(s=>{const c=t=>norm(t).replace(/[\s\p{P}]/gu,'');return c(s)&&(c(s).includes(c(quote))||c(quote).includes(c(s)))});
 if(!hosts.length)return '관계 원문 전체 확인 필요';
 if(hosts.some(s=>doubt.test(s)))return '부정·가정·과거 관계인지 확인 필요';
 let found,line;
 for(const s of hosts.map(norm)){
  found=relationIn(s,a,b);line=s;
  if(!found){found=relationIn(s,b,a);if(found&&!found.mutual)[a,b]=[b,a]}
  if(found)break;
 }
 if(!found)return '관계 표현 확인 필요';
 const label=names[found.label]||found.label,key=keyOf[label]||null;
 Object.assign(f,{who:a,target:b,relationType:key,direction:key?(both.includes(key)?'mutual':'subject_to_target'):null,type:'인물',key:a+' · '+b+' 관계',links:[b],place:'',text:found.mutual?a+' · '+b+' — '+label:b+'의 '+label,evidence:quote});
 if(!f.relationType||f.en&&!/[a-z]/i.test(f.en))f.en=null;
 else f.en=found.mutual?key.replaceAll('_',' ')+' of '+b:key.replace(/_[mf]$/,'').replaceAll('_',' ')+' of '+b;
 return '';
}
