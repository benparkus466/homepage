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
})()
