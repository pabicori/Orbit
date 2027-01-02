import {relation,section} from './people.js?v=0914';
import {chatRelation,ended,nameless,progresses,christen} from './family.js?v=0914';
import {cardRelation} from './card-fields.js?v=0914';
import {read} from './reply.js?v=0914'
import {decode,adapt,normalize,record,english,relationLabel} from './schema.js?v=0914'
import {hasRelationCue,pair,relationLike,verifyRelation} from './relation.js?v=0914';
import {profileRoles,jobRoles,caution,former,prioritize} from './npc.js?v=0914';
import {decision,readable,importance} from "./policy.js?v=0914";
import {readScene,splitPlans,absolute,latest,matchesQuote,narration} from './scene.js?v=0914';
import { canonical, closed, phases, tracked } from './lifecycle.js?v=0914';
import { timeline, describeDays, findSkip, skipBlocked } from './time.js?v=0914';
export { timeline, describeDays };

export const types = ['현재', '부재', '인물', '장소', '설정', '인지', '일정', '사건'];

export const roles = ['나이','생년월일','출신지','과거 관계','근무지', '거주지', '현 위치', '부재', '소속', '직업','고용 상태','담당 업무','근무 시간','경력', '관계', '인지', '장소 별칭', '인물 별칭', '기타'];
export const fresh = () => ({ facts: [], done: {}, blocked: [] });

/** 채팅 파일이 끝없이 커지지 않게 하는 보관 한도 */
export const KEEP_PREV = 30, KEEP_HISTORY = 50;
// 지나간 위치는 직전 몇 개만 있으면 원문 삭제 때 되돌릴 수 있다.
const keepPrev = f => f.role === '현 위치' ? 3 : KEEP_PREV;
const ONE = profileRoles.filter(k=>k!=='경력');
const norm = x => String(x || '').toLowerCase().replace(/\s+/g, '');
const field = x => typeof x === 'string' ? x.trim() : '';
const uniq = list => [...new Set(list.map(field).filter(Boolean))];
export const slot = f => f.who && ONE.includes(f.role) ? '@' + norm(f.who) + '/' + f.role : '';
export const isJump = m => !!findSkip(m.mes);

/* ───────── 원문 감지값 ───────── */

const stamps = new WeakMap();
export function stamp(m) {
  const hit = stamps.get(m);
  if (hit && hit.mes === m.mes && hit.date === m.send_date && hit.name === m.name && hit.user === m.is_user) return hit.value;
  let h = 2166136261;
  for (const c of JSON.stringify([m.send_date, m.name, m.mes, m.is_user])) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const value = String(h >>> 0);
  stamps.set(m, { mes: m.mes, date: m.send_date, name: m.name, user: m.is_user, value });
  return value;
}
export function hashText(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}
export function clock(db,chat){
  const tl=timeline(chat,db.skips,stamp);
  // 이전 채팅에서 이어 온 이야기: 새 채팅의 첫 RP 날짜까지 흐른 날을 더한다.
  if(db.storyDate)for(const [i,m] of chat.entries()){
    const first=readScene(m,i);
    if(first?.date){tl.lead=Math.max(0,(Date.parse(first.date)-Date.parse(db.storyDate))/864e5-(tl.at[i]||0));break}
  }
  const rp=latest(chat);
  if(rp?.loc){
    const prev=latest(chat,rp.id-1);
    if(prev?.loc && norm(prev.loc)!==norm(rp.loc))tl.locationBoundary=rp.id;
    else if(prev?.loc){
      // 같은 장소에서 이어진 장면도 최초 이동 경계를 유지한다.
      let cursor=prev;
      while(cursor.id>tl.boundary){
        const earlier=latest(chat,cursor.id-1);
        if(!earlier?.loc)break;
        if(norm(earlier.loc)!==norm(rp.loc)){tl.locationBoundary=cursor.id;break;}
        cursor=earlier;
      }
    }
  }
  return tl;
}
export const pending = (db, chat, includeHidden=false) => {
  const done = new Set(Object.values(db.done));
  return chat.map((_, i) => i).filter(i => readable(chat[i],includeHidden) && !done.has(stamp(chat[i])));
};
export const invalid = (f, chat) => !!f.proof && (!chat[f.source] || stamp(chat[f.source]) !== f.proof);

/** 중간 메시지가 삭제·삽입되어 번호가 밀렸을 때 근거와 처리 기록을 새 번호로 옮긴다. */
export function reindex(db, chat) {
  const where = new Map();
  chat.forEach((m, i) => { const s = stamp(m); where.set(s, where.has(s) ? null : i); });
  const move = f => {
    if (f.proof && (!chat[f.source] || stamp(chat[f.source]) !== f.proof) && where.get(f.proof) != null) f.source = where.get(f.proof);
    if (f.atProof && (!chat[f.at] || stamp(chat[f.at]) !== f.atProof)) f.at = where.get(f.atProof) ?? Math.min(f.at, chat.length - 1);
  };
  for (const f of db.facts) { move(f); f.prev?.forEach(move); }
  for (const h of db.held || []) move(h.entry);
  if (db.held) db.held = db.held.filter(h => !invalid(h.entry, chat));
  for (const name of ['done']) {
    if (!db[name]) continue;
    const seen = new Set(Object.values(db[name])), next = {};
    chat.forEach((m, i) => { if (seen.has(stamp(m))) next[i] = stamp(m); });
    db[name] = next;
  }
  return db;
}

// 삭제 직전 목록에서 실제로 사라진 원문만 제거한다. 수정·스와이프·Hide는 삭제가 아니다.
export function afterDeletion(state, chat, removed, enabled=true) {
  const live=new Set(chat.map(stamp));
  const gone=new Set([...removed].filter(k=>!live.has(k)));
  const next=structuredClone(state);
  function clean(d){
    reindex(d,chat);
    if(enabled){ if(gone.size)delete d.history;
      const lost=f=>f.proof && gone.has(f.proof);
      const keep=[];
      for(const f of d.facts){
        if(f.prev)f.prev=f.prev.filter(p=>!lost(p));
        if(!lost(f)){keep.push(f);continue}
        const prior=f.prev?.find(p=>!invalid(p,chat));
        if(!prior)continue;
        const rest=f.prev.filter(p=>p!==prior);
        const restored={...f,...prior,prev:rest};
        for(const k of ['proof','source','at','atProof','due','origin'])if(prior[k]==null)delete restored[k];
        keep.push(restored);
      }
      d.facts=keep;
      for(const key of gone)if(d.skips)delete d.skips[key];
    }
    refreshStale(d,chat);
  }
  clean(next);
  if(next.undo?.prev)clean(next.undo.prev);
  return next;
}

/** 현재 근거가 사라졌으면(스와이프·삭제) 근거가 남아 있는 이전 값으로 되돌려 읽는다. */
export function resolve(f, chat) {
  if (!chat || !invalid(f, chat)) return f;
  const old = f.prev?.find(p => !invalid(p, chat));
  return old ? { ...f, due: undefined, phase: undefined, ...old, restored: true } : null;
}

/* ───────── 유효 상태 ───────── */

const scene = f => f.type === '현재' && f.role !== '현 위치';
const dated = f => ['부재', '일정'].includes(f.type) || f.role === '부재';
/** ok · 유효 / stale · 지난 장면 / unsure · 마지막 확인값만 있음 / invalid · 근거 원문이 바뀜 */
export function status(f, chat, tl) {
  if (chat && invalid(f, chat)) return { state: 'invalid', note: '근거 변경' };
  const index = f.source ?? f.at;
  if (index == null || !tl) return f.stale ? { state: 'stale', note: '시점 확인' } : { state: 'ok' };
  const days = tl.now - (tl.at[Math.min(index, tl.at.length - 1)] ?? 0)+(f.forkAge||0)+(f.forkDate?tl.lead||0:0);
  if(f.forkUncertain)return {state:scene(f)?'stale':'unsure',note:'분기 전 기록 · 시점 확인',days};
  if(days<=0 && f.role==='현 위치' && index<tl.locationBoundary)return {state:'unsure',note:'장소 변경 · 현재 미확인',days:0};
  if (days <= 0) return { state: 'ok', days: 0 };
  if (scene(f)) return { state: 'stale', note: '시점 확인', days };
  const known = Number.isFinite(f.due);
  if (dated(f) || (f.role === '현 위치' && known)) {
    if (known ? days < f.due : days < 1) return { state: 'ok', days };
    return { state: 'unsure', note: f.type === '일정' ? '예정일 경과 · 이행 미확인' : '시점 확인', days };
  }
  if (f.role === '현 위치') return { state: 'unsure', note: '시점 확인', days };
  return { state: 'ok', days };
}

/* ───────── 지난 기억 ───────── */

