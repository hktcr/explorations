(function(){
'use strict';
const HOUR=3600000;
const good=(x,min=-Infinity,max=Infinity)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max?x:null;
const utc=s=>typeof s==='string'?Date.parse(/(?:Z|[+-]\d\d:\d\d)$/.test(s)?s:s+'Z'):NaN;
const median=v=>{if(!v.length)return null;const a=[...v].sort((a,b)=>a-b),k=a.length>>1;return a.length%2?a[k]:(a[k-1]+a[k])/2;};
const kind={temp:[-90,65],rain:[0,300],wind:[0,150]};
const clean=(k,x)=>good(x,...kind[k]);
function collects(times,rows,extract){
 const m=new Map();
 for(let i=0;i<times.length;i++){const t=utc(times[i]);if(!Number.isFinite(t))continue;
  const r=extract(rows[i],i,t);if(r&&Object.values(r).some(x=>x!==null))m.set(t,r);
 }
 return m;
}
function openMeteo(j){
 const a=j.hourly??{},t=a.time??[];
 return collects(t,t,(_,i)=>({temp:clean('temp',a.temperature_2m?.[i]),wind:clean('wind',a.wind_speed_10m?.[i]),rain:clean('rain',a.precipitation?.[i])}));
}
function met(j){
 const a=j.properties?.timeseries??[];
 const m=collects(a.map(r=>r.time),a,r=>({temp:clean('temp',r.data?.instant?.details?.air_temperature),wind:clean('wind',r.data?.instant?.details?.wind_speed),rain:null}));
 for(const r of a){const t=utc(r.time),v=clean('rain',r.data?.next_1_hours?.details?.precipitation_amount);
  if(!Number.isFinite(t)||v===null)continue;const at=t+HOUR; m.set(at,{temp:null,wind:null,...m.get(at),rain:v});
 }
 return m;
}
function smhi(j){
 const a=j.timeSeries??[];
 return collects(a.map(r=>r.time),a,(r,i,t)=>({temp:clean('temp',r.data?.air_temperature),wind:clean('wind',r.data?.wind_speed),rain:t-utc(r.intervalParametersStartTime)===HOUR?clean('rain',r.data?.precipitation_amount_mean_deterministic):null}));
}
function combine(source,start){
 const all=[]; const used=new Set();
 for(let i=0;i<8;i++){const t=start+i*3*HOUR,cell={t};
 for(const k of Object.keys(kind)){const vals=[];for(const s of source){const x=s.rows.get(t)?.[k];if(x!=null){vals.push(x);used.add(s.id);}}
  cell[k]=vals.length?{mid:median(vals),min:Math.min(...vals),max:Math.max(...vals),n:vals.length}:null;
 }
 if(Object.keys(kind).some(k=>cell[k]))all.push(cell);
 }
 return {rows:all,used};
}
const providers=[
 {id:'open',name:'Open-Meteo',info:'https://open-meteo.com/',build:(lat,lon)=>'https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({latitude:lat,longitude:lon,hourly:'temperature_2m,precipitation,wind_speed_10m',timezone:'UTC',forecast_days:'3',wind_speed_unit:'ms'}),parse:openMeteo},
 {id:'met',name:'MET Norway',info:'https://api.met.no/',build:(lat,lon)=>'https://api.met.no/weatherapi/locationforecast/2.0/compact?'+new URLSearchParams({lat,lon}),parse:met},
 {id:'smhi',name:'SMHI',info:'https://opendata.smhi.se/metfcst/snow1gv1',build:(lat,lon)=>'https://opendata-download-metfcst.smhi.se/api/category/snow1g/version/1/geotype/point/lon/'+lon+'/lat/'+lat+'/data.json',parse:smhi}
];
if(typeof module!=='undefined'&&module.exports)module.exports={openMeteo,met,smhi,combine,median,utc,providers};
if(typeof document==='undefined')return;
const get=id=>document.getElementById(id);
const form=get('placeForm'), status=get('status'), choices=get('choices'), output=get('forecast'), list=get('choicesList');
const number=new Intl.NumberFormat('sv-SE',{maximumFractionDigits:1});
const msg=s=>{status.textContent=s;};
const element=(tag,s)=>{const a=document.createElement(tag);if(s!==undefined)a.textContent=s;return a;};
const locationLabel=p=>[...new Set([p.name,p.admin1,p.country].filter(s=>typeof s==='string'&&s))].join(', ');
let serial=0, inflight;
const cached=new Map();
function begin(){if(inflight)inflight.abort();inflight=new AbortController();return [++serial,inflight.signal];}
async function json(url,signal){
 const c=new AbortController(), stop=()=>c.abort();if(signal.aborted)stop();else signal.addEventListener('abort',stop,{once:true});
 const timer=setTimeout(stop,9500);
 try{const r=await fetch(url,{signal:c.signal,credentials:'omit'});
  if(!r.ok)throw Error('HTTP '+r.status);return await r.json();
 }finally{clearTimeout(timer);signal.removeEventListener('abort',stop);}
}
function formatZone(p,options){try{return new Intl.DateTimeFormat('sv-SE',{timeZone:p.timezone||'UTC',...options});}catch{return new Intl.DateTimeFormat('sv-SE',{timeZone:'UTC',...options});}}
function display(place,fetched,result){
 get('placeHeading').textContent=locationLabel(place);
 const listProviders=get('providers');listProviders.replaceChildren();
 for(const p of providers.filter(p=>result.used.has(p.id))){const li=element('li'),a=element('a',p.name);a.href=p.info;li.append(a);listProviders.append(li);}
 get('countLabel').textContent=result.used.size===1?'1 källa svarade':result.used.size+' källor svarade';
 const hours=formatZone(place,{weekday:'short',hour:'2-digit',minute:'2-digit',timeZoneName:'short'});
 get('fetched').textContent='Hämtat '+hours.format(fetched)+' · tider för vald ort';
 const table=get('forecastRows');table.replaceChildren();
 for(const row of result.rows){
  const tr=element('tr');const time=element('th',hours.format(row.t).replace(/ GMT[^ ]*$/,''));time.scope='row';tr.append(time);
  for(const [k,u] of [['temp','°C'],['rain','mm'],['wind','m/s']]){
   const x=row[k],td=element('td',x?number.format(x.mid)+' '+u:'–');
   if(x){const span=(Math.round(x.min*10)!==Math.round(x.max*10))?number.format(x.min)+'–'+number.format(x.max)+' · ':'';
    td.append(element('small',span+x.n+(x.n===1?' källa':' källor')));
   }tr.append(td);}
  table.append(tr);
 }
 get('rangeNote').textContent='Medianen visas överst. Spannet och antalet källor visas per mått; de kan variera mellan tiderna.';
 output.hidden=false;
 msg(result.used.size===1?'Bara en källa hade jämförbara uppgifter. Ingen jämförelse kunde göras.':'');
 get('placeHeading').focus();
}
async function forecast(place){
 const [id,signal]=begin();choices.hidden=true;output.hidden=true;
 msg('Hämtar prognoser för '+locationLabel(place)+' …');
 const point=[place.latitude.toFixed(3),place.longitude.toFixed(3)],key=point.join(',');
 const start=Math.ceil(Date.now()/HOUR)*HOUR;
 let entry=cached.get(key);
 if(!entry||Date.now()-entry.at>10*60000){
  const results=await Promise.allSettled(providers.map(async p=>({id:p.id,rows:p.parse(await json(p.build(...point),signal))})));
  if(id!==serial)return;
  entry={at:Date.now(),source:results.filter(x=>x.status==='fulfilled').map(x=>x.value)};
  if(entry.source.some(x=>x.rows.size)){if(cached.size>=16)cached.delete(cached.keys().next().value);cached.set(key,entry);}
 }
 if(id!==serial)return;
 const result=combine(entry.source,start);
 if(!result.used.size){msg('Ingen källa hade en användbar prognos för platsen just nu. Försök igen om en stund.');return;}
 display(place,entry.at,result);
}
form.addEventListener('submit',async e=>{
 e.preventDefault();const query=get('placeQuery').value.trim();if(query.length<2){msg('Skriv minst två tecken.');return;}
 const [id,signal]=begin();output.hidden=true;choices.hidden=true;msg('Söker efter platsen …');
 try{
  const url='https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name:query,count:'7',language:'sv',format:'json'});
  const j=await json(url,signal);if(id!==serial)return;
  const items=(j.results??[]).filter(x=>good(x.latitude,-90,90)!==null&&good(x.longitude,-180,180)!==null&&typeof x.name==='string');
  if(!items.length){msg('Ingen plats hittades. Prova ett annat ortnamn eller en närliggande ort.');return;}
  if(items.length===1){void forecast(items[0]);return;}
  const same=new Map();
  for(const x of items){const label=locationLabel(x);same.set(label,(same.get(label)??0)+1);}
  list.replaceChildren();for(const x of items){
   const label=locationLabel(x),sub=same.get(label)>1?[x.admin2&&!label.includes(x.admin2)?x.admin2:null,x.latitude.toFixed(2)+'°, '+x.longitude.toFixed(2)+'°'].filter(Boolean).join(' · '):'';
   const li=element('li'),bt=element('button',label+(sub?' · '+sub:''));bt.type='button';
   bt.addEventListener('click',()=>{void forecast(x);});li.append(bt);list.append(li);
  }
  choices.hidden=false;msg('');get('choiceHeading').focus();
 }catch{if(id===serial)msg('Det gick inte att söka efter platsen just nu. Försök igen om en stund.');}
});
})();
