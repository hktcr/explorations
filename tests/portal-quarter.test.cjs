"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const code=fs.readFileSync(require.resolve("../portal-landscape.js"),"utf8");
const {localClock,parse,pick}=require("../portal-landscape.js");
const d=(date,place)=>({day:date,place,night:"portal-landscapes/"+date+"-night.webp",frames:[{from:240,path:"portal-landscapes/"+date+"-night.webp",light:.94},{from:540,path:"portal-landscapes/"+date+"-morning.webp",x:49},{from:690,path:"portal-landscapes/"+date+"-day.webp",x:50},{from:960,path:"portal-landscapes/"+date+"-dusk.webp",x:52}]});
const t=Date.parse;
const v2={schema:2,entries:[],days:[d("2026-12-03","Jotunheimen"),d("2026-12-04","Irland"),d("2027-03-28","Skåne"),d("2027-10-31","Isle of Skye"),d("2027-01-01","England")]};
const plan=parse(v2);
test("76 timssvenska kvartslotter, samma plats och varierad komposition",()=>{
 const start=t("2026-12-03T04:00:00+01:00"), states=Array.from({length:76},(_,i)=>pick(plan,start+i*900000));
 assert.equal(new Set(states.map(x=>x.id)).size,76);
 assert.equal(new Set(states.map(x=>x.position.map(x=>x.toFixed(2)).join(","))).size,76);
 assert.ok(states.every(x=>x.place==="Jotunheimen"));
 assert.ok(states.every((x,i)=>x.boundary===start+(i+1)*900000));
});
test("00.00 roterar plats; 23.00 och 00.00–03.59 fryser utsnittet",()=>{
 const day=s=>pick(plan,t(s));
 const night=day("2026-12-03T23:00:00+01:00");
 assert.equal(night.id,"2026-12-03:night");
 assert.equal(night.path,day("2026-12-03T00:00:00+01:00").path);
 assert.deepEqual(night.position,day("2026-12-03T03:59:59+01:00").position);
 const next=day("2026-12-04T00:00:00+01:00");
 assert.equal(next.place,"Irland");assert.notEqual(night.path,next.path);
 assert.equal(day("2026-12-03T22:59:59+01:00").id,"2026-12-03:91");
 assert.equal(day("2026-12-03T04:00:00+01:00").id,"2026-12-03:16");
});
test("sommartid, vintertid, årets byte och dubbla 02.30",()=>{
 for(const stamp of ["2027-10-31T02:30:00+02:00","2027-10-31T02:30:00+01:00"]) assert.equal(pick(plan,t(stamp)).id,"2027-10-31:night");
 assert.equal(localClock(t("2027-03-28T04:00:00+02:00")).minute,240);
 assert.equal(pick(plan,t("2027-03-28T04:00:00+02:00")).id,"2027-03-28:16");
 assert.equal(pick(plan,t("2026-12-31T23:00:00Z")).place,"England");
});
test("felaktig ny plan avvisas innan den ersätter den gamla",()=>{
 assert.equal(parse({schema:2,entries:[],days:[{...d("2026-12-03","Fjäll"),night:"https://bad.example/x.webp"}]}),null);
 assert.equal(parse({schema:2,entries:[],days:[d("2026-12-03","Fjäll"),d("2026-12-03","Dalarna")]}),null);
 let invalid=d("2026-12-03","Fjäll");invalid.frames[2].from=691;
 assert.equal(parse({schema:2,entries:[],days:[invalid]}),null);
 assert.equal(parse({schema:2,entries:[],days:[{...d("2026-12-03","Fjäll"),frames:[]}]}),null);
});
test("legacy-plan och dess befintliga dygnsreserv fungerar",()=>{
 const legacy=parse({entries:[{path:"portal-landscapes/old.webp",start:"2026-12-02T00:12:00+01:00",end:"2026-12-03T00:12:00+01:00"}]});
 assert.equal(pick(legacy,t("2026-12-03T00:12:01+01:00")).path,"portal-landscapes/old.webp");
 assert.equal(pick(legacy,t("2026-12-04T00:12:00+01:00")).path,null);
});
test("nästa trasiga bild håller förra bilden; uppdatering kan försöka igen",async()=>{
 const node=()=>({hidden:false,style:{},handlers:{},attrs:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,v){this.handlers[k]=v;}});
 const root={toggleAttribute(){}},toggle=node(), backdrop=node(), images=[], callbacks={};
 let now=t("2026-12-03T08:55:00+01:00");
 let payload=v2;
 const document={documentElement:root,getElementById(id){return id==="portalLandscapeToggle"?toggle:backdrop},addEventListener(k,v){callbacks[k]=v},hidden:false};
 const listeners=[];
 class Image{constructor(){images.push(this);}}
 vm.runInNewContext(code,{document,Image,Intl,Date:class extends Date{static now(){return now;}},localStorage:{getItem(){return "on";}},fetch:async()=>({ok:true,json:async()=>payload}),clearTimeout(){},setTimeout(fn){return listeners.push(fn);},setInterval(){}});
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 await tick(); assert.equal(images.length,1);images[0].onload();
 const prior=backdrop.style.backgroundImage;
 assert.match(prior,/night/);
 now=t("2026-12-03T09:00:00+01:00");callbacks.visibilitychange();await tick();
 images[1].onerror();assert.equal(backdrop.style.backgroundImage,prior);assert.equal(backdrop.hidden,false);
 payload={schema:2,entries:[],days:[]};
 callbacks.visibilitychange();await tick();
 images[2].onload();assert.match(backdrop.style.backgroundImage,/morning/);
 toggle.handlers.click();assert.equal(backdrop.hidden,true);
});

test('en saknad plan håller föregående godkända nattmotiv i högst ett lokalt dygn',()=>{
 const p=parse({schema:2,entries:[],days:[{...d('2026-12-03','Jotunheimen'),portraitNightX:42}]});
 const stale=pick(p,t('2026-12-04T00:00:00+01:00'));
 assert.equal(stale.path,'portal-landscapes/2026-12-03-night.webp');
 assert.equal(stale.portraitX,42);
 assert.equal(pick(p,t('2026-12-05T00:00:00+01:00')).path,null);
 assert.equal(parse({schema:2,entries:[],days:[{...d('2026-12-03','Jotunheimen'),portraitNightX:102}]}),null);
});