const WEAK = new Set('예정 완료 취소 연기 진행 오늘 내일 어제 모레 오전 오후 이후 이전 현재 상태 일정 사건 기록 확인 시간 그날 다음 지난 함께 대한 위해 위한 관련 정도 사람 에서 으로'.split(' '));
const noun = w => w.replace(/(?:에게서|으로서|에서|에게|한테|으로|까지|부터|이랑|하고|은|는|이|가|을|를|의|에|로|와|과|도|만|랑)$/, '');
/** 인물 이름이 아니라 그 일 자체를 가리키는 낱말이 장면에 나왔는지 본다. 예) 택배, 면접 */
function topical(f, people, raw, flat) {
  const list = (f.key + ' ' + f.text + ' ' + (f.links || []).join(' ')).split(/[^\p{L}\p{N}]+/u).map(noun)
    .filter(w => w.length >= 2 && !/\d/.test(w) && !WEAK.has(w) && !/(?:했음|됐음|받음|있음|없음|했다|한다|이다|않음|하기|되기)$/.test(w) && !people.has(norm(w)));
  return uniq(list).find(w => mentions(norm(w), raw, flat));
}
const namesIn = db => new Set(db.facts.flatMap(f => [f.who, f.target, ...(/별칭/.test(f.role || '') ? f.links || [] : [])]).filter(Boolean).map(norm));
/**
 * 끝난 사소한 일과 결과 없이 지나간 예정은 전달하지 않는다. 기억 자체는 남긴다.
 * 설정, 영향이 표시된 사건, 고정·잠금, 가져온 과거 기록은 해당하지 않는다.
 */
export function faded(origin, f, state, chat, days = 7) {
  if (!days || origin.pin || origin.lock || origin.history || f.impact || !(state?.days > 0)) return false;
  if (closed(f)) return state.days >= days;
  // 부재는 복귀가 확인될 때까지 '현재 미확인'으로 알린다. 빼면 모델이 떠난 사람을 장면에 세울 수 있다.
  if (state.state !== 'unsure' || !tracked(f) || f.type === '부재' || f.role === '부재') return false;
  const when = f.text.match(/\d{4}-\d\d-\d\d(?!.*\d{4}-\d\d-\d\d)/)?.[0], today = chat && latest(chat)?.date;
  if (when && today && Number.isFinite(Date.parse(when))) return (Date.parse(today) - Date.parse(when)) / 86400000 >= days;
  if (Number.isFinite(f.due)) return state.days - f.due >= days;
  // 기한을 모르는 예정은 한 달 넘게 기다린다.
  return state.days >= Math.max(30, days);
}

/* ───────── 이름 찾기 ───────── */

const JOSA = '(?=$|[^가-힣]|에|으로|로|이|가|은|는|을|를|의|과|와|도|만|까지|부터|한테|께|랑|네|씨|님)';
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const patterns = new Map();
function mentions(term, raw, flat) {
  if (/^[a-z0-9 .'-]+$/.test(term)) {
    if (!patterns.has(term)) patterns.set(term, new RegExp('(?:^|[^a-z0-9])' + escape(term).split('').join('\\s*') + '(?:$|[^a-z0-9])', 'i'));
    return patterns.get(term).test(raw);
  }
  if (!flat.includes(term)) return false;
  // 한두 글자 이름은 다른 낱말 속에 묻히기 쉬우므로 경계를 확인한다. 예) 기본가격 ≠ 본가
  if (/^[가-힣]{1,2}$/.test(term)) {
    if (!patterns.has(term)) patterns.set(term, term.length === 1
      ? new RegExp('(?:^|[^가-힣])' + term + JOSA)
      : new RegExp('(?:^|[^가-힣])' + [...term].join('\\s*') + '|' + [...term].join('\\s*') + JOSA));
    return patterns.get(term).test(raw);
  }
  return true;
}
/** 별칭 → 대표명 묶음. 장소 별칭·인물 별칭 항목에서 만든다. */
export function aliases(facts) {
  const map = new Map();
  for (const f of facts) {
    if (!/별칭$/.test(f.role || '')) continue;
    const group = uniq([f.role === '장소 별칭' ? f.place : f.who, ...f.links]).map(norm);
    const all = new Set(group.flatMap(x => [x, ...(map.get(x) || [])]));
    for (const x of all) map.set(x, all);
  }
  // 별도로 등록한 이름이 우선한다. 대상이 둘이면 가족 호칭을 자동 병합하지 않는다.
  const names = new Set(facts.map(f => norm(f.who)).filter(Boolean));
  for (const group of [['아버지','아빠'],['어머니','엄마'],['할아버지','할아버님'],['할머니','할머님']]) {
    const roots = group.filter(k => names.has(k) || map.has(k));
    if (!roots.length) continue;
    const family = new Set(map.get(roots[0]) || [roots[0]]);
    if (roots.some(k=>!family.has(k))) continue;
    for (const k of group) family.add(k);
    for (const k of family) map.set(k,family);
  }
  return map;
}
const sameName = (a, b, map) => norm(a) === norm(b) || !!map.get(norm(a))?.has(norm(b));

/** 표현이 다른 같은 문장을 찾기 위한 글자쌍 유사도(0~1) */
export function similar(a, b) {
  const pairs = s => { const t = norm(s).replace(/[^\p{L}\p{N}]/gu, ''), out = new Map(); for (let i = 0; i < t.length - 1; i++) { const p = t.slice(i, i + 2); out.set(p, (out.get(p) || 0) + 1); } return out; };
  const x = pairs(a), y = pairs(b);
  let both = 0, total = 0;
  for (const n of x.values()) total += n;
  for (const n of y.values()) total += n;
  for (const [p, n] of x) both += Math.min(n, y.get(p) || 0);
  return total ? 2 * both / total : 0;
}

/* ───────── 수집 결과 병합 ───────── */

export function parseReply(raw) {
  const data = read(raw);
  if (!Array.isArray(data.changes)) {
    const alternate = data.memories || data.facts || data.items;
    if (Array.isArray(alternate)) data.changes = alternate;
  }
  // 연결 프로필마다 다른 필드 이름, 대소문자, 생략을 공통 형식으로 맞춘다.
  if (Array.isArray(data.changes)) data.changes = data.changes.map(rawEntry => {
    if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) return rawEntry;
    const f = { ...rawEntry }, fill = (k, ...names) => { if (f[k] == null || f[k] === '') for (const n of names) if (f[n] != null && f[n] !== '') { f[k] = f[n]; break; } };
    fill('key', 'name', 'title', 'label'); fill('text', 'content', 'description', 'fact', 'value', 'summary', 'en');
    fill('who', 'person', 'character', 'subject'); fill('place', 'location'); fill('quote', 'evidence', 'excerpt'); fill('source', 'source_id', 'sourceId', 'message', 'message_id');
    if (typeof f.text === 'number') f.text = String(f.text);
    decode(f);
    if (typeof f.source === 'string') { const n = f.source.match(/\d+/g); if (n?.length === 1) f.source = Number(n[0]); }
    if (typeof f.due === 'string' && /^\d+(?:\.\d+)?$/.test(f.due.trim())) f.due = Number(f.due);
    return f;
  });
  return adapt(data);
}
/** 번호와 근거 종류를 원문으로 바로잡는다. 인용이 한 메시지에만 있을 때만 번호를 옮긴다. */
export function readReply(raw, chat, ids) {
  const data = typeof raw === 'string' ? parseReply(raw) : raw;
  for (const f of Array.isArray(data.changes) ? data.changes : []) {
    if (!f || typeof f !== 'object') continue;
    const quote = field(f.quote), has = i => matchesQuote(chat[i]?.mes, quote);
    if (quote && !(ids.includes(f.source) && has(f.source)) && norm(quote).replace(/\s/g, '').length >= 6) {
      const hits = ids.filter(has);
      if (hits.length === 1) f.source = hits[0];
    }
    if (!['서술', '대사', '변경', '추측'].includes(f.basis) && quote && ids.includes(f.source) && has(f.source))
      f.basis = matchesQuote(narration(chat[f.source].mes), quote) ? '서술' : '대사';
  }
  return data;
}
function clean(f) {
  if (!f || !types.includes(f.type) || !field(f.text) || !Array.isArray(f.links) || !f.links.every(x => typeof x === 'string')) return null;
  const key = field(f.key) || [field(f.who), field(f.role), field(f.place)].filter(Boolean).join(' ') || field(f.text).slice(0, 48);
  const entry = { relationType:relationLabel(f.relationType)&&f.direction?f.relationType:null,en:field(f.en)||null,key, type: f.type, text: f.text.trim(), who: field(f.who), role: roles.includes(f.role) ? f.role : '기타', place: field(f.place), links: uniq(f.links) };
  if(f.unsure)entry.unsure=true;
  if(f.type==='사건'&&importance.includes(f.impact))entry.impact=f.impact;
  if (phases.includes(f.phase)) entry.phase=f.phase;
  if (Number.isFinite(f.due) && f.due >= 0) entry.due = f.due;
  return entry;
}
export const version = f => ({personId:f.personId,targetId:f.targetId,target:f.target,relationType:f.relationType,direction:f.direction,en:f.en,history:f.history, forkAge:f.forkAge,forkUncertain:f.forkUncertain,forkDate:f.forkDate,evidence:f.evidence, impact:f.impact, phase:f.phase, role:f.role, who:f.who, text: f.text, type: f.type, place: f.place, links: f.links, source: f.source, proof: f.proof, at: f.at, atProof: f.atProof, due: f.due, origin: f.origin });
function write(db, old, entry) {
  if (!old) { db.facts.push(entry); return; }
  const keep = { key: old.key };
  if(pair(entry)&&entry.who!==old.who){keep.personId=old.targetId;keep.targetId=old.personId;keep.target=old.who}
  else if(pair(entry)){keep.personId=old.personId;keep.targetId=old.targetId}
  if (!entry.who && entry.role === '기타') for (const k of ['who', 'role', 'place']) if (old[k]) keep[k] = old[k];
  // 같은 장소에 대한 갱신이면 사용자가 모아 둔 별칭을 잃지 않는다.
  if (!pair(entry) && norm(old.place) === norm(entry.place)) keep.links = uniq([...entry.links, ...old.links]).slice(0, 16);
  
  // 내용이 그대로면 이력을 늘리지 않는다.
  if (old.phase !== entry.phase || old.text !== entry.text || old.place !== entry.place) keep.prev = [version(old), ...(old.prev || [])].slice(0, keepPrev(entry));
  for (const k of ['forkAge','forkUncertain','forkDate','evidence','impact','phase','due', 'origin', 'at', 'atProof']) delete old[k];
  Object.assign(old, entry, keep);
}
function locate(db, entry) {
  if(pair(entry))return db.facts.find(f=>pair(f)===pair(entry));
  const sk = slot(entry);
  const found = db.facts.find(x => sk && slot(x) === sk) || db.facts.find(x => x.key === entry.key && !sk && !slot(x) && norm(x.who)===norm(entry.who) && x.role===entry.role);
  if (found || sk || ['사건', '일정', '현재'].includes(entry.type)) return found;
  return db.facts.find(x => !slot(x) && x.role===entry.role && x.type === entry.type && norm(x.who) === norm(entry.who) && similar(x.text, entry.text) >= 0.72);
}
function freeKey(db, entry) {
  let key = entry.key, n = 2;
  while (db.facts.some(f => f.key === key)) key = entry.key + ' ' + n++;
  return key;
}
const buried = (db, entry) => {
  // 관계는 지운 것과 같은 내용만 막는다. 틀린 관계를 지웠다고 올바른 관계까지 막지 않는다.
  if(pair(entry)){
    const tombs=db.tombs||[];
    const differs=t=>{
      const other=JSON.parse(t.pair).find(n=>n!==norm(t.who))||'',old={role:'관계',who:t.who,links:[other],text:t.text},a=relation(old),b=relation(entry);
      if(!a||!b)return false;
      const x=section(old,entry.who),y=section(entry,entry.who);
      return x!==y||x==='기타 관계'&&a!==b;
    };
    return tombs.some(t=>t.pair===pair(entry)&&!differs(t))||db.blocked.includes(entry.key)&&!tombs.some(t=>t.id===entry.key);
  }
  const sk = slot(entry);
  if (db.blocked.some(x => x === entry.key || x === sk)) return true;
  return (db.tombs || []).some(t => norm(t.who) === norm(entry.who) && similar(t.text, entry.text) >= 0.55);
};

