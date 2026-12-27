import{clean}from"./search.js";
let lib;const U=p=>new URL(p,import.meta.url).href;
const load=()=>lib||(lib=import("./vendor/pdf.min.mjs").then(m=>{m.GlobalWorkerOptions.workerSrc=U("vendor/pdf.worker.min.mjs");return m}).catch(e=>{lib=null;throw e}));
// 数万個の小さな画像でできた図は、画像（ImageBitmap）として抱えると描画が落ちて真っ黒になる。生のデータのまま描かせる
export async function openPdf(buf){const m=await load();return m.getDocument({data:new Uint8Array(buf.slice(0)),cMapUrl:U("vendor/cmaps/"),cMapPacked:true,standardFontDataUrl:U("vendor/standard_fonts/"),wasmUrl:U("vendor/wasm/"),isEvalSupported:false,isOffscreenCanvasSupported:false,isImageDecoderSupported:false}).promise}
// 論文のタイトル：PDFの登録情報を優先し、なければ1ページ目で最も大きい文字の行を使う
const plain=s=>clean(s||"").replace(/\s*[*†‡§]+$/,"");
const okTitle=s=>s.length>=8&&s.length<=300&&/[a-zぁ-んァ-ヶ一-鿿]{2}/i.test(s)&&!/\.(pdf|docx?|indd|tex|qxd)$|^(untitled|microsoft|doi:|pii|10\.\d{4}|title$)|^\S*\d\S*$/i.test(s);
function bigText(items){const L=[];for(const x of items){if(!(x.str||"").trim())continue;const z=Math.round(Math.hypot(x.transform[2],x.transform[3])*2)/2,y=x.transform[5],l=L[L.length-1];
    if(l&&l.z===z&&Math.abs(l.y-y)<=z*1.7){l.s+=(Math.abs(l.y-y)<2&&(x.transform[4]-l.x)<z*.15?"":" ")+x.str;l.y=y;l.x=x.transform[4]+x.width}else L.push({z,y,x:x.transform[4]+x.width,s:x.str})}
  return L.map(l=>({z:l.z,s:plain(l.s)})).filter(l=>okTitle(l.s)&&!/^(review|article|articles|original|research|open access|the lancet|jama|critical care|new england)\b.{0,25}$/i.test(l.s)).sort((a,b)=>b.z-a.z)[0]?.s||""}
export async function readPages(buf){const d=await openPdf(buf);try{const o=[];const meta=await d.getMetadata().catch(()=>null);let t=plain(meta&&meta.info&&meta.info.Title);if(!okTitle(t))t="";for(let i=1;i<=d.numPages;i++){const p=await d.getPage(i),c=await p.getTextContent();
  if(i===1&&!t)t=bigText(c.items);
  o.push(clean(c.items.map(x=>(x.str||"")+(x.hasEOL?"\n":"")).join("")));p.cleanup()}return{pages:o,title:t}}finally{d.destroy()}}
