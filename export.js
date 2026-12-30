// 図の数字は、解説の文に書いた桁のまま出す（6.0を6にしない）
export const lit=x=>{const n=x.t.match(/\d+(?:,\d{3})*(?:\.\d+)?/g)||[];return x.v.map(v=>n.find(t=>+t.replace(/,/g,"")===v)||String(v))};
// 解説の書き出し：A4で1枚のPDFと、PowerPointのスライド。通信せず、端末の中だけで作る。
// 原文の図や本文は入れない。入れるのは、このアプリの解説（自分の言葉で書いたもの）と書誌だけ。
const enc=new TextEncoder(),NOTE="AIが作成した解説です。診療に使う前に原文を確認してください。";
const pm=u=>{const m=/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/.exec(u||"");return m?`PMID ${m[1]}`:(u||"").replace(/^https?:\/\/(doi\.org\/)?/,"")};
const ref=x=>x.p&&x.p.length?`（p.${x.p.join(", ")}）`:x.u?`（論文の外の情報：${pm(x.u)}）`:"";
const cite=p=>[p.authors,p.journal,p.year].filter(Boolean).join(" ")+(p.doi?`　doi:${p.doi}`:"");
const rows=s=>[...(s.table||[]),...(s.steps||[])],lines=s=>[...rows(s).map(r=>({k:r.k,t:r.t+ref(r)})),...(s.items||[]).map(x=>({t:x.t+ref(x)}))];
const CLIN="臨床への活かし方";
export const fname=(p,ext)=>`${p.title_ja.replace(/[\\/:*?"<>|\n]/g,"・").slice(0,60)}.${ext}`;

