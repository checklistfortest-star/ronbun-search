import{setSynonyms,setYomi,search,near,suggest,ranges,clean,fold,dropRefs}from"./search.js";
import*as S from"./store.js";
import{readPages,viewer,crop}from"./pdf.js";
import*as I from"./ink.js";
import*as Y from"./sync.js";
import*as K from"./chara.js";
import*as Q from"./quiz.js";
import*as X from"./export.js";import{sheet}from"./sheet.js";
import*as T from"./dict.js";
const $=document.getElementById("app"),nav=document.getElementById("nav");
// 画面の文字はすべてtextContentで入れる（論文由来の文字をHTMLとして解釈させない）
function h(t,a,...k){const e=document.createElement(t);for(const[n,v]of Object.entries(a||{})){if(v==null||v===false)continue;if(n.startsWith("on"))e.addEventListener(n.slice(2),v);else if(n==="class")e.className=v;else e.setAttribute(n,v===true?"":v)}e.append(...k.flat(9).filter(x=>x!=null&&x!==false));return e}
const UI=window.UI,toast=UI.toast;// 共通部品（ui.js）
let DATA={papers:[],synonyms:[]},docs=[],have=new Set(),st={area:"",type:"",read:"",sort:"added"},q="",view=null,scroll={},cur="",gen=0;
const LS="ronbun-ui";try{Object.assign(st,JSON.parse(localStorage.getItem(LS)||"{}"))}catch{}
const saveUi=()=>{try{localStorage.setItem(LS,JSON.stringify(st))}catch{}};
// 読んだ印：この端末の中だけに、論文の識別名で残す
const RD="ronbun-read",reads=()=>{try{return JSON.parse(localStorage.getItem(RD))||{}}catch{return{}}};let onRead=null;
// 値は最後に押した時刻。先頭が「-」なら未読に戻した印（別の端末と合わせるとき、新しいほうを採るため残す）
const on=v=>!!v&&v[0]!=="-",isRead=d=>on(reads()[d.id]),setRead=(id,x)=>{const m=reads();m[id]=(x?"":"-")+new Date().toISOString();localStorage.setItem(RD,JSON.stringify(m));Y.touch()};
let board=null,onSync=null;
function mergeReads(text){let j;try{j=JSON.parse(text.trim())}catch{}if(!j||j.app!==RD||!j.marks||typeof j.marks!=="object")throw new Error("読んだ印のデータではありません。もう一方の端末で、もう一度コピーか保存をしてください");
  const m=reads(),t=v=>(v||"").replace(/^-/,"");let a=0,b=0;
  for(const[id,v]of Object.entries(j.marks)){if(!/^[a-z0-9][\w.-]{0,150}$/i.test(id)||typeof v!=="string"||!/^-?\d{4}-\d\d-\d\d(T[\d:.]+Z)?$/.test(v)||t(v)<=t(m[id]))continue;if(on(v)&&!on(m[id]))a++;if(!on(v)&&on(m[id]))b++;m[id]=v}
  localStorage.setItem(RD,JSON.stringify(m));return[a,b]}
const paint=(b,on)=>{b.setAttribute("aria-pressed",String(on));b.lastChild.textContent=on?"読んだ":"未読"};
function rdBtn(d,big){const b=h("button",{class:"rd"+(big?" big":""),"data-rd":d.id,"aria-label":`読んだ印：${d.local?d.name:d.title_ja}`,onclick:()=>{const on=!isRead(d);try{setRead(d.id,on)}catch{return toast("端末に保存できず、印を付けられませんでした")}
  document.querySelectorAll("[data-rd]").forEach(x=>x.dataset.rd===d.id&&paint(x,on));if(onRead)onRead();on?cheer():hush()}},h("span",{class:"ck","aria-hidden":"true"}),h("span",{}));paint(b,isRead(d));return b}
// もちグマ：ホームの上で本日の論文を紹介し、読んだ印を付けると喜ぶ。絵だけをHTMLとして入れる（固定の文字列。論文の文字は入れない）
const art=(s,c="art")=>{const e=h("span",{class:c});e.innerHTML=s;return e},readN=()=>docs.filter(isRead).length;
let guide=null,popT;
function scene(){const x=today();if(!x)return"";let i=0,t,b=K.band();const bub=h("div",{class:"bub",role:"status"}),bear=h("button",{class:"bear","aria-label":"もちグマに話しかける",onclick:()=>{clearTimeout(t);i++;draw()}}),box=h("div",{class:"scene"});
  const sky=()=>{b=K.band();box.dataset.band=b;box.replaceChildren(art(K.sky(b),"skyb"),bear,bub)};
  const draw=()=>{const d=today().d,L=K.lines(b,{area:d.areas[0],year:d.year,type:d.type},docs.length-readN());bub.textContent=L[i%L.length];bear.replaceChildren(art(K.mochi(b,b)))};
  const hop=()=>{bear.classList.remove("hop");void bear.offsetWidth;bear.classList.add("hop")};sky();draw();
  guide={box,reset(){clearTimeout(t);i=0;if(K.band()!==b)sky();draw()},time(){if(K.band()!==b)this.reset()},cheer(n){clearTimeout(t);bub.textContent=K.yay(n);bear.replaceChildren(art(K.mochi("happy",b)));hop();t=setTimeout(()=>this.reset(),4200)}};return box}
const hush=()=>{document.querySelectorAll(".pop").forEach(e=>e.remove());if(guide&&guide.box.isConnected)guide.reset()};
function cheer(){const n=readN();hush();if(guide&&guide.box.isConnected&&guide.box.getBoundingClientRect().bottom>150)return guide.cheer(n);
  const e=h("div",{class:"pop"},h("div",{class:"bub",role:"status"},K.yay(n)),art(K.mochi("happy")));document.body.append(e);clearTimeout(popT);popT=setTimeout(()=>e.remove(),3400)}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&guide&&guide.box.isConnected)guide.time()});
setInterval(()=>{if(guide&&guide.box.isConnected&&document.visibilityState==="visible")guide.time()},60000);
const AREAS=["集中治療","肝胆膵","循環器","消化管","腎・電解質","腫瘍","感染症","救急","膠原病・アレルギー","血液","呼吸器","内分泌・代謝","神経","その他"],ac=a=>{const i=AREAS.indexOf(a);return i<0?null:`--c:var(--a${i})`};
const tags=d=>d.p&&d.areas.length?h("div",{class:"tags"},d.areas.map(a=>h("span",{class:"tag",style:ac(a)},a))):"";
const flat=p=>[p.points.map(x=>x.t),p.sections.map(s=>[s.h,(s.items||[]).map(x=>x.t),[...(s.table||[]),...(s.steps||[]),...(s.bars||[])].map(r=>[r.k,r.t])])].flat(9).join("\n");

async function boot(){
  const r=await fetch("papers.json");if(!r.ok)throw new Error("論文の一覧を読めませんでした");DATA=await r.json();setSynonyms(DATA.synonyms);setYomi(DATA.yomi);await refresh();
  if("serviceWorker"in navigator&&location.protocol!=="file:"){const old=navigator.serviceWorker.controller;const reg=navigator.serviceWorker.register("sw.js").catch(()=>null);
    // スマホでは閉じずに戻るだけのことが多いので、戻るたびに新しい版を確かめる
    document.addEventListener("visibilitychange",async()=>{if(document.visibilityState==="visible"&&navigator.onLine)try{await(await reg).update()}catch{}});
    navigator.serviceWorker.addEventListener("controllerchange",()=>{if(old&&!document.querySelector(".upd"))document.body.append(h("div",{class:"upd",role:"status"},h("button",{onclick:()=>location.reload()},"新しい解説が届きました。押すと切り替わります"),h("button",{class:"x","aria-label":"あとにする",onclick:e=>e.currentTarget.parentNode.remove()},"×")))})}
  addEventListener("hashchange",route);route();news();
  Y.start({data:{"reads.json":{get:reads,merge:m=>mergeReads(JSON.stringify({app:RD,marks:m})).some(Boolean)},"quiz.json":{get:Q.all,merge:m=>Q.merge(m)>0}},status:()=>onSync&&onSync(),changed:c=>{
    if(c["quiz.json"]){badge();if(location.hash==="#/quiz")quizHome()}
    if(c["reads.json"]){document.querySelectorAll("[data-rd]").forEach(b=>{const d=docs.find(x=>x.id===b.dataset.rd);d&&paint(b,isRead(d))});if(onRead)onRead(true)}
    if(c.ink.length&&board&&c.ink.includes(board.sha))board.bd.reload().catch(()=>{})}});
  if(standalone())autoSave()}
const standalone=()=>navigator.standalone===true||matchMedia("(display-mode: standalone)").matches;
// 検索に使う本文は、画面を出した後に裏で読む。読んだものは、次の描き直しでも使い回す
const TX=new Map();let filling=false,fillNo=0,onText=null;
async function fill(){const me=++fillNo,L=DATA.papers.filter(p=>!TX.has(p.sha)&&(p.text||have.has(p.sha)));let i=0;filling=L.length>0;
  const go=async()=>{while(i<L.length&&me===fillNo){const p=L[i++];let t=null;if(have.has(p.sha))try{t=await S.get("text",p.sha)}catch{}
    if(!t&&p.text)try{const r=await fetch(p.text);if(r.ok)t=await r.json()}catch{}
    if(t){TX.set(p.sha,dropRefs(t));const d=docs.find(d=>d.sha===p.sha);if(d)d.pages=TX.get(p.sha)}}};
  await Promise.all([1,2,3,4,5,6].map(go));if(me===fillNo){filling=false;if(L.length&&onText)onText()}}
let broken=false;// 端末の保存場所を読めなかった。「取り込んでいない」と取り違えないよう、画面で知らせる
const brokenCard=()=>broken?h("section",{class:"fx",role:"alert"},h("h2",{},"保存した原文を読み込めませんでした"),h("p",{},"端末の保存場所を、いま読めていません。原文やマーカーが消えたとは限りません。開き直すと、たいてい戻ります。アプリやアイコンは消さないでください。"),h("button",{class:"btn",onclick:()=>location.reload()},"開き直す")):"";
async function refresh(){
  let ks=[],metas=new Map(),err=null;try{ks=await S.keys("pdf");for(const k of await S.keys("meta"))metas.set(k,await S.get("meta",k))}catch(e){err=e}
  broken=!!err;
  // 先に取り込んだPDFに、後から解説が届いたら結び付ける
  for(const k of[...ks])if(!DATA.papers.some(p=>p.sha===k))try{if((metas.get(k)||{}).pub){await S.remove(k);ks=ks.filter(x=>x!==k);continue}const t=await S.get("text",k),p=t&&same(t);if(!p)continue;if(!ks.includes(p.sha)){await S.savePaper(p.sha,await S.get("pdf",k),t,metas.get(k));ks.push(p.sha)}await I.move(k,p.sha);const l="local-"+k.slice(0,16);if(on(reads()[l])){setRead(p.id,true);setRead(l,false)}await S.remove(k);ks=ks.filter(x=>x!==k)}catch{}
  have=new Set(ks);const known=new Set(DATA.papers.map(p=>p.sha));docs=[];
  for(const p of DATA.papers)docs.push({...p,p,title:[p.title,p.title_ja].join("\n"),terms:[...p.terms,...p.areas,p.type,p.journal,p.year,p.authors].join("\n"),points:p.points.map(x=>x.t).join("\n"),body:flat(p),pages:TX.get(p.sha)||null});
  for(const k of ks)if(!known.has(k)){const m=metas.get(k)||{name:"名前のないPDF",added:""};
    docs.push({id:"local-"+k.slice(0,16),sha:k,local:true,p:null,title:m.name,name:m.name,added:m.added,areas:["解説待ち"],type:"",terms:"",points:"",body:"",year:0,journal:"",pages:dropRefs(await S.get("text",k).catch(()=>null))})}
  fill();return err}
async function autoSave(){if(!navigator.onLine)return;let n=0;for(const d of docs)if(d.p&&d.p.pdf&&!have.has(d.sha))try{await fetchPdf(d);n++}catch{}if(n)toast(`原文${n}本を端末に保存しました`)}
const sha=async b=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(x=>x.toString(16).padStart(2,"0")).join("");
async function fetchPdf(d){const r=await fetch(d.p.pdf);if(!r.ok)throw new Error("原文を取得できませんでした");const b=await r.arrayBuffer();if(await sha(b)!==d.sha)throw new Error("原文のファイルが一致しません");
  try{await S.savePaper(d.sha,b,null,{name:d.p.title,added:d.p.added,pub:true});have.add(d.sha)}catch{toast("端末の空きが足りず、原文を保存できませんでした")}return b}

// 今週のJournal：まだ開いていない新しい週があれば、下のタブに印を付ける
const JS="ronbun-journal-seen";let newsAt=0;
const newsDot=on=>{const a=nav.children[1],e=a.querySelector("b");if(!on)return e&&e.remove();if(!e)a.append(h("b",{class:"num new"},"新着"))};
async function news(){if(Date.now()-newsAt<18e5)return;newsAt=Date.now();try{const r=await fetch(JN,{cache:"no-cache"});if(!r.ok)throw 0;const W=await r.json();newsDot(W.length>0&&W[0].date>(localStorage.getItem(JS)||"")&&!location.hash.startsWith("#/journal"))}catch{newsAt=0}}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")news()});

