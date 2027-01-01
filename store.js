// 端末の中の保存場所（IndexedDB）。PDFは外部へ送らない。
const NAME="ronbun-search";let db;
const open=()=>db||(db=new Promise((ok,ng)=>{const r=indexedDB.open(NAME,1);
  r.onupgradeneeded=()=>["pdf","text","meta"].forEach(s=>r.result.createObjectStore(s));
  r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>{d.close();db=null};d.onclose=()=>{db=null};ok(d)};r.onerror=()=>{db=null;ng(r.error)}}));
// iPhoneでは、裏に回した間に保存場所とのつながりが切れることがある。切れていたら、つなぎ直して一度だけやり直す
export const lostDb=e=>!!e&&(e.name==="InvalidStateError"||e.name==="UnknownError");
const run=async(...a)=>{try{return await once(...a)}catch(e){if(!lostDb(e))throw e;db=null;await new Promise(r=>setTimeout(r,200));return once(...a)}};
const once=async(st,mode,f)=>{const d=await open();return new Promise((ok,ng)=>{const t=d.transaction(st,mode),q=f(t);t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>ng(t.error||new Error("保存できませんでした"))})};
export const get=(s,k)=>run(s,"readonly",t=>t.objectStore(s).get(k));
export const keys=s=>run(s,"readonly",t=>t.objectStore(s).getAllKeys());
export const saveText=(k,v)=>run("text","readwrite",t=>t.objectStore("text").put(v,k));
export const savePaper=(k,pdf,text,meta)=>run(["pdf","text","meta"],"readwrite",t=>{t.objectStore("pdf").put(pdf,k);if(text)t.objectStore("text").put(text,k);t.objectStore("meta").put(meta,k)});
export const remove=k=>run(["pdf","text","meta"],"readwrite",t=>["pdf","text","meta"].forEach(s=>t.objectStore(s).delete(k)));
