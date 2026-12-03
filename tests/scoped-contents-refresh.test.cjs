"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {JSDOM}=require("jsdom");
const html=fs.readFileSync("innehall/index.html","utf8");
const extra=(href,text)=>'<li data-format="g4" data-topics="[]" data-keywords=""><a href="'+href+'">'+text+'</a><small>Reportage</small></li>';
const newer=(href,text)=>html.replace('<ul id="entries">','<ul id="entries">'+extra(href,text));
const flush=()=>new Promise(setImmediate);
function setup(){
 const dom=new JSDOM(html,{url:"https://hktcr.github.io/explorations/innehall/?del=reportage",runScripts:"dangerously",pretendToBeVisual:true,beforeParse(w){
   w.Date.now=()=>stamp;
   w.fetch=async url=> {
     assert.equal(String(url),"https://hktcr.github.io/explorations/innehall/");
     return {ok:true,text:async()=>response};
   };
   w.AbortSignal.timeout??=()=>new w.AbortController().signal;
   w.setTimeout=(fn,delay)=>{job={fn,delay};return 1;};
   w.clearTimeout=()=>{};
 }});
 return dom;
}
let stamp=Date.parse("2026-12-03T12:13:00Z"),response=html,job;
test("aktuellt reportage kan dyka upp utan omladdning eller nollställda sökval",async()=>{
 const dom=setup();try {
   await flush();
   const d=dom.window.document;
   const q=d.querySelector("#query"), sort=d.querySelector("#sort");
   q.value="Barnen"; q.dispatchEvent(new dom.window.Event("input",{bubbles:true}));
   sort.value="title"; sort.dispatchEvent(new dom.window.Event("change",{bubbles:true}));
   const first=d.querySelector('#entries li:not([hidden]) a'); first.focus();
   await job.fn();
   response=newer("../timkronikan/reportage/2026-12-03-extra.html","Barnen och internet: exempel");
   stamp=Date.parse("2026-12-03T12:15:10Z");
   await job.fn();
   assert.equal(q.value,"Barnen"); assert.equal(sort.value,"title");
   assert.equal(d.querySelector("h1").textContent,"Reportage");
   assert.equal(d.activeElement,first);
   assert.equal(d.querySelectorAll("#entries li:not([hidden])").length,2);
   response=newer("https://example.org/","Barnen: fel adress");
   stamp=Date.parse("2026-12-03T12:30:10Z");
   await job.fn();
   assert.equal(d.querySelectorAll("#entries li:not([hidden])").length,2);
   assert.equal(d.querySelector('#entries a[href="https://example.org/"]'),null);
 } finally { dom.window.close(); }
});