let jump=false;
function route(){const to=location.hash||"#/";if(cur)scroll[cur]=scrollY;const back=cur;cur=to;gen++;onRead=null;onSync=null;onText=null;board=null;if(view){view.close();view=null}document.body.classList.remove("pdf");
  const[,a,id,pg]=to.split("/"),tab=a==="journal"?1:a==="search"?2:a==="quiz"?3:a==="import"?4:a==="about"?5:0;badge();
  [...nav.children].forEach((n,i)=>i===tab?n.setAttribute("aria-current","page"):n.removeAttribute("aria-current"));
  const d=id&&docs.find(x=>x.id===decodeURIComponent(id));
  if(a==="p")d?paper(d):missing();else if(a==="t")topic(TP().find(x=>x.id===id));else if(a==="out")d?outView(d,pg):missing();else if(a==="cmp"){const e=docs.find(x=>x.p&&x.id===pg);d&&d.p&&e&&e!==d?compare(d,e):missing()}else if(a==="pdf")d?original(d,+pg||1):missing();else if(a==="search")find();else if(a==="quiz")id==="go"?drill():quizHome();else if(a==="import")imports();else if(a==="journal")journal();else if(a==="about")about();else if(a==="marks")marks();else if(a==="progress")progress();else list();
  if(a!=="pdf")scrollTo(0,(a==="out"||(a==="p"||a==="cmp")&&!/^#\/(pdf|out|cmp)/.test(back))?0:(scroll[to]||0));if(jump){jump=false;const e=$.querySelector("h1.paw");e&&scrollTo(0,e.getBoundingClientRect().top+scrollY-12)}}
const show=(...k)=>$.replaceChildren(...k.flat(9).filter(Boolean));
const missing=()=>show(h("p",{class:"empty"},"この論文は見つかりませんでした。"),h("a",{class:"btn",href:"#/"},"論文の一覧へ"));
const meta=d=>d.local?["解説待ち",d.added&&`${d.added}に取り込み`].filter(Boolean).join("・"):[d.journal,d.year,d.type].filter(Boolean).join("・");
const head=(d,cs)=>h("div",{class:"hd"},h("div",{},h("a",{class:"ttl",href:"#/p/"+d.id},mk(d.local?d.name:d.title_ja||d.title.split("\n")[0],cs)),d.p&&h("span",{class:"en",lang:"en"},mk(d.p.title,cs)),h("div",{class:"meta"},meta(d)),tags(d)),rdBtn(d));
function mk(s,cs){if(!cs)return[s];const o=[];let i=0;for(const[a,b]of ranges(cs,s)){o.push(s.slice(i,a),h("mark",{},s.slice(a,b)));i=b}o.push(s.slice(i));return o}

// 本日の論文：未読から1本。読んだ印を付けると次の未読へ進む。すべて読んでいれば全体から1本（前と同じものは避け、その日のうちは変えない）
const TD="ronbun-today",day=()=>new Date().toLocaleDateString("sv");
const mix=s=>{let x=2166136261;for(const c of s){x^=c.charCodeAt(0);x=Math.imul(x,16777619)}x^=x>>>15;x=Math.imul(x,2246822507);x^=x>>>13;x=Math.imul(x,3266489909);return(x^x>>>16)>>>0};
const getTD=()=>{try{return JSON.parse(localStorage.getItem(TD))}catch{return null}},setTD=o=>{try{localStorage.setItem(TD,JSON.stringify(o))}catch{}};
// 選んだ領域（st.ta）の未読から選ぶ。その領域を読み終えたら、ほかの領域から選ぶ。skipは、その日に「別の論文」で飛ばしたもの
const liked=d=>!(st.ta||[]).length||d.areas.some(a=>st.ta.includes(a));
function pool(){const D=docs.filter(d=>d.p),U=D.filter(d=>!isRead(d)),all=!U.length,B=all?D:U,L=B.filter(liked);return{D,all,L:L.length?L:B,out:!L.length}}
function today(){const t=day(),o=getTD(),{D,all,L:P,out}=pool();if(!D.length)return null;
  const same=o&&o.day===t,skip=same&&o.skip||[],old=o&&D.find(d=>d.id===o.id);
  if(old&&same&&(all?o.all:!isRead(old))&&P.includes(old))return{d:old,all,out,n:P.length};
  let L=P.filter(d=>!skip.includes(d.id)&&!(all&&o&&d.id===o.id)),sk=skip;if(!L.length){sk=skip.slice(-1);L=P.filter(d=>!sk.includes(d.id));if(!L.length)L=P}
  // 日付と論文名から決めるので、読んだ印と選んだ領域がそろっている端末どうしは同じ論文になる
  const d=L.reduce((a,b)=>mix(t+b.id)<mix(t+a.id)?b:a);setTD({day:t,id:d.id,all,skip:sk});return{d,all,out,n:P.length}}
let openT=false;
const newDay=()=>{const e=document.querySelector(".today");if(e)e.replaceWith(todayCard());if(guide)guide.reset()};
function todayCard(prev){const x=today();if(!x)return x;const ta=st.ta||[],AR=AREAS.filter(a=>docs.some(d=>d.p&&d.areas.includes(a)));
  const back=()=>{setRead(prev.id,false);setTD({...getTD(),day:day(),id:prev.id,all:false});document.querySelectorAll("[data-rd]").forEach(b=>b.dataset.rd===prev.id&&paint(b,false));document.querySelector(".today").replaceWith(todayCard());if(onRead)onRead();hush()};
  const other=()=>{const o=getTD();setTD({...o,id:"",skip:[...(o.skip||[]),x.d.id]});newDay();const b=document.querySelector(".today .oth");b&&b.focus({preventScroll:true})};
  const pick=a=>{st.ta=a?ta.includes(a)?ta.filter(x=>x!==a):[...ta,a]:[];saveUi();newDay();const b=[...document.querySelectorAll(".today .chip")].find(b=>b.dataset.a===(a||""));b&&b.focus({preventScroll:true})};
  return h("section",{class:"today","data-day":day(),"data-id":x.d.id,"aria-labelledby":"td"},h("h2",{id:"td"},"本日の論文"),prev&&h("p",{class:"sub nx",role:"status"},`「${prev.title_ja}」を読んだ印にしました。`,h("button",{class:"link sm",onclick:back},"元に戻す")),
    head(x.d),h("p",{class:"gist"},x.d.p.points[0].t),x.all?h("p",{class:"sub"},"すべて読み終えたので、読んだ論文から選んでいます。"):x.out&&h("p",{class:"sub"},"選んだ領域は読み終えたので、ほかの領域から選んでいます。"),h("a",{class:"btn",href:"#/p/"+x.d.id},"読む"),
    x.n>1&&h("button",{class:"link sm oth",onclick:other},"別の論文にする"),
    h("details",{class:"fold",open:openT,ontoggle:e=>{openT=e.currentTarget.open}},h("summary",{},ta.length?`選ぶ領域：${AREAS.filter(a=>ta.includes(a)).join("、")}`:"選ぶ領域を決める"),h("div",{class:"chips"},h("button",{class:"chip","data-a":"","aria-pressed":String(!ta.length),onclick:()=>pick("")},"すべて"),AR.map(a=>h("button",{class:"chip","data-a":a,style:ac(a),"aria-pressed":String(ta.includes(a)),onclick:()=>pick(a)},a)))))}
// 開いたまま日付が変わったら、戻ったときに入れ替える
document.addEventListener("visibilitychange",()=>{const e=document.querySelector(".today");if(document.visibilityState==="visible"&&e&&e.dataset.day!==day())newDay()});

// 直した解説：読んだ印を付けた後に直ったものを、ホームで知らせる。開くか「確認した」を押すと消える
const FX="ronbun-fix",seen=()=>{try{return JSON.parse(localStorage.getItem(FX))||{}}catch{return{}}},ackFix=L=>{const m=seen();L.forEach(d=>m[d.id]=d.p.fixed[0].d);try{localStorage.setItem(FX,JSON.stringify(m))}catch{}};
const jd=x=>{const t=new Date(x);return`${t.getFullYear()}年${t.getMonth()+1}月${t.getDate()}日`};
const newFix=()=>{const m=reads(),s=seen();return docs.filter(d=>d.p&&(d.p.fixed||[]).length&&on(m[d.id])&&m[d.id]<d.p.fixed[0].d&&!(s[d.id]>=d.p.fixed[0].d))};
function fixCard(){const L=newFix();if(!L.length)return"";const c=h("section",{class:"fx","aria-labelledby":"fxh"},h("h2",{id:"fxh"},`読んだあとに直した解説（${L.length}本）`),
  h("ul",{},L.slice(0,5).map(d=>h("li",{},h("a",{href:"#/p/"+d.id},d.p.title_ja),h("p",{},d.p.fixed[0].t[0])))),L.length>5&&h("p",{class:"sub"},`ほか${L.length-5}本。確認すると、次が出ます。`),h("button",{class:"link sm",onclick:()=>{ackFix(L.slice(0,5));c.replaceWith(fixCard())}},"確認した"));return c}
const fixNote=d=>(d.p.fixed||[]).length>0&&h("details",{class:"fold fxd",open:newFix().includes(d)},h("summary",{},`${jd(d.p.fixed[0].d)}に解説を直しました`),d.p.fixed.map((x,i)=>[i>0&&h("div",{class:"lab"},jd(x.d)),h("ul",{},x.t.map(t=>h("li",{},t)))]));

const PAGE=30;let lim=PAGE,openF=false;
const row=d=>h("div",{class:"hd"},h("div",{},h("a",{class:"ttl",href:"#/p/"+d.id},d.local?d.name:d.title_ja||d.title.split("\n")[0]),h("div",{class:"meta"},meta(d))),rdBtn(d));
function list(){
  const cnt=(L,f)=>{const m=new Map();L.forEach(d=>f(d).forEach(x=>x&&m.set(x,(m.get(x)||0)+1)));return m},redo=()=>{lim=PAGE;saveUi();const y=scrollY;list();scrollTo(0,y)};
  const A=cnt(docs,d=>d.areas),T=cnt(docs,d=>[d.type]);if(st.area&&!A.has(st.area))st.area="";if(st.type&&!T.has(st.type))st.type="";
  const rc=()=>{const n=docs.filter(isRead).length;return chips(new Map([["未読",docs.length-n],["読んだ",n]]),"read")};
  const chips=(m,k)=>h("div",{class:"chips"},[["すべて",docs.length],...m].map(([n,c],i)=>h("button",{class:"chip",style:i&&k==="area"?ac(n):null,"aria-pressed":String(i?st[k]===n:!st[k]),onclick:()=>{st[k]=i?n:"";redo()}},n,h("small",{},c))));
  const L=docs.filter(d=>(!st.area||d.areas.includes(st.area))&&(!st.type||d.type===st.type)&&(!st.read||(st.read==="読んだ")===isRead(d)));
  const by={added:(a,b)=>(b.added||"").localeCompare(a.added||""),year:(a,b)=>(b.year||0)-(a.year||0),journal:(a,b)=>(a.journal||"~").localeCompare(b.journal||"~")||(b.year||0)-(a.year||0)};L.sort(by[st.sort]||by.added);
  let R=rc();onRead=far=>{const n=rc();R.replaceWith(n);R=n;const e=document.querySelector(".today"),x=e&&today();if(x&&x.d.id!==e.dataset.id){const o=docs.find(d=>d.id===e.dataset.id);e.replaceWith(todayCard(!far&&o&&isRead(o)&&o));if(far&&guide)guide.reset()}};
  // 領域と種類は折りたたむ。選んでいるものは、閉じていても見えて、押すと外せる
  const on=["area","type"].filter(k=>st[k]),full=st.look==="full";
  const fold=h("details",{class:"fold",open:openF,ontoggle:e=>{openF=e.currentTarget.open}},h("summary",{},"領域・種類で絞る"),h("div",{class:"lab"},"領域"),chips(A,"area"),T.size>0&&[h("div",{class:"lab"},"論文の種類"),chips(T,"type")]);
  const ul=h("ul",{class:full?"list":"list slim"}),more=h("div",{}),fill=()=>{L.slice(ul.children.length,lim).forEach(d=>ul.append(h("li",{},full?head(d):row(d),full&&d.p&&h("p",{class:"gist"},d.p.points[0].t))));const n=L.length-ul.children.length;more.replaceChildren(...(n>0?[h("button",{class:"btn ghost",onclick:()=>{const i=ul.children.length;lim+=PAGE;fill();ul.children[i].querySelector("a").focus({preventScroll:true})}},`さらに${Math.min(PAGE,n)}本を表示（残り${n}本）`)]:[]))};fill();
  let sc=syncCard();onSync=()=>{const n=syncCard();if(n.textContent!==sc.textContent){sc.replaceWith(n);sc=n}};
  show(scene(),brokenCard(),sc,todayCard(),bakCard(),fixCard(),topics(TP()),h("h1",{class:"paw"},"論文"),docs.length?[h("div",{class:"top"},h("a",{class:"link sm",href:"#/progress"},"進み具合"),h("a",{class:"link sm",href:"#/marks"},"端末の連動")),R,
    on.length>0&&h("div",{class:"chips"},on.map(k=>h("button",{class:"chip",style:k==="area"?ac(st[k]):null,"aria-label":`${st[k]}の絞り込みを外す`,onclick:()=>{st[k]="";redo()}},st[k],h("small",{"aria-hidden":"true"},"×")))),fold,
    h("div",{class:"row"},h("span",{class:"sub"},`${L.length}本`),h("span",{class:"opt"},h("select",{"aria-label":"一覧の見せ方",onchange:e=>{st.look=e.target.value;redo()}},[["","題名だけ"],["full","まとめ付き"]].map(([v,t])=>h("option",{value:v,selected:(st.look||"")===v},t))),h("select",{"aria-label":"並べ替え",onchange:e=>{st.sort=e.target.value;redo()}},[["added","追加した順"],["year","発行年の新しい順"],["journal","雑誌の順"]].map(([v,t])=>h("option",{value:v,selected:st.sort===v},t))))),
    L.length?[ul,more]:h("p",{class:"empty"},"この組み合わせの論文はありません。")]
  :[h("p",{class:"empty"},"まだ論文がありません。手元のPDFを取り込むと、すぐに本文を検索できます。"),h("a",{class:"btn",href:"#/import"},"PDFを取り込む")])}

function find(){const out=h("div",{"aria-live":"polite"}),inp=h("input",{type:"search",placeholder:"例：腫瘍　敗血症 ステロイド",value:q,"aria-label":"検索する言葉",enterkeyhint:"search",autocomplete:"off",autocapitalize:"off",spellcheck:"false"});
  let t,comp=false;const go=()=>{q=inp.value;results(out)};
  inp.addEventListener("compositionstart",()=>comp=true);inp.addEventListener("compositionend",()=>{comp=false;go()});
  inp.addEventListener("input",()=>{if(comp)return;clearTimeout(t);t=setTimeout(go,150)});inp.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing)inp.blur()});inp.addEventListener("change",()=>remember(inp.value));out.addEventListener("click",e=>{if(e.target.closest("a,.snip"))remember(q)});
  show(h("h1",{class:"paw"},"検索"),h("div",{class:"sbox"},inp),out);results(out);onText=()=>out.isConnected&&results(out);if(!q&&matchMedia("(hover:hover)").matches)inp.focus()}