const REMOTE = /통화|전화|화상|사진|영상|꿈|환상|회상|편지|문자|메시지/;
/** 바로 반영하면 안 되는 이유를 돌려준다. 빈 문자열이면 반영해도 된다. */
function objection(db, chat, entry, old, basis, tl, map, flagged) {
  const m = chat[entry.source], moved = basis === '변경', guarded = ONE.includes(entry.role);
  const differs = f => f.place && entry.place ? !sameName(f.place, entry.place, map) : similar(f.text, entry.text) < 0.35;
  if (old?.lock) return differs(old) ? '잠근 항목과 다른 내용' : 'same';
  if (!guarded || !entry.who) return '';
  if (flagged) return '충돌로 표시된 답변에서 나온 내용';
  const live = f => f && status(f, chat, tl).state === 'ok';
  const away = ['현 위치', '거주지'].includes(entry.role) && db.facts.find(f => f !== old && sameName(f.who, entry.who, map) && (f.role === '부재' || f.type === '부재') && live(f) && differs(f) && (f.source ?? f.at ?? -1) <= entry.source);
  const clash = away || (live(old) && entry.role !== '현 위치' && differs(old) ? old : null);
  if (!clash) return '';
  // 캐시트는 이야기 시작 전 설정이다. 대화에서 확인된 내용이 우선한다.
  if (clash===old && old.origin==='card' && !old.pin && basis!=='대사') return '';
  if (basis === '대사') return '인물의 발언이라 사실 여부 미확인 · 기존: ' + clash.key;
  if (!moved && REMOTE.test(m.mes)) return '통화·사진·꿈 장면이라 실제 위치 미확인 · 기존: ' + clash.key;
  if (!m.is_user && !moved) return '변경 근거 없이 기존 설정과 충돌 · 기존: ' + clash.key;
  return '';
}

/**
 * 수집 응답을 검증해 새 상태를 만든다. 원본 db는 바꾸지 않는다.
 * 반환값의 report는 저장 대상이 아니므로 열거되지 않게 붙인다.
 */
