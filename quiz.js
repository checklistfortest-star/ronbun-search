// 問題演習の記録と復習の日取り。端末のlocalStorageに「論文の識別名#何問目」ごとに残す。
// 値は「最後に答えた時刻|正誤|答えた回数|正解した回数|復習の段|次に出す日」。次に出す日が空なら、復習の対象ではない。
// 間違えると翌日に出し、正解するたびに1週間後、1か月後と延ばし、3回続けて正解したら終わる。
export const QZ="ronbun-quiz",GAP=[1,7,30];
const KEY=/^[a-z0-9][\w.-]{0,150}#\d$/i,VAL=/^\d{4}-\d\d-\d\dT[\d:.]+Z\|[01]\|\d{1,5}\|\d{1,5}\|[0-3]\|(\d{4}-\d\d-\d\d)?$/;
export const day=(n=0,t=new Date())=>new Date(t.getFullYear(),t.getMonth(),t.getDate()+n).toLocaleDateString("sv");
export const all=()=>{try{return JSON.parse(localStorage.getItem(QZ))||{}}catch{return{}}};
const save=m=>localStorage.setItem(QZ,JSON.stringify(m));
export const read=v=>{if(!v)return null;const[t,ok,n,r,s,d]=v.split("|");return{t,ok:ok==="1",n:+n,r:+r,s:+s,d}};
const pack=x=>[x.t,x.ok?1:0,x.n,x.r,x.s,x.d].join("|");
export function next(p,ok,now=new Date()){const t=now.toISOString(),today=day(0,now),x=p?{...p}:{n:0,r:0,s:0,d:""},again=p&&day(0,new Date(p.t))===today;
  // 同じ日の解き直しで正解しても、記録は変えない（直前に見た答えを、覚えたとは数えない）
  if(again&&ok)return p;
  if(!again){x.n++;if(ok)x.r++}else if(p.ok)x.r--;
  x.t=t;x.ok=ok;
  if(!ok){x.s=0;x.d=day(GAP[0],now)}else if(x.d&&today>=x.d){x.s++;x.d=x.s<GAP.length?day(GAP[x.s],now):""}
  return x}
export function answer(k,ok){const m=all(),x=next(read(m[k]),ok);m[k]=pack(x);save(m);return x}
// 別の端末の記録と合わせる。新しく答えたほうを採り、回数は多いほうを残す
export function merge(o){const m=all();let c=0;for(const[k,v]of Object.entries(o||{})){if(!KEY.test(k)||typeof v!=="string"||!VAL.test(v))continue;const a=read(m[k]),b=read(v);if(!a){m[k]=v;c++;continue}
    const w=pack({...(b.t>a.t||(b.t===a.t&&v>m[k])?b:a),n:Math.max(a.n,b.n),r:Math.max(a.r,b.r)});if(w!==m[k]){m[k]=w;c++}}
  save(m);return c}
export const due=(x,t=day())=>!!(x&&x.d&&x.d<=t);
