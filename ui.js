/* 共通の動き。原本は ~/ui-kit/kit/ui.js。写しは直接編集しない。文字はすべて textContent で入れる */
window.UI=(()=>{"use strict";
const el=(t,c,s)=>{const e=document.createElement(t);if(c)e.className=c;if(s!=null)e.textContent=s;return e};
let bar,tm;
/** 短いお知らせ。操作は止めない */
function toast(s,ms=3500){if(!bar){bar=el("div","ui-toast");bar.setAttribute("role","status");document.body.append(bar)}bar.textContent=s;requestAnimationFrame(()=>bar.classList.add("on"));clearTimeout(tm);tm=setTimeout(()=>bar.classList.remove("on"),ms)}
function open({title,text,list,yes,no,danger}){return new Promise(done=>{
  const back=document.activeElement,d=el("dialog","ui-dlg"),h=el("h2","",title),act=el("div","ui-act");h.id="ui-dlg-h";d.setAttribute("aria-labelledby",h.id);d.append(h);
  let body=[];if(list){const u=el("ul");list.forEach(x=>u.append(el("li","",x)));body.push(u)}if(text)body.push(el("p","",text));d.append(...body,act);
  const y=el("button","yes"+(danger?" ng":""),yes);y.type="button";y.onclick=()=>d.close("yes");act.append(y);
  let first=y;if(no){const n=el("button","",no);n.type="button";n.onclick=()=>d.close("");act.append(n);if(danger)first=n}
  first.autofocus=true;
  d.addEventListener("close",()=>{d.remove();if(back&&back.isConnected)back.focus({preventScroll:true});done(d.returnValue==="yes")});
  document.body.append(d);d.showModal()})}
/** 確認。戻せない操作は danger:true（やめるほうを先に選んだ状態で開く）。押したら true */
const ask=o=>open({yes:"はい",no:"やめる",...o});
/** 読んで閉じてもらう知らせ */
const tell=(title,text)=>open({title,text,yes:"閉じる"});
/** 数字の切り替わりを見せる。<b data-count="名前">70</b> と書いて、描いた後に UI.count() を呼ぶ。
    前と同じ数、動きを減らす設定、部品がないときは、ただの文字のまま。薬の量などの臨床の数値には使わない */
const last={},calm=matchMedia("(prefers-reduced-motion:reduce)");
function count(root=document){root.querySelectorAll("[data-count]").forEach(e=>{
  const k=e.dataset.count,v=+e.textContent,p=last[k]??(e.dataset.from!=null?+e.dataset.from:null);last[k]=v;
  if(p==null||p===v||!Number.isFinite(v)||calm.matches||!customElements.get("number-flow"))return;
  const n=document.createElement("number-flow");n.format={useGrouping:false};const end=()=>{if(n.isConnected)e.textContent=v};
  n.addEventListener("animationsfinish",end,{once:true});e.replaceChildren(n);n.update(p);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{n.update(v);setTimeout(end,1500)}))})}
return{toast,ask,tell,count}})();