// 재판정에서는 기존 속성을 보존하고 상태 변경에 필요한 필드만 검증한다.
function reviewReply(raw,db,chat,ids,issues){
  const skip=reason=>{issues.push(reason);return null;};
  let data;
  try { data=typeof raw==='string'?parseReply(raw):raw; }
  catch {skip('JSON 응답 누락 또는 잘림');return {changes:[],complete:true};}
  if(!Array.isArray(data?.changes)||data.complete===false&&!data.changes.length){
    skip('불완전한 재판정 응답');return {changes:[],complete:true};
  }
  const candidates=db.facts.filter(f=>tracked(f)&&!closed(f)&&!f.lock&&!invalid(f,chat)&&(f.source??f.at??0)<=ids.at(-1));
  const changes=data.changes.map(f=>{
    if(!f||typeof f!=='object')return skip('항목 형식 오류');
    const hits=candidates.filter(x=>f.ref?refOf(x)===field(f.ref):x.key===field(f.key));
    if(hits.length!==1)return skip('일정 ID 또는 항목명 불일치');
    const old=hits[0], phase=field(f.phase), quote=field(f.quote);
    if(!phases.includes(phase))return skip(old.key+' · 상태 누락 또는 미지원');
    if(!quote||!field(f.text))return skip(old.key+' · 근거 또는 변경 내용 누락');
    let source=typeof f.source==='string'&&/^#?\d+$/.test(f.source.trim())?Number(f.source.trim().replace('#','')):f.source;
    const valid=i=>i>=(old.source??old.at??0)&&matchesQuote(chat[i].mes,quote);
    if(!ids.includes(source)||!valid(source)){
      const found=ids.filter(valid);
      if(found.length!==1)return skip(old.key+' · 근거 메시지 번호 또는 인용 불일치');
      source=found[0];
    }
    return {key:old.key,type:old.type,role:old.role,who:field(f.who)||old.who,place:old.place,
      links:old.links||[],phase,quote,source,en:f.en,text:f.text,basis:f.basis,due:f.due};
  }).filter(Boolean);
  return {complete:true,changes};
}
export function merge(db, chat, ids, raw, range = false, flags = {}, review = false, speakers = null, approval = null, holds = new Map()) {
  const issues=[];
  const data = review?reviewReply(raw,preparePlans(db,chat).next,chat,ids,issues):readReply(raw,chat,ids);
  if (!Array.isArray(data.changes) || data.complete === false && !data.changes.length) throw Error('불완전한 수집 결과');
  const next = reindex(structuredClone(db), chat);

  const known = new Set(ids);
  for (const s of !review && Array.isArray(data.skips) ? data.skips : []) {
    if (!known.has(s?.source) || !Number.isFinite(s.days) || s.days <= 0 || s.days > 36500) continue;
    if (!findSkip(chat[s.source].mes) && !skipBlocked(chat[s.source].mes)) (next.skips ??= {})[stamp(chat[s.source])] ??= s.days;
  }
  const report = { changes:splitPlans(next,chat), issues, applied: 0, covered: 0, held: 0, dropped: 0, bad: 0 }, visible = new Set();
  const good = data.changes.map(f => {
    const entry = known.has(f?.source) ? clean(f) : null;
    const unsure = entry?.unsure; if (entry) delete entry.unsure;
    if (!entry && !review) report.issues.push('읽지 못한 항목 · ' + (field(f?.key) || field(f?.text).slice(0, 30) || '내용 없음') + ' · ' + (!field(f?.text) ? '내용 누락' : !known.has(f?.source) ? '메시지 번호 불일치' : '형식 확인 필요'));
    if(entry){
      canonical(entry,next.dictionary);
      if(f.ref){
        const matches=next.facts.filter(x=>refOf(x)===f.ref);
        if(matches.length!==1 || (slot(matches[0])&&slot(matches[0])!==slot(entry)&&!entry.phase) || (pair(matches[0])&&pair(matches[0])!==pair(entry))){report.issues.push('기억 ID 불일치 · '+entry.key);return null;}
        entry.key=matches[0].key;
      }
      if(entry.type==='일정' && /오늘|내일|모레|다음\s*주/.test(entry.text)){
        entry.text=absolute(entry.text,latest(chat,f.source)?.date)
        if(/tomorrow|today|next week/i.test(entry.en||''))entry.en=null
      }
    }
    return entry && { screenKey:f.source+'|'+(f.ref?entry.key:f.key), unsure, quote:field(f.quote), entry: { ...entry, source: f.source, proof: stamp(chat[f.source]) }, basis: f.basis };
  }).filter(Boolean).sort((a, b) => a.entry.source - b.entry.source);
  report.bad = (review?issues.length:0)+data.changes.length-good.length;
  if (!review && data.changes.length && !good.length && !report.issues.some(s => s.startsWith('기억 ID'))) {
    const hasSource = data.changes.some(f => f && Number.isInteger(f.source) && known.has(f.source));
    throw Error(hasSource ? '기억 형식 오류 · type/text/key 필드를 확인할 수 없어요' : '기억 형식 오류 · source 메시지 번호가 현재 수집 구간과 맞지 않아요');
  }
  const tl = clock(next, chat);
  for (const { entry, basis, quote, screenKey, unsure } of good) {
    if(approval && !review && entry.type==='현재' && entry.role!=='현 위치'){report.dropped++;continue;}
    const relation=!review&&(relationLike(entry)||entry.role==='과거 관계'&&/이혼|헤어|파혼|결별|divorc|broke|separat/i.test(quote))&&entry.type!=='사건';
    if (basis === '추측' && !relation) { report.dropped++; continue; }
    let relationRisk='',proven=false,split=null;
    if(relation){
      nameless(entry);
      const mes=chat[entry.source].mes,exact=entry.role==='관계'&&quote&&matchesQuote(mes,quote)&&(entry.role!=='관계'||hasRelationCue(quote));
      if(exact)relationRisk=verifyRelation(entry,quote,[mes]);
      if(!exact||relationRisk){
        // 한 문장에 두 이름과 관계가 모두 적혀 있지 않아도, 앞뒤 대화로 확인되면 인정한다.
        const near=[];for(let i=Math.max(0,entry.source-2);i<=entry.source+1&&i<chat.length;i++)near.push(chat[i].mes);
        const texts=ids.flatMap(i=>[chat[i].name||'',chat[i].mes]).concat(near);
        const people=[...(speakers||[]),...next.facts.flatMap(f=>[f.who,...(f.role==='관계'?f.links||[]:[])]),...(next.dictionary||[]).flat()].filter(Boolean);
        const over=entry.role==='과거 관계'?ended(entry,quote,mes,texts,people):null;
        const why=entry.role==='관계'?chatRelation(entry,quote,mes,near,texts,people):entry.role==='과거 관계'?over:quote&&matchesQuote(mes,quote)?verifyRelation(entry,quote,[mes]):null;
        if(why===null){report.dropped++;report.issues.push('관계 근거 없음 · '+entry.key);continue;}
        relationRisk=why;
      }
      proven=!relationRisk&&(entry.role==='관계'||entry.evidence===quote);
      // 헤어진 것이 확인되면 지금의 부부·연인 관계를 지난 관계로 바꾼다.
      if(entry.role==='과거 관계'&&!relationRisk)split=next.facts.find(f=>pair(f)&&pair(f)===pair({...entry,role:'관계'})&&['spouse','husband','wife','partner'].includes(f.relationType)&&!f.lock&&!f.pin)||null;
      if(proven&&entry.role==='관계')christen(next,entry,chat.slice(Math.max(0,entry.source-2),entry.source+2).map(m=>m.mes));
    }
    const map = aliases(next.facts), proof = entry.proof;
    let exact=next.facts.find(f=>f.key===entry.key);
    if(entry.phase && !exact && entry.who){
      const candidates=next.facts.filter(f=>tracked(f)&&!closed(f)&&sameName(f.who,entry.who,map)&&
        f.key.replace(/의(?=\s)|\s/g,'')===entry.key.replace(/의(?=\s)|\s/g,''));
      if(candidates.length===1)exact=candidates[0];
    }
    if(review&&!exact){report.bad++;report.issues.push('연결할 일정 없음 · '+entry.key);continue;}
    let old=split || (entry.phase ? exact : locate(next,entry));
    if(old?.role==='관계' && old!==split && (old.lock||entry.role!=='관계')){report.covered++;continue;}
    if(!review && closed(old) && tracked(entry) && !closed(entry) && entry.source>old.source) old=null;
    if(old && tracked(old) && !entry.phase && entry.type!=='사건') entry.phase=old.phase;
    if(review && (!old || !tracked(old) || !entry.phase || closed(old) || old.lock || old.phase===entry.phase)) continue;
    if(old && closed(old)) { report.dropped++; continue; }
    if(old && tracked(old) && !entry.phase && entry.type==='사건') entry.phase='완료';
    if(entry.phase && (closed(entry) || review || old && old.phase!==entry.phase)) {
      if(!quote || !matchesQuote(chat[entry.source].mes,quote) || (closed(entry) && /예정일.{0,5}경과|할 예정|갈 예정|보러 가는 중|아직.{0,12}(못했|않았)|끝나지 않/.test(quote)) || (old?.who && entry.who && !sameName(old.who,entry.who,map)) || (old && !tracked(old)) || (closed(entry) && !old && entry.type!=='사건')) {
        report.issues.push(entry.key+' · '+(!quote?'근거 누락':!matchesQuote(chat[entry.source].mes,quote)?'원문 인용 불일치':'대상 또는 완료 근거 확인 필요'));
        report.bad++; visible.add(entry.source); continue;
      }
      if(old) entry.who=old.who || entry.who;
      if(closed(entry)) {entry.type='사건'; entry.role='기타'; delete entry.due;}
      else if(old) {entry.type=old.type; entry.role=old.role;}
    }
    if (buried(next, entry)) { report.dropped++; continue; }
    if (old && !invalid(old, chat) && old.source > entry.source) { report.covered++; continue; }
    const unknown=speakers && entry.who && ![...speakers,...ids.flatMap(i=>[chat[i].name,chat[i].mes]),...next.facts.map(f=>f.who),...(next.dictionary||[]).map(pair=>pair[1])].some(t=>String(t||'').includes(entry.who));
    const risk = review ? "" : ['나이','생년월일','출신지'].includes(entry.role)&&(!entry.who||!quote||!matchesQuote(chat[entry.source].mes,quote))?'인물 정보 근거 확인'
      :proven&&approval!=='manual'&&approval?(old&&old!==split&&old.text!==entry.text&&!progresses(old,entry)?'기존 관계와 달라요 · 기존: '+old.text:'')
      :decision(approval,entry,old?.origin==='card'&&!old.pin&&!old.lock?null:old,basis,quote && matchesQuote(chat[entry.source].mes,quote));
    const why = relationRisk || holds.get(screenKey) || holds.get(entry.source+'|'+entry.key) || (!review && approval && caution(entry,quote)) || (unknown&&!proven ? '원문에서 인물 표기를 확인할 수 없어요' : '') || (entry.phase && old && (old.lock || basis==='대사' || flags[proof]?.length) ? '상태 변경 근거 확인' : '') || objection(next, chat, entry, old, basis, tl, map, flags[proof]?.some(n => sameName(n, entry.who, map))) || risk || (unsure && approval ? '기억 유형 확인 필요' : '');
    if (why === 'same') { report.covered++; continue; }
    if (why) {
      if(old)entry.key=old.key;
      const same = (next.held ??= []).find(h => (slot(h.entry) || h.entry.key) === (slot(entry) || entry.key));
      if (same && same.entry.source>entry.source){report.dropped++;continue;}
      if (same) Object.assign(same, { entry, why }); else next.held.push({ entry, why });
      visible.add(entry.source); report.held++; continue;
    }
    if (!old) entry.key = freeKey(next, entry);
    if(next.held)next.held=next.held.filter(h=>h.entry.key!==entry.key&&!(proven&&pair(entry)&&pair(h.entry)===pair(entry))||h.entry.source>entry.source);
    report.changes.push({key:entry.key,source:entry.source,before:old?.text,after:entry.text,phase:entry.phase,quote:quote?.slice(0,100)});
    write(next, old, entry);
    report.changes.push(...splitPlans(next,chat,[old||entry]));
    report.applied++; report.covered++;
  }
  // 답변이 잘렸으면 마지막으로 읽은 메시지부터 다시 수집한다. 같은 자리에서 맴돌지 않도록 한 개는 꼭 넘어간다.
  let reached = ids;
  if (!review && (data.cut || data.complete === false)) {
    const end = Math.max(...good.map(g => g.entry.source));
    reached = ids.filter((i, n) => !n || i < end);
    report.cut = ids.find(i => !reached.includes(i));
  }
  if (!review && data.lost) { report.bad += data.lost; report.issues.push('깨진 항목 ' + data.lost + '건은 읽지 못했어요'); }
  if(!review) for (const i of reached) {
    next.done[i] = stamp(chat[i]);
  }
  next.history=[{at:Date.now(),review,start:ids[0],end:reached.at(-1),...report},...(next.history||[])].slice(0,KEEP_HISTORY);
  for (const f of next.facts) if (f.prev?.length > keepPrev(f)) f.prev = f.prev.slice(0, keepPrev(f));
  refreshStale(next, chat);
  normalize(next);Object.defineProperty(next, 'report', { value: report, enumerable: false });
  return next;
}
export function refreshStale(db, chat) {
  const tl = clock(db, chat);
  for (const f of db.facts) f.stale = ['stale', 'unsure'].includes(status(f, chat, tl).state);
}
export function acceptHeld(db, chat, index) {
  const h=db.held[index];
  if(!h||invalid(h.entry,chat))throw Error('근거 원문이 바뀌었습니다');
  const old=h.entry.phase?db.facts.find(f=>f.key===h.entry.key):locate(db,h.entry);
  if(buried(db,h.entry))throw Error('재수집 차단된 항목입니다.');
  if(old?.lock)throw Error('기존 항목 잠금을 먼저 해제하세요');
  if(old?.source>h.entry.source)throw Error('더 최신 근거가 있습니다');
  db.held.splice(index,1);
  if (!old) h.entry.key = freeKey(db, h.entry);
  write(db, old, h.entry);
  splitPlans(db,chat,[old||h.entry]);
  refreshStale(db, chat);
}

