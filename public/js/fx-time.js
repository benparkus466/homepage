/* One clock for every price. The English page starts in UTC and lets the reader choose a zone.
   A page without the selector uses the zone of the reader's own device. */
(() => {
  const selector=document.getElementById('fx-zone');
  const local=Intl.DateTimeFormat().resolvedOptions().timeZone;
  let format;
  function setZone(zone){
    format=new Intl.DateTimeFormat('en-GB',{timeZone:zone,month:'2-digit',day:'2-digit',
      hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  }
  window.fxClock=(time,seconds=false)=>{
    const d=Object.fromEntries(format.formatToParts(new Date(time*1000)).map(p=>[p.type,p.value]));
    return d.month+'.'+d.day+' '+d.hour+':'+d.minute+(seconds?':'+d.second:'');
  };
  // The currency market is open from Sunday 17:00 to Friday 17:00 in New York.
  const newYork=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'2-digit',hourCycle:'h23'});
  window.fxOpen=()=>{
    const {weekday,hour}=Object.fromEntries(newYork.formatToParts(new Date()).map(p=>[p.type,p.value]));
    return weekday==='Sun'?hour>=17:weekday==='Fri'?hour<17:weekday!=='Sat';
  };
  if(!selector){ setZone(local); return; }
  const zones=['UTC',local,'America/New_York','America/Chicago','America/Los_Angeles','Europe/London','Europe/Paris',
    'Asia/Tokyo','Asia/Singapore','Asia/Seoul','Australia/Sydney',...(Intl.supportedValuesOf?.('timeZone')||[])];
  for(const id of new Set(zones)) if(id&&id!=='UTC') selector.add(new Option(id.replaceAll('_',' '),id));
  function change(){
    setZone(selector.value);
    selector.style.width=(selector.selectedOptions[0].text.length+4)+'ch';
    try{localStorage.setItem('parkus-fx-zone',selector.value)}catch{}
    document.dispatchEvent(new Event('fx-zone'));
  }
  try{
    const saved=localStorage.getItem('parkus-fx-zone');
    if(zones.includes(saved))selector.value=saved;
  }catch{}
  selector.addEventListener('change',change);
  change();
})();
