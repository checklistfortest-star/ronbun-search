import{clean}from"./search.js";
let lib;const U=p=>new URL(p,import.meta.url).href;
const load=()=>lib||(lib=import("./vendor/pdf.min.mjs").then(m=>{m.GlobalWorkerOptions.workerSrc=U("vendor/pdf.worker.min.mjs");return m}).catch(e=>{lib=null;throw e}));
export async function openPdf(buf){const m=await load();return m.getDocument({data:new Uint8Array(buf.slice(0)),cMapUrl:U("vendor/cmaps/"),cMapPacked:true,standardFontDataUrl:U("vendor/standard_fonts/"),wasmUrl:U("vendor/wasm/"),isEvalSupported:false}).promise}
export async function readPages(buf){const d=await openPdf(buf);try{const o=[];for(let i=1;i<=d.numPages;i++){const p=await d.getPage(i),c=await p.getTextContent();
  o.push(clean(c.items.map(x=>(x.str||"")+(x.hasEOL?"\n":"")).join("")));p.cleanup()}return o}finally{d.destroy()}}
// 見えている付近のページだけを描く（iPhoneのメモリ節約のため、離れたページは消す）
export async function viewer(root,buf,start,onPage){const d=await openPdf(buf),W=[];let zoom=1,dead=false;
  const first=(await d.getPage(1)).getViewport({scale:1}),base=()=>Math.min(root.clientWidth,1000);
  for(let i=1;i<=d.numPages;i++){const e=document.createElement("div");e.className="page";e.dataset.n=i;e.setAttribute("aria-label",`${i}ページ`);root.append(e);W.push({e,n:i,r:first.height/first.width,task:null,done:0})}
  const size=()=>W.forEach(w=>{const x=base()*zoom;w.e.style.width=x+"px";w.e.style.height=x*w.r+"px"});size();
  const drop=w=>{if(w.task){w.task.cancel();w.task=null}const c=w.e.querySelector("canvas");if(c){c.width=c.height=0;c.remove()}w.done=0};
  const draw=async w=>{if(w.done===zoom||dead)return;drop(w);w.done=zoom;const z=zoom;try{const p=await d.getPage(w.n);if(dead||w.done!==z)return;const v=p.getViewport({scale:1});w.r=v.height/v.width;const x=base()*z;w.e.style.height=x*w.r+"px";
    const k=Math.min(devicePixelRatio||1,Math.sqrt(12e6/(x*x*w.r))),c=document.createElement("canvas"),vp=p.getViewport({scale:x*k/v.width});c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);w.e.replaceChildren(c);
    w.task=p.render({canvas:c,viewport:vp});await w.task.promise;w.task=null}catch(e){if(e&&e.name!=="RenderingCancelledException"){w.done=0;w.e.textContent="このページを表示できませんでした"}}};
  const io=new IntersectionObserver(es=>es.forEach(x=>{const w=W[x.target.dataset.n-1];x.isIntersecting?draw(w):drop(w)}),{rootMargin:"900px 0px"});W.forEach(w=>io.observe(w.e));
  const top=()=>document.querySelector(".pbar").offsetHeight;let cur=start;
  const go=n=>{cur=Math.max(1,Math.min(W.length,n));scrollTo(0,W[cur-1].e.getBoundingClientRect().top+scrollY-top()-4);onPage(cur,W.length)};
  const sc=()=>{const y=top()+innerHeight*.35;let n=1;for(const w of W){if(w.e.getBoundingClientRect().top<=y)n=w.n;else break}if(n!==cur){cur=n;onPage(n,W.length)}};
  const rs=()=>{const n=cur;size();W.forEach(w=>{if(w.done){w.done=0;draw(w)}});go(n)};let lastW=innerWidth;const rz=()=>{if(innerWidth!==lastW){lastW=innerWidth;rs()}};
  addEventListener("scroll",sc,{passive:true});addEventListener("resize",rz);go(start);
  return{go,page:()=>cur,zoom(f){const z=Math.max(1,Math.min(4,zoom*f));if(z!==zoom){zoom=z;rs()}},close(){dead=true;io.disconnect();removeEventListener("scroll",sc);removeEventListener("resize",rz);W.forEach(drop);d.destroy()}}}