/** 캐릭터·페르소나에서 얻은 기본 설정. 채팅에서 확정된 내용과 사용자 수정이 항상 우선한다. */
export function mergeCard(db, raw, mark, sources=[],explicit=[],{lines=[],revive=false}={}) {
  const data = parseReply(raw);
  if (!Array.isArray(data.changes)) throw Error('불완전한 분석 결과');
  const good = [...explicit.map(x=>decode({...x})),...data.changes].map(x=>{const f=clean(x);if(f&&relationLike(f))f.cardQuote=field(x.quote);return f;}).filter(f => f && !['현재', '부재', '사건', '일정'].includes(f.type) && !['현 위치', '부재'].includes(f.role));
  if (data.changes.length && !good.length) throw Error('기억 형식 오류');
  const next = structuredClone(db);
  normalize(next);
  let applied = 0;
  const stopped=[];
  // 지운 기억은 그대로 막되, 사용자가 다시 넣겠다고 하면 차단을 푼다.
  const barred=entry=>{
    if(!buried(next,entry))return false;
    if(!revive){if(!stopped.some(x=>x.key===entry.key))stopped.push(entry);return true}
    const sk=slot(entry),p=pair(entry),ids=[entry.key,sk,...(next.tombs||[]).filter(t=>p?t.pair===p:norm(t.who)===norm(entry.who)&&similar(t.text,entry.text)>=0.55).map(t=>t.id)];
    for(const id of ids)if(id)unblock(next,id);
    return false;
  };
  for (const entry of good) {
    canonical(entry,next.dictionary);
    const sure=relationLike(entry)&&!explicit.some(x=>x.quote===entry.cardQuote&&x.who===entry.who&&x.target===entry.links[0])&&cardRelation(entry,entry.cardQuote,lines);
    if(sure){
      const label=relationLabel(sure.type);
      Object.assign(entry,{type:'인물',role:'관계',who:sure.who,links:[sure.target],relationType:sure.type,direction:['sibling','spouse','friend','partner','colleague','enemy'].includes(sure.type)?'mutual':'subject_to_target',key:sure.who+' · '+sure.target+' 관계',place:'',text:sure.target+'의 '+label,en:sure.type.replace(/_[mf]$/,'').replaceAll('_',' ')+' of '+sure.target});
      entry.evidence=entry.cardQuote;
    }
    const listed=explicit.find(x=>x.role==='relation'&&x.who===entry.who&&x.target===entry.links[0]&&x.relationType===entry.relationType&&x.quote===entry.cardQuote)
    if(sure);
    else if(listed)entry.evidence=listed.quote
    else if(relationLike(entry)&&verifyRelation(entry,entry.cardQuote,sources)){
      if(pair(entry)&&entry.cardQuote&&sources.some(s=>s?.includes(entry.cardQuote))&&!barred(entry)&&!locate(next,entry)&&!(next.held||[]).some(h=>pair(h.entry)===pair(entry))){
       entry.origin='card';entry.evidence=entry.cardQuote
       ;(next.held??=[]).push({entry,why:'캐시트 관계 확인 · '+entry.cardQuote})
      }
      continue
    }
    delete entry.cardQuote;
    if (barred(entry)) continue;
    const prior=locate(next,entry)
    if(prior){
      if(prior.origin==='card'&&!prior.pin&&!prior.lock&&prior.text!==entry.text){
        write(next,prior,{...entry,origin:'card'});applied++
      }
      continue
    }
    next.facts.push({ ...entry, key: freeKey(next, entry), origin: 'card' });
    applied++;
  }
  if(next.held)next.held=next.held.filter(h=>h.entry.origin!=='card'||!pair(h.entry)||!locate(next,h.entry))
  next.card = mark;
  normalize(next);Object.defineProperty(next, 'report', { value: { applied, stopped }, enumerable: false });
  return next;
}

/* ───────── 주입 ───────── */

export function sceneFor(chat, tl = timeline(chat, {}, stamp)) {
  const visible = [];
  for (let i = chat.length - 1; i >= 0 && visible.length < 4; i--) {
    if (!chat[i].is_system) visible.unshift(chat[i].mes);
    if (i === tl.boundary || i === tl.locationBoundary) break;
  }
  return { scene: visible.join('\n'), boundary: tl.boundary };
}
export function lineOf(f, state) {
  if(['관계','과거 관계'].includes(f.role)&&f.who&&f.links?.length){
    const other=f.links.find(n=>norm(n)!==norm(f.who));
    if(other)return '['+(f.role==='과거 관계'?'Past relationship only':'Relationship')+[f.history?.date,f.history?.when].filter(Boolean).map(t=>' · '+t).join('')+'] '+f.who+' → '+other+' — '+f.text+(f.history?.detail&&f.history.detail!==f.text?' ('+f.history.detail+')':'');
  }
  const parts = [f.who, f.role === '기타' ? '' : f.role, f.place].filter(Boolean);
  const label = parts.length ? parts.filter((p, i) => i < 1 || !norm(f.text).includes(norm(p))).join(' · ') : f.key;
  const note = state?.state === 'unsure' && state.days===0 ? ' (이전 장면 · 현재 미확인)' : state?.state === 'unsure' ? ' (' + describeDays(state.days) + ' 전 확인 · 현재 미확인)' : '';
  const timing=f.history?'['+[f.history.kind,f.history.date,f.history.when].filter(Boolean).join(' · ')+'] ':'';
  return timing+(closed(f) ? '[과거 · '+f.phase+'] ' : f.phase && state?.state!=='unsure' ? '['+f.phase+'] ' : '') + label + ' — ' + f.text + note;
}
// 가장 최근에 완료한 이동만 채택. 질문·미래·부정·인용에는 장소를 강제하지 않는다.
function movement(rows, raw, map) {
  const places = new Map();
  for (const {f} of rows) {
    const name=norm(f.place);
    if (!name) continue;
    for (const alias of [name,...(map.get(name)||[]),...(f.role==='근무지'?f.links.map(norm).filter(k=>/(?:댁|본가|저택|집|자택|별장)$/.test(k)):[])]) {
      if (alias && alias!==norm(f.who)) places.set(alias,places.has(alias)&&places.get(alias)!==name?'':name);
    }
  }
  const terms=[...places.keys()].filter(k=>places.get(k)).sort((a,b)=>b.length-a.length);
  if (!terms.length) return null;
  const lines=raw.replace(/"[^"\n]*"|“[^”\n]*”|「[^」\n]*」/g,' ').split(/[.!\n。]/).reverse();
  for(const line of lines){
    const t=norm(line);
    if(!/(?:갔다|왔다|도착했|돌아왔|들어섰|들렀|이동했|향했다|이사했|옮겼|도착한|들어갔)/.test(t))continue;
    if(/예정|계획|기로했|않았|못했|회상|꿈|다고|했을|가려|[?？]/.test(t))continue;
    let start='',end='',at=-1;
    for(const k of terms) {
      const i=t.lastIndexOf(k+'에서');
      if(i!==-1&&!start)start=places.get(k);
      const j=t.lastIndexOf(k);
      const tail=t.slice(j+k.length);
      if(j>=0 && j+k.length>at && /^(?:에(?!서)|으로|로|까지|을|를).{0,14}(?:갔다|왔다|도착했|돌아왔|들어섰|들렀|이동했|이사했|옮겼|도착한|들어갔)/.test(tail)){
        end=places.get(k);at=j+k.length;
      }
    }
    if(end)return {start,end,line};
    return null;
  }
  return null;
}
const HEADER = '[Orbit] Latest user facts prevail. Home, work or calls do not imply presence. Respect POV knowledge and relationship history. Never invent ties, arrivals or uncertain facts.';
export const rulePrompt=rule=>HEADER+'\n'+secrecy(rule);
export const packRule={topic:'셰이프시프터(늑대인간)와 뱀파이어의 실재·정체',known:'퀼렛 셰이프시프터 및 이미 안다고 확정된 당사자',allowed:'퀼렛 셰이프시프터끼리만. 일반 퀼렛과 외부인에게는 금지'};
const PACK_EN={[packRule.topic]:'existence and identity of shapeshifters (werewolves) and vampires',[packRule.known]:'Quileute shapeshifters and anyone confirmed to already know',[packRule.allowed]:'only among Quileute shapeshifters, never to other Quileutes or outsiders'};
const ruleText=rule=>['topic','known','allowed'].map(k=>field(rule?.[k])).filter(Boolean);
/** 번역문은 원문을 열쇠로 저장한다. 규칙을 고치면 예전 번역은 쓰이지 않는다. */
export function secrecy(rule){
 if(!rule?.enabled||!rule.topic?.trim())return '';
 const say=k=>PACK_EN[field(rule[k])]||rule.english?.[field(rule[k])]||rule[k];
 return '[Secret] '+say('topic')+' | Known by: '+say('known')+' | Disclosure allowed: '+say('allowed')+' | Knowledge is not permission. Never infer secrets. Unless every listener is authorized, do not reveal, confirm, hint or warn, even through narration.';
}
const korean=t=>/[가-힣]/.test(t||'');
/** 아직 영문이 없는 비밀 규칙 문구 */
export const untranslatedRule=rule=>rule?.enabled?ruleText(rule).filter(t=>korean(t)&&!PACK_EN[t]&&!rule.english?.[t]):[];

