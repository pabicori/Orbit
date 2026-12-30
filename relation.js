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
// Only a complete declarative sentence can authorize automatic insertion.
// Rebuild the label and content from the source, never trust model embellishments.
export function verifyRelation(f,quote,sources){
 if(!relationLike(f))return '';
 if(!pair(f)||f.phase||f.type==='사건')return '관계 당사자 또는 사건 확인 필요';
 const a=f.who,b=f.links.find(x=>norm(x)!==norm(a));
 if([a,b].some(s=>s.length>70||/^(그|그녀|나|너|우리|he|she|they|i|you)$/i.test(s)))return '실명 확인 필요';
 const q=norm(quote);
 if(!q||!sources.some(raw=>String(raw||'').split(/(?<=[.!?。！？])\s+|\n+/).some(line=>norm(line)===q)))return '관계 원문 전체 확인 필요';
 const A=escape(norm(a)),B=escape(norm(b)),s=q.replace(/[.。]$/,'');
 const en=Object.keys(names).join('|');
 const together=s.match(new RegExp('^'+A+' (?:and|&) '+B+' are ('+en+')$'))||s.match(new RegExp('^'+A+'(?:와|과|랑|이랑) *'+B+'(?:은|는) *('+terms+')(?:이다|다|입니다)$'));
 const one=s.match(new RegExp('^'+A+' is '+B+"['’]s ("+en+')$'))||s.match(new RegExp('^'+A+'(?:은|는|이|가) *'+B+'의 *('+terms+')(?:이다|다|입니다)$'));
 const reverse=s.match(new RegExp("^"+B+"['’]s ("+en+") is "+A+"$"))||s.match(new RegExp('^'+B+'의 *('+terms+')(?:은|는|이|가) *'+A+'(?:이다|다|입니다)$'));
 if(!one&&!together&&!reverse)return '관계 표현 확인 필요';
 const label=(one||reverse||together)[1];
 Object.assign(f,{relationType:null,type:'인물',key:a+' · '+b+' 관계',links:[b],place:'',text:one||reverse?b+'의 '+(names[label]||label):a+' · '+b+' — '+(names[label]||label),evidence:quote});
 return '';
}
