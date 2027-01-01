// 모델 답변에서 JSON을 꺼낸다. 모양이 조금 어긋나도 읽을 수 있는 항목은 살리고, 내용의 진위는 판단하지 않는다.
const LISTS=['changes','items','memories','facts','ids','schedule']
function close(s,start){
 const stack=[]
 let quoted=false
 for(let i=start;i<s.length;i++){
  const c=s[i]
  if(quoted){if(c==='\\')i++;else if(c==='"')quoted=false;continue}
  if(c==='"')quoted=true
  else if(c==='{'||c==='[')stack.push(c)
  else if(c==='}'||c===']'){stack.pop();if(!stack.length)return i}
 }
 return -1
}
// 문자열 밖의 끝 쉼표만 지운다.
const commas=s=>s.replace(/"(?:\\.|[^"\\])*"|,(?=\s*[}\]])/g,m=>m===','?'':m)
function json(s){
 for(const t of [s,commas(s)])try{return JSON.parse(t)}catch{}
}
/** 깨졌거나 잘린 답변에서 온전한 항목만 모은다. cut은 목록이 끝나기 전에 답변이 끊겼다는 뜻이다. */
function salvage(s){
 const m=s.match(/"(changes|items|memories|facts|schedule)"\s*:\s*\[/)
 if(!m)return
 const rows=[]
 let i=m.index+m[0].length,lost=0,ended=false
 while(i<s.length){
  if(s[i]===']'){ended=true;break}
  if(s[i]!=='{'){i++;continue}
  const end=close(s,i),row=end>0&&json(s.slice(i,end+1))
  if(row&&typeof row==='object'){rows.push(row);i=end+1;continue}
  // 이 항목은 못 읽는다. 다음 항목 시작으로 보이는 곳까지 건너뛴다.
  lost++
  const next=s.slice(i+1).search(/\}\s*,\s*\{/)
  if(next<0)break
  i+=1+next+s.slice(i+1+next).indexOf('{')
 }
 return rows.length?{[m[1]]:rows,partial:true,cut:!ended,lost}:undefined
}
export function read(raw){
 const s=String(raw??'').replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi,'')
 let spare
 for(let i=s.search(/[{[]/);i>=0&&i<s.length;){
  const end=close(s,i),data=end>0?json(s.slice(i,end+1)):undefined
  if(Array.isArray(data)&&data.length&&data.every(x=>x&&typeof x==='object'&&!Array.isArray(x)))return {changes:data}
  if(data&&!Array.isArray(data)){
   if(LISTS.some(k=>Array.isArray(data[k])))return data
   spare??=data
  }else if(!data&&s[i]==='{'){const saved=salvage(s.slice(i));if(saved)return saved}
  const next=s.slice(data?end+1:i+1).search(/[{[]/)
  i=next<0?-1:(data?end+1:i+1)+next
 }
 if(spare)return spare
 throw Error('모델 응답이 잘렸거나 JSON이 아닙니다')
}