const RANK = { pin: 10, away: 9, now: 8, direct: 7, unsure: 6, meaning: 5, event: 4.5, link: 4, otherAway: 3, linkEvent: 2, base: 1 };

export async function build(db, sceneText, budget, count, chat = null, _boundary, { semantic = new Set(), hubs = [], dedupe = false, select = null, useEnglish=false,translate=null, fade=7 } = {}) {
  if(db.dictionary?.length) sceneText=canonical({text:sceneText},db.dictionary).text;
  const tl = chat && clock(db, chat), sceneSkip = !chat && findSkip(sceneText);
  const flat = norm(sceneText), raw = sceneText.toLowerCase(), log = [];
  const rows = [];
  for (const origin of db.facts) {
    const f = resolve(origin, chat);
    if (!f) { log.push('근거 변경 · ' + origin.key); continue; }
    let state = status(f, chat, tl);
    if (!chat && sceneSkip && (scene(f) || dated(f) || f.role === '현 위치')) state = { state: 'stale', note: '시점 확인' };
    rows.push({ f, origin, state, keys: uniq([f.who, f.place, ...f.links]).map(norm) });
  }
  // 같은 인물의 부재와 현 위치가 함께 있으면 나중에 확인된 쪽만 쓴다.
  const positions = new Map();
  for (const r of rows) if (r.f.who && (r.f.role === '현 위치' || r.f.role === '부재')) {
    const at = r.f.source ?? r.f.at ?? -1, k = norm(r.f.who), top = positions.get(k);
    if (!top || at > top.at) positions.set(k, { at, r });
  }
  const map = aliases(rows.map(r => r.f)), known = new Map(), people = namesIn(db);
  const route = movement(rows, raw, map);
  const hit = k => { if (!known.has(k)) known.set(k, mentions(k, raw, flat)); return known.get(k); };
  const reach = k => hit(k) ? k : [...(map.get(k) || [])].find(hit);
  // 거의 모든 항목에 붙은 이름(사용자 등)은 관계를 넓히는 데 쓰지 않는다.
  const freq = new Map();
  for (const r of rows) for (const k of new Set(r.keys)) freq.set(k, (freq.get(k) || 0) + 1);
  const hub = new Set(hubs.map(norm));
  for (const [k, n] of freq) if (rows.length > 10 && n > rows.length * 0.4) hub.add(k);
  const employment=new Map(rows.filter(r=>r.f.role==='고용 상태'&&r.state.state==='ok').map(r=>[norm(r.f.who),r.f]));
  const related = new Map(), staff=new Map(), departed=new Set();
  const rp=chat&&latest(chat);
  const userHubs=new Set(hubs.map(norm));
  const loc=rp?.id>=tl?.boundary && rp?.loc && !route ? rp.loc.toLowerCase() : '';
  const kinTalk=/아들|딸|아이|아기|애들|우리 애|자식|아내|남편|여보|와이프|가족|식구|부모|엄마|아빠|어머니|아버지|형제|자매|남매|동생|언니|누나|오빠|\b(?:son|daughter|child|children|kids?|baby|wife|husband|family|parents?|mom|mother|dad|father|brother|sister|siblings?)\b/i.test(raw);
  const locationHit=k=>loc&&[k,...(map.get(k)||[])].some(a=>mentions(a,loc,norm(loc)));
  for (const r of rows) {
    r.via = r.keys.filter(k => !hub.has(k)).map(reach).find(Boolean);
    // 사용자 자신에 관한 항목은 이름이 늘 나오므로 직접 언급보다 뒤로 미룬다.
    r.common = !r.via && r.keys.length && r.keys.every(k => hub.has(k)) && r.keys.some(reach);
    if(former(r.f,employment,norm)){r.former=true;continue;}
    if (route && r.f.role==='근무지' && r.f.place) {
      const name=norm(r.f.who);
      const named=name && [name,...(map.get(name)||[])].some(k=>mentions(k,route.line,norm(route.line))||mentions(k,raw.split('\n').at(-1),norm(raw.split('\n').at(-1))));
      if (sameName(r.f.place,route.end,map)) { r.destination=!!route.start; r.via ||= route.end; }
      else if (!named && !r.origin.pin) { r.departed=true; departed.add(name); continue; }
    }
    if(r.f.who && r.state.state==='ok' && ['근무지','거주지','현 위치'].includes(r.f.role) && r.f.place){
      const k=norm(r.f.place), name=norm(r.f.who);
      const here=locationHit(k);
      if(here && !r.via)r.via=k;
      const alias=r.f.links.some(a=>norm(a)!==name && /댁|본가|저택|집|자택|별장/.test(a)&&hit(norm(a)));
      if(r.destination||here||reach(k)||alias){
        r.placeMatch=true;
        staff.set(name,r.f.place);
      }
    }
    if(r.f.role==='직업'&&r.via&&r.state.state==='ok')staff.set(norm(r.f.who),'직업');
    const spread = r.via && r.state.state === 'ok' && r.f.type !== '현재' && !/별칭$/.test(r.f.role);
    if (spread && r.state.state !== 'stale') for (const k of r.keys) for (const x of [k, ...(map.get(k) || [])]) if (!hub.has(x) && !related.has(x)) related.set(x, r.f.key);
  }
  const recent = new Set();
  if (dedupe && chat) for (let i = chat.length - 1, n = 0; i >= Math.max(0, tl.boundary) && n < 3; i--) if (!chat[i].is_system) { recent.add(i); n++; }
  for (const r of rows) {
    const { f, origin, state } = r, top = f.who && positions.get(norm(f.who));
    const link = r.keys.map(k => related.get(k)).find(k => k && k !== f.key);
    const away = f.type === '부재' || f.role === '부재';
    r.rank = 0; r.reason = '미선택';
    if(r.former){r.reason='고용 종료 이전 기록';continue;}
    const relatedPlace=staff.get(norm(f.who));
    const directPerson=f.who && !userHubs.has(norm(f.who)) && reach(norm(f.who));
    const linked=relatedPlace&&!departed.has(norm(f.who));
    r.npc=profileRoles.includes(f.role)&&!!(directPerson||linked||r.placeMatch);
    if (r.departed || (departed.has(norm(f.who))&&jobRoles.includes(f.role)&&!origin.pin)) { r.reason='도착지 외 근무지'; continue; }
    if (top && top.r !== r && ['현 위치', '부재'].includes(f.role)) { r.reason = '최신 위치로 대체'; continue; }
    if (state.state === 'stale' || (state.state === 'unsure' && !r.via && !link && !linked)) { r.reason = state.note; continue; }
    if (faded(origin, f, state, chat, fade) && !semantic.has(origin.key)) {
      const topic = topical(f, people, raw, flat);
      if (!topic) { r.reason = '지난 기억'; continue; }
      r.via = topic;
    }
    const set = (name, reason) => { r.rank = RANK[name]; r.reason = reason; };
    if(state.state==='unsure' && f.role==='현 위치' && !/마지막|어디|행방|위치|where/i.test(raw)){r.reason='지난 위치';continue;}
    if (closed(f)) {
      if (!r.via && !semantic.has(origin.key)) {r.reason='종료된 기록';continue;}
      set('event','과거 기록');
    } else if (origin.pin) set('pin', '고정');
    else if (dedupe && !away && !r.npc && recent.has(f.source)) { r.reason = '최근 원문에 있음'; continue; }
    else {
      const person=f.who && reach(norm(f.who));
      const place=f.place && reach(norm(f.place));
      const near=semantic.has(origin.key);
      const work=/출근|직장|근무|일터|직원|사용인|학교|등교|공방|workplace|office|staff/i.test(raw);
      const home=/집|댁|거주|사는 곳|자택|본가|방문|주소|home|house/i.test(raw);
      if(f.role==='근무지' && top?.r.f.role==='부재' && !work && !place && !near && !r.destination && !r.placeMatch){r.reason='부재 중 근무지';continue;}
      if(state.state==='unsure'){
        if(f.role==='현 위치'&&(!person||!(/마지막|어디|행방|위치|where/i.test(raw)))) {r.reason='이전 시점';continue}
        set('unsure','마지막 확인값');
      }
      else if(away && (!f.who||person||place||r.via||link||linked)) set('away','부재');
      else if(f.role==='현 위치' || f.type==='현재'){
        if(person||place||r.placeMatch||linked||(!f.who&&r.via))set('now',linked?'위치 확인 · '+relatedPlace:'현재');
      }
      else if(/별칭$/.test(f.role)){
        if(r.via && /호칭|별명|부르|불러|이름|nickname/i.test(raw))set('direct','호칭');
      }
      else if(r.npc && (jobRoles.includes(f.role)||f.role==='고용 상태'||f.role==='경력'||r.placeMatch)){
        r.rank=['직업','근무지','고용 상태'].includes(f.role)?7.8:f.role==='경력'?6.2:7.2;
        r.reason=r.destination?'도착지':r.via?'직접 언급':'장소·직업 연결 '+relatedPlace;
      }
      else if(f.role==='근무지'||f.role==='거주지'){
        if(r.destination||place||near||(person&&(f.role==='근무지'?work:home))||(!person&&r.via&&f.links.some(k=>hit(norm(k)))))set('direct',r.destination?'도착지':'직접 언급');
      }
      else if(r.via)set(f.type==='사건'?'event':'direct','직접 언급');
      // "우리 아들은?"처럼 이름 없이 가족을 말하면 사용자의 가족을 넣는다.
      else if(kinTalk&&f.role==='관계'&&section(f,f.who)!=='기타 관계'&&r.keys.some(k=>userHubs.has(k)))set('direct','가족 언급');
      else if(near)set('meaning','의미 유사');
      else if(link && (f.type==='인지'||f.role==='인지'))set('link','인지 연결');
    }
    const cause = r.via ? '“' + r.via + '”' : link && r.reason !== '의미 유사' ? '← ' + link : '';
    if (r.rank && cause) r.reason += ' ' + cause;
    r.line = !origin.pin && state.state==='unsure' && f.role==='현 위치' && f.place && !/이동|출발|향하|가는 중|예정|떠나|경유/.test(f.text)
      ? f.who+' · 최종 위치 '+f.place+' ('+(state.days?describeDays(state.days)+' 전':'이전 장면')+' · 현재 미확인)' : lineOf(f, state);
  }
  if(select)await prioritize(rows,chat,select,log);
  if(useEnglish)for(const r of rows)if(r.rank)r.line=english(r.f,r.state)||r.line
  const rule=secrecy(db.secrecy);
  if(rule){
    const origin={key:'비밀 유지',pin:true};
    rows.push({origin,f:origin,rank:11,reason:'공개 제한',line:rule});
  }
  for(const h of db.held||[])log.push('검토 대기 · '+h.entry.key+' · '+h.why);
  const wanted = [...rows].reverse().filter(r => r.rank).sort((a, b) => b.rank - a.rank);
  const actors=new Set(wanted.filter(r=>r.via&&r.f.who).map(r=>norm(r.f.who)));
  const target=Math.min(budget,actors.size>=3?600:300);
  let used = wanted.length ? await count(HEADER) : 0;
  const picked = [], missing = [];
  // 토크나이저가 서버에 있을 수 있으므로 필요한 만큼만 나누어 센다.
  for (let i = 0; i < wanted.length; i += 24) {
    const part = wanted.slice(i, i + 24);
    if (i && used > budget - 8) { part.forEach(r => r.over = true); continue; }
    const sizes = await Promise.all(part.map(async r => r.rank===11 ? (await count(HEADER+'\n'+r.line))-used : count('\n' + r.line)));
    part.forEach((r, n) => { r.size = sizes[n]; if (used + r.size <= (r.npc || r.rank>=RANK.now || r.destination || r.f.role==='근무지' && r.via || r.f.type==='인지' || r.f.role==='인지' ? budget : target)) { used += r.size; picked.push(r); } else r.over = true; });
  }
  // 영문이 없는 문구만 옮긴다. 결과는 기억에 저장해 다음부터 다시 번역하지 않는다.
  if(translate){
    const jobs=[];
    for(const r of picked){
      if(r.rank===11){for(const t of untranslatedRule(db.secrecy))jobs.push([t,en=>{(db.secrecy.english??={})[t]=en;r.line=secrecy(db.secrecy)}]);continue;}
      const line=()=>{r.line=english(r.f,r.state)||r.line};
      if(field(r.f.text)&&!english(r.f,r.state)){const t=r.f.text;jobs.push([t,en=>{if(r.origin.text===t)r.origin.en=en;r.f={...r.f,en};line()}]);}
      const h=r.f.history,w=field(h?.when);
      if(korean(w)&&h.whenEn?.[w]==null)jobs.push([w,en=>{h.whenEn={[w]:en};line()}]);
    }
    if(jobs.length){
      const lines=await translate(jobs.map(j=>j[0]));
      jobs.forEach(([t,put],i)=>{if(lines[i]&&lines[i]!==t)put(lines[i])});
    }
  }
  // 같은 인물의 기억은 한 줄로 묶어 이름을 되풀이하지 않는다.
  const text = () => {
    if (!picked.length) return '';
    if (!useEnglish) return HEADER + '\n' + picked.map(r => r.line).join('\n');
    const out = [], by = new Map();
    for (const { f, line } of picked) {
      const head = f.who && f.who + ' · ';
      if (!head || !line.startsWith(head)) { out.push([line]); continue; }
      if (!by.has(f.who)) { const row = [f.who + ': ']; by.set(f.who, row); out.push(row); }
      by.get(f.who).push(line.slice(head.length));
    }
    return HEADER + '\n' + out.map(([head, ...rest]) => head + rest.join('; ')).join('\n');
  };
  let prompt = text(), tokens = prompt ? await count(prompt) : 0;
  while (tokens > budget && picked.length) { const r = picked.pop(); r.over = true; prompt = text(); tokens = prompt ? await count(prompt) : 0; }
  for (const r of wanted) if (r.over) { if (r.origin.pin) missing.push({ key: r.f.key, tokens: r.size || 0 }); r.reason = r.origin.pin ? '고정 예산 초과' : '주입 한도 초과'; }
  const chosen = new Set(picked);
  for (const r of [...wanted, ...rows.filter(r => !r.rank)]) log.push((chosen.has(r) ? '✓ ' : '') + r.reason + ' · ' + r.f.key + (r.f.source!=null?' · #'+r.f.source:'') + (r.f.restored ? ' · 이전 값' : ''));
  return { prompt, tokens, log, missing, picked: picked.map(r => r.origin.key) };
}

