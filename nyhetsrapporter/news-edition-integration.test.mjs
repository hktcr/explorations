import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {JSDOM} from 'jsdom';
const id='EX-NYHET-20261215-LUNCH-R1', key='explorations.news.read-edition.v1';
const edition={id,title:'Nyhetsrapport 14 december',state:'published',path:'utgavor/'+id.toLowerCase()+'/',publishedAt:'2026-12-14T00:00:00Z'};
const root='https://example.test/explorations/';
let seq=0;
async function setup(file, route, saved, shared) {
 const dom=new JSDOM(read(file,'utf8'),{url:root+route});const callbacks={};
 Object.assign(globalThis,{document:dom.window.document,localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},location:dom.window.location,addEventListener:(name,fn)=>callbacks[name]=fn});
 globalThis.fetch=async()=>({ok:true,json:async()=>({version:1,latest:shared.latest})});
 const js=read('nyhetsrapporter/news.mjs','utf8').replace('./news-state.mjs',new URL('./news-state.mjs',import.meta.url).href).replace('import.meta.url',JSON.stringify(root+'nyhetsrapporter/news.mjs'));
 await import('data:text/javascript;base64,'+Buffer.from(js+'\n// scope '+seq++).toString('base64')); await callbacks.pageshow();
 return {doc:dom.window.document,callbacks,close:()=>dom.window.close()};
}
test('exact lunch edition: unreviewed stays unread-neutral; correct path marks only exact published ID; clear manifest removes old link',async()=>{
 const saved=new Map(),fixture={latest:{...edition,state:'draft'}}, realFile='nyhetsrapporter/'+edition.path+'index.html'; const timer=globalThis.setInterval;globalThis.setInterval=()=>{};
 try{
  const draft=await setup(realFile,'nyhetsrapporter/'+edition.path,saved,fixture);
  assert.equal(draft.doc.querySelector('main').dataset.newsId,id);assert.equal(draft.doc.querySelectorAll('article').length,3);assert.equal(saved.get(key),undefined);draft.close();
  fixture.latest=edition;
  const portal=await setup('index.html','',saved,fixture);assert.equal(portal.doc.querySelector('#newsUnread,#portalNews'),null);assert.equal(saved.get(key),undefined);portal.close();
  const wrong=await setup(realFile,'nyhetsrapporter/utgavor/annan/',saved,fixture);assert.equal(saved.get(key),undefined);wrong.close();
  const real=await setup(realFile,'nyhetsrapporter/'+edition.path+'index.html',saved,fixture);assert.equal(saved.get(key),id);real.close();
  const after=await setup('index.html','',saved,fixture);assert.equal(after.doc.querySelector('#newsUnread,#portalNews'),null);assert.equal(saved.get(key),id);after.close();
  const archive=await setup('nyhetsrapporter/index.html','nyhetsrapporter/',saved,fixture);assert.equal(archive.doc.querySelector('#newsLatest a').href,root+'nyhetsrapporter/'+edition.path);
  fixture.latest=null;await archive.callbacks.pageshow();assert.equal(archive.doc.querySelector('#newsLatest a'),null);assert.match(archive.doc.querySelector('#newsLatest').textContent,/Ingen utgåva/);archive.close();
 }finally{globalThis.setInterval=timer}
});
