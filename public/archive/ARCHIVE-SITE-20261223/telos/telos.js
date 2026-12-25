{
const $=s=>document.querySelector(s), calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), rnd=n=>Math.random()*n|0;

/* ───────── 해변: 누가 보는가 ───────── */
const {name:NAME,eyes:EYES,word:WORD,say:SAY,tool:TOOL}=JSON.parse($('#words').textContent);
const fill=(t,o)=>t.replace(/\{(\w+)\}/g,(_,k)=>o[k]);
const els=Object.fromEntries([...document.querySelectorAll('.e')].map(e=>[e.dataset.id,e]));
let eye=null;
const nudge=()=>{for(const [k,e] of Object.entries(els)){if(k==='sea')continue;const t=e.querySelector('.tag');t.style.setProperty('--nudge','0px');
  const r=t.getBoundingClientRect(),w=root.clientWidth;if(r.width)t.style.setProperty('--nudge',Math.max(8-r.left,0)-Math.max(r.right-w+8,0)+'px')}};
const root=document.documentElement;
const centre=e=>{const r=e.getBoundingClientRect(),s=$('#scene').getBoundingClientRect();return[r.left+r.width/2-s.left,Math.max(0,r.top+r.height/2-s.top)]};
function look(id,say){
  if(id===eye)return; eye=id;
  const from=id?centre(els[id]):[0,0], view=EYES[id]||{}, said=[];
  for(const [k,e] of Object.entries(els)){
    const [x,y]=centre(e), tag=e.querySelector('.tag'), v=view[k];
    e.style.setProperty('--wait',id&&k!==id&&!calm?(Math.hypot(x-from[0],y-from[1])/1500).toFixed(2)+'s':'0s');
    e.dataset.v=k===id?'self':v?v[0]:'';
    if(k===id) tag.textContent=fill(SAY.eye,{who:NAME[k]});
    else if(v){tag.textContent=`${WORD[v[0]]}: ${v[1]}`;said.push(fill(SAY.each,{who:NAME[k],how:WORD[v[0]]}))}
  }
  nudge();
  if(id&&!calm){const r=$('#ring'),b=r.parentNode.offsetTop;r.style.left=from[0]+'px';r.style.top=from[1]-b+'px';r.classList.remove('go');void r.offsetWidth;if(EYES[id])r.classList.add('go')}
  if(say) $('#live').textContent=id?`${fill(SAY.eye,{who:NAME[id]})}. ${said.join(', ')||SAY.none}.`:'';
}

/* 풀은 해를 향한다 */
let sun=72, lean=0;
const blades=[...Array(17)].map((_,i)=>({b:80+(i-8)*3.4,h:88+((i*37)%60),s:(i-8)*4.6,w:6+(i%3)*1.6,c:['var(--d)','var(--c)','var(--l)'][i%3]}));
function grass(){
  $('#grass').innerHTML=blades.map(({b,h,s,w,c})=>{const tx=b+s+lean*h*.62,ty=170-h+Math.abs(lean)*h*.16,mx=b+s*.35+lean*h*.08,my=170-h*.55;
    return`<path d="M${b-w} 170Q${mx-w} ${my} ${tx} ${ty}Q${mx+w} ${my} ${b+w} 170Z" fill="${c}"/>`}).join('');
}
const want=()=>{const px=parseFloat(getComputedStyle(els.plant).getPropertyValue('--x'));return clamp((sun-px)/34,-1.25,1.25)};
let bending=0;
function bend(){const d=want()-lean;if(Math.abs(d)<.004||calm){lean+=d;grass();bending=0;return}lean+=d*.09;grass();bending=requestAnimationFrame(bend)}
function setSun(v){sun=clamp(v,4,96);root.style.setProperty('--sun',sun.toFixed(1));if(!bending)bending=requestAnimationFrame(bend)}
let drag=null;
els.sun.addEventListener('pointerdown',e=>{drag={x:e.clientX,s:sun,moved:false};els.sun.setPointerCapture(e.pointerId)});
els.sun.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>5)drag.moved=true;if(drag.moved)setSun(drag.s+dx/innerWidth*100)});
els.sun.addEventListener('pointerup',()=>{const m=drag&&drag.moved;drag=m?null:null;els.sun.dataset.skip=m?1:''});
els.sun.addEventListener('pointercancel',()=>{drag=null});
els.sun.addEventListener('keydown',e=>{const d={ArrowLeft:-5,ArrowRight:5}[e.key];if(d){e.preventDefault();setSun(sun+d)}});
for(const [k,e] of Object.entries(els)) e.addEventListener('click',()=>{if(e.dataset.skip){e.dataset.skip='';return}look(k===eye?null:k,true)});
setSun(72); lean=want(); grass();

