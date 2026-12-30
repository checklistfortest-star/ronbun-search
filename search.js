// 検索：日本語と英語の同義語を広げ、空白区切りの語をすべて含む論文を探す。
export const fold=s=>s.normalize("NFKC").toLowerCase().replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)).replace(/[’‘]/g,"'").trim();
const JA=/[぀-ヿ㐀-鿿々]/;
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
let G=[],D=new Map(),MAX=0;
export function setSynonyms(groups){G=groups;D=new Map();MAX=0;
  G.forEach((g,i)=>g.t.forEach(t=>{const k=fold(t);D.has(k)?D.get(k).add(i):D.set(k,new Set([i]));if(JA.test(k))MAX=Math.max(MAX,k.length)}))}
const look=k=>D.get(k)||(/[a-z]s$/.test(k)&&D.get(k.slice(0,-1)))||null;
// 1つの概念：入力した語そのもの（raw）と、辞書から広げた語（syn）
function concept(raw,ids){const syn=new Set(),seen=new Set();
  const add=i=>{if(seen.has(i))return;seen.add(i);G[i].t.forEach(t=>syn.add(t));(G[i].n||[]).forEach(n=>(D.get(fold(n))||[]).forEach(add))};
  (ids||[]).forEach(add);const f=fold(raw);
  return{raw,syn:[...syn].filter(t=>fold(t)!==f)}}
const PART=/^(?:における|に対する|による|の|と|に|で|は|を|が)+|(?:における|に対する|による|の|と|に|で|は|を|が)+$/g;
function split(tok){const k=fold(tok),o=tok.length===k.length?tok:k,out=[];let i=0,rest="";
  const flush=()=>{const r=rest.replace(PART,"");if(r)out.push(concept(r,null));rest=""};
  while(i<k.length){let n=Math.min(MAX,k.length-i);for(;n>0;n--)if(D.has(k.substr(i,n)))break;
    if(n>0){flush();out.push(concept(o.substr(i,n),D.get(k.substr(i,n))));i+=n}else rest+=o[i++]}
  flush();const known=out.filter(c=>c.syn.length);return known.length?out.filter(c=>c.syn.length||!GENERIC.test(c.raw)):out}
// 辞書の語に付いただけの一般的な言葉は、条件から外す（例：腎障害の「障害」）
const GENERIC=/^(障害|疾患|症|病|患者|症例|性|例|術|後|時|中|前|薬|剤|法|療法|急性|慢性|重症|について)+$/;
export function parse(q){const w=q.normalize("NFKC").trim().split(/[\s、,]+/).filter(Boolean),out=[];
  for(let i=0;i<w.length;){let n=Math.min(5,w.length-i),ids=null;for(;n>0;n--){ids=look(fold(w.slice(i,i+n).join(" ")));if(ids)break}
    if(ids){out.push(concept(w.slice(i,i+n).join(" "),ids));i+=n;continue}
    if(JA.test(w[i])){const p=split(w[i]);p.length?out.push(...p):out.push(concept(w[i],null))}else out.push(concept(w[i],null));i++}
  out.forEach(c=>{c.re=build(c);c.rawRe=build({raw:c.raw,syn:[]})});return out}
// カナはひらがな・カタカナの両方、英語は語の先頭から一致。略語（4字以下）は語全体の一致だけにする。
const kana=s=>[...s].map(c=>/[ァ-ヶ]/.test(c)?`[${c}${String.fromCharCode(c.charCodeAt(0)-96)}]`:c).join("");
function pat(t,dict){const f=fold(t);if(JA.test(f))return kana(esc(f));
  const p=esc(f).replace(/[-\s]+/g,"[-\\s]?");return`(?:^|[^a-z0-9])${p}${dict&&f.length<=4?"s?(?![a-z0-9])":""}`}
function build(c){return new RegExp([pat(c.raw,!!D.get(fold(c.raw))),...c.syn.map(t=>pat(t,true))].join("|"),"gi")}
// 短いカタカナ語（ガンなど）は、別の語の一部（スワンガンツなど）なら一致とみなさない
const KATA=/[ァ-ヶー]/;
const inside=(m,s)=>m[0].length<=3&&/^[ァ-ヶー]+$/.test(m[0])&&(KATA.test(s[m.index-1]||"")||KATA.test(s[m.index+m[0].length]||""));
const hits=(re,s)=>{re.lastIndex=0;let n=0,m;while(n<30&&(m=re.exec(s)))if(!inside(m,s))n++;return n};
// 文献一覧は検索しない（引用された論文のタイトルに一致してしまうため）
export function dropRefs(pages){if(!pages)return pages;const all=pages.reduce((a,t)=>a+t.length,0);let seen=0;
  for(let i=0;i<pages.length;i++){const m=/(?:^|[\s.])(?:References|REFERENCES|Bibliography|引用文献|参考文献|文献)\s*(?:\[1\]|1[.)）]?)\s*\S/.exec(pages[i]);
    if(m&&seen+m.index>all*.3)return pages.map((t,j)=>j<i?t:j===i?t.slice(0,m.index):"");seen+=pages[i].length}
  return pages}
// 1本の論文が、1つの概念にどれだけ合うか。合わなければ0。pagesには合ったページを足す
function rate(d,c,pages){let s=0,n=0;
  for(const[k,w]of[["title",12],["terms",7],["points",6],["body",3]])if(d[k]&&hits(c.re,d[k])){s+=w;if(hits(c.rawRe,d[k]))s+=w/4}
  (d.pages||[]).forEach((t,i)=>{const h=hits(c.re,t);if(h){n+=h;pages.set(i+1,(pages.get(i+1)||0)+1+h/100)}});
  return n?s+1+Math.min(n,40)/20:s}