// 見えている付近のページだけを描く（iPhoneのメモリ節約のため、離れたページは消す）
export async function viewer(root,buf,start,onPage,onDraw=()=>{}){const d=await openPdf(buf),W=[];let zoom=1,dead=false,cur=start;
  const first=(await d.getPage(1)).getViewport({scale:1}),base=()=>Math.min(root.clientWidth,1000);
  for(let i=1;i<=d.numPages;i++){const e=document.createElement("div");e.className="page";e.dataset.n=i;e.setAttribute("aria-label",`${i}ページ`);root.append(e);W.push({e,n:i,r:first.height/first.width,task:null,done:0})}
  const size=()=>W.forEach(w=>{const x=base()*zoom;w.e.style.width=x+"px";w.e.style.height=x*w.r+"px"});size();
  const drop=w=>{if(w.task){w.task.cancel();w.task=null}const c=w.e.querySelector("canvas");if(c)c.width=c.height=0;w.e.replaceChildren();w.done=0};
  const draw=async w=>{if(w.done===zoom||dead)return;drop(w);w.done=zoom;w.e.textContent="表示しています";const z=zoom;try{const p=await d.getPage(w.n);if(dead||w.done!==z)return;const v=p.getViewport({scale:1});w.r=v.height/v.width;const x=base()*z;w.e.style.height=x*w.r+"px";
    const k=Math.min(devicePixelRatio||1,Math.sqrt(12e6/(x*x*w.r))),c=document.createElement("canvas"),vp=p.getViewport({scale:x*k/v.width});c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);
    w.task=p.render({canvas:c,viewport:vp});await w.task.promise;w.task=null;if(!dead&&w.done===z){w.e.replaceChildren(c);onDraw(w.e)}}catch(e){if(e&&e.name!=="RenderingCancelledException"){w.done=0;w.e.textContent="このページを表示できませんでした"}}};
  const io=new IntersectionObserver(es=>es.sort((a,b)=>Math.abs(a.target.dataset.n-cur)-Math.abs(b.target.dataset.n-cur)).forEach(x=>{const w=W[x.target.dataset.n-1];x.isIntersecting?draw(w):drop(w)}),{rootMargin:"900px 0px"});W.forEach(w=>io.observe(w.e));
  const top=()=>document.querySelector(".pbar").offsetHeight;
  const go=n=>{cur=Math.max(1,Math.min(W.length,n));scrollTo(0,W[cur-1].e.getBoundingClientRect().top+scrollY-top()-4);onPage(cur,W.length)};
  const sc=()=>{const y=top()+innerHeight*.35;let n=1;for(const w of W){if(w.e.getBoundingClientRect().top<=y)n=w.n;else break}if(n!==cur){cur=n;onPage(n,W.length)}};
  const rs=()=>{const n=cur;size();W.forEach(w=>{if(w.done){w.done=0;draw(w)}});go(n)};let lastW=innerWidth;const rz=()=>{if(innerWidth!==lastW){lastW=innerWidth;rs()}};
  addEventListener("scroll",sc,{passive:true});addEventListener("resize",rz);go(start);
  // 押した場所の英単語。ページの語を順に並べ、それぞれの位置（ページ幅と高さに対する割合）を持つ
  const words=w=>w.words||(w.words=(async()=>{const m=await load(),p=await d.getPage(w.n),v=p.getViewport({scale:1}),c=await p.getTextContent(),cx=document.createElement("canvas").getContext("2d");let s="",at=[],pr=null;
    for(const it of c.items){const t=it.str||"";if(t){const f=m.Util.transform(v.transform,it.transform),z=Math.hypot(f[2],f[3])||1;if(Math.abs(f[1])<z*.1&&it.width>0){
        if(pr&&!/\s$/.test(s)&&(Math.abs(pr.y-f[5])>z*.5||f[4]-pr.x>z*.12||f[4]<pr.x-z))s+=Math.abs(pr.y-f[5])>z*.5?"\n":" ",at.push(null);
        cx.font=`100px ${c.styles[it.fontName]?.fontFamily||"serif"}`;const W=cx.measureText(t).width||1;let a=0,k="";for(const ch of t){k+=ch;const b=cx.measureText(k).width/W,q={x0:f[4]+a*it.width,x1:f[4]+b*it.width,y0:f[5]-z*.85,y1:f[5]+z*.25};a=b;for(const u of ch.normalize("NFKC")){s+=u;for(let g=0;g<u.length;g++)at.push(q)}}
        pr={x:f[4]+it.width,y:f[5]}}}if(it.hasEOL&&!s.endsWith("\n")){s+="\n";at.push(null)}}
    const o=[];let end=0;for(const r of s.matchAll(/[A-Za-zÀ-ɏ]+(?:(?:[-‐‑­]\n?|['’])[A-Za-zÀ-ɏ0-9]+)*/g)){const br=/[-‐‑­]\n/.test(r[0]),L=[];for(let i=r.index;i<r.index+r[0].length;i++){const q=at[i];if(!q)continue;const l=L[L.length-1];if(l&&Math.abs(l.y0-q.y0)<2&&q.x0>=l.x0-1){l.x1=Math.max(l.x1,q.x1)}else L.push({...q})}
      o.push({w:r[0].replace(/[‐‑­]/g,"-").replace(/\n/g,""),alt:br?r[0].replace(/[-‐‑­]\n/g,""):"",cut:/[^\s]/.test(s.slice(end,r.index)),box:L.map(l=>[l.x0/v.width,l.y0/v.height,(l.x1-l.x0)/v.width,(l.y1-l.y0)/v.height])});end=r.index+r[0].length}return o})().catch(e=>{w.words=null;throw e}));
  const word=async(x,y)=>{const e=document.elementFromPoint(x,y)?.closest?.(".page");if(!e||!e.querySelector("canvas"))return null;const w=W[e.dataset.n-1],r=e.getBoundingClientRect(),O=await words(w);let best=-1,m=1e9;const px=(x-r.left)/r.width,py=(y-r.top)/r.height;
    O.forEach((o,i)=>o.box.forEach(([a,b,c,h])=>{const dx=Math.max(a-px,0,px-a-c)*r.width,dy=Math.max(b-py,0,py-b-h)*r.height,q=Math.hypot(dx,dy);if(q<m){m=q;best=i}}));return{e,all:O,i:m<=10?best:-1}};
  return{word,go,page:()=>cur,zoom(f){const z=Math.max(1,Math.min(4,zoom*f));if(z!==zoom){zoom=z;rs()}},close(){dead=true;io.disconnect();removeEventListener("scroll",sc);removeEventListener("resize",rz);W.forEach(drop);d.destroy()}}}
// 原文の図：端末にあるPDFの1ページから、図の部分だけを描く（図そのものは公開データに含めない）
export async function crop(buf,n,[x0,y0,x1,y1],w){const d=await openPdf(buf);try{const p=await d.getPage(n),v=p.getViewport({scale:1}),bw=(x1-x0)*v.width,bh=(y1-y0)*v.height;
  const s=Math.min(Math.max(w*Math.min(devicePixelRatio||1,3),1100)/bw,Math.sqrt(6e6/(bw*bh))),vp=p.getViewport({scale:s,offsetX:-x0*v.width*s,offsetY:-y0*v.height*s}),c=document.createElement("canvas");
  c.width=Math.round(bw*s);c.height=Math.round(bh*s);await p.render({canvas:c,viewport:vp}).promise;return c}finally{d.destroy()}}
