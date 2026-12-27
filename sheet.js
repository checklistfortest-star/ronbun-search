// 横向きの1枚まとめ（A4横、3カラム）。中身は ichimai/識別名.txt。通信せず、端末の中だけで描く。
// 形はユーザーの仕様（2026-12-27、design/mihon/yoko3-spec.md）：左SETTING、中央KEY RESULTS、右DISCUSSION・LIMITATION・CONCLUSION
import{wrap}from"./export.js";
const W=1600,H=1131,HEAD=172,FOOT=34,BAR=44,Z=1.75,FONT='"Hiragino Sans","Noto Sans JP","Yu Gothic",Meiryo,sans-serif';
const INK="#111827",SUB="#4B5563",BLUE="#2563EB",GRAY="#9CA3AF",DARK="#6B7280",LINE="#E5E7EB";
const R=(x,y,w,h,r,f)=>[["r",x,y,w,h,r,f]],P=(d,f,s,w)=>[["p",d,f,s,w]],C=(x,y,r,f)=>[["c",x,y,r,f]];
const ICON={design:[...R(6,4,20,25,3,"#93c5fd"),...[[10,12],[15,12],[20,8]].flatMap(([y,w])=>R(10,y,w,2.5,0,"#fff"))],
  pop:[...C(11,11,5,"#fbbf8a"),...P("M2 28c0-7 4-10 9-10s9 3 9 10z","#fbbf8a"),...C(22,12,4,"#f59e5b"),...P("M15 28c0-6 3-9 7-9s8 3 8 9z","#f59e5b")],
  ex:[...C(16,16,12,"#fca5a5"),...P("M10 10l12 12M22 10L10 22",null,"#fff",3.5)],
  site:[...R(5,8,22,21,2,"#86cfb0"),...P("M16 11v8M12 15h8",null,"#fff",3),...R(13,22,6,7,0,"#fff")],
  goal:[...C(16,16,13,"#c4b5fd"),...C(16,16,8,"#fff"),...C(16,16,4,"#8b7ae0")],
  sec:[...R(4,5,24,23,4,"#fcd77f"),...P("M9 12l2.5 2.5L16 10M9 21l2.5 2.5L16 19M19 13h6M19 22h6",null,"#fff",2.6)],
  stat:[...R(5,17,5,11,0,"#7cc7de"),...R(13.5,10,5,18,0,"#4fa9c6"),...R(22,4,5,24,0,"#7cc7de")],
  q:[...P("M4 5h24v17H15l-6 6v-6H4z","#f9b4c8"),...P("M10 11h12M10 16h8",null,"#fff",2.6)]};