const order=p=>[...p].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).map(x=>x[0]);
export function search(docs,q){const cs=parse(q);if(!cs.length)return{cs,res:[]};const res=[];
  for(const d of docs){let score=0,ok=true;const pages=new Map();
    for(const c of cs){const s=rate(d,c,pages);if(!s){ok=false;break}score+=s}
    if(ok)res.push({d,score,pages:order(pages)})}
  res.sort((a,b)=>b.score-a.score||(b.d.year||0)-(a.d.year||0));return{cs,res}}
// すべての言葉に合う論文がないとき、一部だけ合うものを近い順に出す。missは、その論文に入っていない言葉
export function near(docs,q){const cs=parse(q);if(cs.length<2)return{cs,res:[],none:[]};
  const L=docs.map(d=>{const pages=new Map(),s=cs.map(c=>rate(d,c,pages));return{d,s,pages:order(pages)}}),df=cs.map((_,i)=>L.filter(x=>x.s[i]).length),idf=df.map(n=>n?Math.log(1+docs.length/n):0);
  const res=L.map(x=>({d:x.d,pages:x.pages,n:x.s.filter(Boolean).length,score:x.s.reduce((a,v,i)=>a+v*idf[i],0),miss:cs.filter((_,i)=>!x.s[i]&&df[i]).map(c=>c.raw)})).filter(x=>x.n);
  res.sort((a,b)=>b.n-a.n||b.score-a.score||(b.d.year||0)-(a.d.year||0));return{cs,res,none:cs.filter((_,i)=>!df[i]).map(c=>c.raw)}}
// もしかして：打ち間違い、読みがな、試験名の書き違いから、近い言葉を探す
let YO=[];export function setYomi(y){YO=(y||[]).map(([t,r])=>[t,fold(r)])}
function dist(a,b,max){if(Math.abs(a.length-b.length)>max)return 9;let p=Array.from({length:b.length+1},(_,i)=>i),pp=null;
  for(let i=1;i<=a.length;i++){const c=[i];let lo=i;for(let j=1;j<=b.length;j++){let v=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));if(pp&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,pp[j-2]+1);c.push(v);lo=Math.min(lo,v)}if(lo>max)return 9;pp=p;p=c}
  return p[b.length]}
export function suggest(docs,q,n=3){const w=q.normalize("NFKC").trim().split(/[\s、,]+/).filter(Boolean).slice(0,6),out=[],seen=new Set();
  const V=[...G.flatMap(g=>g.t.map(t=>[t,fold(t),0])),...YO.map(([t,r])=>[t,r,1])];
  for(const d of docs)for(const m of(d.p?d.p.title_ja:"").matchAll(/[A-Za-z][A-Za-z0-9-]{3,}/g))for(const x of new Set([m[0],...m[0].split("-").filter(x=>x.length>3)]))V.push([x,fold(x),0]);
  w.forEach((t,i)=>{if(search(docs,t).res.length)return;const k=fold(t),max=k.length<3?0:k.length<6?1:2,C=[];
    for(const[a,f,y]of V){let x=k===f?0:max?dist(k,f,max):9;if(x>max&&y&&k.length>=3&&f.startsWith(k))x=.6+Math.min(12,f.length-k.length)/40;if(x<=max)C.push([x+y/100,a])}
    C.sort((a,b)=>a[0]-b[0]||a[1].length-b[1].length);const used=new Set();if(C.length&&C[0][0]<.1)C.splice(0,C.length,...C.filter(x=>x[0]<.1));
    for(const[x,a]of C.slice(0,12)){if(used.has(a))continue;used.add(a);const s=w.map((v,j)=>j===i?a:v).join(" "),key=fold(s);if(!seen.has(key)){seen.add(key);out.push([x,s,a])}}});
  const ok=[];for(const[,s,a]of out.sort((a,b)=>a[0]-b[0])){if(ok.length>=n)break;const r=[s,a].find(v=>search(docs,v).res.length);if(r&&!ok.includes(r))ok.push(r)}return ok}
// 一致した範囲。英語の先頭の区切り1文字は除く
export function ranges(cs,s){const r=[];for(const c of cs){c.re.lastIndex=0;let m;while((m=c.re.exec(s))&&r.length<200){if(inside(m,s))continue;if(!m[0]){c.re.lastIndex++;continue}
    let a=m.index;if(/^[^a-z0-9]/i.test(m[0])&&/[a-z]/i.test(m[0])&&!JA.test(m[0][0]))a++;r.push([a,m.index+m[0].length])}}
  r.sort((a,b)=>a[0]-b[0]);const o=[];for(const x of r){const l=o[o.length-1];l&&x[0]<=l[1]?l[1]=Math.max(l[1],x[1]):o.push(x)}return o}
// PDFから取り出した文字の整形。tools/lib.pyのcleanと同じ規則にする
export const clean=s=>s.normalize("NFKC").replace(/\u00ad\s*/g,"").replace(/([a-z])-\s*\n\s*([a-z])/g,"$1$2").replace(/\s+/g," ").replace(/([぀-ヿ㐀-鿿々、。]) (?=[぀-ヿ㐀-鿿々、。])/g,"$1").trim();
