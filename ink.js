// 原文に引くマーカー。線は端末の中（PDFとは別のIndexedDB）に、原文のsha256ごとに残す。端末間の連動はsync.js。
import{lostDb}from"./store.js";
export const hook={change:null};
// 線1本＝{c:色,w:太さ,p:ページ,d:[x,y,…],t:時刻}。座標はページ幅を2000とした整数。消した線は{x:1,t}として残し、別の端末と合わせても復活させない。
let db;const open=()=>db||(db=new Promise((ok,ng)=>{const r=indexedDB.open("ronbun-ink",1);r.onupgradeneeded=()=>r.result.createObjectStore("ink");r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>{d.close();db=null};d.onclose=()=>{db=null};ok(d)};r.onerror=()=>{db=null;ng(r.error)}}));
const tx=async(...a)=>{try{return await once(...a)}catch(e){if(!lostDb(e))throw e;db=null;await new Promise(r=>setTimeout(r,200));return once(...a)}};
const once=async(mode,f)=>{const d=await open();return new Promise((ok,ng)=>{const t=d.transaction("ink",mode),o=f(t.objectStore("ink"));t.oncomplete=()=>ok(o&&"result"in o?o.result:o);t.onerror=t.onabort=()=>ng(t.error||new Error("保存できませんでした"))})};
const load=k=>tx("readonly",s=>s.get(k)).then(x=>x||{});
// 読んで足して書くまでを1回の処理にまとめ、別のタブの線を上書きしない
const put=(k,add)=>tx("readwrite",s=>{const g=s.get(k);g.onsuccess=()=>s.put(join(g.result||{},add)[0],k)});
function join(a,b){const o={...a};let n=0,del=0;for(const[i,v]of Object.entries(b)){const w=o[i];if(w&&(w.x||!v.x))continue;if(v.x){if(w)del++}else n++;o[i]=v}return[o,n,del]}
export async function all(){let k,v;await tx("readonly",s=>{k=s.getAllKeys();v=s.getAll()});const o={};k.result.forEach((x,i)=>{if(Object.keys(v.result[i]).length)o[x]=v.result[i]});return o}
export const count=o=>{let n=0,p=0;for(const v of Object.values(o)){const m=Object.values(v).filter(x=>!x.x).length;n+=m;if(m)p++}return[n,p]};
export const pagesOf=async k=>[...new Set(Object.values(await load(k)).filter(x=>!x.x).map(x=>x.p))].sort((a,b)=>a-b);
// 解説が届いて原文の識別が変わったとき、線も引き継ぐ
export async function move(a,b){const v=await load(a);if(!Object.keys(v).length)return;await put(b,v);await tx("readwrite",s=>s.delete(a))}
const COL={y:"#ffe04a",r:"#ffa3c4",b:"#8ed2ff"},num=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const good=v=>v&&typeof v==="object"&&num(v.t,0,1e14)&&(v.x===1||(Object.hasOwn(COL,v.c)&&num(v.w,1,400)&&num(v.p,1,5000)&&Array.isArray(v.d)&&v.d.length>=4&&v.d.length<=20000&&v.d.length%2===0&&v.d.every(n=>num(n,-500,20000))));
export async function merge(o){let n=0,del=0;if(!o||typeof o!=="object")return[0,0];for(const[k,v]of Object.entries(o)){if(!/^[0-9a-f]{64}$/.test(k)||!v||typeof v!=="object")continue;const c={};for(const[i,s]of Object.entries(v))if(/^[\w-]{6,40}$/.test(i)&&good(s))c[i]=s.x?{x:1,t:s.t}:{c:s.c,w:s.w,p:s.p,d:s.d,t:s.t};
  const r=join(await load(k),c);if(r[1]||r[2])await put(k,c);n+=r[1];del+=r[2]}return[n,del]}

const NS="http://www.w3.org/2000/svg",el=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e};
const pts=d=>{let s="";for(let i=0;i<d.length;i+=2)s+=d[i]+","+d[i+1]+" ";return s};
// 点の間引き。文字に沿った、ほぼ水平の線はまっすぐにそろえる
export function tidy(d){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,sy=0;for(let i=0;i<d.length;i+=2){x0=Math.min(x0,d[i]);x1=Math.max(x1,d[i]);y0=Math.min(y0,d[i+1]);y1=Math.max(y1,d[i+1]);sy+=d[i+1]}
  if(x1-x0>50&&y1-y0<Math.min(36,(x1-x0)*.25)){const y=Math.round(sy/(d.length/2));return[x0,y,x1,y].map(Math.round)}
  const o=[d[0],d[1]];for(let i=2;i<d.length;i+=2)if(Math.hypot(d[i]-o[o.length-2],d[i+1]-o[o.length-1])>=5||i===d.length-2)o.push(d[i],d[i+1]);return o.map(Math.round)}
const near=(d,x,y,r)=>{for(let i=0;i<d.length-2;i+=2){const ax=d[i],ay=d[i+1],bx=d[i+2]-ax,by=d[i+3]-ay,k=Math.max(0,Math.min(1,((x-ax)*bx+(y-ay)*by)/(bx*bx+by*by||1)));if(Math.hypot(ax+k*bx-x,ay+k*by-y)<=r)return true}return false};
const id=()=>[...crypto.getRandomValues(new Uint8Array(9))].map(x=>x.toString(36).padStart(2,"0")).join("");