/* ───────── 수집 입력 줄이기 ───────── */

/** 대상 원문과 관련된 기존 기억만 고르고, 나머지는 이름 목록으로만 알린다. */
export function preparePlans(db,chat){
  const next=structuredClone(db);
  const changes=splitPlans(next,chat);
  return {next,changes};
}
export const refOf=f=>'m'+hashText(f.key);
export function relevantFacts(db, chat, ids, fade = 7) {
  const text = ids.map(i => (chat[i].name || '') + '\n' + chat[i].mes).join('\n'), flat = norm(text), raw = text.toLowerCase();
  const tl = clock(db, chat), map = aliases(db.facts), people = namesIn(db), full = [], names = new Set();
  for (const origin of db.facts) {
    const f = resolve(origin, chat);
    if (!f || f.type === '사건') continue;
    // 지난 예정은 그 일이 다시 나올 때만 보내 결과를 확인한다.
    if (faded(origin, f, status(f, chat, tl), chat, fade) && !topical(f, people, raw, flat)) continue;
    const keys = uniq([f.who, f.place, ...f.links]).map(norm);
    const near = keys.some(k => [k, ...(map.get(k) || [])].some(x => mentions(x, raw, flat)));
    if (near || tracked(f) || (['현재', '부재', '일정'].includes(f.type) && status(f, chat, tl).state !== 'stale')) {
      full.push(Object.fromEntries(Object.entries({ ref:refOf(f),personId:f.personId,targetId:f.targetId,relationType:f.relationType,direction:f.direction, key: f.key, phase:f.phase, type: f.type, who: f.who, role: f.role === '기타' ? '' : f.role, place: f.place, text: f.text }).filter(([, v]) => v)));
    } else for (const n of [f.who, f.place]) if (n) names.add(n);
  }
  return { existing: full, names: [...names].slice(0, 80) };
}