/* 글이 수평선을 넘을 때 눈이 바뀐다 */
const steps=[...document.querySelectorAll('.step')]; let at=-1;
function follow(){
  let n=0; const line=innerHeight*.42;
  steps.forEach((s,i)=>{if(s.getBoundingClientRect().top<line)n=i});
  if(n!==at){at=n;look(steps[n].dataset.eye||null,false)}
}
addEventListener('scroll',follow,{passive:true}); addEventListener('resize',()=>{follow();setSun(sun);nudge()});

/* 모래결 */
{const c=document.createElement('canvas');c.width=c.height=220;const x=c.getContext('2d');
 for(let i=0;i<2600;i++){x.fillStyle=Math.random()<.5?'rgba(20,19,17,.30)':'rgba(255,255,255,.55)';x.fillRect(rnd(220),rnd(220),1,1)}
 $('#grain').style.backgroundImage=`url(${c.toDataURL()})`}

/* ───────── 모래밭 ───────── */
const cv=$('#beach'), ctx=cv.getContext('2d'), pit=$('#pit'), other=$('#other'), note=$('#note');
let W=0,H=0,C=3,u=1,g,tp,base,img,px,total=0,jobs=[],wave=null,tool='pour',ptr=null,down=false,ask=false;
let plan=[],their=[0,0],wronged=false,mended=0,broken=0,lastAct=-1e9,firstBuild=0,waves=0,tick=0,seen=false,state='non',curX=0;
const DRY=[[255,198,0],[247,186,0],[255,212,58],[236,172,0]], WET=[[222,150,0],[210,138,0],[230,162,14],[200,130,0]];
const SHAPES={
  tower:{w:22,h:44,f:(x,y,w,h)=>Math.abs(x-(w-1)/2)<=w/2-y*.045&&(y<h-5||(x+1)%9<6)},
  gate:{w:42,h:34,f:(x,y,w,h)=>{const d=Math.abs(x-(w-1)/2);return!(d<8&&y<12+8-d)&&(y<h-5||x%9<6)}},
  wall:{w:46,h:18,f:(x,y,w,h)=>y<h-5||(x+1)%9<6},
  cone:{w:24,h:26,f:(x,y,w,h)=>Math.abs(x-(w-1)/2)<=(h-y)/h*w/2}
};
const cells=k=>{const s=SHAPES[k],w=Math.round(s.w*u),h=Math.round(s.h*u),o=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(s.f(x/u,y/u,s.w,s.h))o.push([x-(w>>1),y]);return{o,w,h}};
const grainOf=t=>(rnd(4)<<2)|t;
const surf=x=>{for(let y=0;y<H;y++){const i=y*W+x;if(g[i]&&(y>=H-2||(g[i+W]&&g[i+2*W])))return y}return H-1};
const count=()=>{let n=0;for(let i=0;i<g.length;i++)if(g[i])n++;return n};
let store=0,ms=0;
window.telosSand=()=>({total,now:count()+store,store,ms:+ms.toFixed(1),state,wronged,waves,W,H});