// 原文の画面につなぐ。Apple Pencilはいつでも線、指は「指で描く」のときだけ線、それ以外の指はスクロール
export async function board(root,key,{onMode,onErr}){let S={},on=false,tool="y",finger=false,cur=null,undo=[];S=await load(key);
  const svg=e=>{let s=e.querySelector("svg.ink");if(!s){const r=e.clientHeight/e.clientWidth;s=el("svg",{class:"ink",viewBox:`0 0 2000 ${Math.round(2000*r)}`,preserveAspectRatio:"none","aria-hidden":"true"});e.append(s)}return s};
  const line=(e,i,v)=>{const l=el("polyline",{points:pts(v.d),stroke:COL[v.c],"stroke-width":v.w});if(i)l.dataset.i=i;svg(e).append(l);return l};
  const paint=e=>{e.querySelector("svg.ink")?.remove();const p=+e.dataset.n;for(const[i,v]of Object.entries(S))if(!v.x&&v.p===p)line(e,i,v)};
  const repaint=()=>root.querySelectorAll(".page:has(canvas)").forEach(paint);
  const save=o=>{S=join(S,o)[0];put(key,o).then(()=>hook.change&&hook.change()).catch(onErr)};
  const at=(e,ev)=>{const b=e.getBoundingClientRect(),k=2000/b.width;return[(ev.clientX-b.left)*k,(ev.clientY-b.top)*k]};
  const rub=(c,ev)=>{const b=at(c.e,ev),a=c.last||b,k=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12)||1;c.last=b;for(let i=1;i<=k;i++)rub1(c,a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k)};
  const rub1=(c,x,y)=>{const p=+c.e.dataset.n;for(const[i,v]of Object.entries(S))if(!v.x&&v.p===p&&near(v.d,x,y,v.w/2+12)){c.gone.push(v);save({[i]:{x:1,t:Date.now()}});c.e.querySelector(`[data-i="${i}"]`)?.remove()}};
  const fingers=new Map();
  const down=ev=>{const pen=ev.pointerType==="pen",touch=ev.pointerType==="touch";if(touch){if(cur&&cur.pen)return;fingers.set(ev.pointerId,[ev.clientX,ev.clientY]);if(fingers.size>1){stop(true);return}}
    if(ev.button>0&&ev.button!==5||cur||!(pen||on&&(touch?finger:true)))return;const e=ev.target.closest?.(".page");if(!e||!e.querySelector("canvas"))return;
    if(pen&&!on)set(true);if(!touch)ev.preventDefault();const er=tool==="e"||ev.button===5;cur={e,pen,id:ev.pointerId,er,gone:[],d:[]};try{root.setPointerCapture(ev.pointerId)}catch{}
    if(er)rub(cur,ev);else{cur.d=at(e,ev);cur.l=line(e,"",{c:tool,w:34,d:cur.d})}};
  const mv=ev=>{if(fingers.has(ev.pointerId)){const o=fingers.get(ev.pointerId);fingers.set(ev.pointerId,[ev.clientX,ev.clientY]);if(fingers.size>1&&on&&finger){const n=fingers.size;scrollBy(0,(o[1]-ev.clientY)/n);root.scrollLeft+=(o[0]-ev.clientX)/n;return}}
    if(!cur||ev.pointerId!==cur.id)return;const L=ev.getCoalescedEvents?.()||[];for(const x of L.length?L:[ev]){if(cur.er)rub(cur,x);else cur.d.push(...at(cur.e,x))}if(cur.l)cur.l.setAttribute("points",pts(cur.d))};
  const stop=drop=>{const c=cur;cur=null;if(!c)return;c.l?.remove();if(c.er){if(c.gone.length)undo.push({gone:c.gone});return}
    const d=c.d;let len=0;for(let i=2;i<d.length;i+=2)len+=Math.hypot(d[i]-d[i-2],d[i+1]-d[i-1]);if(drop||len<16)return; // 触れただけのものは線にしない
    const v={c:tool,w:34,p:+c.e.dataset.n,d:tidy(d).slice(0,20000),t:Date.now()},i=id();save({[i]:v});undo.push({add:i});line(c.e,i,v)};
  const up=ev=>{fingers.delete(ev.pointerId);if(cur&&ev.pointerId===cur.id)stop(ev.type==="pointercancel")};
  // Safariでは、Pencilで触れたときのスクロールをここで止める。指のスクロールは残す
  const touch=ev=>{if([...ev.changedTouches].some(t=>t.touchType==="stylus")||cur||on&&finger)if(ev.cancelable)ev.preventDefault()};
  const L=[["pointerdown",down],["pointermove",mv],["pointerup",up],["pointercancel",up],["touchstart",touch],["touchmove",touch]];L.forEach(([n,f])=>root.addEventListener(n,f,{passive:false}));
  const set=x=>{on=x;root.classList.toggle("inking",x);onMode(x)};
  return{paint,set,async reload(){S=join(S,await load(key))[0];if(!cur)repaint()},get on(){return on},tool(t){tool=t},finger(x){finger=x},
    undo(){const u=undo.pop();if(!u)return false;if(u.add)save({[u.add]:{x:1,t:Date.now()}});else save(Object.fromEntries(u.gone.map(v=>[id(),{...v,t:Date.now()}])));repaint();return true},
    close(){L.forEach(([n,f])=>root.removeEventListener(n,f))}}}
