import {fresh,clock,resolve,status,stamp,refreshStale,reindex} from './core.js?v=0914';
import {latest} from './scene.js?v=0914';

function snapshot(state){
 const {forkBackup,undo,...live}=state;
 return structuredClone(live);
}
/** go가 참이면 분기가 아니라 같은 이야기의 다음 채팅으로 옮긴다. */
export function forkWorld(source,oldChat,current,chat,w,go=false){
 if(!Array.isArray(source?.facts))throw Error('저장된 기억 형식을 확인할 수 없어요.');
 const original=reindex(snapshot(source),oldChat), tl=clock(original,oldChat);
 const next=fresh();
 for(const k of ['history','dictionary','secrecy','autoAge','revisions','blocked','tombs'])if(original[k]!=null)next[k]=structuredClone(original[k]);
 const from=latest(oldChat),to=latest(chat);
 const delta=from&&to?Math.max(0,(Date.parse(to.date)-Date.parse(from.date))/86400000):0;
 const at=chat.length-1,since=from?.date||original.storyDate;
 for(const item of original.facts){
  const f=resolve(item,oldChat);if(!f)continue;
  const st=status(f,oldChat,tl);
  const copy=structuredClone(f);
  for(const k of ['prev','restored','source','proof','at','atProof','origin','forkAge','forkUncertain','forkDate'])delete copy[k];
  if(item.prev)copy.prev=item.prev.map(({source,proof,at,atProof,...p})=>p)
  copy.origin=go&&item.origin==='card'?'card':'branch';copy.at=at;
  if(at>=0)copy.atProof=stamp(chat[at]);
  copy.forkAge=(st.days||0)+delta;
  if(go){
   if(since&&!to)copy.forkDate=since;
   if(st.state!=='ok'&&!(st.days>0))copy.forkUncertain=true;
  }else if(st.state==='unsure'||st.state==='stale'||f.role==='현 위치'&&(!from||!to||from.loc!==to.loc))copy.forkUncertain=true;
  next.facts.push(copy);
 }
 next.forkBackup=snapshot(current);
 if(go){
  next.worldName=w.as||(original.forkFrom?joinStory(original).worldName:original.worldName)||w.name;
  next.story={from:w.key};
  if(original.card)next.card=original.card;
  if(since&&!to)next.storyDate=since;
  // 검토함은 원문 번호 없이 그대로 옮긴다.
  if(original.held?.length)next.held=original.held.map(({quote,...h})=>{const e=structuredClone(h.entry);for(const k of ['source','proof','at','atProof'])delete e[k];return {...structuredClone(h),entry:{...e,at,...(at>=0?{atProof:stamp(chat[at])}:{})}}});
  // 이전 채팅과 같은 메시지, 그리고 새 채팅의 인사말은 다시 수집하지 않는다. 고치면 수집 대상이 된다.
  const seen=new Set(Object.values(original.done||{}));
  chat.forEach((m,i)=>{const s=stamp(m);if(seen.has(s)||i===0&&!m.is_user)next.done[i]=s});
 }else{
 // 이름은 늘 새로 불러온 세계선을 따른다. 전에 쓰던 이름이 남으면 무엇이 적용됐는지 알 수 없다.
 next.worldName=w.as||w.name+' 분기';
 next.forkFrom={name:w.name,key:w.key};
 next.done=structuredClone(current.done||{});
 next.skips=structuredClone(current.skips||{});
 }
 if(current.collectionPaused)next.collectionPaused=true;
 refreshStale(next,chat);
 return next;
}
export function restoreBranch(current,chat){
 if(!current.forkBackup)throw Error('복원할 세계선이 없어요.');
 const next=reindex(snapshot(current.forkBackup),chat);
 next.forkBackup=snapshot(current);
 refreshStale(next,chat);
 return next;
}

/** 이미 분기로 저장된 채팅을 이어진 이야기로 바꾼다. 기억은 그대로 두고 분기 표시만 없앤다. */
export function joinStory(current){
 const next=structuredClone(current);
 if(!next.forkFrom)return next;
 // 예전 판은 다른 세계선을 불러와도 처음 이름에 ' 분기'가 남았다. 실제로 불러온 세계선 이름으로 돌린다.
 if(!next.worldName||/[ •·]분기$/.test(next.worldName))next.worldName=next.forkFrom.name.replace(/([ •·]+분기)+$/,'')||next.forkFrom.name;
 next.story={from:next.forkFrom.key};delete next.forkFrom;
 // 지난 날짜로 다시 판단하므로, 날짜와 관계없이 불확실한 값만 남긴다.
 for(const f of [...next.facts,...next.facts.flatMap(f=>f.prev||[])])if(f.forkUncertain&&(f.forkAge>0||f.role!=='현 위치'))delete f.forkUncertain;
 return next;
}