function reset(){
  const r=pit.getBoundingClientRect(); C=r.width<700?2:3; W=Math.round(r.width/C); H=Math.round(r.height/C);
  cv.width=W; cv.height=H; u=Math.max(.74,Math.min(H/190,W/330));
  g=new Uint8Array(W*H); tp=new Int16Array(W); base=new Int16Array(W); img=ctx.createImageData(W,H); px=img.data;
  for(let x=0;x<W;x++){base[x]=Math.round(H*(.33-.21*x/W)+2.2*Math.sin(x/23)+1.4*Math.sin(x/9+1));for(let y=H-base[x];y<H;y++)g[y*W+x]=grainOf(1)}
  store=Math.round(count()*1.4); total=count()+store; g.ready=false; jobs=[]; wave=null; wronged=false; broken=mended=0; ptr=null;
  const gw=cells('gate').w,tw=cells('tower').w, cx=Math.round(Math.max(W*.15,gw/2+tw+3));
  const off=(gw+tw)/2-1|0;
  plan=[['gate',cx],['tower',cx-off],['tower',cx+off],['cone',cx-off],['cone',cx+off]].map(([k,x])=>({k,x,up:false}));
  their=[Math.max(0,cx-off-tw),cx+off+tw]; curX=Math.round(W*.65);
  for(const p of plan){stamp(p.k,p.x,true);p.up=true}
  for(let k=0;k<90;k++)sandStep(); g.ready=true;
  other.style.left=(their[1]-tw*.35)*C+'px'; kid();
  say();
}
const theirs=x=>x>=their[0]&&x<=their[1];
/* 새 모래는 없다. 대부분은 화면 밖 해변에서, 나머지는 보이는 땅에서 온다. 파도가 도로 가져간다 */
function take(x0,r){
  if(store>0&&(!g.ready||Math.random()<.85)){store--;return true}
  for(let k=0;k<60;k++){let x=-1,y=H;const m=rnd(W);
    for(let c=Math.max(0,m-4);c<=Math.min(W-1,m+4);c++){if(Math.abs(c-x0)<r||theirs(c))continue;let t=0;while(t<H&&!g[t*W+c])t++;if(t<y){y=t;x=c}}
    if(x<0)continue; if(y>H-H*.05)continue; const i=y*W+x; if((g[i]&3)===2)continue; g[i]=0;return true}
  return false}
function footing(k,x){
  const s=cells(k); let top=H; const set=new Set(s.o.filter(c=>c[1]<2).map(c=>c[0]));
  const f=[...set].map(dx=>x+dx).filter(X=>X>=0&&X<W).map(surf).sort((a,b)=>a-b);
  if(f.length)top=f[f.length*.25|0]; return{s,top,set}}
