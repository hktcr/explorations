"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const contents=fs.readFileSync("innehall/index.html","utf8");
const root=fs.readFileSync("index.html","utf8");
const script=Array.from(contents.matchAll(/<script>([\s\S]+?)<\/script>/g)).at(-1)[1];
test("innehållsmenyn visar bara aktiva utgivningsformat medan arkiven har direkta vägar",()=>{
 assert.match(root,/aria-label="Sök i hela biblioteket"/);
 assert.match(root,/<details class="portal-sections"><summary id="portalContents"/);
 const menu=root.match(/<details class="portal-sections">[\s\S]*?<\/details>/)[0];
 assert.deepEqual([...menu.matchAll(/innehall\/\?del=([a-z]+)/g)].map(x=>x[1]),['essaer','gransessaer','briefingar']);
 assert.match(menu,/href="kallor\/portal\/"/);
 for(const archive of ['timmen','halvtimmen','nyhetsrapporter']) assert.match(contents,new RegExp('data-section="'+archive+'"'));
 assert.doesNotMatch(menu,/timkronikan|nyhetsrapporter|del=timmen/);
});
function setup(queryString){
 const ids=[...contents.matchAll(/<option value="(g\d+)" data-section="([^"]+)" data-label="([^"]+)"/g)].map(([,value,section,label])=>({value,dataset:{section,label},remove(){this.removed=true;}}));
 const a=(path,title)=>({href:"https://hktcr.github.io/explorations/"+path,textContent:title});
 const e=(format,url,title,topic)=>({dataset:{format,topics:JSON.stringify([topic]),keywords:""},querySelector(){return a(url,title)},hidden:false});
 const els=[e("g1","vetenskaplig-briefing/uthallighet-i-skolan/","Uthållighet i skolan","Skola"),e("g0","example/index.html","En essä om skolan","Skola"),e("g1","vetenskaplig-briefing/batteri/","Vad tar slut i ett batteri?","Fysik"),e("g2","timkronikan/arkiv.html","Äldre krönika","Skola")];
 const listeners={};
 const form={elements:{query:{value:""},format:{value:"",options:ids,closest(){return {hidden:false}}},subject:{value:""},sort:{value:"recent"}},addEventListener(k,v){listeners[k]=v;},setAttribute(){},querySelector(){return {firstChild:{textContent:""}}},hidden:true};
 const list={children:els,replaceChildren(...v){this.children=v;}}, h1={}, count={}, all={hidden:true};
 const doc={querySelector(x){return ({"#filters":form,"#entries":list,"#count":count,"h1":h1,"#show-all-formats":all})[x];}};
 const window={addEventListener(){},ExplorationsSearch:{prepare(x){return x;},search(_,q){return q==="strömstyrka"?[{slug:"batteri"}]:[];}}};
 const href="https://hktcr.github.io/explorations/innehall/"+queryString;
 vm.runInNewContext(script,{document:doc,window,location:{href,search:queryString},URL,URLSearchParams,Intl,fetch:async()=>({ok:true,json:async()=>({briefings:[]})})});
 return {form,list,h1,count,all,type(q){form.elements.query.value=q;listeners.input();}};
}
test("briefinglänk låser omfånget och nyast först",()=>{
 const v=setup("?del=briefingar");assert.equal(v.h1.textContent,"Vetenskapliga briefingar");assert.equal(v.all.hidden,false);assert.equal(v.list.children[0].hidden,false);assert.equal(v.list.children[1].hidden,true);
 v.type("skola");assert.equal(v.list.children[0].hidden,false);assert.equal(v.list.children[1].hidden,true);assert.equal(v.list.children[2].hidden,true);
});
test("essäer begränsar listan; ogiltig sektion lämnar den redaktionella katalogen",()=>{
 const a=setup("?del=essaer");assert.equal(a.list.children.filter(x=>!x.hidden).length,1);assert.equal(a.list.children[1].hidden,false);
 const b=setup("?del=ogiltigt");assert.equal(b.list.children.filter(x=>!x.hidden).length,3);assert.equal(b.list.children[3].hidden,true);assert.equal(b.all.hidden,true);
 const archive=setup("?del=timmen");assert.equal(archive.list.children.filter(x=>!x.hidden).length,1);assert.equal(archive.list.children[3].hidden,false);
});
test("fulltext fyller på endast träffar i aktuell avdelning",async()=>{
 const v=setup("?del=briefingar");v.type("strömstyrka");await new Promise(setImmediate);assert.equal(v.list.children[0].hidden,true);assert.equal(v.list.children[1].hidden,true);assert.equal(v.list.children[2].hidden,false);
 v.type("");assert.equal(v.list.children.filter(x=>!x.hidden).length,2);
});
