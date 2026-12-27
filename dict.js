// 英単語の訳。端末に入れた辞書だけを引き、通信しない。辞書は tools/dictmake.py が作る（EJDict-hand〈CC0〉と、自作の医学用語）
let D;const get=async n=>{const r=await fetch(new URL(`vendor/dict/${n}.txt`,import.meta.url));if(!r.ok)throw new Error("辞書を読めません");const m=new Map();for(const l of(await r.text()).split("\n")){const i=l.indexOf("\t");if(i>0)m.set(l.slice(0,i),l.slice(i+1))}return m};
export const load=()=>D||(D=Promise.all([get("med"),get("en-ja")]).then(([m,g])=>{for(const[k,v]of[...m])if(k!==k.toUpperCase()&&!m.has(k.toLowerCase()))m.set(k.toLowerCase(),v);return{m,g}}).catch(e=>{D=null;throw e}));
const END=[["ies","y"],["es",""],["es","is"],["s",""],["ied","y"],["ed",""],["ed","e"],["ing",""],["ing","e"],["ier","y"],["iest","y"],["er",""],["er","e"],["est",""],["est","e"],["ally","al"],["ally","ic"],["ily","y"],["ly",""],["ly","le"],["ae","a"]],
  SP=[["aemia","emia"],["haem","hem"],["oedema","edema"],["oeso","eso"],["isation","ization"],["ise","ize"],["our","or"],["paed","ped"],["diarrhoea","diarrhea"],["tumour","tumor"]];
// 語形を戻す。tools/dictmake.py の forms と同じ規則に保つ
export function forms(w){w=w.replace(/['’]s?$/,"");const b=w.toLowerCase(),o=[],add=x=>{if(x.length>1&&!o.includes(x))o.push(x)};add(w);add(b);
  for(const[a,c]of END)if(b.endsWith(a)&&b.length-a.length>=3&&!(a==="s"&&b.endsWith("ss"))){const x=b.slice(0,-a.length)+c;add(x);if(!c&&x.length>3&&x.at(-1)===x.at(-2))add(x.slice(0,-1))}
  for(const x of[...o])for(const[a,c]of SP)if(x.includes(a))add(x.replaceAll(a,c));return o}
const hit=(m,w)=>{for(const x of forms(w)){const t=m.get(x);if(t)return[x,t]}return null};
// W＝ページの語の並び、i＝押した語。[{w:見出し,t:訳}] を、長い言い回し→専門の意味→一般の意味の順に返す
export async function look(W,i){const{m,g}=await load(),o=[],put=(r,w)=>{if(r&&!o.some(x=>x.t===r[1]))o.push({w,b:r[0].toLowerCase()===w.toLowerCase()?"":r[0],t:r[1]})},j=a=>a.map(x=>x.alt||x.w).join(" ");
  find:for(let n=5;n>1;n--)for(let s=Math.max(0,i-n+1);s<=i&&s+n<=W.length;s++){const a=W.slice(s,s+n);if(a.slice(1).some(x=>x.cut))continue;const t=j(a),r=hit(m,t)||n<4&&!/^(the|a|an|of|in|to|and|or|was|were|is|are|with|for|by|at|on)\b/i.test(t)&&hit(g,t);if(r){put(r,t);break find}}
  const w=W[i].w;for(const x of W[i].alt?[W[i].alt,w]:[w]){put(hit(m,x),x);put(hit(g,x),x);if(o.length)break}
  if(!o.length&&/[-‑–]/.test(w))for(const x of w.split(/[-‑–]/))if(x.length>1){put(hit(m,x)||hit(g,x),x)}
  return o}