function stamp(k,x,now){
  if(!now){jobs.push({k,x,i:0});return}
  const r=cells(k).w*.8+6;
  for(const[X,Y]of shape(k,x)){const i=Y*W+X;if(!g[i]&&take(x,r))g[i]=grainOf(2)}
}
function shape(k,x){ /* 앞의 것이 다 쌓인 뒤에 그 위를 재서 놓는다 */
  const{s,top,set}=footing(k,x), list=[];
  for(const dx of set){const X=x+dx;if(X<0||X>=W)continue;const f=surf(X);if(f-top<60*u)for(let y=f-1;y>=top;y--)list.push([X,y])}
  for(const [dx,dy] of s.o){const X=x+dx,Y=top-1-dy;if(X>=0&&X<W&&Y>=0)list.push([X,Y])}
  return list;
}
function build(x,y){
  if(tool==='pour'){for(let k=0;k<Math.ceil(16*u);k++){const X=x+rnd(9)-4,Y=clamp(y+rnd(7)-3,0,H-1);if(X<0||X>=W)continue;const i=Y*W+X;if(!g[i]&&take(x,Math.min(40,W*.12)))g[i]=grainOf(1)}}
  did(x,tool==='pour'?16:400);
}
function did(x,n){
  lastAct=performance.now(); if(!firstBuild)firstBuild=lastAct;
  if(wronged&&theirs(x)){mended+=n;set('back');if(mended>1100){wronged=false;broken=mended=0;setTimeout(()=>{if(state==='back')set('act')},3200)}}
  else set(wronged?'anti':'act');
}
function stomp(x,y){
  const r=Math.round(13*u); let hit=0;
  for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
    if(dx*dx+dy*dy>r*r)continue;const X=x+dx,Y=y+dy;if(X<0||X>=W||Y<0||Y>=H)continue;const i=Y*W+X,v=g[i];if(!v)continue;
    if((v&3)===2){g[i]=(v&~3)|1;if(theirs(X))hit++}
    if(Y<H-base[X]&&Math.random()<.3){const T=clamp(X+rnd(60*u)-(30*u|0),0,W-1),s=surf(T)-1;if(s>=0&&!g[s*W+T]){g[s*W+T]=g[i];g[i]=0}}
  }
  lastAct=performance.now();
  if(hit){broken+=hit;if(broken>40){wronged=true;mended=0;for(const p of plan)p.up=false;set('anti')}}
}
function set(s){if(s===state)return;state=s;for(const li of $('#four').children)li.classList.toggle('on',li.dataset.s===s)}
const say=()=>{note.textContent=fill(waves?SAY.after:SAY.count,{n:total.toLocaleString(document.documentElement.lang)})};
function surge(){if(!wave)wave={t:0}}
const level=x=>{const a=wave?Math.sin(Math.PI*Math.min(1,wave.t/7))**1.5:0;const L=H*(.205+.47*a);return H-L+Math.sin(x/17+tick/14)*1.6+Math.sin(x/41-tick/22)*2.4};

