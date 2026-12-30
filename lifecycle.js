export const phases = ['예정','진행 중','연기','완료','취소'];
export const closed = f => ['완료','취소'].includes(f?.phase);
export const tracked = f => !!f.phase || ['일정','부재'].includes(f.type) || f.role==='부재';
export function canonical(f, dict=[]) {
 const change = s => {
  if (!s || !dict.length) return s;
  const keys = [...dict].sort((a,b)=>b[0].length-a[0].length);
  const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const rx = new RegExp('(?<![\\p{L}\\p{N}])('+keys.map(([a])=>esc(a)).join('|')+')(?=(?:에게|에서|한테|으로|이랑|이가|이는|은|는|이|가|과|와|을|를|의|도|에|로|만)?(?![\\p{L}\\p{N}]))','gu');
  return s.replace(rx, m=>keys.find(([a])=>a===m)[1]);
 };
 for(const k of ['who','place','key','text','target','en']) if(f[k]) f[k]=change(f[k]);
 f.links=[...new Set((f.links||[]).map(change))];
 for(const p of f.prev||[]) canonical(p,dict);
 return f;
}
export function rename(d,to,from) {
 if(!to || !from.length || from.includes(to)) throw Error('대표명과 다른 표기를 입력하세요');
 const map=new Map(d.dictionary||[]);
 if(map.has(to)) throw Error('이미 다른 이름의 별칭입니다. 먼저 해제하세요');
 for(const a of from) {
  for(const [k,v] of map) if(v===a) map.set(k,to);
  map.set(a,to);
 }
 d.dictionary=[...map];
 const used=new Set();
 for(const f of d.facts) {
  canonical(f,d.dictionary);
  const base=f.key;
  for(let i=2;used.has(f.key);i++) f.key=base+' ('+i+')';
  used.add(f.key);
 }
 for(const h of d.held||[]) canonical(h.entry,d.dictionary);
}