// 検索画面の案内役。言葉を入れる前と、見つからなかったときだけ出す。結果があるときは出さない
function helper(lost){let i=0;const bub=h("div",{class:"bub",role:"status"},lost?K.LOST:K.FIND[0]),bear=h("button",{class:"bear","aria-label":"もちグマに話しかける",onclick:()=>{if(lost)return;i++;bub.textContent=K.FIND[i%K.FIND.length];bear.classList.remove("hop");void bear.offsetWidth;bear.classList.add("hop")}},art(K.mochi(lost?"lost":"search")));
  return h("div",{class:"ground"},art(K.field(),"hillb"),bear,bub,art(K.flower(),"flw"))}
// 最近の言葉：結果が出た検索だけを、この端末に8つまで残す
const RC="ronbun-recent",recent=()=>{try{const a=JSON.parse(localStorage.getItem(RC));return Array.isArray(a)?a.filter(x=>typeof x==="string").slice(0,8):[]}catch{return[]}};
const remember=w=>{w=w.trim().replace(/\s+/g," ");if(!w||w.length>60||!search(docs,w).res.length)return;try{localStorage.setItem(RC,JSON.stringify([w,...recent().filter(x=>x!==w)].slice(0,8)))}catch{}};
// 検索の絞り込み。アプリを開いている間だけ覚える
const SF={type:"",year:"",area:"",sort:""},YEARS=[["2","ここ2年"],["5","ここ5年"],["10","ここ10年"]];
const passes=(d,k)=>k==="type"?!SF.type||d.type===SF.type:k==="area"?!SF.area||d.areas.includes(SF.area):!SF.year||(d.year||0)>new Date().getFullYear()-SF.year;
const TRY=["敗血症","消化管出血","肝硬変","心不全","抗菌薬","急性腎障害"];
function results(out){
  const noText=filling||broken?0:docs.filter(d=>!d.pages).length,wait=()=>filling&&h("p",{class:"sub",role:"status"},"本文を読み込んでいます。終わると、本文に合う論文も自動で加わります。");
  if(!q.trim()){out.replaceChildren(...[h("p",{class:"sub"},"タイトル、解説、本文から探します。日本語で探しても英語の論文が見つかります。言葉を空白で区切ると、すべてを含む論文に絞れます。"),wait()||"",noText?h("p",{class:"sub"},`${noText}本は、原文を取り込むまで本文が検索されません（タイトルと解説は検索できます）。`):"",
    (rec=>rec.length?[h("div",{class:"top"},h("span",{class:"lab"},"最近の言葉"),h("button",{class:"link sm",onclick:()=>{localStorage.removeItem(RC);results(out)}},"消す")),h("div",{class:"chips"},rec.map(w=>h("button",{class:"chip",onclick:()=>{document.querySelector(".sbox input").value=q=w;remember(w);results(out);scrollTo(0,0)}},w)))]:[])(recent()),h("div",{class:"lab"},"たとえば"),h("div",{class:"chips"},TRY.map((w,i)=>h("button",{class:"chip",style:`--c:var(--a${[7,3,1,2,6,4][i]})`,onclick:()=>{const e=document.querySelector(".sbox input");e.value=q=w;remember(w);results(out);scrollTo(0,0)}},w))),helper()].flat(9));return}
  const{cs,res:all}=search(docs,q),syn=cs.filter(c=>c.syn.length),keys=["type","year","area"],used=keys.filter(k=>SF[k]);
  const res=all.filter(x=>keys.every(k=>passes(x.d,k)));if(SF.sort)res.sort((a,b)=>(b.d.year||0)-(a.d.year||0));
  // 本数は、ほかの絞り込みを効かせたままで数える
  const rest=k=>all.filter(x=>keys.every(j=>j===k||passes(x.d,j))),num=(k,v)=>{const o=SF[k];SF[k]=v;const n=rest(k).filter(x=>passes(x.d,k)).length;SF[k]=o;return n};
  const pick=(k,name,any,V)=>h("select",{"aria-label":name,class:SF[k]?"on":null,onchange:e=>{SF[k]=e.target.value;results(out);const n=out.querySelector(`select[aria-label="${name}"]`);n&&n.focus({preventScroll:true})}},h("option",{value:""},any),V.map(([v,t])=>[v,t,num(k,v)]).filter(([v,,n])=>n||SF[k]===v).map(([v,t,n])=>h("option",{value:v,selected:SF[k]===v},SF[k]===v?t:`${t}（${n}）`)));
  const types=[...new Set(docs.map(d=>d.type).filter(Boolean))].map(t=>[t,t]),clear=()=>{keys.forEach(k=>SF[k]="");results(out)};
  const bar=all.length>1&&[h("div",{class:"filt"},pick("type","種類","種類",types),pick("year","年","年",YEARS),pick("area","領域","領域",AREAS.map(a=>[a,a]))),
    h("div",{class:"row"},h("span",{},used.length?`${all.length}本のうち${res.length}本`:`${res.length}本`,used.length>0&&h("button",{class:"link sm","aria-label":"絞り込みを外す",onclick:clear},"外す")),h("select",{"aria-label":"並べ替え",onchange:e=>{SF.sort=e.target.value;results(out)}},[["","関連の強い順"],["year","新しい順"]].map(([v,t])=>h("option",{value:v,selected:SF.sort===v},t))))];
  out.replaceChildren(...[wait(),bar||h("div",{class:"row"},h("span",{},`${all.length}本`)),
    syn.length>0&&h("details",{class:"sub"},h("summary",{},"いっしょに探した言葉"),syn.map(c=>h("p",{},`${c.raw}：${c.syn.join("、")}`))),
    all.length?res.length?h("ul",{class:"list"},res.map(({d,pages})=>h("li",{},head(d,cs),!pages.length&&d.body&&why(d,cs),pages.slice(0,2).map(n=>h("button",{class:"snip",onclick:()=>location.hash=`#/pdf/${d.id}/${n}`},h("b",{},`原文 ${n}ページ`),snip(d.pages[n-1],cs))),pages.length>2&&h("div",{class:"meta"},`ほか ${pages.slice(2,12).sort((a,b)=>a-b).join("、")}${pages.length>12?" など":""}ページ`)))):[h("p",{class:"empty"},`この絞り込みに合う論文はありません。外すと${all.length}本あります。`)]
    :lost(out)].flat(9).filter(Boolean))}
// 1本もないとき：近い言葉と、一部の言葉だけ合う論文を出す
function lost(out){const S=suggest(docs,q),N=near(docs,q),L=N.res.slice(0,10),go=w=>{document.querySelector(".sbox input").value=q=w;remember(w);results(out);scrollTo(0,0)},ku=a=>a.map(x=>`「${x}」`).join("");
  const may=S.length>0&&h("div",{class:"may"},h("div",{class:"lab"},"もしかして"),h("div",{class:"chips"},S.map(w=>h("button",{class:"chip",onclick:()=>go(w)},w))));
  if(!L.length)return[may||"",h("p",{class:"empty"},S.length?"この言葉の論文は見つかりませんでした。":"見つかりませんでした。短い言葉や、別の言い方で試してください。"),helper(1)];
  return[may||"",h("p",{class:"part-n"},"すべての言葉に合う論文はありません。",N.none.length?`${ku(N.none)}は、どの論文にも見つかりませんでした。`:"","一部の言葉に合うものを、近い順に出します。"),
    h("ul",{class:"list"},L.map(({d,pages,miss})=>h("li",{},head(d,N.cs),miss.length>0&&h("p",{class:"miss"},`入っていない言葉：${miss.join("、")}`),!pages.length&&d.body&&why(d,N.cs),pages.slice(0,1).map(n=>h("button",{class:"snip",onclick:()=>location.hash=`#/pdf/${d.id}/${n}`},h("b",{},`原文 ${n}ページ`),snip(d.pages[n-1],N.cs)))))),
    N.res.length>L.length&&h("p",{class:"sub"},`一部だけ合う論文は、ほかに${N.res.length-L.length}本あります。言葉を1つにすると、すべて見られます。`)||""]}
function snip(t,cs){const r=ranges(cs,t);if(!r.length)return"";let a=Math.max(0,r[0][0]-50);const b=Math.min(t.length,a+170);if(a){const s=t.indexOf(" ",a);if(s>0&&s<r[0][0])a=s+1}return[a?"…":"",...mk(t.slice(a,b),cs),b<t.length?"…":""]}
function why(d,cs){const l=d.body.split("\n").find(x=>ranges(cs,x).length);return l&&h("p",{class:"gist"},"解説：",snip(l,cs))}

const src=x=>x.u&&h("a",{class:"pg",href:x.u,target:"_blank",rel:"noopener noreferrer"},"出典");
const pg=(d,ps)=>(ps||[]).map(n=>h("button",{class:"pg",onclick:()=>location.hash=`#/pdf/${d.id}/${n}`,"aria-label":`原文の${n}ページを開く`},`原文 p.${n}`));
const BAR=(x,g,L=X.lit(x))=>h("div",{class:"bar"},h("div",{class:"bk"},x.k),[["a",0],["b",1]].map(([c,i])=>h("div",{class:"br"},h("span",{class:"bn"},g[c]),h("span",{class:"bt"},h("i",{class:c,style:`width:${x.v[i]/g.max*100}%`})),h("span",{class:"bv"},L[i]+g.u))));
const PART={read:"詳細",note:"Limitation"};
// 原文の図。端末に取り込んだPDFから切り出して見せる
function figure(d,f){const box=h("button",{class:"figb",style:`aspect-ratio:${f.r}`,"aria-label":`図を原文の${f.p}ページで開く`,onclick:()=>location.hash=`#/pdf/${d.id}/${f.p}`},h("span",{class:"sub"},"図を読み込んでいます")),me=gen;
  const bad=()=>box.replaceChildren(h("span",{class:"sub"},"保存した原文を読み込めませんでした。アプリを開き直してください。")),need=()=>broken?bad():box.replaceWith(h("div",{class:"fign"},h("p",{},"この図は、原文のPDFを取り込むと表示されます。"),attach(d,"PDFを選ぶ","link",again(d.id))));
  if(!have.has(d.sha)&&!d.p.pdf)setTimeout(need);
  else{const io=new IntersectionObserver(async es=>{if(!es.some(x=>x.isIntersecting))return;io.disconnect();try{const b=await S.get("pdf",d.sha).then(x=>{broken=false;return x},()=>{broken=true})||(d.p.pdf?await fetchPdf(d):null);if(me!==gen)return;if(!b)return need();const tm=setTimeout(()=>box.isConnected&&box.replaceChildren(h("span",{class:"sub"},"細かい図のため、表示に時間がかかっています")),3000),c=await crop(b,f.p,f.box,box.clientWidth).finally(()=>clearTimeout(tm));if(me===gen)box.replaceChildren(c)}catch(e){if(me===gen)box.replaceChildren(h("span",{class:"sub"},"図を表示できませんでした。押すと原文を開きます。"))}},{rootMargin:"300px"});io.observe(box)}
  return h("figure",{},box,h("figcaption",{},f.t,pg(d,[f.p])))}
function sect(d,s,n){const c=x=>[x.t,pg(d,x.p),src(x)];return[!(s.part==="note")&&h(n,{},s.h),
  s.fig&&s.fig.map(f=>figure(d,f)),
  s.bars&&h("div",{class:"bars"},s.bars.map(x=>[BAR(x,s.axis),h("div",{class:"bp"},pg(d,x.p))]),h("p",{class:"sub"},"論文の数値をもとに作った図です。")),
  s.steps&&h("ol",{class:"steps"},s.steps.map(x=>h("li",{},h("b",{},x.k),h("p",{},c(x))))),
  s.table&&(s.part==="note"?h("ul",{class:"notes"},s.table.map(x=>h("li",{},h("b",{},x.k),h("p",{},c(x))))):h("div",{class:"tw"},h("table",{},s.table.map(r=>h("tr",{},h("th",{scope:"row"},[...r.k].reduce((n,x)=>n+(x<"\u0100"?.6:1),0)>9?h("span",{class:"lk"},r.k):r.k),h("td",{},c(r))))))),
  s.items&&(s.list?h("ul",{},s.items.map(x=>h("li",{},c(x)))):s.items.map(x=>h("p",{},c(x))))]}
// 問題演習：選ぶと正誤と解説が出て、結果が端末に残る。選択肢の並びは開くたびに変わる
// o.run：「問題」の画面で解くときの、その問題の状態（並びと選んだ答え）。戻ってきたときに同じ形で出す
const md=x=>{const[,m,d]=x.split("-");return`${+m}月${+d}日`},qkey=(d,i)=>`${d.id}#${i}`;
const later=(x,ok)=>!x?"":!ok?"明日、もう一度出します。":x.d?x.s?`次の復習は${md(x.d)}です。`:`復習は${md(x.d)}に出します。`:x.s?"この問題の復習は、これで終わりです。":"";
function quiz(d,z,i,n,o={}){const T=[z.o,...z.x],R=o.run,ord=R&&R.ord||T.map((_,j)=>[Math.random(),j]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]),C=ord.map(j=>T[j]);if(R)R.ord=ord;
  const ans=h("div",{class:"qa","aria-live":"polite"}),face=h("span",{class:"tea"},art(K.sensei("ask"))),mood=m=>{face.replaceChildren(art(K.sensei(m)));face.classList.add(m==="ok"?"hop":"tilt")};
  const pick=(j,old)=>{const ok=ord[j]===0;let x=null;if(!old)try{x=Q.answer(qkey(d,i),ok);Y.touch();badge()}catch{toast("端末に保存できず、結果を記録できませんでした")}
    bs.forEach((b,k)=>{const hit=ord[k]===0;b.disabled=true;if(hit||k===j){b.classList.add(hit?"ok":"ng");b.prepend(h("b",{},hit?"正解":"誤り"))}});
    const msg=old?R.msg:later(x,ok);if(R){R.pick=j;R.ok=ok;R.msg=msg}
    mood(ok?"ok":"ng");ans.replaceChildren(...[h("p",{class:ok?"done":"err"},ok?"正解です。":"正解は別の選択肢です。"),h("p",{},z.a.t,pg(d,z.a.p),src(z.a)),msg&&h("p",{class:"sub"},msg),!R&&h("button",{class:"link",onclick:()=>box.replaceWith(quiz(d,z,i,n))},"もう一度解く")].filter(Boolean));if(o.done)o.done(ok,old)};
  const bs=C.map((t,j)=>h("button",{class:"qc",onclick:()=>pick(j)},h("span",{},t)));
  const box=h("div",{class:"quiz"},h("div",{class:"ask"},face,h("div",{class:"bub"},n>1&&h("div",{class:"lab"},`問題 ${i+1}`),h("p",{class:"qq"},z.q))),bs,ans);if(R&&R.pick!=null)pick(R.pick,1);return box}

