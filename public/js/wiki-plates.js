/* Parametric plates. Each slice hides the lines behind it, like a woodcut. */
(function () {
  'use strict'
  const TAU = 2 * Math.PI, {sin,cos} = Math
  function ribbon(angle, tilt, roll, w, twists=1) {
    function point(t,v) {
      const theta = t*twists/2 + angle
      const r = 1 + w*v*cos(theta)
      const x=r*cos(t), y=r*sin(t), z=w*v*sin(theta)
      const m = y*sin(tilt)-z*cos(tilt)
      return [x*cos(roll) - m*sin(roll), x*sin(roll) + m*cos(roll), y*cos(tilt)+z*sin(tilt)]
    }
    return draw(point,180,22)
  }
  function draw(point,n,k) {
    let slices=[],u0=100,v0=100,u1=-100,v1=-100
    for(let i=0;i<=n;i++){
      let t=TAU*i/n
      let line=[]
      for(let j=0;j<=k;j++){
        const a=point(t,2*j/k-1)
        u0=Math.min(a[0],u0);u1=Math.max(a[0],u1)
        v0=Math.min(a[1],v0);v1=Math.max(a[1],v1)
        line.push(a)
      }
      slices.push(line)
    }
    const scale=460/(u1-u0), h=(v1-v0)*scale+20
    const xy=p=>Math.round((p[0]-u0)*scale*10+100)/10+','+Math.round((p[1]-v0)*scale*10+100)/10
    const cuts=slices.slice(1).map((b,i)=>{
      const a=slices[i], t=TAU*i/n, depth=(a[k/2][2]+b[k/2][2])/2
      const cross=xy(a[0])+' '+xy(a[k])
      const shape='M'+cross+' '+xy(b[k])+' '+xy(b[0])+'Z'
      let lines='',outline=''
      for(let j=0;j<=k;j++){
        let s='M'+xy(a[j])+' '+xy(b[j])
        if(j===0||j===k)outline+=s
        else lines+=s
      }
      const hatch=i%3===0?'M'+cross:''
      const val=1.6+0.55*sin(2*t+1.1)+.19*sin(5*t)
      return [depth,'<path d="'+shape+'" fill="var(--bg)" stroke="var(--bg)" stroke-width="1.15"/><path d="'+outline+'" stroke-width="3.6"/><path d="'+lines+'" stroke-width="'+val.toFixed(1)+'"/><path d="'+hatch+'" stroke-width="1.1"/>']
    })
    return '<svg aria-hidden="true" viewBox="0 0 480 '+h.toFixed(1)+'" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+cuts.sort((a,b)=>a[0]-b[0]).map(s=>s[1]).join('')+'</svg>'
  }
  function mount(node){
    const p = node.dataset.params ? node.dataset.params.split(',').map(Number) : [1,.48,-.4,.46]
    node.innerHTML=ribbon(...p)
  }
  document.querySelectorAll('[data-engrave]').forEach(mount)

  // Illustrative profiles with equal peak heights and different spreads.
  function profiles() {
    const rows=[]
    for (let j=0;j<=44;j++) {
      const y=1-j/22, row=[]
      for (let i=0;i<=100;i++) {
        const x=i/50-1
        const left=Math.exp(-((x+.52)**2+.34*y*y)/.013)
        const right=Math.exp(-((x-.38)**2+.64*y*y)/.115)
        const u=128+100*x+18*y, v=146-21*y+7*x-124*(left+right)
        row.push(u.toFixed(1)+','+v.toFixed(1))
      }
      rows.push(row)
    }
    let result='<svg viewBox="0 0 256 184" aria-hidden="true" fill="var(--bg)" stroke="currentColor" stroke-width=".71" stroke-linejoin="round">'
    for (let i=1;i<rows.length;i++) {
      const prev=rows[i-1], cur=rows[i]
      result+='<path d="M'+cur.join(' ')+' '+prev.slice().reverse().join(' ')+'Z"/>'
      const grid=cur.map((p,j)=>j%2===0?'M'+p+' '+prev[j]:'').join('')
      result+='<path fill="none" d="'+grid+'"/>'
    }
    return result+'</svg>'
  }
  document.querySelectorAll('[data-profiles]').forEach(node=>{node.innerHTML=profiles()})

  // A double helix seen from the side. Slices are painted from back to front, so a near strand covers a far one.
  // A base pair is two solid halves joined by dots: in the site's notation, dots are a connection.
  const r1 = n => Math.round(n*10)/10
  function helix(o) {
    const at = (s,x) => {
      const t = TAU*(x-o.end[0])/o.pitch + Math.PI/2 + (s ? TAU*(o.end[0]-o.end[1])/o.pitch + Math.PI : 0)
      return [o.y+o.a*sin(t), cos(t)]
    }
    const parts=[], step=o.pitch/o.slices
    for (const s of [0,1]) {
      const count=o.halves*o.slices/2
      for (let i=0;i<count;i++) {
        const xa=o.end[s]-(i+1)*step, xb=o.end[s]-i*step
        const [ya,za]=at(s,xa), [yb,zb]=at(s,xb), depth=(za+zb)/2
        const p=(x,y,v)=>r1(x+v*o.w)+','+r1(y)
        const body='M'+[p(xa,ya,-1),p(xa,ya,1),p(xb,yb,1),p(xb,yb,-1)].join(' ')+'Z'
        let lines='', edge=''
        for (let j=0;j<=o.lines;j++) {
          const v=2*j/o.lines-1, d='M'+p(xa,ya,v)+' '+p(xb,yb,v)
          if (j===0||j===o.lines) edge+=d
          else lines+=d
        }
        const near=(depth+1)/2
        parts.push([depth,'<path d="'+body+'" fill="var(--bg)" stroke="var(--bg)" stroke-width="'+o.halo+'"/><path d="'+edge+'" stroke-width="'+r1(o.ink*(.75+.5*near))+'"/><path d="'+lines+'" stroke-width="'+r1(o.ink*(.28+.42*near))+'"/>'])
      }
    }
    const start=Math.max(...o.end)-o.halves*o.pitch/2
    for (let x=Math.min(...o.end)-o.rung*.55;x>start;x-=o.rung) {
      const [ya,za]=at(0,x), [yb,zb]=at(1,x), gap=yb-ya
      if (Math.abs(gap)<o.a*.62) continue
      const y=f=>r1(ya+f*gap), X=r1(x)
      const bar=(f,g)=>'<path d="M'+X+' '+y(f)+'V'+y(g)+'" stroke="var(--bg)" stroke-width="'+(o.ink*2.6+o.halo)+'"/><path d="M'+X+' '+y(f)+'V'+y(g)+'" stroke-width="'+r1(o.ink*1.5)+'"/>'
      parts.push([za*.7,bar(0,.38)],[zb*.7,bar(.62,1)])
      parts.push([(za+zb)/2,'<path stroke-width="'+r1(o.ink*1.3)+'" d="'+[.44,.5,.56].map(f=>'M'+X+' '+y(f)+'h.01').join('')+'"/>'])
    }
    return parts.sort((a,b)=>a[0]-b[0]).map(q=>q[1]).join('')
  }
  const svg=(w,h,body)=>'<svg aria-hidden="true" viewBox="0 0 '+w+' '+h+'" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>'
  document.querySelectorAll('[data-helix]').forEach(node=>{
    node.innerHTML=svg(256,184,'<g transform="rotate(-27 128 92)">'+
      helix({end:[246,228],halves:4,y:92,a:42,pitch:109,slices:44,w:9.5,lines:7,ink:1.5,halo:1.4,rung:10.4})+'</g>')
  })

  // The strands of the helix come loose. One lies down as the ground; the other builds a sandcastle in a single line.
  function castle(seed) {
    let n=seed>>>0
    const rand=()=>{ n=(n+0x6D2B79F5)|0; let t=Math.imul(n^(n>>>15),1|n); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296 }
    const between=(a,b)=>a+(b-a)*rand()
    const G=266, left=336, right=600
    const towers=3+Math.floor(rand()*2.4), peak=Math.floor(rand()*towers)
    const parts=[]
    for (let i=0;i<towers;i++) {
      parts.push({tower:true,w:between(33,46),h:i===peak?between(158,184):between(88,142),cone:rand()<.4})
      if (i<towers-1) parts.push({w:between(.8,1.3),h:between(46,72)})
    }
    const fixed=parts.reduce((t,p)=>t+(p.tower?p.w:0),0), flex=parts.reduce((t,p)=>t+(p.tower?0:p.w),0)
    let x=left
    for (const p of parts) {
      if (!p.tower) p.w*=(right-left-fixed)/flex
      p.x=x; x+=p.w; p.top=G-p.h
      p.lean=p.tower?p.w*.085:0
    }
    const walls=parts.filter(p=>!p.tower), gate=walls[Math.floor(rand()*walls.length)]
    const side=(p,y,s)=>s<0?p.x+p.lean*(G-y)/p.h:p.x+p.w-p.lean*(G-y)/p.h
    const pt=(a,b)=>' '+r1(a)+','+r1(b)
    let line='', inner=''
    parts.forEach((p,i)=>{
      const before=i?Math.max(parts[i-1].top,p.top):G, after=i<parts.length-1?Math.max(parts[i+1].top,p.top):G
      const a=side(p,p.top,-1), b=side(p,p.top,1)
      if (p.tower) line+=pt(side(p,before,-1),before)
      line+=pt(a,p.top)
      const teeth=p.tower?3:Math.max(2,Math.round(p.w/13)), unit=(b-a)/(2*teeth-1), rise=p.tower?8:6
      const flag=p.tower&&i===parts.findIndex(q=>q.h===Math.max(...parts.map(r=>r.h)))
      const mid=(a+b)/2
      if (p.cone||flag) {
        const tip=p.top-p.w*(p.cone?.95:.55)
        line+=pt(a-4,p.top)+pt(mid,tip)
        if (flag) line+=pt(mid,tip-26)+pt(mid+21,tip-19.5)+pt(mid,tip-13)+pt(mid,tip)
        line+=pt(b+4,p.top)+pt(b,p.top)
        inner+='M'+pt(a,p.top)+pt(b,p.top)
      } else for (let k=0;k<2*teeth-1;k++) {
        const y=k%2?p.top:p.top-rise
        line+=pt(a+k*unit,y)+pt(a+(k+1)*unit,y)
      }
      if (p.tower) {
        line+=pt(b,p.top)+pt(side(p,after,1),after)
        if (before<G) inner+='M'+pt(side(p,before,-1),before)+pt(p.x,G)
        if (after<G) inner+='M'+pt(side(p,after,1),after)+pt(p.x+p.w,G)
        const y=p.top+between(20,28), h=11
        inner+='M'+pt(mid,y)+pt(mid,y+h)
        if (p.h>120) inner+='M'+pt(mid,y+38)+pt(mid,y+38+h)
      }
    })
    // Gate: an arch filled with close lines, the darkest place in the drawing.
    const gw=Math.min(12,gate.w*.3), gx=gate.x+gate.w/2, gh=17
    const arch='M'+r1(gx-gw)+' '+G+'V'+(G-gh)+'a'+r1(gw)+' '+r1(gw)+' 0 0 1 '+r1(2*gw)+' 0V'+G
    let dark=''
    for (let y=G-2.5;y>G-gh-gw+2;y-=3.1) {
      const up=G-gh-y, half=up>0?Math.sqrt(Math.max(0,gw*gw-up*up)):gw
      dark+='M'+r1(gx-half)+' '+r1(y)+'h'+r1(2*half)
    }
    // Sand: grains keep a distance from one another and gather on the shaded side and toward the foot.
    const cell=new Map(), key=(a,b)=>Math.floor(a/6)+':'+Math.floor(b/6)
    let sand=''
    const drop=(gx1,gy1,room)=>{
      const cx=Math.floor(gx1/6), cy=Math.floor(gy1/6)
      for (let i=-1;i<2;i++) for (let j=-1;j<2;j++) for (const q of cell.get((cx+i)+':'+(cy+j))||[])
        if ((q[0]-gx1)**2+(q[1]-gy1)**2<room*room) return
      const k=key(gx1,gy1)
      cell.set(k,(cell.get(k)||[]).concat([[gx1,gy1]]))
      sand+='M'+r1(gx1)+' '+r1(gy1)+'h.5'
    }
    for (const p of parts) for (let i=0;i<p.w*p.h*.55;i++) {
      const u=rand(), y=p.top+4+(p.h-7)*rand(), a=side(p,y,-1), b=side(p,y,1)
      const shade=p.tower?Math.max(.05,(u-.28)*1.75):.36, low=(y-p.top)/p.h
      if (rand()>shade*(.55+.6*low)) continue
      const gx1=a+3+(b-a-6)*u
      if (p===gate && Math.abs(gx1-gx)<gw+3 && y>G-gh-gw-3) continue
      drop(gx1,y,2.7)
    }
    for (let i=0;i<420;i++) {
      const gx1=between(300,630), d=rand()
      drop(gx1,G+5+22*d*d,5.4-1.6*(1-d))
    }
    return {line,inner,arch,dark,sand,G,left,right}
  }
  function loosen(node, seed) {
    const o={end:[262,244],halves:4,y:128,a:50,pitch:117,slices:44,w:9.5,lines:5,ink:1.75,halo:1.8,rung:11.6}
    const c=castle(seed), low=o.y+o.a, high=o.y-o.a, G=c.G
    const ground='M'+o.end[0]+' '+low+'C'+(o.end[0]+34)+' '+low+' 270 '+(G+9)+' 322 '+(G+9)+'C400 '+(G+9)+' 520 '+(G+5)+' 632 '+(G+9)
    const made='M'+o.end[1]+' '+high+'C'+(o.end[1]+66)+' '+high+' 268 '+G+' '+c.left+' '+G+'L'+c.line.trim()+' '+c.right+','+G+'C'+(c.right+12)+' '+G+' '+(c.right+20)+' '+(G+2)+' 632 '+(G+1)
    node.innerHTML=svg(640,300,'<g data-given>'+helix(o)+'<path d="'+ground+'" stroke-width="2.5"/></g>'+
      '<path data-made pathLength="1" d="'+made+'" stroke-width="2.5"/>'+
      '<g data-grain><path d="'+c.sand+'" stroke-width="1.75"/><path d="'+c.inner+'" stroke-width="1.3"/><path d="'+c.arch+'" stroke-width="1.7"/><path d="'+c.dark+'" stroke-width="1.7"/></g>')
  }
  document.querySelectorAll('[data-sandcastle]').forEach(node=>{
    loosen(node, Number(node.dataset.sandcastle))
    const button=node.closest('.wk-scene')?.querySelector('.wk-rebuild')
    if (!button) return
    button.hidden=false
    button.addEventListener('click',()=>{
      loosen(node, Math.floor(Math.random()*4294967296))
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      node.querySelector('[data-made]').animate(
        [{strokeDasharray:'1 1',strokeDashoffset:1},{strokeDasharray:'1 1',strokeDashoffset:0}],{duration:1500,easing:'cubic-bezier(.45,0,.3,1)'})
      node.querySelector('[data-grain]').animate([{opacity:0},{opacity:0,offset:.62},{opacity:1}],{duration:2100,easing:'ease-out'})
    })
  })
})()