/* ---- A4 ---- */
const W=1984,H=2806,MM=W/210,FONT='"Hiragino Sans","Noto Sans JP","Yu Gothic",Meiryo,sans-serif',INK="#22303a",SUB="#50616a",MAIN="#17734a";
const NOHEAD=/^[、。，．・：；？！）」』】〉》％%\]),.:;?!ーぁぃぅぇぉっゃゅょァィゥェォッャュョ]/,NOTAIL=/[（「『【〈《\[(]$/;
export function wrap(c,s,w){const T=s.match(/[A-Za-z0-9.,%<>=≥≤±\/+\-–−~₂²]+(?: (?:mL|mmol|mmHg|kg|mg|μg|L)(?![A-Za-z])[\/A-Za-z0-9]*)?|\s+|[\s\S]/g)||[],o=[],fit=t=>c.measureText(t).width<=w;let l=[];const cut=()=>{o.push(l.join("").trimEnd());l=[]};
  for(let x of T){if(fit(l.join("")+x)){l.push(x);continue}if(/^\s+$/.test(x)){cut();continue}
    // 行の頭に句読点や閉じかっこ、行の終わりに開きかっこを置かない
    const y=[x];while(l.length>1&&y.length<8&&(NOHEAD.test(y[0])||NOTAIL.test(l.at(-1))))y.unshift(l.pop());cut();
    for(let t of y){while(!fit(l.join("")+t)&&t.length>1){let i=t.length-1;while(i>1&&!fit(l.join("")+t.slice(0,i)))i--;l.push(t.slice(0,i));t=t.slice(i);cut()}l.push(t)}}
  if(l.join("").trim())cut();return o}
function sheet(p,skip){const cv=document.createElement("canvas");cv.width=W;cv.height=H;const c=cv.getContext("2d");
  const M=15*MM,CW=W-2*M,top=[],S=p.sections.filter(s=>!skip.has(s));
  const pt=n=>n*W/595;
  const paint=(k,draw)=>{let y=M;const f=(n,b)=>{c.font=`${b?600:400} ${pt(n*k)}px ${FONT}`};
    const text=(s,x,w,n,o={})=>{f(n,o.b);const L=wrap(c,s,w),lh=pt(n*k)*(o.lh||1.55);for(const l of L){if(draw){c.fillStyle=o.c||INK;c.textBaseline="middle";c.fillText(l,x,y+lh/2)}y+=lh}return L.length};
    text(p.title_ja,M,CW,16,{b:1,lh:1.4});y+=pt(2);text(p.title,M,CW,8.5,{c:SUB});text(cite(p),M,CW,8,{c:SUB});y+=pt(7*k);
    const y0=y,pad=pt(9*k);y+=pad;const keep=draw;draw=0;text(p.points[0].t,M+pad,CW-2*pad,11.5,{b:1,lh:1.6});draw=keep;const y1=y+pad;if(draw){c.fillStyle="#fff1c9";c.beginPath();c.roundRect(M,y0,CW,y1-y0,pt(8));c.fill()}
    y=y0+pad;text(p.points[0].t,M+pad,CW-2*pad,11.5,{b:1,lh:1.6});y=y1+pt(4*k);
    const hd=s=>{y+=pt(7*k);text(s,M,CW,11.5,{b:1,c:MAIN});if(draw){c.fillStyle="#cde0d8";c.fillRect(M,y,CW,pt(.8))}y+=pt(4*k)};
    let last="";for(const s of S){const h=s.part==="note"&&s.h==="注意点"?"注意点":s.h;if(!lines(s).length&&!s.bars)continue;if(h!==last||s.bars)hd(h);last=h;
      if(s.bars){const a=s.axis,kw=CW*.27,bx=M+kw,bw=CW*.5;f(8);if(draw){[["a",MAIN],["b","#9fb0b8"]].reduce((x,[g,col])=>{c.fillStyle=col;c.fillRect(x,y+pt(3*k),pt(8*k),pt(8*k));c.fillStyle=INK;c.fillText(a[g],x+pt(11*k),y+pt(7*k));return x+pt(26*k)+c.measureText(a[g]).width},bx)}y+=pt(15*k);
        for(const b of s.bars){const yy=y;text(b.k+ref(b),M,kw-pt(8),8.5);const e=y;y=yy;b.v.forEach((v,i)=>{const bh=pt(8*k);if(draw){c.fillStyle=i?"#9fb0b8":MAIN;c.fillRect(bx,y+pt(2*k),Math.max(2,bw*v/a.max),bh);f(8.5,1);c.fillStyle=INK;c.textBaseline="middle";c.fillText(lit(b)[i]+a.u,bx+bw*v/a.max+pt(5),y+pt(2*k)+bh/2)}y+=pt(11*k)});y=Math.max(y,e)+pt(4*k)}continue}
      for(const x of lines(s)){if(x.k&&s.part!=="note"){const kw=CW*.2,yy=y;text(x.k,M,kw-pt(8),9.5,{b:1});const e=y;y=yy;text(x.t,M+kw,CW-kw,9.5);y=Math.max(y,e)+pt(2*k)}
        else{if(draw){f(9.5);c.fillStyle=MAIN;c.textBaseline="middle";c.fillText("•",M,y+pt(9.5*k)*.78)}text((x.k?x.k+"：":"")+x.t,M+pt(11*k),CW-pt(11*k),9.5);y+=pt(1.5*k)}}}
    return y};
  const foot=H-M-pt(14);let k=1;while(k>.8&&paint(k,0)>foot)k-=.02;if(paint(k,0)>foot)return null;
  c.fillStyle="#fff";c.fillRect(0,0,W,H);paint(k,1);c.font=`400 ${pt(7.5)}px ${FONT}`;c.fillStyle=SUB;c.textBaseline="alphabetic";c.fillText(NOTE+(skip.size?"　入りきらない項目は省きました（全文はアプリ）。":""),M,H-M);return cv}
export function page(p){// 1枚に収まるまで、背景、方法、細かい項目の順に省く。一言、ひと目で、結果、臨床、注意点を優先する
  const skip=new Set(p.sections.filter(s=>s.fig&&!lines(s).length&&!s.bars)),low=s=>s.h==="背景"?0:/^やったこと/.test(s.h)?1:s.part==="after"?2:s.part==="read"&&s.h!==CLIN&&s.h!=="結果"?3:s.part==="note"&&s.h!=="注意点"?2:9;
  const cut=p.sections.map((s,i)=>[low(s),-i,s]).filter(x=>x[0]<9&&!skip.has(x[2])).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
  const rest=[...p.sections].reverse().filter(s=>!skip.has(s)&&!cut.includes(s)&&s.h!==CLIN&&s.h!=="注意点");
  let cv=sheet(p,new Set());if(cv)return cv;for(const s of[...cut,...rest]){skip.add(s);if(cv=sheet(p,skip))return cv}
  throw new Error("1枚に収まりませんでした")}
const cat=a=>{const n=a.reduce((x,b)=>x+b.length,0),o=new Uint8Array(n);let i=0;for(const b of a){o.set(b,i);i+=b.length}return o};
export async function pdf(p,cv=page(p),tail=""){const jpg=new Uint8Array(await(await new Promise((ok,ng)=>cv.toBlob(b=>b?ok(b):ng(new Error("画像を作れませんでした")),"image/jpeg",.9))).arrayBuffer());
  const hex="FEFF"+[...p.title_ja].map(x=>[...Array(x.length)].map((_,i)=>x.charCodeAt(i).toString(16).padStart(4,"0")).join("")).join(""),[PW,PH]=cv.width>cv.height?[841.89,595.28]:[595.28,841.89],draw=`q ${PW} 0 0 ${PH} 0 0 cm /I Do Q`;
  const O=["<</Type/Catalog/Pages 2 0 R>>","<</Type/Pages/Kids[3 0 R]/Count 1>>",`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>`,`<</Length ${draw.length}>>stream\n${draw}\nendstream`,[`<</Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>stream\n`,jpg,"\nendstream"],`<</Title<${hex}>>>`];
  const B=[enc.encode("%PDF-1.4\n")],at=[];let n=B[0].length;const put=x=>{const b=typeof x==="string"?enc.encode(x):x;B.push(b);n+=b.length};
  O.forEach((o,i)=>{at.push(n);put(`${i+1} 0 obj\n`);[o].flat().forEach(put);put("\nendobj\n")});const x=n;
  put(`xref\n0 ${O.length+1}\n0000000000 65535 f \n${at.map(a=>String(a).padStart(10,"0")+" 00000 n \n").join("")}trailer\n<</Size ${O.length+1}/Root 1 0 R/Info 6 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new File([cat(B)],fname(p,"pdf").replace(/\.pdf$/,tail+".pdf"),{type:"application/pdf"})}

/* ---- PowerPoint ---- */
const CRC=[...Array(256)].map((_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^n>>>1:n>>>1;return n>>>0}),crc=b=>{let c=~0;for(const x of b)c=CRC[(c^x)&255]^c>>>8;return~c>>>0};
export function zip(files){const le=(...v)=>new Uint8Array(v.flatMap(([n,s])=>[...Array(s)].map((_,i)=>n>>>8*i&255))),A=[],C=[];let at=0;
  for(const[name,text]of files){const n=enc.encode(name),b=enc.encode(text),h=[[20,2],[0x800,2],[0,2],[0,2],[0x5c21,2],[crc(b),4],[b.length,4],[b.length,4],[n.length,2],[0,2]];
    A.push(le([0x04034b50,4],...h),n,b);C.push(le([0x02014b50,4],[20,2],...h,[0,2],[0,2],[0,2],[0,4],[at,4]),n);at+=30+n.length+b.length}
  const c=cat(C);return cat([...A,c,le([0x06054b50,4],[0,2],[0,2],[files.length,2],[files.length,2],[c.length,4],[at,4],[0,2])])}
const X=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"),E=n=>Math.round(n*914400);
const NS='xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"',HEAD='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const run=(t,o={})=>`<a:r><a:rPr lang="ja-JP" sz="${(o.sz||20)*100}"${o.b?' b="1"':""} dirty="0"><a:solidFill><a:schemeClr val="${o.c||"tx1"}"/></a:solidFill></a:rPr><a:t>${X(t)}</a:t></a:r>`;
const para=(r,o={})=>`<a:p><a:pPr${o.bu?' marL="285750" indent="-285750"':""}><a:lnSpc><a:spcPct val="115000"/></a:lnSpc><a:spcBef><a:spcPts val="${(o.bef??8)*100}"/></a:spcBef>${o.bu?'<a:buClr><a:schemeClr val="accent1"/></a:buClr><a:buFont typeface="Arial"/><a:buChar char="•"/>':"<a:buNone/>"}</a:pPr>${r}</a:p>`;
const xf=(x,y,w,h,t="a")=>`<${t}:xfrm><a:off x="${E(x)}" y="${E(y)}"/><a:ext cx="${E(w)}" cy="${E(h)}"/></${t}:xfrm>`;
const box=(id,x,y,w,h,ps,o={})=>`<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${o.ph?"タイトル":"本文"} ${id}"/><p:cNvSpPr${o.ph?"":' txBox="1"'}/><p:nvPr>${o.ph?'<p:ph type="title"/>':""}</p:nvPr></p:nvSpPr><p:spPr>${xf(x,y,w,h)}<a:prstGeom prst="${o.fill?"roundRect":"rect"}"><a:avLst>${o.fill?'<a:gd name="adj" fmla="val 6000"/>':""}</a:avLst></a:prstGeom>${o.fill?`<a:solidFill><a:srgbClr val="${o.fill}"/></a:solidFill>`:o.dash?'<a:noFill/><a:ln w="12700"><a:solidFill><a:schemeClr val="bg2"/></a:solidFill><a:prstDash val="dash"/></a:ln>':"<a:noFill/>"}</p:spPr><p:txBody><a:bodyPr wrap="square" lIns="${o.fill?228600:0}" rIns="${o.fill?228600:0}" tIns="${o.fill?137160:0}" bIns="${o.fill?137160:0}" anchor="${o.an||"t"}"><a:normAutofit/></a:bodyPr><a:lstStyle/>${ps}</p:txBody></p:sp>`;
const rect=(id,x,y,w,h,c)=>`<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="棒 ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xf(x,y,w,h)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:schemeClr val="${c}"/></a:solidFill></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="ja-JP"/></a:p></p:txBody></p:sp>`;
const L0=.6,WI=12.13,title=t=>box(2,L0,.42,WI,.95,para(run(t,{sz:28,b:1}),{bef:0}),{ph:1,an:"ctr"});
const len=s=>[...s].reduce((n,x)=>n+(x.charCodeAt(0)<256?.55:1),0),chunk=(L,f,max)=>{const o=[[]];let n=0;for(const x of L){const k=f(x);if(n+k>max&&o.at(-1).length){o.push([]);n=0}o.at(-1).push(x);n+=k}return o};
function table(id,R,kw=2.9){const cell=(t,b)=>`<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>${para(run(t,{sz:18,b,c:b?"accent1":"tx1"}),{bef:0})}</a:txBody><a:tcPr marL="91440" marR="91440" marT="82296" marB="82296"><a:lnL w="0"><a:noFill/></a:lnL><a:lnR w="0"><a:noFill/></a:lnR><a:lnT w="0"><a:noFill/></a:lnT><a:lnB w="9525"><a:solidFill><a:schemeClr val="bg2"/></a:solidFill></a:lnB><a:noFill/></a:tcPr></a:tc>`;
  return`<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="表 ${id}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>${xf(L0,1.6,WI,R.length*.6,"p")}<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr/><a:tblGrid><a:gridCol w="${E(kw)}"/><a:gridCol w="${E(WI-kw)}"/></a:tblGrid>${R.map(r=>`<a:tr h="${E(.6)}">${cell(r.k,1)}${cell(r.t)}</a:tr>`).join("")}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`}
export function slides(p){const O=[],cont=(h,i,n)=>n>1?`${h}（${i+1}/${n}）`:h,bullets=(h,L)=>{const need=n=>x=>Math.ceil(len((x.k?x.k+"：":"")+x.t)/n)+.45,sz=L.reduce((a,x)=>a+need(34)(x),0)<=9.5?24:20;chunk(L,need(41),sz>20?99:11.5).forEach((c,i,a)=>O.push(title(cont(h,i,a.length))+box(3,L0,1.6,WI,5.3,c.map(x=>para((x.k?run(x.k+"：",{b:1,sz}):"")+run(x.t,{sz}),{bu:1,bef:10})).join(""))))};
  O.push(box(2,L0,1.7,WI,2.1,para(run(p.title_ja,{sz:36,b:1}),{bef:0}),{ph:1,an:"b"})+box(3,L0,4.1,WI,1.6,para(run(p.title,{sz:18,c:"tx2"}))+para(run(cite(p),{sz:16,c:"tx2"})))+box(4,L0,6.6,WI,.4,para(run(NOTE,{sz:12,c:"tx2"}),{bef:0})));
  O.push(title("ひとことで")+box(3,L0,1.7,WI,4.2,para(run(p.points[0].t,{sz:28,b:1}),{bef:0}),{fill:"FFF1C9",an:"ctr"}));
  for(const s of p.sections){const h=s.part==="note"&&s.h==="注意点"?"読むときの注意点":s.h;
    if(s.fig)for(const f of s.fig)O.push(title(h)+box(3,L0,1.6,WI,4.1,para(run(`ここに原文 ${f.p}ページの図を貼る`,{sz:18,c:"tx2"})),{dash:1,an:"ctr"})+box(4,L0,5.9,WI,1,para(run(f.t,{sz:18}),{bef:0})));
    if(s.bars)chunk(s.bars,()=>1,5).forEach((B,i,a)=>{const g=s.axis,bx=L0+3.9,bw=6.6;let id=10,y=2.25,t=title(cont(h,i,a.length))+rect(id++,bx,1.68,.2,.2,"accent1")+box(id++,bx+.3,1.58,3,.4,para(run(g.a,{sz:16}),{bef:0}))+rect(id++,bx+3.5,1.68,.2,.2,"accent2")+box(id++,bx+3.8,1.58,3,.4,para(run(g.b,{sz:16}),{bef:0}));
      for(const b of B){t+=box(id++,L0,y,3.7,.8,para(run(b.k+ref(b),{sz:18}),{bef:0}),{an:"ctr"});b.v.forEach((v,j)=>{const w=Math.max(.02,bw*v/g.max);t+=rect(id++,bx,y+.06+j*.36,w,.3,j?"accent2":"accent1")+box(id++,bx+w+.1,y+.02+j*.36,1.4,.36,para(run(lit(b)[j]+g.u,{sz:16,b:1}),{bef:0}),{an:"ctr"})});y+=.92}O.push(t)});
    const R=s.part==="note"?[]:rows(s).map(r=>({k:r.k,t:r.t+ref(r)}));
    if(R.length)chunk(R,r=>Math.max(Math.ceil(len(r.t)/35),Math.ceil(len(r.k)/10))+.6,12).forEach((c,i,a)=>O.push(title(cont(h,i,a.length))+table(3,c)));
    const L=s.part==="note"?lines(s):lines({items:s.items});if(L.length)bullets(h,L)}
  (p.quiz||[]).forEach((z,i)=>{const C=[z.o,...z.x].sort((a,b)=>a<b?-1:1),q=on=>para(run(z.q,{sz:24,b:1}),{bef:0})+C.map((t,j)=>para(run(`${"ABC"[j]}　${t}`,{sz:22,b:on&&t===z.o,c:on&&t===z.o?"accent1":"tx1"}),{bef:16})).join("");
    O.push(title(`考えてみよう ${i+1}`)+box(3,L0,1.7,WI,4.6,q(0)),title(`考えてみよう ${i+1}：答えは${"ABC"[C.indexOf(z.o)]}`)+box(3,L0,1.7,WI,3.3,q(1))+box(4,L0,5.15,WI,1.7,para(run(z.a.t+ref(z.a),{sz:20}),{bef:0}),{fill:"E4F6EA",an:"ctr"}))});
  return O}
export function pptx(p,S=slides(p)){const T="application/vnd.openxmlformats-officedocument.presentationml.",R="http://schemas.openxmlformats.org/officeDocument/2006/relationships/",rel=L=>HEAD+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${L.map(([t,u],i)=>`<Relationship Id="rId${i+1}" Type="${R+t}" Target="${u}"/>`).join("")}</Relationships>`;
  const tree=x=>`<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${x}</p:spTree></p:cSld>`,map='<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>',ph=box(2,L0,.42,WI,.95,para(run("タイトル",{sz:28,b:1}),{bef:0}),{ph:1,an:"ctr"});
  const col=(n,v)=>`<a:${n}><a:srgbClr val="${v}"/></a:${n}>`,font='<a:latin typeface="Yu Gothic"/><a:ea typeface="Yu Gothic"/><a:cs typeface=""/>',fill='<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>',ln='<a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>',ef='<a:effectStyle><a:effectLst/></a:effectStyle>';
  const F=[["[Content_Types].xml",HEAD+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="${T}presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${T}slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="${T}slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${S.map((_,i)=>`<Override PartName="/ppt/slides/slide${i+1}.xml" ContentType="${T}slide+xml"/>`).join("")}</Types>`],
    ["_rels/.rels",rel([["officeDocument","ppt/presentation.xml"]])],
    ["ppt/presentation.xml",HEAD+`<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${S.map((_,i)=>`<p:sldId id="${256+i}" r:id="rId${i+3}"/>`).join("")}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`],
    ["ppt/_rels/presentation.xml.rels",rel([["slideMaster","slideMasters/slideMaster1.xml"],["theme","theme/theme1.xml"],...S.map((_,i)=>["slide",`slides/slide${i+1}.xml`])])],
    ["ppt/slideMasters/slideMaster1.xml",HEAD+`<p:sldMaster ${NS}>${tree(ph).replace("<p:cSld>",'<p:cSld><p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>')}<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr algn="l"><a:defRPr sz="2800" b="1"/></a:lvl1pPr></p:titleStyle><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`],
    ["ppt/slideMasters/_rels/slideMaster1.xml.rels",rel([["slideLayout","../slideLayouts/slideLayout1.xml"],["theme","../theme/theme1.xml"]])],
    ["ppt/slideLayouts/slideLayout1.xml",HEAD+`<p:sldLayout ${NS} type="titleOnly" preserve="1">${tree(ph).replace("<p:cSld>",'<p:cSld name="タイトルのみ">')}${map}</p:sldLayout>`],
    ["ppt/slideLayouts/_rels/slideLayout1.xml.rels",rel([["slideMaster","../slideMasters/slideMaster1.xml"]])],
    ["ppt/theme/theme1.xml",HEAD+`<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="論文ファイル"><a:themeElements><a:clrScheme name="論文ファイル">${[["dk1","22303A"],["lt1","FFFFFF"],["dk2","50616A"],["lt2","CDE0D8"],["accent1","17734A"],["accent2","9FB0B8"],["accent3","EBA91F"],["accent4","3FA9E0"],["accent5","EF5B8C"],["accent6","6D7FE6"],["hlink","17734A"],["folHlink","50616A"]].map(x=>col(...x)).join("")}</a:clrScheme><a:fontScheme name="論文ファイル"><a:majorFont>${font}</a:majorFont><a:minorFont>${font}</a:minorFont></a:fontScheme><a:fmtScheme name="論文ファイル"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${ln.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${ef.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`],
    ...S.flatMap((x,i)=>[[`ppt/slides/slide${i+1}.xml`,HEAD+`<p:sld ${NS}>${tree(x)}${map}</p:sld>`],[`ppt/slides/_rels/slide${i+1}.xml.rels`,rel([["slideLayout","../slideLayouts/slideLayout1.xml"]])]])];
  return new File([zip(F)],fname(p,"pptx"),{type:"application/vnd.openxmlformats-officedocument.presentationml.presentation"})}

/* ---- スライドの下見 ---- */
// 書き出すスライドの中身（XML）をそのまま読んで描く。下見のための別の文面は持たない
const COL={tx1:INK,tx2:SUB,bg1:"#fff",bg2:"#cde0d8",accent1:MAIN,accent2:"#9fb0b8"};
export function view(x,w=1000){const cv=document.createElement("canvas"),k=w/12192000,pt=w/960;cv.width=w;cv.height=Math.round(w*9/16);const c=cv.getContext("2d");c.fillStyle="#fff";c.fillRect(0,0,w,cv.height);
  const D=new DOMParser().parseFromString(`<r ${NS}>${x}</r>`,"text/xml");if(D.querySelector("parsererror"))throw new Error("スライドを読めませんでした");
  const g=(e,...n)=>{for(const t of n){e=e&&[...e.children].find(y=>y.localName===t)}return e},all=(e,n)=>e?[...e.children].filter(y=>y.localName===n):[],num=(e,a)=>+(e&&e.getAttribute(a)||0);
  const fill=e=>{const f=g(e,"solidFill"),v=f&&f.firstElementChild;return v&&(v.localName==="srgbClr"?"#"+v.getAttribute("val"):COL[v.getAttribute("val")])};
  const lay=(body,W)=>{const o=[];let y=0;for(const P of all(body,"p")){const R=all(P,"r").map(q=>({t:g(q,"t").textContent,sz:num(g(q,"rPr"),"sz")/100*pt,b:g(q,"rPr").getAttribute("b")==="1",c:fill(g(q,"rPr"))}));if(!R.length)continue;
      const pr=g(P,"pPr"),ind=num(pr,"marL")*k,sz=R[0].sz,all_=R.map(q=>q.t).join(""),lh=sz*1.45;if(o.length)y+=num(g(pr,"spcBef","spcPts"),"val")/100*pt;c.font=`${R[0].b?600:400} ${sz}px ${FONT}`;
      let at=0;wrap(c,all_,W-ind).forEach((l,i)=>{at=all_.indexOf(l.trimStart(),at);o.push({y,lh,ind,bu:!i&&!!g(pr,"buChar"),R,from:at,n:l.trimStart().length,sz});at+=l.trimStart().length;y+=lh})}return{o,h:y}};
  const put=(L,x0,y0)=>{c.textBaseline="middle";for(const l of L.o){let X0=x0+l.ind,i=0;const Y=y0+l.y+l.lh/2;if(l.bu){c.font=`400 ${l.sz}px ${FONT}`;c.fillStyle=MAIN;c.fillText("•",x0,Y)}for(const q of l.R){const a=Math.max(l.from,i),b=Math.min(l.from+l.n,i+q.t.length);if(b>a){const t=q.t.slice(a-i,b-i);c.font=`${q.b?600:400} ${q.sz}px ${FONT}`;c.fillStyle=q.c||INK;c.fillText(t,X0,Y);X0+=c.measureText(t).width}i+=q.t.length}}};
  for(const e of D.documentElement.children){const X=e.localName==="sp"?g(e,"spPr","xfrm"):g(e,"xfrm"),x0=num(g(X,"off"),"x")*k,y0=num(g(X,"off"),"y")*k,W=num(g(X,"ext"),"cx")*k,H=num(g(X,"ext"),"cy")*k;
    if(e.localName==="sp"){const S=g(e,"spPr"),f=fill(S),ln=g(S,"ln"),bp=g(e,"txBody","bodyPr");c.beginPath();g(S,"prstGeom").getAttribute("prst")==="roundRect"?c.roundRect(x0,y0,W,H,H*.06):c.rect(x0,y0,W,H);if(f){c.fillStyle=f;c.fill()}if(ln){c.strokeStyle=fill(ln);c.lineWidth=2;c.setLineDash([8,6]);c.stroke();c.setLineDash([])}
      const l=num(bp,"lIns")*k,t=num(bp,"tIns")*k,L=lay(g(e,"txBody"),W-2*l),an=bp.getAttribute("anchor"),free=H-2*t-L.h;put(L,x0+l,y0+t+(an==="ctr"?free/2:an==="b"?free:0))}
    else{const T=g(e,"graphic","graphicData","tbl"),G=all(g(T,"tblGrid"),"gridCol").map(q=>num(q,"w")*k);let y=y0;for(const R of all(T,"tr")){const C=all(R,"tc").map((q,i)=>lay(g(q,"txBody"),G[i]-15)),h=Math.max(num(R,"h")*k,...C.map(q=>q.h+14));let X0=x0;C.forEach((q,i)=>{put(q,X0+7.5,y+7);X0+=G[i]});y+=h;c.fillStyle=COL.bg2;c.fillRect(x0,y,W,1)}}}
  return cv}
