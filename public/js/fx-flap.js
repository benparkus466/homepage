/* Split-flap figures. Every [data-flap] remembers its last text. When a refresh changes a character,
   that cell turns through the digits in between, as the drum of a departure board does.
   The page text is always the final figure, so a screen reader or a copy never sees a half-turned one. */
(() => {
  'use strict';
  const STEP=62, LAG=24, REEL='0123456789';
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const memory=new Map();
  let turning=[], frame=0;

  function drum(from,to){
    const a=REEL.indexOf(from), b=REEL.indexOf(to);
    if(b>=0&&from===' ')return [' ',...REEL.slice(0,b+1)];
    if(b<0||a<0)return [from,to];
    const out=[from];
    for(let i=a;i!==b;)out.push(REEL[i=(i+1)%10]);
    return out;
  }
  const layer=(name)=>{
    const el=document.createElement('i');
    el.className=name;
    el.setAttribute('aria-hidden','true');
    return el;
  };
  function show(el,char){ if(el.dataset.c!==char)el.dataset.c=char; }

  function build(el,note,now,seen){
    const text=note.text, from=note.from.padStart(text.length,' ').slice(-text.length);
    const tiles=el.classList.contains('tiles');
    const last=[...text].reduce((end,c,i)=>c===from[i]?end:Math.max(end,i*LAG+(drum(from[i],c).length-1)*STEP),0);
    const live=seen&&!still.matches&&now-note.at<last;
    if(!live&&!tiles)return;
    const cells=[...text].map((char,i)=>{
      const cell=document.createElement('span');
      cell.className='fl'+(/\d/.test(char)?'':' fl--mark');
      cell.textContent=char;
      if(live&&char!==from[i]){
        const parts=[layer('fl__top'),layer('fl__low'),layer('fl__flap')];
        cell.append(...parts);
        cell.classList.add('is-turning');
        turning.push({cell,parts,seq:drum(from[i],char),start:note.at+i*LAG});
      }
      return cell;
    });
    el.replaceChildren(...cells);
    if(live&&!tiles)turning.push({el,text,start:note.at+last+STEP});
  }

  function tick(now){
    turning=turning.filter(t=>{
      if(t.el){
        if(!t.el.isConnected)return false;
        if(now<t.start)return true;
        t.el.textContent=t.text;
        return false;
      }
      if(!t.cell.isConnected)return false;
      const at=Math.max(0,(now-t.start)/STEP), k=Math.floor(at);
      const [top,low,flap]=t.parts;
      if(k>=t.seq.length-1){
        for(const p of t.parts)p.remove();
        t.cell.classList.remove('is-turning');
        return false;
      }
      const p=at-k, falling=p<.5;
      show(top,t.seq[k+1]); show(low,t.seq[k]); show(flap,t.seq[falling?k:k+1]);
      flap.classList.toggle('is-low',!falling);
      flap.style.transform='perspective(4em) rotateX('+(falling?-180*p:180-180*p).toFixed(1)+'deg)';
      return true;
    });
    frame=turning.length?requestAnimationFrame(tick):0;
  }

  // quiet: take the new text without turning (typing in a field is not a price update).
  window.fxFlap=(root,quiet=false)=>{
    const now=performance.now();
    const all=root.matches?.('[data-flap]')?[root]:[...root.querySelectorAll('[data-flap]')];
    // Measure first, then write: only figures on the screen turn.
    const seen=all.map(el=>{ const b=el.getBoundingClientRect(); return b.height>0&&b.bottom>0&&b.top<innerHeight; });
    for(const [i,el] of all.entries()){
      const key=el.dataset.flap, text=el.textContent, old=memory.get(key);
      if(!old||old.text!==text)memory.set(key,{from:quiet?text:old?old.text:'',text,at:now});
      build(el,memory.get(key),now,seen[i]);
    }
    if(!frame&&turning.length)frame=requestAnimationFrame(tick);
  };
})();