/* ───────── 충돌 검사 후보 ───────── */

/** 답변에 등장한 인물의 유효한 제약만 고른다. 후보가 없으면 모델을 부르지 않는다. */
export function conflictCandidates(db, chat, reply, limit = 12, pronouns = true) {
  const tl = clock(db, chat), map = aliases(db.facts.map(f=>resolve(f,chat)).filter(Boolean)), flat = norm(reply), raw = reply.toLowerCase(), out = [];
  const employment=new Map(db.facts.map(f=>resolve(f,chat)).filter(f=>f?.role==='고용 상태').map(f=>[norm(f.who),f]));
  for (const origin of db.facts) {
    const f = resolve(origin, chat);
    if (!f || former(f,employment,norm) || !f.who || status(f, chat, tl).state !== 'ok') continue;
    if (!([...profileRoles,'인지'].includes(f.role) || ['부재', '인지'].includes(f.type))) continue;
    if (closed(f) || f.source === chat.length - 1) continue;
    const who = norm(f.who);
    const names=[who,...(map.get(who)||[])];
    const reference=names.find(k=>mentions(k,raw,flat));
    if (reference) out.push({ reference, key: origin.key, who: f.who, text: lineOf(f), rank: f.role === '부재' || f.type === '부재' ? 2 : 1 });
  }
  // 직전 발화에서 제약 대상이 한 명뿐이어도 대명사는 검토용으로만 사용한다.
  if (pronouns && !out.length && /(?:^|[\s“"‘])(?:그녀|그)(?:가|는|를|의|에게|와)(?=\s|$)/.test(reply)) {
    const prior=chat.slice(0,-1).reverse().find(m=>!m.is_system&&m.mes)?.mes||'';
    const people=uniq(db.facts.map(f=>f.who)).filter(n=>[norm(n),...(map.get(norm(n))||[])].some(k=>mentions(k,prior.toLowerCase(),norm(prior))));
    if (people.length===1) {
      const reference=reply.match(/(?:^|[\s“"‘])((?:그녀|그)(?:가|는|를|의|에게|와))(?=\s|$)/)[1];
      for (const c of conflictCandidates(db,chat,people[0],limit,false)) out.push({...c,reference,tentative:true});
    }
  }
  return out.sort((a, b) => b.rank - a.rank).slice(0, limit);
}
/** 검사 모델의 판정을 검증한다. 원문에 없는 문장을 근거로 대면 충돌로 인정하지 않는다. */
export function readVerdict(raw, candidates, reply) {
  const data = parseReply(raw), flat = norm(reply);
  if (!Array.isArray(data.items)) throw Error('검사 응답 형식 오류');
  const conflicts = [], unsure = [];
  for (const x of data.items) {
    const c = candidates.find(c => c.key === x?.key);
    if (!c || x.verdict === 'ok') continue;
    const item = { key: c.key, who: c.who, text: c.text, reason: field(x.reason).slice(0, 300), quote: field(x.quote).slice(0, 300) };
    if (c.tentative) {item.reason='대명사 대상 확인 필요 · '+item.reason;unsure.push(item);continue;}
    if (x.verdict === 'conflict' && item.quote && flat.includes(norm(item.quote))) conflicts.push(item); else unsure.push(item);
  }
  return { conflicts, unsure };
}

/* ───────── 관리 ───────── */

export function bury(db, f) {
  db.facts = db.facts.filter(x => x.key !== f.key);
  if(db.held)db.held=db.held.filter(h=>h.entry.key!==f.key&&!(pair(f)&&pair(h.entry)===pair(f)));
  const id = slot(f) || f.key;
  if (!db.blocked.includes(id)) db.blocked.push(id);
  (db.tombs ??= []).push({ id, who: f.who, text: f.text, pair:pair(f) });
}
export function unblock(db, id) {
  db.blocked = db.blocked.filter(x => x !== id);
  if (db.tombs) db.tombs = db.tombs.filter(t => t.id !== id);
}
export function duplicates(db) {
  const list = db.facts.slice(-600), out = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if ((pair(a)||pair(b))&&pair(a)!==pair(b))continue;
    if (norm(a.who) !== norm(b.who) || (slot(a) && slot(b)) || a.type === '사건' !== (b.type === '사건')) continue;
    const score = similar(a.text, b.text);
    if (score >= 0.55) out.push({ a: a.key, b: b.key, score });
  }
  return out.sort((x, y) => y.score - x.score).slice(0, 30);
}
/** a를 남기고 b의 연결어를 합친다. */
export function combine(db, a, b) {
  const keep = db.facts.find(f => f.key === a), gone = db.facts.find(f => f.key === b);
  keep.links = uniq([...keep.links, ...gone.links]);
  delete keep.proof; delete keep.source; keep.prev=[...(keep.prev||[]),version(gone),...(gone.prev||[])];
  keep.pin ||= gone.pin; keep.lock ||= gone.lock;
  db.facts = db.facts.filter(f => f !== gone);
}
export function exportData(db) {
  db=normalize(structuredClone(db));const drop = ['proof', 'source', 'at', 'atProof', 'stale'];
  return { format: 'as-is', version: 1,schemaVersion:2,history:db.history||[],records:db.facts.map(record), dictionary:db.dictionary||[], facts: db.facts.map(f => Object.fromEntries(Object.entries(f).filter(([k]) => !drop.includes(k)))), blocked: db.blocked, tombs: db.tombs || [] };
}
export function importData(db, data, chat) {
  if (data?.format !== 'as-is' || !Array.isArray(data.facts)) throw Error('As Is 내보내기 파일이 아닙니다');
  const next = structuredClone(db), last = chat.length - 1;
  let added = 0, skipped = 0;
  const names=new Map(next.dictionary||[]);
  for(const pair of Array.isArray(data.dictionary)?data.dictionary:[]) if(Array.isArray(pair)&&pair.length===2&&pair.every(n=>field(n)&&n.length<=128)&&!names.has(pair[0])&&!names.has(pair[1])) names.set(...pair);
  next.dictionary=[...names];
  for (const f of data.facts) {
    const entry = clean(f);
    if(entry&&field(f.history?.quote))entry.history=Object.fromEntries(['kind','book','uid','title','date','when','quote','detail'].map(k=>[k,field(f.history[k])]));
    if(entry){
      entry.personId=field(f.personId)||null;entry.targetId=field(f.targetId)||null;entry.target=field(f.target)||null
      if(Array.isArray(f.prev))entry.prev=f.prev.filter(x=>field(x?.text)).map(x=>({...version(x),source:undefined,proof:undefined,at:undefined,atProof:undefined}))
      canonical(entry,next.dictionary)
    }
    if (!entry || locate(next, entry)) { skipped++; continue; }
    if (['card','lore'].includes(f.origin)) entry.origin = f.origin;
    else if (last >= 0) Object.assign(entry, { at: last, atProof: stamp(chat[last]) });
    next.facts.push({ ...entry, pin: !!f.pin, lock: !!f.lock }); added++;
  }
  if(added&&Array.isArray(data.history))next.history=[...(next.history||[]),...data.history.filter(h=>Array.isArray(h?.changes))].slice(0,KEEP_HISTORY);
  for (const id of Array.isArray(data.blocked) ? data.blocked : []) if (typeof id === 'string' && !next.blocked.includes(id)) next.blocked.push(id);
  for (const t of Array.isArray(data.tombs) ? data.tombs : []) if (field(t?.id) && field(t?.text)) (next.tombs ??= []).push({ id: t.id, who: field(t.who), text: t.text, pair:field(t.pair) });
  normalize(next);Object.defineProperty(next, 'report', { value: { added, skipped }, enumerable: false });
  return next;
}

// 직접 편집한 항목에는 원문 증명이 없다. 가져온 자료와 수동 설정도 기본 보존한다.
export function clearCollection(state, all=false){
  const next=structuredClone(state);
  const collected=f=>f.proof || f.origin==='card' || (f.source!=null&&!f.origin);
  next.facts=all?[]:next.facts.flatMap(f=>{
    const prior=f.prev?.find(p=>!collected(p));
    if(!collected(f)){delete f.prev;return [f]}
    if(!prior)return [];
    return [{key:f.key,who:f.who,role:f.role,pin:f.pin,lock:f.lock,...prior}];
  });
  for(const k of ['history','undo','held','card','proposals'])delete next[k];
  if(all){delete next.forkBackup;next.blocked=[];delete next.tombs}
  next.done={};
  next.collectionPaused=true;
  return next;
}