// 「問題」の画面：今日の復習、範囲を決めて解く、領域ごとの成績
const RUN="ronbun-run",bank=()=>docs.filter(d=>d.p).flatMap(d=>(d.p.quiz||[]).map((z,i)=>({d,z,i,k:qkey(d,i)})));
const badge=()=>{const m=Q.all(),t=Q.day(),n=bank().filter(x=>Q.due(Q.read(m[x.k]),t)).length,a=nav.children[3];let e=a.querySelector("b");if(!n)return e&&e.remove();if(!e)a.append(e=h("b",{class:"num"}));e.textContent=n>99?"99+":n;e.setAttribute("aria-label",`今日の復習 ${n}問`)};
const getRun=()=>{try{const r=JSON.parse(localStorage.getItem(RUN));return r&&Array.isArray(r.q)&&r.q.length?r:null}catch{return null}},setRun=r=>{try{localStorage.setItem(RUN,JSON.stringify(r))}catch{}};
const start=(L,name)=>{const mix=L.map(x=>[Math.random(),x.k]).sort((a,b)=>a[0]-b[0]).map(x=>({k:x[1]}));setRun({name,i:0,q:mix});scroll["#/quiz/go"]=0;if(location.hash==="#/quiz/go"){drill();scrollTo(0,0)}else location.hash="#/quiz/go"};
const SCOPE=[["new","まだ解いていない",r=>!r],["miss","間違えた",r=>!!r&&(!!r.d||!r.ok)],["read","読んだ論文",(r,x)=>isRead(x.d)],["","すべて",()=>true]];
function quizHome(){const m=Q.all(),t=Q.day(),B=bank().map(x=>({...x,r:Q.read(m[x.k])})),D=B.filter(x=>Q.due(x.r,t)),wait=B.filter(x=>x.r&&x.r.d&&x.r.d>t),done=B.filter(x=>x.r),run=getRun(),left=run&&run.i<run.q.length;
  if(st.qs==null)st.qs="new";if(!st.qn)st.qn=10;const sc=SCOPE.find(x=>x[0]===st.qs)||SCOPE[0],inA=x=>!st.qa||x.d.areas.includes(st.qa),L=B.filter(x=>inA(x)&&sc[2](x.r,x));
  const set=(k,v)=>()=>{st[k]=v;saveUi();const y=scrollY;quizHome();scrollTo(0,y)},chip=(on,f,n,c,s)=>h("button",{class:"chip",style:s||null,"aria-pressed":String(on),onclick:f},n,c!=null&&h("small",{},c));
  const areas=AREAS.map(a=>[a,B.filter(x=>x.d.areas.includes(a)&&sc[2](x.r,x)).length]).filter(([a])=>B.some(x=>x.d.areas.includes(a)));
  const rate=AREAS.map(a=>{const X=done.filter(x=>x.d.areas.includes(a)),n=X.reduce((s,x)=>s+x.r.n,0),r=X.reduce((s,x)=>s+x.r.r,0);return{a,c:X.length,all:B.filter(x=>x.d.areas.includes(a)).length,n,r,few:n<5,p:n?Math.round(r/n*100):0}}).filter(x=>x.c).sort((x,y)=>x.few-y.few||x.p-y.p);
  const say=D.length?`復習が${D.length}問あります。\n忘れかけた今が解きどきです。`:left?"前回の続きが残っています。":done.length?"今日の復習はありません。\n新しい問題はどうですか。":"間違えた問題は、\n明日また出します。";
  show(h("h1",{class:"paw"},"問題"),h("div",{class:"ask top"},h("span",{class:"tea"},art(K.sensei("ask"))),h("div",{class:"bub"},say)),
    D.length>0&&h("button",{class:"btn",onclick:()=>start(D,"今日の復習")},`今日の復習を始める（${D.length}問）`),
    left&&h("a",{class:"btn ghost",href:"#/quiz/go"},`${run.name}の続きを解く（${run.i+1} / ${run.q.length}）`),
    wait.length>0&&h("p",{class:"sub"},`このあと復習に出る問題：${wait.length}問（次は${md(wait.map(x=>x.r.d).sort()[0])}）`),
    h("h2",{class:"part"},"範囲を決めて解く"),h("div",{class:"lab"},"どの問題"),h("div",{class:"chips"},SCOPE.map(([k,n,f])=>chip(sc[0]===k,set("qs",k),n,B.filter(x=>inA(x)&&f(x.r,x)).length))),
    h("div",{class:"lab"},"領域"),h("select",{class:"wide","aria-label":"領域",onchange:e=>set("qa",e.target.value)()},h("option",{value:""},`すべて（${B.filter(x=>sc[2](x.r,x)).length}問）`),areas.map(([a,c])=>h("option",{value:a,selected:st.qa===a},`${a}（${c}問）`))),
    h("div",{class:"lab"},"問題の数"),h("div",{class:"chips"},[5,10,20].map(n=>chip(st.qn===n,set("qn",n),`${n}問`))),
    L.length?h("button",{class:"btn"+(D.length?" ghost":""),onclick:()=>start(L.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).slice(0,st.qn).map(x=>x[1]),[st.qa,sc[0]?sc[1]:""].filter(Boolean).join("・")||"すべての問題")},`${Math.min(st.qn,L.length)}問を解く`):h("p",{class:"empty"},"この範囲の問題はありません。"),
    rate.length>0&&[h("h2",{class:"part"},"領域ごとの成績"),h("p",{class:"sub"},`${B.length}問のうち${done.length}問を解きました。5問以上解いた領域は、正答率の低い順に並びます。押すと、その領域を選びます。`),h("div",{class:"bars rate"},rate.map(x=>h("button",{class:"rt",onclick:()=>{st.qa=x.a;st.qs="";saveUi();quizHome();scrollTo(0,0)}},h("span",{class:"bk"},x.a,h("small",{},`${x.c} / ${x.all}問`)),x.few?h("span",{class:"br sub"},`正解 ${x.r} / ${x.n}（まだ少ないので、率は出しません）`):h("span",{class:"br"},h("span",{class:"bt"},h("i",{class:"a",style:`width:${x.p}%`})),h("span",{class:"bv"},`${x.p}%`)))))])}
function drill(){const run=getRun(),B=new Map(bank().map(x=>[x.k,x]));if(!run)return location.replace("#/quiz");run.q=run.q.filter(x=>B.has(x.k));if(!run.q.length)return location.replace("#/quiz");
  const bar=h("div",{class:"top"},h("a",{class:"link",href:"#/quiz"},"やめる"),h("span",{class:"sub"},run.name));
  if(run.i>=run.q.length){const ok=run.q.filter(x=>x.ok).length,ng=run.q.filter(x=>!x.ok),all=ok===run.q.length;
    return show(h("h1",{class:"paw"},"おつかれさまでした"),h("div",{class:"ask top"},h("span",{class:"tea"},art(K.sensei(all?"ok":"ask"))),h("div",{class:"bub"},`${run.q.length}問のうち、${ok}問が正解でした。`,ng.length>0&&"\n間違えた問題は、明日また出します。")),
      ng.length>0&&[h("h2",{class:"part"},"間違えた問題の論文"),h("ul",{class:"list"},[...new Set(ng.map(x=>B.get(x.k).d))].map(d=>h("li",{},head(d))))],h("a",{class:"btn",href:"#/quiz"},"「問題」に戻る"))}
  const R=run.q[run.i],{d,z,i}=B.get(R.k),me=run.i+1,foot=h("div",{}),prog=h("div",{class:"prog",role:"img","aria-label":`${run.q.length}問のうち${me}問目`},run.q.map((x,j)=>h("i",{class:x.pick!=null?(x.ok?"ok":"ng"):j===run.i?"now":""})));
  const box=quiz(d,z,i,1,{run:R,done:ok=>{setRun(run);prog.children[run.i].className=ok?"ok":"ng";foot.replaceChildren(h("button",{class:"btn",onclick:()=>{run.i++;setRun(run);drill();scrollTo(0,0);const t=$.querySelector(".qq,h1");t&&(t.tabIndex=-1,t.focus({preventScroll:true}))}},me<run.q.length?"次の問題へ":"結果を見る"),h("div",{class:"from"},h("div",{class:"lab"},"この問題の論文"),h("a",{class:"ttl",href:"#/p/"+d.id},d.title_ja),h("div",{class:"meta"},meta(d))))}});setRun(run);
  show(bar,prog,h("div",{class:"lab"},`${me} / ${run.q.length}問目`),h("div",{class:"tags"},d.areas.map(a=>h("span",{class:"tag",style:ac(a)},a))),box,foot)}

// 共有と書き出し。リンクのほかは端末の中だけで作り、スマホでは共有の画面、PCではダウンロードになる
async function give(f){if(navigator.maxTouchPoints>1&&navigator.canShare&&navigator.canShare({files:[f]}))try{return await navigator.share({files:[f]})}catch(e){if(e.name==="AbortError")return}
  const u=URL.createObjectURL(f);h("a",{href:u,download:f.name}).click();setTimeout(()=>URL.revokeObjectURL(u),6e4);toast("保存しました")}
