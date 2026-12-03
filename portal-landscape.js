(() => {
  "use strict";
  const quarter = 900_000;
  const zone = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Stockholm",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  const asset = /^portal-landscapes\/[a-z0-9-]+\.webp$/;
  const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
  const validNumber=(n,min,max)=>typeof n==="number"&&Number.isFinite(n)&&min<=n&&n<=max;
  function localClock(now) {
    const p = Object.fromEntries(zone.formatToParts(now).filter(x=>x.type!=="literal").map(x=>[x.type,x.value]));
    return { day:[p.year,p.month,p.day].join("-"), minute:60*Number(p.hour)+Number(p.minute) };
  }
  function parse(payload) {
    if (!payload || !Array.isArray(payload.entries)) return null;
    const entries = payload.entries.filter(e=>e&&typeof e.path==="string"&&asset.test(e.path))
      .map(e=>({path:e.path,start:Date.parse(e.start),end:Date.parse(e.end)}))
      .filter(e=>e.start<e.end).sort((a,b)=>a.start-b.start);
    if(payload.schema!==2) return entries.length?{entries,days:new Map()}:null;
    if(!Array.isArray(payload.days)||!payload.days.length) return null;
    const days=new Map();
    for(const d of payload.days) {
      if(!d||typeof d.day!=="string"||!dayPattern.test(d.day)||days.has(d.day)||
         typeof d.place!=="string"||!d.place.trim()||typeof d.night!=="string"||!asset.test(d.night)||
         (d.portraitNightX!==undefined&&!validNumber(d.portraitNightX,20,80))||
         !Array.isArray(d.frames)||!d.frames.length||d.frames[0]?.from!==240) return null;
      let previous=225;
      for(const f of d.frames) {
        if(!f||!Number.isInteger(f.from)||f.from%15||f.from<=previous||f.from>1365||typeof f.path!=="string"||!asset.test(f.path)||
          (f.x!==undefined&&!validNumber(f.x,38,62))||(f.y!==undefined&&!validNumber(f.y,38,62))||
          (f.light!==undefined&&!validNumber(f.light,.85,1.15))) return null;
        previous=f.from;
      }
      days.set(d.day,d);
    }
    return {entries,days};
  }
  function pick(plan,now) {
    const {day,minute}=localClock(now);
    const d=plan.days.get(day);
    if(d){
      const night=minute<240||minute>=1380;
      const slot=Math.floor(minute/15);
      const f=night?null:d.frames.findLast(k=>k.from<=15*slot);
      const position=f?[(f.x??50)+2.5*Math.sin(slot*.48), (f.y??50)+1.4*Math.cos(slot*.39)]:[50,50];
      const light=f?(f.light??1)*(1+.018*Math.sin(.63*slot)):1;
      return {id:day+":"+(night?"night":slot),place:d.place,path:f?.path??d.night,position,portraitX:night?d.portraitNightX:undefined,light,boundary:(Math.floor(now/quarter)+1)*quarter};
    }
    const yesterday=new Date(Date.parse(day+"T00:00:00Z")-86_400_000).toISOString().slice(0,10);
    const priorDay=plan.days.get(yesterday);
    if(priorDay) return {id:day+":fallback",place:priorDay.place,path:priorDay.night,position:[50,50],portraitX:priorDay.portraitNightX,light:1,boundary:(Math.floor(now/quarter)+1)*quarter};
    const current=plan.entries.find(e=>e.start<=now&&now<e.end);
    const previous=plan.entries.findLast(e=>e.end<=now);
    const fallback=previous&&now<previous.end+86_400_000?previous:null;
    const e=current??fallback;
    return {id:e?.path??null,path:e?.path??null,position:[50,50],light:1,boundary:current?.end??Math.min(plan.entries.find(e=>e.start>now)?.start??Infinity,fallback?fallback.end+86_400_000:Infinity)};
  }
  const api={localClock,parse,pick};
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  if(typeof document==="undefined")return;
  const root=document.documentElement;
  const toggle=document.getElementById("portalLandscapeToggle");
  const backdrop=document.getElementById("portalLandscape");
  if(!toggle||!backdrop)return;
  const key="explorations.portalLandscape";
  const prefix=backdrop.getAttribute?.("data-landscape-root")==="../"?"../":"";
  const defaultOn=backdrop.hasAttribute?.("data-landscape-default");
  const preference=(stored)=>stored==="on"||(stored===null&&defaultOn);
  let requested=false,plan={entries:[],days:new Map()},selected=null,loaded=null,pending=null;
  let timer,revision=0,request=0;
  try { requested=preference(localStorage.getItem(key)); } catch {}
  function render(){
    const enabled=requested&&loaded!==null;
    toggle.hidden=selected===null;
    toggle.setAttribute("aria-pressed",String(enabled));
    toggle.setAttribute("aria-label",enabled?"Visa vanlig portal":"Visa landskapsbakgrund");
    backdrop.hidden=!enabled;
    root.toggleAttribute("data-portal-landscape",enabled);
  }
  function visual(frame){
    const pos=frame.portraitX!==undefined&&typeof matchMedia==="function"&&matchMedia("(orientation: portrait)").matches?[frame.portraitX,frame.position[1]]:frame.position;
    backdrop.style.backgroundPosition=pos.map(v=>v.toFixed(2)+"%").join(" ");
    backdrop.style.filter=frame.light===1?"":"brightness("+frame.light.toFixed(3)+")";
  }
  function select(){
    clearTimeout(timer);
    const now=Date.now(), f=pick(plan,now);
    if(Number.isFinite(f.boundary)) timer=setTimeout(()=>{select();void refresh();},Math.max(30,Math.min(f.boundary-now+30,300_000)));
    const prior=selected;
    selected=f.path;
    if(prior!==selected){revision++;pending=null;}
    if(!selected){loaded=null;render();return;}
    render();
    if(!requested)return;
    if(loaded===selected){visual(f);return;}
    if(pending===selected)return;
    const expected=revision,path=selected,picture=new Image();
    pending=path;
    picture.onload=()=>{
      if(expected!==revision||selected!==path)return;
      pending=null;
      backdrop.style.backgroundImage='url("'+prefix+path+'")';
      loaded=path;
      visual(pick(plan,Date.now()));
      render();
    };
    picture.onerror=()=>{if(expected===revision){pending=null;render();}};
    picture.src=prefix+path;
  }
  async function refresh(){
    const ticket=++request;
    try {
      const r=await fetch(prefix+"portal-landscapes/schedule.json",{cache:"no-store"});
      if(!r.ok||ticket!==request)return;
      const result=parse(await r.json());
      if(result&&ticket===request){plan=result;select();}
    }catch{}
  }
  toggle.addEventListener("click",()=>{
    requested=!requested;
    try{localStorage.setItem(key,requested?"on":"off");}catch{}
    select();
  });
  if(typeof window!=="undefined") window.addEventListener("resize",()=>{const f=pick(plan,Date.now());if(loaded&&loaded===f.path)visual(f);});
  if(typeof window!=="undefined")window.addEventListener("storage",e=>{if(e.key===key||e.key===null){requested=preference(e.newValue);select();}});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden){select();void refresh();}});
  void refresh();
  setInterval(()=>{if(!document.hidden)void refresh();},300_000);
})();
