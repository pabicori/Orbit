import {fresh,clock,resolve,status,stamp,refreshStale,reindex} from './core.js?v=0911';
import {latest} from './scene.js?v=0911';

function snapshot(state){
 const {forkBackup,undo,...live}=state;
 return structuredClone(live);
}
export function forkWorld(source,oldChat,current,chat,w){
 if(!Array.isArray(source?.facts))throw Error('저장된 기억 형식을 확인할 수 없어요.');
 const original=reindex(snapshot(source),oldChat), tl=clock(original,oldChat);
 const next=fresh();
 for(const k of ['history','dictionary','secrecy','autoAge','revisions','blocked','tombs'])if(original[k]!=null)next[k]=structuredClone(original[k]);
 const from=latest(oldChat),to=latest(chat);
 const delta=from&&to?Math.max(0,(Date.parse(to.date)-Date.parse(from.date))/86400000):0;
 const at=chat.length-1;
 for(const item of original.facts){
  const f=resolve(item,oldChat);if(!f)continue;
  const st=status(f,oldChat,tl);
  const copy=structuredClone(f);
  for(const k of ['prev','restored','source','proof','at','atProof','origin','forkAge','forkUncertain'])delete copy[k];
  if(item.prev)copy.prev=item.prev.map(({source,proof,at,atProof,...p})=>p)
  copy.origin='branch';copy.at=at;
  if(at>=0)copy.atProof=stamp(chat[at]);
  copy.forkAge=(st.days||0)+delta;
  if(st.state==='unsure'||st.state==='stale'||f.role==='현 위치'&&(!from||!to||from.loc!==to.loc))copy.forkUncertain=true;
  next.facts.push(copy);
 }
 next.forkBackup=snapshot(current);
 next.worldName=current.worldName||w.name+' 분기';
 next.forkFrom={name:w.name,key:w.key};
 next.done=structuredClone(current.done||{});
 next.skips=structuredClone(current.skips||{});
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