// 端末に保存した原文を、自分の別の端末へ渡す。まとめて送るときは、端末のメモリを使いすぎないように分ける
const pdfFile=async d=>{const b=await S.get("pdf",d.sha);if(!b)throw new Error("この端末に原文がありません");const n=(d.p?d.p.file:d.name).replace(/\.pdf$/i,"").replace(/[\\/:*?"<>|\n\r]+/g," ").trim().slice(0,150)||"論文";return new File([b],n+".pdf",{type:"application/pdf"})};
const OWN="ご自分の端末へ移すための機能です。購読誌などのPDFは、ほかの人に渡さないでください。";
const canSend=F=>!!(navigator.canShare&&navigator.canShare({files:F}));
const saveAs=f=>{const u=URL.createObjectURL(f);h("a",{href:u,download:f.name}).click();setTimeout(()=>URL.revokeObjectURL(u),6e4)};
// 送れたらtrue、やめたらfalse。用意に時間がかかって端末に断られたときは"again"（もう一度押してもらう）
async function send(F){if(!canSend(F)){for(const f of F){saveAs(f);await new Promise(r=>setTimeout(r,400))}toast(F.length>1?`${F.length}本を保存しました`:"保存しました");return true}
  try{await navigator.share({files:F});return true}catch(e){if(e.name==="AbortError")return false;if(e.name==="NotAllowedError")return"again";throw e}}
function sendOne(d){let f=null;const t=h("b",{},"原文のPDFを送る"),b=h("button",{class:"ex",onclick:async()=>{b.disabled=true;try{f=f||await pdfFile(d);if(await send([f])==="again")t.textContent="用意できました。もう一度押してください"}catch(e){toast(e.message||"送れませんでした")}finally{b.disabled=false}}},t,h("small",{},"AirDropなどで、自分の別の端末へ。受け取った端末では「取り込み」で選びます"));return b}
function sendMany(){const L=docs.filter(d=>have.has(d.sha));if(!L.length)return"";const MB=1048576,sel=new Set();let ready=null,sent=0;
  const st=h("p",{class:"sub",role:"status"}),go=h("button",{class:"btn",disabled:true},"送る論文を選んでください"),find=h("input",{type:"search",placeholder:"論文名で絞る","aria-label":"送る論文を論文名で絞る"});
  const lab=()=>{ready=null;go.disabled=!sel.size;go.textContent=sel.size?`${sel.size}本を送る`:"送る論文を選んでください"};
  const it=L.map(d=>{const c=h("input",{type:"checkbox",onchange:()=>{c.checked?sel.add(d):sel.delete(d);sent=0;st.textContent="";lab()}}),n=d.p?d.p.title_ja:d.name;return{d,c,n:fold(n+" "+(d.p?d.p.title:"")),e:h("label",{class:"sk"},c,h("span",{},n))}});
  const all=h("button",{class:"link",onclick:()=>{const v=it.filter(x=>!x.e.hidden),on=v.some(x=>!x.c.checked);v.forEach(x=>{x.c.checked=on;on?sel.add(x.d):sel.delete(x.d)});sent=0;st.textContent="";lab()}},"表示中をすべて選ぶ・外す");
  find.addEventListener("input",()=>{const k=fold(find.value).trim();it.forEach(x=>x.e.hidden=!!k&&!x.n.includes(k))});
  go.onclick=async()=>{go.disabled=true;find.disabled=true;try{if(!ready){const F=[],D=[];let z=0;for(const d of sel){const f=await pdfFile(d);if(F.length&&(z+f.size>60*MB||F.length>=20))break;F.push(f);D.push(d);z+=f.size;go.textContent=`用意しています（${F.length}本、${Math.max(1,Math.round(z/MB))}MB）`}ready={F,D}}
      const r=await send(ready.F),{D}=ready;if(r===true){D.forEach(d=>{sel.delete(d);it.find(x=>x.d===d).c.checked=false});sent+=D.length;lab();st.textContent=sel.size?`${sent}本を渡しました。大きいので分けています。残りの${sel.size}本も続けて送ってください。`:`${sent}本を渡しました。受け取った端末では、この画面の「PDFを選ぶ」で取り込んでください。`;if(sel.size)go.textContent=`残りの${sel.size}本を続けて送る`}
      else go.textContent=r==="again"?"用意できました。もう一度押してください":`${sel.size}本を送る`}catch(e){lab();st.textContent=e.message||"送れませんでした"}finally{go.disabled=!sel.size;find.disabled=false}};
  return h("details",{class:"out snd"},h("summary",{},`保存したPDFを別の端末へ送る（${L.length}本）`),h("p",{class:"sub"},OWN),find,all,h("div",{class:"cks"},it.map(x=>x.e)),go,st)}
function share(d){const p=d.p,url=location.origin+location.pathname+"#/p/"+d.id;
  return h("details",{class:"out"},h("summary",{},"共有・書き出し"),
    h("button",{class:"ex",onclick:async()=>{if(navigator.maxTouchPoints>1&&navigator.share)try{return await navigator.share({title:p.title_ja,url})}catch(e){if(e.name==="AbortError")return}try{await navigator.clipboard.writeText(p.title_ja+"\n"+url);toast("リンクをコピーしました")}catch{toast("コピーできませんでした")}}},h("b",{},"リンクを送る"),h("small",{},"受け取った人は、この解説をそのまま読めます")),
    p.sheet&&h("a",{class:"ex",href:`#/out/${d.id}/yoko`},h("b",{},"横向きの1枚"),h("small",{},"図と要点。中身を見てから、PDFで共有・印刷")),h("a",{class:"ex",href:`#/out/${d.id}/a4`},h("b",{},"A4の1枚まとめ"),h("small",{},p.sheet?"縦。中身を見てから、PDFで共有・印刷":"中身を見てから、PDFで共有・印刷")),h("a",{class:"ex",href:`#/out/${d.id}/slide`},h("b",{},"スライド"),h("small",{},"中身を見てから、PowerPoint形式で共有")),
    h("p",{class:"sub"},"原文の図は入りません。スライドには、図を貼る場所と原文のページ番号が入ります。"),have.has(d.sha)&&[sendOne(d),h("p",{class:"sub"},OWN)])}
// 話題ごとのまとめ：複数の論文を読み比べた文章。根拠は、論文名を押すと解説、ページを押すと原文
const TP=()=>DATA.topics||[];
function topic(t){if(!t)return missing();const D=i=>docs.find(d=>d.id===i),nm=i=>t.src.find(x=>x.i===i).n;
  const ref=c=>c.r.length>0&&h("div",{class:"refs"},c.r.map(r=>h("span",{},h("a",{href:"#/p/"+r.i},nm(r.i)),r.p.map(n=>h("button",{class:"pg","aria-label":`${nm(r.i)}の原文の${n}ページを開く`,onclick:()=>location.hash=`#/pdf/${r.i}/${n}`},`p.${n}`)))));
  const yr=t.change.map((c,i)=>h("li",{},(!i||t.change[i-1].y!==c.y)&&h("div",{class:"yr"},c.y),h("div",{class:"ev"},h("b",{},c.h),h("p",{},c.t),ref(c))));
  show(h("a",{class:"link",href:"#/",onclick:e=>{if(history.length>1){e.preventDefault();history.back()}}},"戻る"),h("p",{class:"lab"},"話題のまとめ"),h("h1",{class:"tt"},t.title),h("p",{class:"meta"},`${t.src.length}本の論文から・${t.added}`),
    h("section",{class:"one now"},h("b",{},"今の結論"),h("ol",{},t.now.map(c=>h("li",{},c.t,ref(c))))),
    h("h2",{class:"part"},"考え方の移り変わり"),h("ul",{class:"line"},yr),
    h("h2",{class:"part"},"論文どうしの食い違い"),t.differ.map(c=>h("details",{class:"dif"},h("summary",{},c.h),h("p",{},c.t),ref(c))),
    h("h2",{class:"part"},"まだわかっていないこと"),h("ul",{class:"unk"},t.unknown.map(c=>h("li",{},c.t,ref(c)))),
    h("h2",{class:"part"},"もとの論文"),h("ul",{class:"list slim"},t.src.map(x=>D(x.i)).filter(Boolean).sort((a,b)=>b.year-a.year).map(d=>h("li",{},row(d)))),
    h("p",{class:"sub"},`このまとめは、アプリに入っている論文だけをもとにAIが作成しました（${t.added}）。診療に使う前に原文を確認してください。`))}
const topics=L=>L.length>0&&h("section",{class:"tps"},h("h2",{},"話題のまとめ"),L.map(t=>h("a",{class:"tp",style:ac(t.area),href:"#/t/"+t.id},h("b",{},t.title),h("small",{},`${t.src.length}本を読み比べ`))));
// 共有の前の下見。見えているものから、そのままファイルを作る
async function outView(d,kind){const p=d.p,me=gen,yoko=kind==="yoko",a4=kind==="a4"||yoko;if(!p||yoko&&!p.sheet)return missing();
  const back=h("button",{onclick:()=>history.length>1?history.back():location.hash="#/p/"+d.id},"戻る"),no=h("span",{class:"grow"}),go=h("button",{class:"go",disabled:true},navigator.maxTouchPoints>1?"共有・保存":"保存"),box=h("div",{class:yoko?"pv a4 yk":a4?"pv a4":"pv"},h("p",{class:"empty"},"作っています…"));
  show(h("div",{class:"pbar"},back,no,go),h("p",{class:"sub pvn"},a4?"押すと拡大します。":"文字は、保存した後にPowerPointで直せます。行の折り返しは、開くソフトの文字の形で少し変わります。"),box);
  await new Promise(r=>setTimeout(r,30));if(me!==gen)return;
  try{let f;if(a4){const cv=yoko?sheet(p):X.page(p);f=await X.pdf(p,cv,yoko?"（横向き）":"");if(me!==gen)return;no.textContent=yoko?"A4横 1枚":"A4縦 1枚";const b=h("button",{class:"pvb","aria-label":"A4のまとめ。押すと拡大、もう一度で戻す",onclick:e=>{const r=b.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height,on=box.classList.toggle("big"),n=b.getBoundingClientRect();if(on&&e.detail){box.scrollLeft=x*n.width-box.clientWidth/2;scrollBy(0,(y*n.height+n.top)-e.clientY)}}},cv);box.replaceChildren(b)}
    else{const S=X.slides(p);f=X.pptx(p,S);no.textContent=`全${S.length}枚`;box.replaceChildren();for(const[i,x]of S.entries()){box.append(h("figure",{},X.view(x),h("figcaption",{},`${i+1} / ${S.length}`)));if(i%4===3){await new Promise(r=>setTimeout(r));if(me!==gen)return}}[...box.querySelectorAll("canvas")].forEach((c,i)=>{c.setAttribute("role","img");c.setAttribute("aria-label",`スライド ${i+1}枚目`)})}
    go.disabled=false;go.onclick=async()=>{go.disabled=true;try{await give(f)}finally{go.disabled=false}}}
  catch(e){if(me===gen)box.replaceChildren(h("p",{class:"empty"},"作れませんでした。"))}}
// 解説の目次。上に固定し、今いる場所に色を付ける
function toc(L){const B=L.map(([t,e])=>h("button",{class:"chip",onclick:()=>{scrollTo(0,e.getBoundingClientRect().top+scrollY-bar.offsetHeight-8);e.tabIndex=-1;e.focus({preventScroll:true})}},t)),bar=h("nav",{class:"toc","aria-label":"解説の目次"},B),me=gen;let last=-2;
  const f=()=>{if(me!==gen)return removeEventListener("scroll",f);const y=bar.getBoundingClientRect().bottom+24;let k=-1;L.forEach(([,e],i)=>{if(e.getBoundingClientRect().top<=y)k=i});if(innerHeight+scrollY>=document.body.scrollHeight-4)k=L.length-1;if(k===last)return;last=k;B.forEach((b,i)=>i===k?b.setAttribute("aria-current","true"):b.removeAttribute("aria-current"));if(k>=0)bar.scrollTo({left:B[k].offsetLeft-60})};
  addEventListener("scroll",f,{passive:true});return bar}
// 次に読む1本：関連する未読、なければ同じ領域の未読
function nextOf(d){const U=docs.filter(x=>x.p&&x.id!==d.id&&!isRead(x)),r=(d.p.related||[]).map(x=>U.find(y=>y.id===x.id)).find(Boolean);if(r)return[r,"関連する未読の論文"];
  const n=x=>x.areas.filter(a=>d.areas.includes(a)).length,L=U.filter(n);return L.length?[L.reduce((a,b)=>n(b)>n(a)||n(b)===n(a)&&mix(d.id+b.id)<mix(d.id+a.id)?b:a),"同じ領域の未読の論文"]:U.length?[U.reduce((a,b)=>mix(d.id+b.id)<mix(d.id+a.id)?b:a),"まだ読んでいない論文"]:null}
function nextCard(d){const x=nextOf(d);return h("section",{class:"nxt"},x?[h("div",{class:"lab"},`次に読むなら：${x[1]}`),h("a",{class:"ttl",href:"#/p/"+x[0].id},x[0].p.title_ja),h("div",{class:"meta"},meta(x[0])),tags(x[0]),h("p",{class:"gist"},x[0].p.points[0].t),h("a",{class:"btn ghost",href:"#/p/"+x[0].id},"続けて読む")]:h("p",{},"未読の論文はもうありません。"))}
function paper(d){const p=d.p,bk=h("a",{class:"link",href:"#/",onclick:e=>{if(history.length>1){e.preventDefault();history.back()}}},"戻る");
  if(!p)return show(bk,h("a",{class:"btn first",href:`#/pdf/${d.id}/1`},"原文を読む"),h("h1",{},d.name),h("p",{class:"sub"},"解説はまだありません。このPDFをClaudeに送ると、解説と分類が付きます。"),rdBtn(d,1),have.has(d.sha)&&[sendOne(d),h("p",{class:"sub"},OWN)],h("button",{class:"btn ghost",onclick:()=>del(d)},"端末から削除"));
  const can=have.has(d.sha)||p.pdf||broken;const nw=p.sections.some(x=>x.part),of=k=>p.sections.filter(x=>x.part===k),rel=(p.related||[]).map(x=>[docs.find(y=>y.id===x.id),x.t]).filter(x=>x[0]);
  const mkd=h("p",{class:"mkd",hidden:true}),me=gen;I.pagesOf(d.sha).then(a=>{if(me===gen&&a.length){mkd.append(h("span",{class:"sub"},"マーカーを引いたページ"),...pg(d,a));mkd.hidden=false}}).catch(()=>{});
  const H=(t,c)=>h("h2",{class:c||null},t),gl=h("div",{class:"body"},of("glance").map(x=>sect(d,x,"h2"))),bd=h("div",{class:"body"},nw?["read","note","after"].map(k=>of(k).length?[PART[k]&&h("h2",{class:"part"},PART[k]),of(k).map(x=>sect(d,x,k==="after"?"h2":"h3"))]:""):p.sections.map(x=>sect(d,x,"h2"))),hR=H("関連する論文"),hQ=H("問題演習","part"),hE=H("読み終わったら","part");
  const at=(b,t)=>[...b.querySelectorAll("h2,h3")].find(e=>e.textContent===t),g1=gl.querySelector("h2"),pico=at(gl,"PICO"),res=pico?[...gl.querySelectorAll("h2")].find(e=>e!==pico):null;
  const tc=nw&&toc([[pico?"結果":"図",pico?res:g1],["活かし方",at(bd,"臨床への活かし方")],["注意点",at(bd,PART.note)],["関連",rel.length?hR:null],["問題",(p.quiz||[]).length?hQ:null]].filter(x=>x[1])),fx=fixNote(d);if(fx)ackFix([d]);
  const nx=h("div",{},nextCard(d));
  show(h("div",{class:"top"},bk,rdBtn(d)),can?h("a",{class:"btn first",href:`#/pdf/${d.id}/1`},"原文を読む"):attach(d,"原文のPDFを取り込む","btn first",again(d.id)),mkd,h("h1",{},p.title_ja),h("p",{class:"en",lang:"en"},p.title),h("p",{class:"meta"},p.authors,h("br"),meta(d)),tags(d),fx,share(d),tc,
    nw?[h("div",{class:"one"},h("b",{},"Short summary"),h("p",{},p.points[0].t)),gl,h("p",{class:"gap"})]:h("ol",{class:"points"},p.points.map(x=>h("li",{},x.t,pg(d,x.p)))),
    bd,
    topics(TP().filter(t=>t.src.some(x=>x.i===d.id))),
    rel.length?[hR,h("ul",{class:"list rel"},rel.map(([r,t])=>h("li",{},h("a",{class:"ttl",href:"#/p/"+r.id},r.p.title_ja),h("div",{class:"meta"},meta(r)),tags(r),h("p",{class:"gist"},t),h("a",{class:"link sm","aria-label":`${r.p.title_ja}と並べて比べる`,href:`#/cmp/${d.id}/${r.id}`},"並べて比べる"))))]:"",
    (p.quiz||[]).length?[hQ,p.quiz.map((z,i)=>quiz(d,z,i,p.quiz.length))]:"",
    hE,rdBtn(d,1),nx,
    h("p",{class:"sub"},`解説はAIが作成しました（${p.added}）。診療に使う前に原文を確認してください。`,p.license?` 原文のライセンス：${p.license}。`:""),
    have.has(d.sha)&&h("button",{class:"link",onclick:()=>del(d)},"端末に保存した原文を削除"))}
// 並べて比べる：2本の解説を、同じ項目どうしで並べる。スマホでは上下、広い画面では左右
const nick=d=>{const m=d.p.title_ja.match(/（([^（）]*?)(?:試験|解析)?(?:・国際統合結果)?）$/);return m&&/[A-Za-z]{3}/.test(m[1])&&m[1].length<=28?m[1]:d.p.title_ja.split("：")[0]};
function compare(a,b){const D=[a,b],W=(d,n)=>d.p.sections.filter(x=>x.part===n),rel=(x,y)=>((x.p.related||[]).find(r=>r.id===y.id)||{}).t,t=rel(a,b)||rel(b,a);
  const cell=(i,...k)=>h("div",{class:"cl c"+i},h("div",{class:"who"},h("i",{},"AB"[i]),h("span",{},nick(D[i]))),k),some=x=>[x].flat(9).some(Boolean);
  const row=(name,f,note)=>{const X=D.map(f);return X.some(some)&&h("section",{},h("h2",{},name),note||"",h("div",{class:"cmp"},X.map((x,i)=>cell(i,some(x)?x:h("p",{class:"sub"},"この論文の解説にはありません。")))))};
  const pico=d=>W(d,"glance").find(x=>x.h==="PICO"),P=[["P","対象"],["I","介入"],["C","比較"],["O","主な評価項目"]],c=(d,x)=>h("p",{},x.t,pg(d,x.p),src(x));
  const rest=d=>W(d,"glance").filter(x=>x.h!=="PICO"),un=D.map(d=>[...new Set(rest(d).filter(x=>x.bars).map(x=>x.axis.u||"数"))].join("、")),bars=un.every(Boolean),live=d=>W(d,"read").filter(x=>x.h==="臨床への活かし方");
  const bk=h("a",{class:"link",href:"#/p/"+a.id,onclick:e=>{if(history.length>1){e.preventDefault();history.back()}}},"戻る");
  const B=[
    row("ひとことで",d=>h("p",{},d.p.points[0].t)),
    D.some(pico)&&P.map(([k,n])=>row(`${k} ${n}`,d=>{const s=pico(d),x=s&&s.table.find(r=>r.k[0]===k);return x&&c(d,x)})),
    row(D.some(d=>rest(d).some(x=>x.bars))?"結果":"図と表",d=>rest(d).map(x=>sect(d,x,"h3").slice(x.h==="結果"?1:0)),bars&&h("p",{class:"sub"},un[0]!==un[1]?`単位が違うので、数字も棒の長さも、2本の間では比べられません（A：${un[0]}、B：${un[1]}）。それぞれの中で、群の差を見てください。`:"棒の目盛りは論文ごとに違います。長さは2本の間では比べず、それぞれの中で群の差を見てください。")),
    row("臨床への活かし方",d=>live(d).map(x=>(x.items||[]).map(y=>c(d,y)))),row("注意点",d=>W(d,"note").map(x=>sect(d,x,"h3")))].flat(9).filter(Boolean),at=t=>B.find(e=>e.tagName==="SECTION"&&e.firstChild.textContent.startsWith(t)),tc=toc([["PICO",at("P ")],["結果",at("結果")],["図と表",at("図と表")],["活かし方",at("臨床")],["注意点",at("注意点")]].filter(x=>x[1]));
  show(bk,h("h1",{},"並べて比べる"),h("div",{class:"cmp hds"},D.map((d,i)=>h("div",{class:"cl c"+i},h("div",{class:"who"},h("i",{},"AB"[i]),h("span",{},nick(d))),h("a",{class:"ttl",href:"#/p/"+d.id},d.p.title_ja),h("div",{class:"meta"},meta(d)),tags(d)))),t&&h("p",{class:"rl"},t),tc,B,
    h("p",{class:"sub"},"対象や評価項目の決め方が違う試験どうしでは、数字の大小だけで優劣は決められません。解説はAIが作成しました。診療に使う前に原文を確認してください。"))}
async function del(d){if(!await UI.ask({title:"保存した原文を削除しますか",text:"この端末に保存した原文だけを消します。",yes:"削除する",danger:true}))return;try{await S.remove(d.sha);TX.delete(d.sha);await refresh();toast("削除しました");d.p?route():location.hash="#/"}catch(e){toast("削除できませんでした")}}

// 原文の英単語を押すと訳を出す。マーカーを使っている間は出さない
function gloss(pages,off){let n=0;const box=h("section",{class:"gls","aria-label":"単語の訳",hidden:true}),body=h("div",{"aria-live":"polite"}),mark=()=>pages.querySelectorAll(".wd").forEach(x=>x.remove()),close=()=>{n++;box.hidden=true;mark()};
  box.append(body,h("button",{class:"x","aria-label":"訳を閉じる",onclick:close},"×"));
  pages.addEventListener("click",async e=>{if(off()||!view||e.target.closest("a,button"))return;const k=++n,v=view;let r=null,o;try{r=await v.word(e.clientX,e.clientY);if(k!==n||v!==view||!r)return;if(r.i<0)return close();o=await T.look(r.all,r.i)}catch{if(k===n)toast("訳を出せませんでした");return}if(k!==n||v!==view)return;
    const w=r.all[r.i];mark();for(const[a,b,c,g]of w.box){const m=h("i",{class:"wd"});m.style.cssText=`left:${a*100}%;top:${b*100}%;width:${c*100}%;height:${g*100}%`;r.e.append(m)}
    body.replaceChildren(...(o.length?o.map(x=>h("div",{class:"gl"},h("b",{lang:"en"},x.w),x.b&&h("small",{lang:"en"},"（"+x.b+"）"),h("p",{},x.t))):[h("div",{class:"gl"},h("b",{lang:"en"},w.alt||w.w),h("p",{},"辞書にありません。薬や人の名前、略語かもしれません。"))]));box.hidden=false});
  return{box,close}}
async function original(d,n){const me=gen;document.body.classList.add("pdf");const no=h("button",{class:"grow","aria-label":"ページを指定して移動"},"…"),pages=h("div",{class:"pages"},h("p",{class:"empty",style:"padding:36px 16px"},"原文を開いています"));
  const act=f=>()=>view&&f(view);
  // マーカーの道具。指で描くかどうかは、Pencilを使ったことのある端末では「動かす」から始める
  let bd=null,fg=localStorage.getItem("ronbun-finger");const tb=(k,l,...c)=>h("button",{"data-k":k,"aria-label":l,"aria-pressed":String(k==="y"),onclick:()=>{bd.tool(k);tools.querySelectorAll("[data-k]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.k===k)))}},...c),sw=c=>h("i",{class:"sw "+c});
  const fb=h("button",{hidden:!navigator.maxTouchPoints,onclick:()=>{fg=fg==="0"?"1":"0";localStorage.setItem("ronbun-finger",fg);fin()}}),fin=()=>{bd.finger(fg!=="0");fb.textContent=fg==="0"?"指：動かす":"指：描く"};
  const tools=h("div",{class:"tools",role:"group","aria-label":"マーカーの道具",hidden:true},tb("y","黄色",sw("y")),tb("r","ピンク",sw("r")),tb("b","水色",sw("b")),tb("e","線を消す","消す"),h("button",{onclick:()=>bd.undo()||toast("戻せる操作はありません")},"元に戻す"),fb);
  const mb=h("button",{class:"mb","aria-pressed":"false",disabled:true,onclick:()=>bd&&bd.set(!bd.on)},h("span",{},"マーカー"));
  const gl=gloss(pages,()=>bd&&bd.on),mode=x=>{mb.setAttribute("aria-pressed",String(x));tools.hidden=!x;if(x)gl.close()};
  pages.addEventListener("pointerdown",e=>{if(e.pointerType==="pen"&&bd&&fg==null){fg="0";localStorage.setItem("ronbun-finger",fg);fin()}},true);
  show(h("div",{class:"pbar"},h("button",{onclick:()=>history.length>1?history.back():location.hash="#/p/"+d.id},"戻る"),h("button",{"aria-label":"前のページ",onclick:act(v=>v.go(v.page()-1))},"前"),no,h("button",{"aria-label":"次のページ",onclick:act(v=>v.go(v.page()+1))},"次"),h("button",{"aria-label":"縮小",onclick:act(v=>v.zoom(1/1.4))},"−"),h("button",{"aria-label":"拡大",onclick:act(v=>v.zoom(1.4))},"＋"),mb,tools),pages,gl.box);
  no.addEventListener("click",act(v=>{const x=parseInt(prompt("何ページへ移動しますか？",v.page())||"",10);if(x)v.go(x)}));scrollTo(0,0);
  try{let b=await S.get("pdf",d.sha).then(x=>{broken=false;return x},()=>{broken=true});if(!b){if(broken&&!(d.p&&d.p.pdf)){if(me===gen)pages.replaceChildren(h("div",{style:"padding:24px 16px"},brokenCard()));return}if(!d.p.pdf){if(me===gen)pages.replaceChildren(h("div",{style:"padding:24px 16px"},h("p",{},"この論文の原文は、まだこの端末にありません。PDFをお持ちなら、ここで選ぶと読めます。"),attach(d,"PDFを選ぶ","btn",()=>route())));return}b=await fetchPdf(d)}
    if(me!==gen)return;pages.replaceChildren();try{bd=await I.board(pages,d.sha,{onMode:mode,onErr:()=>toast("マーカーを端末に保存できませんでした")});fin();mb.disabled=false;if(me===gen)board={bd,sha:d.sha}}catch{toast("この端末ではマーカーを使えません")}if(me!==gen)return;const v=await viewer(pages,b,n,(i,t)=>{no.textContent=`${i} / ${t}`;history.replaceState(null,"",`#/pdf/${d.id}/${i}`);cur=location.hash},e=>bd&&bd.paint(e));
    if(me!==gen)v.close();else view=v}
  catch(e){if(me===gen)pages.replaceChildren(h("div",{style:"padding:24px 16px"},h("p",{class:"err"},navigator.onLine?"原文を開けませんでした。":"オフラインで、原文がまだ保存されていません。電波のある場所で一度開くと、次からオフラインでも読めます。"),h("p",{class:"sub"},String(e&&e.message||e))))}}

// 同じ論文か：ファイルが同一、またはページ数が同じで冒頭にタイトルがある
const norm=s=>fold(clean(s)).replace(/[^a-z0-9぀-鿿]/g,"");
const same=text=>{const t=norm(text.slice(0,2).join(" "));return DATA.papers.find(x=>{const n=norm(x.title);return x.pages_n===text.length&&t.includes(n)&&(n.length>20||t.includes(norm(x.journal))&&t.includes(String(x.year))&&t.includes(norm(x.authors.split(/[ ,]/)[0])))})};
async function inspect(f){const b=await f.arrayBuffer();if(new TextDecoder("latin1").decode(b.slice(0,1024)).indexOf("%PDF-")<0)throw new Error("PDFではありません");
  const k=await sha(b);let text=null,title="";if(have.has(k))return{b,k,text,title,p:DATA.papers.find(x=>x.sha===k)||null,had:true};try{({pages:text,title}=await readPages(b))}catch(e){throw new Error(e.name==="PasswordException"?"パスワード付きのPDFは読めません":"PDFを読めませんでした")}
  return{b,k,text,title,p:DATA.papers.find(x=>x.sha===k)||same(text)||null}}
async function importFile(f){const{b,k:k0,text,title,p,had}=await inspect(f);const k=p?p.sha:k0;if(had||have.has(k))return"保存済みです";
  const empty=text.join("").length<text.length*15;await S.savePaper(k,b,text,{name:p?p.title:title||f.name.normalize("NFC").replace(/\.pdf$/i,""),added:new Date().toLocaleDateString("sv")});have.add(k);
  return(p?`「${p.title_ja}」の原文として保存しました`:`「${title||f.name.replace(/\.pdf$/i,"")}」として保存しました（解説待ち）`)+(empty?"。文字情報がないPDFなので、本文は検索できません":"")}
let busy=false,openN=false;
// 読んでいる論文の原文を、その場で選んで取り込む。違う論文や、確かめられないPDFは知らせる。after：終わった後にすること
function attach(d,label,cls,after){const inp=h("input",{type:"file",accept:"application/pdf,.pdf",hidden:true}),msg=h("div",{class:"att",role:"status"}),b=h("button",{class:cls,onclick:()=>busy?toast("取り込み中です。終わるまでお待ちください"):inp.click()},label),me=gen;
  const line=(t,...k)=>msg.replaceChildren(h("p",{},t),...k),done=async t=>{await refresh();toast(t);if(me===gen)after()};
  const save=async x=>{await S.savePaper(d.sha,x.b,x.text,{name:d.p.title,added:new Date().toLocaleDateString("sv")});await done("原文を保存しました")};
  const run=async f=>{if(busy)return;busy=true;b.disabled=true;b.textContent="PDFを読み取っています";msg.replaceChildren();if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
    try{const x=await inspect(f);if(x.p&&x.p.id===d.id)return x.had?await done("原文は保存済みです"):await save(x);
      if(x.p){const had=have.has(x.p.sha);if(!had){await S.savePaper(x.p.sha,x.b,x.text,{name:x.p.title,added:new Date().toLocaleDateString("sv")});await refresh()}
        return line(`これは別の論文のPDFでした。「${x.p.title_ja}」の原文として${had?"保存済みです":"保存しました"}。`,h("a",{class:"link",href:"#/p/"+x.p.id},"その論文を開く"))}
      const n=x.text?x.text.length:0,ok=h("button",{class:"btn ghost",onclick:async()=>{ok.disabled=true;try{await save(x)}catch(e){fail(e)}}},"この論文の原文として保存する");
      line(`この論文のPDFか、確かめられませんでした（${n}ページ。この論文は${d.p.pages_n}ページです）。文字のないPDFや、別の版のこともあります。${n&&n!==d.p.pages_n?"ページ数が違うと、「原文 p.3」の印や図の場所がずれます。":""}`,x.had?h("p",{class:"sub"},"このPDFは「解説待ち」として、すでに保存されています。"):ok,h("button",{class:"link",onclick:()=>msg.replaceChildren()},"やめる"))}
    catch(e){fail(e)}finally{busy=false;b.disabled=false;b.textContent=label;inp.value=""}};
  const fail=e=>msg.replaceChildren(h("p",{class:"err"},e.name==="QuotaExceededError"?"端末の空きが足りません":String(e.message||e)));
  inp.addEventListener("change",()=>inp.files[0]&&run(inp.files[0]));return[b,inp,msg]}
// 取り込みの後、読んでいた場所のまま描き直す
const again=id=>()=>{const y=scrollY,d=docs.find(x=>x.id===id),t=$.querySelector("h1"),a=t?t.getBoundingClientRect().top:0;gen++;paper(d);const n=$.querySelector("h1");scrollTo(0,y+(n?n.getBoundingClientRect().top+scrollY-(a+y):0))};
// 原文がまだない論文。閉じておき、開いたときだけ題名を並べる
function needList(w){let k="",n=PAGE;const inp=h("input",{type:"search",placeholder:"題名、雑誌、年で探す","aria-label":"原文がまだない論文を探す",autocapitalize:"off",spellcheck:"false"}),box=h("div",{"aria-live":"polite"}),T=w.map(d=>[d,fold([d.p.title_ja,d.p.title,d.journal,d.year,d.p.authors].join(" "))]);
  const draw=()=>{const L=T.filter(([,t])=>fold(k).split(/\s+/).every(x=>t.includes(x))).map(x=>x[0]);box.replaceChildren(...[k?h("p",{class:"sub"},`${L.length}本`):"",h("ul",{class:"list slim"},L.slice(0,n).map(d=>h("li",{},h("a",{class:"ttl",href:"#/p/"+d.id},d.p.title_ja),h("div",{class:"meta"},meta(d)),h("div",{class:"meta fn"},d.p.pdf?"開くと自動で保存されます":`ファイル名：${d.p.file}`)))),L.length>n?h("button",{class:"btn ghost",style:"margin-top:12px",onclick:()=>{n+=PAGE;draw()}},`さらに${Math.min(PAGE,L.length-n)}本を表示（残り${L.length-n}本）`):""].filter(Boolean))};
  inp.addEventListener("input",()=>{k=inp.value.trim();n=PAGE;draw()});const e=h("details",{class:"fold snd",open:openN,ontoggle:()=>{openN=e.open;if(openN&&!box.firstChild)draw()}},h("summary",{},`原文がまだこの端末にない論文（${w.length}本）`),inp,box);if(openN)draw();return e}
async function imports(){const me=gen,log=h("div",{"aria-live":"polite"}),inp=h("input",{type:"file",accept:"application/pdf,.pdf",multiple:true,hidden:true}),info=h("p",{class:"sub"},"");
  const take=async fs=>{fs=[...fs];if(!fs.length)return;if(busy)return toast("取り込み中です。終わるまでお待ちください");busy=true;log.replaceChildren();if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
    try{for(const[i,f]of fs.entries()){const l=h("p",{class:"log"},`${i+1}/${fs.length}　${f.name}：読み取り中`);log.prepend(l);try{l.textContent=`${f.name}：${await importFile(f)}`}catch(e){l.className="log err";l.textContent=`${f.name}：${e.name==="QuotaExceededError"?"端末の空きが足りません":e.message||e}`}}
    await refresh()}finally{busy=false;inp.value=""}stat()};
  inp.addEventListener("change",()=>take(inp.files));
  const drop=h("div",{class:"drop",ondragover:e=>{e.preventDefault();drop.classList.add("on")},ondragleave:()=>drop.classList.remove("on"),ondrop:e=>{e.preventDefault();drop.classList.remove("on");take(e.dataTransfer.files)}},h("p",{},"PDFを選ぶと、この端末に保存し、本文を検索できるようにします。まとめて選べます。"),h("button",{class:"btn",onclick:()=>inp.click()},"PDFを選ぶ"),inp);
  const snd=h("div"),need=h("div"),stat=async()=>{if(broken){snd.replaceChildren();need.replaceChildren();info.textContent="保存済みの原文の本数は、いま確かめられません。";return}const w=docs.filter(d=>d.p&&!have.has(d.sha));need.replaceChildren(...(w.length?[needList(w),w.some(d=>d.p.pdf)&&h("button",{class:"btn ghost",style:"margin-top:12px",onclick:async e=>{e.target.disabled=true;e.target.textContent="保存中";for(const d of w)if(d.p.pdf)try{await fetchPdf(d)}catch(x){toast(x.message)}await refresh();if(me===gen)stat()}},"公開されている原文をまとめて保存")].filter(Boolean):[]));
    snd.replaceChildren(sendMany());try{const e=await navigator.storage.estimate();info.textContent=`保存済みの原文は${have.size}本、使用量は約${Math.max(1,Math.round(e.usage/1048576))}MBです。`}catch{info.textContent=`保存済みの原文は${have.size}本です。`}};
  show(h("h1",{},"取り込み"),brokenCard(),drop,log,h("p",{class:"sub"},"PDFはこの端末の中だけに保存され、外部へ送られません。このリンクを知っている他の人にも見えません。"),info,snd,need);stat()}

// 進み具合：領域ごとの読んだ本数と、問題の正答率。手薄な領域から並べる
function progress(){const D=docs.filter(d=>d.p),m=reads(),R=D.filter(isRead),q=Q.all(),B=bank().map(x=>({...x,r:Q.read(q[x.k])})),wk=new Date();wk.setHours(0,0,0,0);wk.setDate(wk.getDate()-6);
  const week=R.filter(d=>new Date(m[d.id])>=wk).length,X=AREAS.map(a=>{const L=D.filter(d=>d.areas.includes(a)),r=L.filter(isRead).length,Z=B.filter(x=>x.r&&x.d.areas.includes(a)),n=Z.reduce((s,x)=>s+x.r.n,0),ok=Z.reduce((s,x)=>s+x.r.r,0);return{a,all:L.length,r,p:L.length?r/L.length:0,n,ok,c:n?Math.round(ok/n*100):0,miss:Z.some(x=>x.r.d||!x.r.ok),left:B.some(x=>!x.r&&x.d.areas.includes(a))}}).filter(x=>x.all).sort((x,y)=>x.p-y.p||y.all-x.all);
  const solve=x=>{st.qa=x.a;st.qs=x.miss?"miss":x.left?"new":"";saveUi();scroll["#/quiz"]=0;location.hash="#/quiz"},unread=x=>{st.area=x.a;st.type="";st.read="未読";saveUi();lim=PAGE;jump=true;location.hash="#/"};
  const weak=X.filter(x=>x.n>=5&&x.c<100).sort((x,y)=>x.c-y.c)[0],bar=(v,c)=>h("span",{class:"bt"},h("i",{class:"a",style:`width:${v}%${c?";"+c:""}`}));
  show(h("a",{class:"link",href:"#/"},"戻る"),h("h1",{class:"paw"},"進み具合"),h("section",{class:"sum"},h("p",{class:"big"},h("b",{"data-count":"read","data-from":"0"},R.length),` / ${D.length}本を読みました`),bar(R.length/D.length*100),h("p",{class:"sub"},`この7日間で${week}本。問題は${B.length}問のうち${B.filter(x=>x.r).length}問を解きました。`)),
    weak?h("div",{class:"ask top"},h("span",{class:"tea"},art(K.sensei("ask"))),h("div",{class:"bub"},`正答率がいちばん低いのは、${weak.a}（${weak.c}%）です。`,h("button",{class:"link sm",onclick:()=>solve(weak)},"この領域の問題へ"))):"",
    h("h2",{class:"part"},"領域ごと"),h("p",{class:"sub"},"読んだ割合が低い順です。2つの領域に入る論文は、両方で数えます。"),
    h("ul",{class:"list pgs"},X.map(x=>h("li",{},h("div",{class:"bk"},x.a,h("small",{},`${x.r} / ${x.all}本`)),bar(x.p*100,ac(x.a)),h("p",{class:"sub"},!x.n?"問題はまだ解いていません":x.n<5?`問題の正解 ${x.ok} / ${x.n}回（まだ少ないので、率は出しません）`:`問題の正答率 ${x.c}%（${x.ok} / ${x.n}回）`),h("div",{class:"two"},x.r<x.all?h("button",{class:"link sm","aria-label":`${x.a}の未読を見る`,onclick:()=>unread(x)},"未読を見る"):h("span",{class:"done"},"すべて読みました"),h("button",{class:"link sm","aria-label":`${x.a}の問題を解く`,onclick:()=>solve(x)},x.miss?"間違えた問題を解く":"問題を解く"))))));UI.count($)}

// 控え：自動の連動を使っていない端末で、しばらく保存していなければホームで知らせる
const BK="ronbun-bak",DAY=864e5,bak=()=>{try{return JSON.parse(localStorage.getItem(BK))||{}}catch{return{}}},setBak=o=>{try{localStorage.setItem(BK,JSON.stringify({...bak(),...o}))}catch{}};
const pack=ink=>JSON.stringify({app:RD,marks:reads(),ink,quiz:Q.all()});
// 保存できたら true、やめたら false
async function saveBak(ink){const f=new File([pack(ink)],`論文ファイルの印-${new Date().toLocaleDateString("sv")}.json`,{type:"application/json"});
  if(navigator.maxTouchPoints>1&&canSend([f]))try{await navigator.share({files:[f]});setBak({at:new Date().toISOString(),hide:""});return true}catch(e){if(e.name==="AbortError")return false}
  saveAs(f);setBak({at:new Date().toISOString(),hide:""});return true}
// まだ控えていない記録の時刻。古い順
function unsaved(ink){const at=bak().at||"",T=[...Object.values(reads()).map(v=>v.replace(/^-/,"")),...Object.values(Q.all()).map(v=>v.split("|")[0]),...Object.values(ink).flatMap(o=>Object.values(o).map(x=>typeof x.t==="number"?new Date(x.t).toISOString():x.t||""))];return T.filter(t=>t&&t>at).sort()}
// 連動が止まったら、ホームで知らせる。その間の記録はこの端末だけにあるので、控えも勧める
function syncCard(){const box=h("div",{});if(!Y.stalled())return box;const s=Y.status(),b=h("button",{class:"btn ghost",onclick:async()=>{b.disabled=true;try{if(await saveBak(await I.all()))toast("控えを保存しました")}catch{toast("控えを保存できませんでした")}b.disabled=false}},"控えを保存する");
  box.append(h("section",{class:"fx","aria-labelledby":"sych"},h("h2",{id:"sych"},"端末の連動が止まっています"),h("p",{},s.err.replace(/。$/,"")+"。",s.at?`最後にそろえたのは${jd(s.at)}です。`:"","それより後の記録は、この端末だけにあります。"),h("a",{class:"btn",href:"#/marks"},"連動の画面を開く"),b));return box}
function bakCard(){const box=h("div",{});if(Y.linked())return box;const me=gen;I.all().catch(()=>({})).then(ink=>{if(me!==gen||!box.isConnected)return;const o=bak(),now=Date.now(),L=unsaved(ink);
    if(!L.length||o.hide&&new Date(o.hide)>now||(o.at?now-new Date(o.at)<14*DAY:now-new Date(L[0])<7*DAY))return;
    const go=h("button",{class:"btn",onclick:async()=>{go.disabled=true;try{if(await saveBak(ink)){box.replaceChildren();toast("控えを保存しました")}}catch(e){toast("控えを保存できませんでした")}go.disabled=false}},"控えを保存する");
    box.append(h("section",{class:"fx bk2","aria-labelledby":"bkh"},h("h2",{id:"bkh"},"記録の控えを取りませんか"),h("p",{},`${o.at?`前の控え（${jd(o.at)}）から、`:""}読んだ印・問題・マーカーの記録が${L.length}件増えました。この端末だけにあるので、アプリを消すと一緒に消えます。`),go,
      h("p",{class:"sub"},navigator.maxTouchPoints>1?"「ファイルに保存」でiCloud Driveを選ぶと、端末が変わっても戻せます。":"ダウンロードに保存します。戻すときは「端末の連動」で選びます。"),
      h("div",{class:"two"},h("button",{class:"link sm",onclick:()=>{setBak({hide:new Date(now+7*DAY).toISOString()});box.replaceChildren()}},"1週間後に知らせる"),h("a",{class:"link sm",href:"#/marks"},"自動の連動を使う"))))});return box}
async function marks(){const me=gen;let ink={};const reload=async()=>{ink=await I.all().catch(()=>({}))};await reload();if(me!==gen)return;
  const msg=h("p",{role:"status"}),data=()=>pack(ink),last=h("p",{class:"sub"}),lastT=()=>{const a=bak().at;last.textContent=a?`最後に控えを保存した日：${jd(a)}`:"控えは、まだ保存していません。"};lastT();
  const say=(t,ng)=>{msg.className=ng?"err":"done";msg.textContent=t};
  const load=async t=>{try{const[a,b]=mergeReads(t),[m,x]=await I.merge(JSON.parse(t.trim()).ink),z=Q.merge(JSON.parse(t.trim()).quiz);badge();await reload();Y.touch();cnt.textContent=count();box.hidden=true;ta.value="";say(a||b||m||x||z?`読み込みました。${[a&&`${a}本が「読んだ」`,b&&`${b}本が「未読」`].filter(Boolean).join("、")}${a||b?"に変わりました。":""}${m?`マーカーが${m}か所増えました。`:""}${x?`マーカーを${x}か所消しました。`:""}${z?`問題の結果が${z}問ぶん新しくなりました。`:""}`:"読み込みました。この端末の記録は、すでに同じか新しいので変わりません。")}catch(e){say(e.name==="QuotaExceededError"?"端末に保存できませんでした。":e.message,1)}};
  const count=()=>{const[n,p]=I.count(ink);return`この端末で「読んだ」は${docs.filter(isRead).length}本、マーカーは${p}本の論文に${n}か所、解いた問題は${Object.keys(Q.all()).length}問です。`},cnt=h("p",{class:"sub"},count());
  const ta=h("textarea",{rows:4,"aria-label":"コピーした印を貼り付ける",placeholder:"ここに貼り付ける",autocapitalize:"off",spellcheck:"false"}),box=h("div",{hidden:true},ta,h("button",{class:"btn",onclick:()=>load(ta.value)},"読み込む"));
  const inp=h("input",{type:"file",accept:".json,application/json",hidden:true,onchange:async()=>{const f=inp.files[0];inp.value="";if(f)load(f.size>5e7?"":await f.text())}});
  const copy=async()=>{try{await navigator.clipboard.writeText(data());say("コピーしました。もう一方の端末でこの画面を開き、「貼り付けて読み込む」を押してください。")}catch{say("コピーできませんでした。「控えをファイルに保存する」を使ってください。",1)}};
  const save=async()=>{if(await saveBak(ink)){lastT();say("保存しました。戻すときや、もう一方の端末へ移すときは、この画面の「ファイルを選んで読み込む」でこのファイルを選んでください。")}};
  const paste=async()=>{let t="";try{t=await navigator.clipboard.readText()}catch{}if(t.includes(RD))return load(t);box.hidden=false;say("下の欄に貼り付けて、「読み込む」を押してください。");ta.focus()};
  // 自動の連動
  const auto=h("section",{"aria-label":"自動で連動"}),draw=()=>{const s=Y.status();if(!Y.linked()){
      const k=h("input",{type:"password",class:"key","aria-label":"GitHubの鍵",placeholder:"github_pat_…",autocomplete:"off",autocapitalize:"off",spellcheck:"false"}),er=h("p",{role:"alert",class:"err"}),b=h("button",{class:"btn",onclick:async()=>{b.disabled=true;b.textContent="つないでいます";er.textContent="";try{await Y.connect(k.value);if(me!==gen)return;draw();await reload();cnt.textContent=count();toast("つながりました")}catch(e){er.textContent=e.message;b.disabled=false;b.textContent="つなぐ"}}},"つなぐ");
      auto.replaceChildren(h("h2",{class:"part"},"自動で連動"),h("p",{},"読んだ印、マーカー、問題の結果が、端末の間で自動でそろいます。アプリの持ち主だけが使えます。原文のPDFは送りません。"),h("p",{},"持ち主の鍵を、端末ごとに最初の1回だけ貼り付けてください。"),k,b,er,
        h("details",{class:"sub"},h("summary",{},"鍵の作り方"),h("ol",{},h("li",{},h("a",{href:Y.NEWKEY,target:"_blank",rel:"noopener noreferrer"},"GitHubの鍵を作る画面"),"を開き、アプリの持ち主のアカウントでサインインする。名前、期限、権限は入力済み。"),h("li",{},"「Confirm access」と出たら「Verify via email」を押し、届いたメールの確認コードを入れる。"),h("li",{},"Repository accessで「Only select repositories」を選ぶ。"),h("li",{},`「Select repositories」を押し、${Y.REPO} だけを選ぶ。`),h("li",{},"Permissionsに「Contents」があり、「Read and write」になっているのを見る。"),h("li",{},"一番下の「Generate token」を押す。確認が出たら、もう一度押す。"),h("li",{},"「github_pat_」で始まる鍵をコピーし、上の欄に貼り付けて「つなぐ」を押す。鍵は一度しか表示されない。人に見せない。"))));return}
    auto.replaceChildren(h("h2",{class:"part"},"自動で連動"),h("p",{class:s.err?"err":"done",role:"status"},s.err||(s.at?`連動しています（最後にそろえた時刻：${new Date(s.at).toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"numeric",minute:"2-digit"})}）`:"そろえています")),
      h("p",{class:"sub"},"アプリを開いたとき、印やマーカーを付けたとき、問題を解いたとき、開いている間は1分ごとにそろえます。"),h("button",{class:"btn ghost",disabled:s.busy,onclick:()=>Y.sync()},s.busy?"そろえています":"今すぐそろえる"),h("button",{class:"link",onclick:async()=>{if(await UI.ask({title:"この端末の連動をやめますか",text:"記録は、この端末に残ります。",yes:"連動をやめる",danger:true})){Y.disconnect();draw()}}},"この端末の連動をやめる"))};
  draw();onSync=async()=>{if(!Y.linked())return;draw();if(!Y.status().busy){await reload();if(me===gen)cnt.textContent=count()}};
  show(h("a",{class:"link",href:"#/"},"戻る"),h("h1",{},"端末の連動"),cnt,auto,h("h2",{class:"part"},"手動で移す・控えを取る"),h("p",{class:"sub"},"自動の連動を使っていれば、必要ありません。"),msg,
    h("h3",{},"1. 印を付けた端末で"),h("button",{class:"btn",onclick:copy},"印をコピーする"),h("button",{class:"btn ghost",onclick:save},"控えをファイルに保存する"),last,
    h("h3",{},"2. もう一方の端末で"),h("button",{class:"btn",onclick:paste},"貼り付けて読み込む"),box,h("button",{class:"btn ghost",onclick:()=>inp.click()},"ファイルを選んで読み込む"),inp,
    h("p",{class:"sub"},"同じApple IDのiPhoneとMacが近くにあれば、片方でコピーして、もう片方で貼り付けられます。貼り付けられないときは、ファイルをiCloud Driveに保存して使います。"),
    h("p",{class:"sub"},"読み込んでも、その端末で付けた印やマーカーは残り、両方を合わせます。読んだ印が違うときは、後から押したほうに合わせます。片方で消したマーカーは、もう片方でも消えます。両方をそろえるには、逆向きにも同じことをします。"))}

// 今週のJournal：毎週3本のおすすめ（tools/journal.py）。抄録から書いた紹介だけ。アプリに入った論文は解説へつなぐ
const JN="journal/weeks.json";
// 圏外では前に読んだ分を出す（sw.jsが控えを持つ）。画面を開くたびに新しい週を確かめる
async function journal(){const g=gen;show(h("p",{class:"empty",role:"status"},"今週の3本を並べています"));let W=[],er=false;
  try{const r=await fetch(JN,{cache:"no-cache"});if(!r.ok)throw 0;W=await r.json()}catch{er=true}
  if(g!==gen)return;const D=s=>{const[y,m,d]=s.split("-");return`${y}年${+m}月${+d}日`},H=h("h1",{class:"paw sign"},"今週のJournal");
  const body=(x,i,T)=>{const d=x.doi&&docs.find(e=>(e.doi||"").toLowerCase()===x.doi.toLowerCase()),L=(c,n,t)=>h("div",{class:"jp "+c},h("h3",{},n),h("p",{},t));return[h("div",{class:"jh"},h("b",{class:"no","aria-label":`${i+1}番`},String(i+1)),h("div",{},h(T,{class:"jt"},x.ja),h("span",{class:"en",lang:"en"},x.title),h("div",{class:"meta"},`${x.journal}・${D(x.date)}・${x.type}`),tags({p:1,areas:x.areas}))),
    L("ga","分かったこと",x.gist),L("wa","おすすめの理由",x.why),L("na","気をつける点",x.weak),d?h("a",{class:"btn",href:"#/p/"+d.id},"解説を読む"):[h("a",{class:"btn ghost",href:x.url,target:"_blank",rel:"noopener noreferrer"},x.free?"原文を開く（無料）":"原文のページを開く"),h("p",{class:"sub"},x.auto?"PDF：Claudeが取り込めます":"PDF：ご自身でのダウンロードが必要です")]]};
  if(!W.length)return show(H,h("p",{class:"empty"},er?"読み込めませんでした。電波のあるところで、もう一度開いてください。":"おすすめは、まだありません。"));
  try{localStorage.setItem(JS,W[0].date)}catch{}newsDot(false);
  const X=W[0].items,S=K.SHOP(X.length),bub=h("div",{class:"bub",role:"status"},S[0]);let k=0;
  const cards=X.map((x,i)=>h("article",{class:"jc",style:ac(x.areas[0]),tabindex:"-1"},h("div",{class:"js"},h("span",{class:"jb"},art(K.mochi(["happy","search","evening"][i%3],"day"))),h("p",{class:"bub"},x.say)),h("div",{class:"jk"},body(x,i,"h2"))));
  const go=i=>{const e=cards[i];e.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"});e.focus({preventScroll:true})};
  show(h("section",{class:"stand","aria-labelledby":"jn"},h("div",{class:"awn","aria-hidden":"true"}),(H.id="jn",H),h("p",{class:"jd"},`${D(W[0].date)}に入荷`),
      h("div",{class:"shop"},h("button",{class:"bear","aria-label":"店番のもちグマに話しかける",onclick:()=>{bub.textContent=S[++k%S.length]}},art(K.mochi("news"))),h("div",{class:"sr"},bub,h("div",{class:"cvs"},X.map((x,i)=>h("button",{class:"cv",style:ac(x.areas[0]),"aria-label":`${i+1}番の紹介へ：${x.ja}`,onclick:()=>go(i)},h("b",{},String(i+1)),h("span",{},x.areas[0])))))),h("div",{class:"ctr","aria-hidden":"true"})),
    cards,h("div",{class:"js end"},h("span",{class:"jb"},art(K.mochi("day","day"))),h("p",{class:"bub"},K.SHOPEND)),
    W.length>1&&[h("h2",{},"前の週"),W.slice(1).map(w=>h("details",{class:"how"},h("summary",{},`${D(w.date)}の${w.items.length}本`),h("div",{},w.items.map((x,i)=>h("article",{class:"old",style:ac(x.areas[0])},body(x,i,"h3"))))))],
    h("p",{class:"sub"},"紹介は、AIが抄録だけを読んで書いています。診療に使う前に原文を確認してください。"))}

function about(){const P=t=>h("p",{},t),U=(...t)=>h("ul",{},t.map(x=>h("li",{},x))),F=(t,...k)=>h("details",{class:"how"},h("summary",{},t),h("div",{},k)),A=(t,u,x)=>h("a",{class:"ex",href:u},h("b",{},t),h("small",{},x));
  show(h("h1",{class:"paw"},"使い方"),h("h2",{},"よく使う操作"),h("div",{class:"quick"},
    A("論文を探す","#/search","日本語でも英語でも。打ち間違えても、近い言葉を出します"),A("論文を読む","#/","解説の上の目次を押すと、結果や問題へ飛びます。右上の丸で「読んだ」に"),A("今週のJournal","#/journal","新しい論文から、毎週3本のおすすめ"),A("問題を解く","#/quiz","間違えた問題は、翌日にまた出ます"),A("進み具合を見る","#/progress","領域ごとの読んだ本数と、正答率"),A("原文を取り込む","#/import","手元のPDFを、この端末に保存します"),A("端末をそろえる","#/marks","読んだ印、マーカー、問題の結果を、スマホとPCで合わせます")),
  h("h2",{},"くわしい使い方"),h("div",{class:"body"},
  F("はじめに：ホーム画面に置く",P("iPhoneではSafariで開き、共有ボタンから「ホーム画面に追加」を選びます。原文の取り込みは、追加したアイコンから開いて行ってください。Safariで取り込んだ原文は、ホーム画面のアプリには引き継がれません。")),
  F("本日の論文",U("未読から毎日1本を選びます。読んだ印を付けると、次の論文に進みます。","「別の論文にする」を押すと、ほかの1本に替わります。","「選ぶ領域を決める」で、選びたい領域を決められます。いくつでも選べます。この設定は端末ごとです。")),
  F("探す",U("言葉を空白で区切ると、すべてを含む論文に絞れます。ないときは、一部の言葉に合う論文を近い順に出します。","打ち間違いや読みがなで入れたときは、「もしかして」に近い言葉が出ます。","種類、年、領域で絞れます。原文を取り込んだ論文は、本文も探します。")),
  F("解説を読む",U("上の目次で、結果、活かし方、注意点、問題へ飛べます。","「原文 p.3」のような印を押すと、原文のそのページが開きます。","論文の右にある丸を押すと「読んだ」になり、もう一度押すと「未読」に戻ります。","「関連する論文」の「並べて比べる」で、2本の対象、結果、注意点を並べて見られます。","原文のPDFは、解説の上のボタンからその場で取り込めます。","一番下に、次に読む論文が1本出ます。","解説を直したときは、日付と内容を解説の上に載せます。読んだあとに直したものは、ホームでも知らせます。")),
  F("問題を解く",P("解説の一番下か、下の「問題」から解けます。領域や「間違えた」問題だけに絞れます。間違えた問題は翌日に出ます。正解すると1週間後、1か月後と間があき、3回続けて正解すると復習は終わります。同じ日に解き直した正解は数えません。")),
  F("共有・書き出し",P("解説の上にある「共有・書き出し」から選びます。ファイルはこの端末の中で作り、送る前に中身を見られます。"),U("リンクを送る",`横向きの1枚：図と要点をまとめたPDF。いまは${docs.filter(d=>d.p&&d.p.sheet).length}本にあり、順に増やしています`,"A4の1枚まとめ：縦のPDF","スライド：PowerPoint形式","原文のPDFを自分の別の端末へ送る：取り込んだ論文だけ")),
  F("原文にマーカーを引く",P("原文を開き、Apple Pencilでなぞるとマーカーになります。指はスクロールに使えます。iPhoneやPCでは、上の「マーカー」を押してから指やマウスでなぞります。文字に沿った線は、まっすぐにそろいます。「消す」を選んで線に触れると、その線が消えます。"),P("「端末の連動」を使うと、別の端末でも見られます。その端末にも、同じ論文の原文を取り込んでおいてください。")),
  F("英単語の訳を見る",P("原文の英単語を押すと、下に訳が出ます。電波がなくても使えます。辞書の訳なので、文に合わせた訳ではありません。「マーカー」を押している間は出ません。画像だけのPDFでは使えません。")),
  F("記録の控えを取る",P("読んだ印、マーカー、問題の結果は、この端末の中にあります。自動の連動を使っていない端末では、ときどきホームで控えの保存をすすめます。「端末の連動」からはいつでも保存でき、同じ画面の「ファイルを選んで読み込む」で戻せます。原文のPDFは控えに入りません。")),
  F("論文を増やす",P("PDFをClaudeとのトークに送ると、解説と分類が付いてこのアプリに届きます。保存名は、元のファイル名に関係なく論文のタイトルになります。急ぐときは「取り込み」で先に保存すれば、解説がなくても本文を検索できます。後から解説が届くと、自動で結び付きます。")),
  F("原文のPDFを別の端末へ移す",P("1本なら解説の「共有・書き出し」、まとめてなら「取り込み」の「保存したPDFを別の端末へ送る」を使います。iPhoneやiPadではAirDropや「ファイルに保存」を選べます。受け取った端末では「取り込み」でPDFを選びます。"+OWN)),
  F("原文の扱い",U("自由に再配布できる論文は、原文をこのアプリで公開しています。","それ以外の論文は、解説だけを公開しています。原文は、持っている人が自分の端末に取り込んだときだけ読めます。")),
  F("オフラインで使う",P("一度開けば、一覧、解説、検索は電波がなくても使えます。原文は、この端末に保存したものを読めます。端末やアプリを消すと保存した原文も消えるため、元のPDFは別の場所にも残してください。"))),
  h("p",{class:"sub",style:"margin-top:20px"},"PDFの表示にはMozillaのPDF.js（Apache License 2.0）、英単語の訳にはEJDict-hand（パブリックドメイン）と自作の医学用語集を使っています。"))}
boot().catch(e=>show(h("p",{class:"empty err"},"読み込めませんでした。電波のある場所で開き直してください。"),h("p",{class:"sub"},String(e.message||e))));
