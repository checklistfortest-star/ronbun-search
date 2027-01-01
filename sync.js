// 読んだ印、マーカー、問題の結果を、本人のGitHubの非公開リポジトリを通して端末間でそろえる。PDFと解説は送らない。
// 鍵はこの端末のlocalStorageだけに置く。非公開でないリポジトリと、権限の広い旧式の鍵は受け付けない。
import*as I from"./ink.js";
const KEY="ronbun-sync-key",SEEN="ronbun-sync-seen",LAST="ronbun-sync-last",API="https://api.github.com/repos/";
export const OWNER=location.hostname.endsWith(".github.io")?location.hostname.split(".")[0]:"checklistfortest-star",REPO="ronbun-sync";
// 名前、期限、権限を入れた状態で開く。どのリポジトリに使うかだけは、GitHubの画面で本人が選ぶ
export const NEWKEY=`https://github.com/settings/personal-access-tokens/new?name=${REPO}&description=ronbun+file+app&target_name=${OWNER}&expires_in=366&contents=write`;
let app=null,busy=null,again=false,timer=0,dirty=false,state={err:"",at:localStorage.getItem(LAST)||"",hard:false};
const key=()=>localStorage.getItem(KEY)||"";
export const linked=()=>!!key(),status=()=>({...state,busy:!!busy});
// 止まっているか：鍵や置き場の失敗はすぐ、電波や混雑によるものは3日そろわなかったときだけ
export const stalled=()=>linked()&&!!state.err&&(state.hard||!state.at||Date.now()-new Date(state.at)>3*864e5);
class Stop extends Error{constructor(m,c){super(m);this.hard=!c||c===401||c===404}}
const say=c=>c===401?"鍵が無効か、期限が切れています。新しい鍵を作って入れ直してください":c===404?"置き場が見つかりません。鍵を作るときに、このリポジトリを選んだか確かめてください":c===403||c===429?"GitHubに断られました。鍵の権限（Contents：Read and write）を確かめるか、しばらく待ってください":`GitHubから応答${c}が返りました`;
async function call(path,o={},k=key()){let r;try{r=await fetch(API+OWNER+"/"+REPO+path,{...o,cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",headers:{Authorization:"Bearer "+k,Accept:o.raw?"application/vnd.github.raw+json":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"}})}catch{throw new Error("GitHubにつながりませんでした。電波のあるときに、自動でもう一度試します")}return r}
export async function connect(k){k=k.trim();if(!/^github_pat_\w{20,300}$/.test(k))throw new Error("鍵の形が違います。「github_pat_」で始まる鍵を貼り付けてください");
  const r=await call("",{},k);if(!r.ok)throw new Error(say(r.status));const j=await r.json();if(j.private!==true)throw new Error("置き場が非公開になっていないため、つなぎませんでした");
  localStorage.setItem(KEY,k);localStorage.removeItem(SEEN);state.err="";await sync();if(state.err){const e=state.err;disconnect();throw new Error(e)}}
export function disconnect(){[KEY,SEEN,LAST].forEach(x=>localStorage.removeItem(x));state={err:"",at:"",hard:false};clearTimeout(timer);dirty=false}
const sorted=o=>JSON.stringify(Object.fromEntries(Object.keys(o).sort().map(k=>[k,o[k]])));
const hash=s=>{let a=5381,b=52711;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a,33)^c;b=Math.imul(b,33)^c}return(a>>>0).toString(36)+(b>>>0).toString(36)+s.length};
const b64=s=>{const u=new TextEncoder().encode(s);let o="";for(let i=0;i<u.length;i+=8192)o+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(o)};
async function tree(){const r=await call("/git/trees/HEAD?recursive=1");if(r.status===409)return new Map();if(!r.ok)throw new Stop(say(r.status),r.status);const j=await r.json();if(j.truncated)throw new Stop("置き場のファイルが多すぎて読み切れません");return new Map(j.tree.filter(x=>x.type==="blob").map(x=>[x.path,x.sha]))}
async function once(){
  const T=await tree(),seen=JSON.parse(localStorage.getItem(SEEN)||"{}"),changed={ink:[]};let clash=false;
  const local=async p=>app.data[p]?sorted(app.data[p].get()):sorted((await I.all())[p.slice(4,-5)]||{});
  const ink=await I.all(),paths=new Set([...Object.keys(app.data),...Object.keys(ink).map(k=>`ink/${k}.json`),...[...T.keys()].filter(p=>/^ink\/[0-9a-f]{64}\.json$/.test(p))]);
  for(const p of paths){const rs=T.get(p)||"",s=seen[p]||{};let mine=await local(p),theirs=null;if(s.r===rs&&s.l===hash(mine))continue;
    if(rs&&s.r!==rs){const r=await call("/git/blobs/"+rs,{raw:true});if(!r.ok)throw new Stop(say(r.status),r.status);let j;try{j=JSON.parse(await r.text())}catch{throw new Stop("置き場のデータを読めませんでした。消さずに止めています")}
      theirs=sorted(j);if(app.data[p]){if(app.data[p].merge(j))changed[p]=true}else{const k=p.slice(4,-5),[a,b]=await I.merge({[k]:j});if(a||b)changed.ink.push(k)}mine=await local(p)}
    let sha=rs;if(mine!=="{}"&&(theirs===null||theirs!==mine)){const r=await call("/contents/"+p,{method:"PUT",body:JSON.stringify({message:"sync",content:b64(mine),...(rs?{sha:rs}:{})})});
      if(r.status===409||r.status===422){clash=true;continue}if(!r.ok)throw new Stop(say(r.status),r.status);sha=(await r.json()).content.sha}
    seen[p]={r:sha,l:hash(mine)};if(linked())localStorage.setItem(SEEN,JSON.stringify(seen))}
  if(Object.keys(changed).length>1||changed.ink.length)app.changed(changed);return clash}
// 同時に書いた端末があれば、読み直して合わせてからもう一度書く
export function sync(){if(!linked())return Promise.resolve();if(busy){again=true;return busy}clearTimeout(timer);dirty=false;
  busy=(async()=>{try{let n=0;while(await once())if(++n>4)throw new Error("ほかの端末と重なりました。少し待って、もう一度試します");state={err:"",at:new Date().toISOString(),hard:false};if(linked())localStorage.setItem(LAST,state.at)}
    catch(e){state={...state,err:e.message||String(e),hard:!!e.hard};dirty=true}finally{busy=null;app.status();if(again){again=false;touch()}}})();app.status();return busy}
export function touch(){if(!linked())return;dirty=true;clearTimeout(timer);timer=setTimeout(sync,8000)}
export function start(a){app=a;I.hook.change=touch;
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"||dirty)sync()});addEventListener("online",()=>sync());
  setInterval(()=>{if(document.visibilityState==="visible"&&navigator.onLine)sync()},60000);sync()}
