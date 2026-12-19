import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const edition={id:'EX-NYHET-20261209-MORGON-R1',title:'Provutgåva',state:'published',path:'utgavor/ex-nyhet-20261209-morgon-r1/',publishedAt:'2026-01-01T04:05:00Z'};
const js=readFileSync('nyhetsrapporter/news.mjs','utf8').replace('./news-state.mjs',new URL('./news-state.mjs',import.meta.url).href).replace('import.meta.url',JSON.stringify('https://example.test/explorations/nyhetsrapporter/news.mjs'));
const pause=()=>new Promise(r=>setTimeout(r,15));
test('legacy news indicator keeps its publication and reading rules without reconnecting the homepage',async()=>{
 const home=new JSDOM(readFileSync('index.html','utf8'));
 assert.equal(home.window.document.querySelector('#portalNews,#newsUnread,script[src*="nyhetsrapporter/news.mjs"]'),null);
 home.window.close();
 const html='<a id="portalNews" href="nyhetsrapporter/">Nyhetsrapporter<span id="newsUnread" hidden>Ny</span></a>';
 const dom=new JSDOM(html,{url:'https://example.test/explorations/'});
 const hooks={}; const backing=new Map();
 globalThis.document=dom.window.document;
 globalThis.localStorage={getItem:k=>backing.get(k),setItem:(k,v)=>backing.set(k,v)};
 globalThis.location=dom.window.location;
 globalThis.addEventListener=(name,cb)=>hooks[name]=cb;
 const timer=globalThis.setInterval; globalThis.setInterval=()=>{};
 let latest=null; globalThis.fetch=async()=>({ok:true,json:async()=>({version:1,latest})});
 try{
  await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64')); await pause();
  const c=document.querySelector('#newsUnread'); const a=document.querySelector('#portalNews');
  assert.equal(c.hidden,true); assert.equal(a.getAttribute('href'),'nyhetsrapporter/');
  latest={...edition,state:'draft'}; await hooks.pageshow(); assert.equal(c.hidden,true);
  latest=edition; await hooks.pageshow(); assert.equal(c.hidden,false); assert.ok(a.classList.contains('news-unread'));
  backing.set('explorations.news.read-edition.v1',edition.id); hooks.storage();
  assert.equal(c.hidden,true);
  latest={...edition,id:edition.id.replace('R1','R2'),path:edition.path.replace('r1','r2')}; await hooks.pageshow();
  assert.equal(c.hidden,false);
  globalThis.fetch=async()=>({ok:false}); await hooks.pageshow(); assert.equal(c.hidden,false);
 } finally {globalThis.setInterval=timer; dom.window.close();}
});