function sandStep(){
  const dir=tick&1;
  for(let y=H-2;y>=0;y--)for(let k=0;k<W;k++){
    const x=dir?k:W-1-k,i=y*W+x,v=g[i]; if(!v)continue; const b=i+W;
    if((v&3)===2){if(!g[b]&&!(x>0&&g[b-1])&&!(x<W-1&&g[b+1]))g[i]=(v&~3)|1;continue}
    if(!g[b]){g[b]=v;g[i]=0;continue}
    const d=Math.random()<.5?1:-1;
    if(x+d>=0&&x+d<W&&!g[b+d]&&!g[i+d]){g[b+d]=v;g[i]=0}
    else if(x-d>=0&&x-d<W&&!g[b-d]&&!g[i-d]){g[b-d]=v;g[i]=0}
  }
}
function wash(){
  for(let x=0;x<W;x++){tp[x]=surf(x)}
  for(let k=0;k<W*14;k++){
    const x=rnd(W),y=tp[x];if(y<level(x)||y>=H-1)continue;const i=y*W+x;
    if((g[i]&3)===2){if(Math.random()<.5)g[i]=(g[i]&~3)|1;continue}
    const t=x+rnd(25)-12;if(t<0||t>=W||t===x)continue;
    if((H-y-base[x])>(H-tp[t]-base[t])+1){const j=(tp[t]-1)*W+t;if(tp[t]>0&&!g[j]){g[j]=g[i];g[i]=0;tp[t]--;tp[x]++}}
  }
  for(let k=0;k<W*H*.02;k++){const i=rnd(W*H);if((g[i]&3)===2&&(i/W|0)>level(i%W))g[i]=(g[i]&~3)|1}
}
function ebb(){ /* 원래 높이보다 쌓인 모래는 물러나는 파도에 실려 나간다 */
  const full=total-Math.round(total/2.4);
  for(let k=0;k<W*5&&store<full;k++){const x=rnd(W),y=surf(x);if(y>level(x)-2&&H-y>base[x]&&(g[y*W+x]&3)===1){g[y*W+x]=0;store++}}
}
function others(now){
  if(wronged||wave||jobs.length||tick%70)return;
  for(const p of plan)if(!p.up){stamp(p.k,p.x,false);p.up=true;return}
}
function draw(){
  let hi=[H,-1];const deep=wave?Math.min(1,3*Math.sin(Math.PI*Math.min(1,wave.t/7))):0;
  for(let x=0;x<W;x++){
    const wy=level(x);
    for(let y=0;y<H;y++){
      const i=y*W+x,j=i*4,v=g[i];let c;
      if(v){const wet=(v&3)===2;c=(wet?WET:DRY)[v>>2];
        const air=y&&!g[i-W];let f=air?1.1:(x&&!g[i-1]&&wet?1.07:(x<W-1&&!g[i+1]&&wet?.82:1));
        px[j]=Math.min(255,c[0]*f);px[j+1]=Math.min(255,c[1]*f);px[j+2]=c[2]+(air?28:0);px[j+3]=255;
        if(wet&&!theirs(x)&&y<hi[0]&&g[i+W])hi=[y,x];
        if(deep&&y>wy){const q=1-.42*deep,z=62*deep;px[j]=px[j]*q+z;px[j+1]=px[j+1]*q+z;px[j+2]=px[j+2]*q+z}
      }else if(y>wy){const e=y-wy<2.2;px[j]=e?255:160;px[j+1]=e?255:159;px[j+2]=e?255:155;px[j+3]=e?255:215}
      else px[j+3]=0;
    }
  }
  ctx.putImageData(img,0,0);
  ctx.fillStyle='#151412';
  const flag=(x,y)=>{const n=Math.round(13*u);ctx.fillRect(x,y-n,1,n);for(let k=0;k<6;k++)ctx.fillRect(x+1,y-n+k,Math.round((6-Math.abs(k-2.5)*1.9)*u*1.1),1)};
  if(hi[1]>=0&&H-hi[0]-base[hi[1]]>8)flag(hi[1],hi[0]);
  if(!wronged&&!wave&&plan[4].up&&!jobs.length){const x=plan[4].x;flag(x,surf(x))}
  if(ptr&&!wave){
    if(SHAPES[tool]){const f=footing(tool,ptr[0]);ctx.fillStyle='rgba(21,20,18,.26)';for(const[dx,dy]of f.s.o)ctx.fillRect(ptr[0]+dx,f.top-1-dy,1,1)}
    else if(tool==='stomp'){ctx.strokeStyle='rgba(21,20,18,.7)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(ptr[0],ptr[1],13*u,0,7);ctx.stroke()}
  }
}
function kid(){
  const ox=clamp(their[1]+6,0,W-1),y=Math.min(surf(ox)+3,wave?level(ox)+16*u:H);
  other.classList.toggle('sad',wronged);
  other.style.transform=`translateY(${(y*C-other.offsetHeight).toFixed(1)}px)`;
}
let prev=0;
function frame(now){
  if(!seen)return; const dt=Math.min(.1,(now-prev)/1000||.016),t0=performance.now();prev=now;tick++;
  const j=jobs[0];
  if(j){j.list=j.list||shape(j.k,j.x);const r=cells(j.k).w*.8+6;
    for(let k=Math.max(8,j.list.length*dt/.28);k>0&&j.i<j.list.length;k--,j.i++){const[X,Y]=j.list[j.i],i=Y*W+X;if(!g[i]&&take(j.x,r))g[i]=grainOf(2)}
    if(j.i>=j.list.length)jobs.shift()}
  if(down&&ptr&&!wave){if(tool==='pour')build(...ptr);else if(tool==='stomp')stomp(...ptr)}
  for(let k=clamp(Math.round(dt*180),1,9);k>0;k--)sandStep();
  if(wave){wave.t+=dt;wash();if(wave.t>2.6)ebb();if(wave.t>=7){wave=null;waves++;for(const p of plan)p.up=false;firstBuild=0;say()}}
  else if(!calm&&firstBuild&&now-firstBuild>45000&&!down)surge();
  others(now);
  if(!wronged&&state!=='non'&&now-lastAct>9000)set('non');
  kid(); draw(); ms+=(performance.now()-t0-ms)*.05; requestAnimationFrame(frame);
}
const spot=e=>{const r=cv.getBoundingClientRect();return[clamp((e.clientX-r.left)/r.width*W|0,0,W-1),clamp((e.clientY-r.top)/r.height*H|0,0,H-1)]};
cv.addEventListener('pointerdown',e=>{ptr=spot(e);down=true;if(e.pointerType==='mouse')cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{ptr=spot(e)});
cv.addEventListener('pointerup',e=>{if(down&&SHAPES[tool]&&!wave){stamp(tool,ptr[0],false);build(...ptr)}down=false;if(e.pointerType!=='mouse')ptr=null});
cv.addEventListener('pointercancel',()=>{down=false;ptr=null});
cv.addEventListener('pointerleave',()=>{if(!down)ptr=null});
cv.addEventListener('keydown',e=>{
  const d={ArrowLeft:-4,ArrowRight:4}[e.key];
  if(d){e.preventDefault();curX=clamp(curX+d,0,W-1);ptr=[curX,tool==='pour'?H*.3|0:surf(curX)]}
  if(e.key===' '||e.key==='Enter'){e.preventDefault();if(wave)return;const p=[curX,tool==='pour'?H*.3|0:surf(curX)];ptr=p;
    if(SHAPES[tool]){if(!e.repeat){stamp(tool,p[0],false);build(...p)}}else if(tool==='pour')for(let k=0;k<6;k++)build(...p);else stomp(...p)}
});

/* 도구 */
const icon=(k)=>{const c=document.createElement('canvas');c.width=48;c.height=46;c.setAttribute('aria-hidden','true');const x=c.getContext('2d');
  const on=getComputedStyle(document.body).color;x.fillStyle='#d99400';
  if(SHAPES[k]){const s=SHAPES[k],ox=(48-s.w)/2|0;for(let yy=0;yy<s.h;yy++)for(let xx=0;xx<s.w;xx++)if(s.f(xx,yy,s.w,s.h))x.fillRect(ox+xx,45-yy,1,1)}
  else if(k==='pour'){for(let yy=0;yy<16;yy++)x.fillRect(24-yy*1.3,30+yy,yy*2.6,1);for(let i=0;i<34;i++)x.fillRect(22+(i*7)%5,i,2,1)}
  else if(k==='stomp'){x.beginPath();x.ellipse(24,20,9,14,0,0,7);x.ellipse(24,39,7,6,0,0,7);x.fill()}
  else{x.fillStyle='#8f8e8a';for(let xx=0;xx<48;xx++){const h=16+10*Math.sin(xx/7);x.fillRect(xx,46-h,1,h)}}
  return c};
for(const [k,n] of ['pour',...Object.keys(SHAPES),'stomp','wave'].map(k=>[k,TOOL[k]])){
  const b=document.createElement('button');b.type='button';b.id='t-'+k;b.append(icon(k),n);
  if(k==='wave')b.onclick=surge;
  else{b.setAttribute('aria-pressed',k===tool);b.onclick=()=>{tool=k;for(const o of $('#tools').children)if(o.hasAttribute('aria-pressed'))o.setAttribute('aria-pressed',o===b)}}
  $('#tools').append(b);
}
const watch=new IntersectionObserver(([e])=>{const was=seen;seen=e.isIntersecting;if(seen&&!was){prev=performance.now();requestAnimationFrame(frame)}});
let size='';
const fit=new ResizeObserver(()=>{const s=pit.clientWidth+'x'+Math.round(pit.clientHeight/40);if(s!==size){size=s;reset();draw()}});
fit.observe(pit); watch.observe(pit);
follow();
}