export function sheet(p){const S=p.sheet,cv=document.createElement("canvas");cv.width=W*Z;cv.height=H*Z;const c=cv.getContext("2d");c.scale(Z,Z);c.textBaseline="middle";
  const fill=(x,y,w,h,f,r=0)=>{c.fillStyle=f;c.beginPath();r?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h);c.fill()},font=(n,b)=>{c.font=`${b?700:400} ${n}px ${FONT}`},wid=(s,n,b)=>{font(n,b);return c.measureText(s).width};
  // **強調** つきの文を置く。返り値は高さ。on=false なら測るだけ
  const text=(s,x,y,w,n,o={},on=true)=>{const run=s.split("**").map((t,i)=>({t,b:i%2})),all=run.map(q=>q.t).join(""),lh=n*(o.lh||1.55);font(n,o.b||run.length>1);const L=wrap(c,all,w);if(on){let at=0;L.forEach((l,k)=>{const t=l.trimStart();at=all.indexOf(t,at);let X=o.mid?x+(w-wid(t,n,o.b))/2:x,i=0;for(const q of run){const a=Math.max(at,i),b=Math.min(at+t.length,i+q.t.length);if(b>a){const u=q.t.slice(a-i,b-i);font(n,o.b||q.b);c.fillStyle=q.b?BLUE:o.c||INK;c.fillText(u,X,y+lh*k+lh/2);X+=c.measureText(u).width}i+=q.t.length}at+=t.length})}return L.length*lh};
  const one=(s,x,y,n,o={})=>{font(n,o.b);c.fillStyle=o.c||INK;c.textAlign=o.al||"left";c.fillText(s,x,y);c.textAlign="left"};
  const icon=(k,x,y,z)=>{c.save();c.translate(x,y);c.scale(z/32,z/32);for(const e of ICON[k]||[]){if(e[0]==="r")fill(...e.slice(1,5),e[6],e[5]);else{c.beginPath();const d=e[0]==="p"&&new Path2D(e[1]);if(e[0]==="c"){c.arc(e[1],e[2],e[3],0,7);c.fillStyle=e[4];c.fill()}else{if(e[2]){c.fillStyle=e[2];c.fill(d)}if(e[3]){c.strokeStyle=e[3];c.lineWidth=e[4];c.lineCap="round";c.stroke(d)}}}}c.restore()};
  // 縦に並べる。入らなければ文字を少しずつ小さくし、余れば間をあける
  const stack=(make,y0,y1,most=1e9)=>{for(let k=1;k>=.72;k-=.02){const B=make(k),sum=B.reduce((a,b)=>a+b.h,0),min=B.reduce((a,b)=>a+(b.gap??12),0)-(B.at(-1).gap??12),free=y1-y0-sum;if(free<min&&k>.73)continue;if(free<min-2)throw new Error("1枚に収まりませんでした");const g=B.length>1?Math.min(most,(free-min)/(B.length-1)):0;let y=y0;for(const b of B){b.d(y);y+=b.h+(b.gap??12)+g}return k}};
  const X1=478,X2=1134,top=HEAD,bot=H-FOOT;
  fill(0,0,W,H,"#E5E7EB");fill(0,top,X1,bot-top,"#F9FAFB");fill(X1+3,top,X2-X1-3,bot-top,"#fff");fill(X2+3,top,W-X2-3,bot-top,"#F3F4F6");
  fill(0,0,W,HEAD-4,"#374151");fill(0,HEAD-4,W,4,"#D1D5DB");
  // 見出し
  const src=[[p.authors,`${p.journal} ${p.year}`].filter(Boolean).join(", ")],long=`${p.title} — ${src[0]}`,subs=wid(long,18)<W-100?[long]:[p.title,...src];
  const subH=subs.reduce((a,s)=>a+text(s,50,0,W-100,18,{lh:1.4},false),0);
  let tn=36;while(tn>24&&(S.title.some(t=>wid(t,tn,1)>W-90)||S.title.length*tn*1.32+subH+11>HEAD))tn--;
  const tH=S.title.length*tn*1.32;let y=(HEAD-4-tH-subH-7)/2;
  for(const t of S.title){text(t,20,y,W-40,tn,{b:1,c:"#fff",lh:1.32,mid:1});y+=tn*1.32}y+=7;for(const s of subs)y+=text(s,50,y,W-100,18,{c:"#E5E7EB",lh:1.4,mid:1});
  for(const[x,w,t]of[[0,X1,"SETTING"],[X1+3,X2-X1-3,"KEY RESULTS"]]){fill(x,top,w,BAR,DARK);one(t,x+24,top+BAR/2+1,22,{b:1,c:"#fff"})}
  // 左
  stack(k=>S.set.map(([i,h,t])=>({h:26*k+text(t,0,0,X1-108,19*k,{lh:1.48},false),d:y=>{icon(i,24,y+2,44);one(h,82,y+13*k,18*k,{b:1,c:SUB});text(t,82,y+26*k,X1-108,19*k,{lh:1.48})}})),top+BAR+14,bot-14,60);
  // 中央
  const cx=X1+27,cw=X2-X1-51,A=[BLUE,GRAY],L=S.key.find(b=>b[0]==="legend")||["","",""],key=k=>{const B=[],K=S.key;
    const two=(b,x,w,y,n)=>{let h=0;const[,t,s,a,z,u,m]=b,dp=v=>v+u,tw=wid(t+" ",n,1);one(t,x,y+15*k,n,{b:1});const fit=tw+wid(s,17*k)<w;if(fit)one(s,x+tw+4,y+16*k,17*k,{c:SUB});else{h=24*k;text(s,x,y+28*k,w,17*k,{c:SUB,lh:1.4})}return{h:h+32*k,a:[+a,+z],l:[dp(a),dp(z)],m:+m}};
    for(let i=0;i<K.length;i++){const b=K[i],t=b[0];
      if(t==="legend"){B.push({h:26*k,d:y=>{let x=cx;if(b[4]){one(b[4],x,y+13*k,19*k,{b:1});x+=wid(b[4],19*k,1)+24}[b[3],b[2]].forEach((s,j)=>{fill(x,y+4*k,18,18,A[j],3);one(s,x+26,y+13*k,18*k);x+=wid(s,18*k)+54})}})}
      else if(t==="bars"){const bh=36*k,lab=Math.min(210,Math.max(...[b=>L[1],b=>L[2]].map(f=>wid(f(),19*k)))+14);const need=wid(b[1]+" ",21*k,1)+wid(b[2],17*k)>=cw?24*k:0;B.push({h:32*k+need+2*(bh+8*k),d:y=>{const q=two(b,cx,cw,y,21*k);let Y=y+q.h;q.a.forEach((v,j)=>{const mw=cw-lab-wid(q.l[j],26*k,1)-14,w=Math.max(4,v/q.m*(cw-lab-Math.max(...q.l.map(s=>wid(s,26*k,1)))-14));text(L[j+1],cx,Y+bh/2-15*k,lab,19*k);fill(cx+lab,Y,Math.min(w,mw),bh,A[j],4);one(q.l[j],cx+lab+w+9,Y+bh/2+1,26*k,{b:1});Y+=bh+8*k})}})}
      else if(t==="half"){const pair=[b];if(K[i+1]&&K[i+1][0]==="half")pair.push(K[++i]);const hw=(cw-26)/2,bh=22*k;B.push({h:32*k+2*(24*k+bh+4*k),d:y=>pair.forEach((b,n)=>{const x=cx+n*(hw+26),q=two(b,x,hw,y,20*k);let Y=y+q.h;q.a.forEach((v,j)=>{one(L[j+1],x,Y+11*k,17*k);Y+=24*k;const w=Math.max(4,v/q.m*(hw-Math.max(...q.l.map(s=>wid(s,21*k,1)))-12));fill(x,Y,w,bh,A[j],3);one(q.l[j],x+w+8,Y+bh/2+1,21*k,{b:1});Y+=bh+4*k})})})}
      else if(t==="row"){const lw=226,pw=78,mx=Math.max(...K.filter(q=>q[0]==="row").flatMap(q=>[+q[3],+q[4]])),bh=19*k,nh=text(b[1],0,0,lw-8,18*k,{b:1,lh:1.35},false),sh=text(b[2],0,0,lw-8,16.5*k,{lh:1.35},false),h=Math.max(nh+sh,2*bh+4)+8;
        B.push({h,gap:4,d:y=>{fill(cx,y-3,cw,1,LINE);const m=y+4;text(b[1],cx,m,lw-8,18*k,{b:1,lh:1.35});text(b[2],cx,m+nh,lw-8,16.5*k,{c:SUB,lh:1.35});[b[3],b[4]].forEach((v,j)=>{const w=v/mx*(cw-lw-pw-66*k),Y=m+j*(bh+3);fill(cx+lw,Y,w,bh,A[j],3);one(v+"%",cx+lw+w+7,Y+bh/2+1,18*k,{b:1})});
          const bad=b[6]==="悪化",sg=b[6];one("P="+b[5],cx+cw,m+(sg?10:bh)*1,17*k,{al:"right",b:!!sg,c:sg?(bad?INK:BLUE):SUB});if(sg)one(sg,cx+cw,m+10+21*k,16*k,{al:"right",b:1,c:bad?INK:BLUE})}})}
      else if(t==="axis"){B.push({h:64*k,d:y=>{one(b[1],cx,y+13*k,19*k,{b:1});one(b[2],cx+wid(b[1],19*k,1)+14,y+14*k,17*k,{c:SUB});for(let j=0;j<=+b[3];j++){const x=cx+cw*j/b[3];fill(Math.min(x,cx+cw-2),y+36*k,2,26*k,GRAY);j<b[3]?one(j+(j===1?"時間":""),x+7,y+50*k,17*k,{c:SUB}):one(j,x-7,y+50*k,17*k,{c:SUB,al:"right"})}}})}
      else if(t==="time"){const mx=+K.find(q=>q[0]==="axis")[3],col=b[2]==="強い"?BLUE:DARK,bh=29*k,tag=b[2]+"推奨",cer="確実性："+b[3],rw=wid(cer,16*k)+wid(tag,15*k,1)+34,nh=text(b[1],0,0,cw-rw,19*k,{b:1,lh:1.4},false);B.push({h:nh+bh+16*k,d:y=>{fill(cx,y-4,cw,1,LINE);const m=y+4;text(b[1],cx,m,cw-rw,19*k,{b:1,lh:1.4});one(cer,cx+cw,m+14*k,16*k,{c:SUB,al:"right"});const tx=cx+cw-wid(cer,16*k)-8,tw=wid(tag,15*k,1)+16;fill(tx-tw,m+2*k,tw,24*k,col,5);one(tag,tx-tw+8,m+14.5*k,15*k,{b:1,c:"#fff"});
          const Y=m+nh+5*k,w=cw*b[4]/mx;for(let j=1;j<mx;j++)fill(cx+cw*j/mx,Y,2,bh,LINE);fill(cx,Y,w,bh,col,4);one(b[5],cx+10,Y+bh/2+1,17*k,{b:1,c:"#fff"});if(b[6]){const sw=wid(b[6],17*k,1);fill(cx+w+4,Y,sw+10,bh,"#fff");one(b[6],cx+w+9,Y+bh/2+1,17*k,{b:1,c:col})}}})}
      else if(t==="box"){const G=[b];while(K[i+1]&&K[i+1][0]==="box")G.push(K[++i]);const kw=Math.max(...G.map(g=>wid(g[1],18*k,1)))+16,hs=G.map(g=>text(g[2],0,0,cw-36-kw,18*k,{lh:1.6},false));B.push({h:hs.reduce((a,z)=>a+z,0)+24,d:y=>{fill(cx,y,cw,hs.reduce((a,z)=>a+z,0)+24,"#EFF6FF",12);let Y=y+12;G.forEach((g,j)=>{text(g[1],cx+18,Y,kw,18*k,{b:1,c:BLUE,lh:1.6});text(g[2],cx+18+kw,Y,cw-36-kw,18*k,{lh:1.6});Y+=hs[j]})}})}
      else if(t==="note")B.push({h:text(b[1],0,0,cw,16.5*k,{lh:1.5},false),d:y=>text(b[1],cx,y,cw,16.5*k,{c:SUB,lh:1.5})})}
    return B};stack(key,top+BAR+14,bot-14,64);
  // 右
  const rx=X2+27,rw=W-rx-24;stack(k=>[["DISCUSSION",S.dis],["LIMITATION",S.lim,1],["CONCLUSION",S.con]].map(([h,T,li])=>{const n=22*k,go=(y,on)=>{let Y=y+40*k;for(const t of T){if(li&&on){c.fillStyle=INK;c.beginPath();c.arc(rx+7,Y+n*.8,3.2,0,7);c.fill()}Y+=text(t,rx+(li?22:0),Y,rw-(li?22:0),n,{lh:1.6},on)+(li?7*k:0)}return Y-y};return{h:go(0,false),gap:16,d:y=>{fill(rx,y,7,28*k,BLUE);one(h,rx+19,y+15*k,22*k,{b:1});go(y,true)}}}),top+20,bot-20,60);
  one("AIが作成した解説です。診療に使う前に原文を確認してください。",24,H-FOOT/2+1,15,{c:SUB});if(p.doi)one("doi:"+p.doi,W-24,H-FOOT/2+1,15,{c:SUB,al:"right"});
  return cv}
