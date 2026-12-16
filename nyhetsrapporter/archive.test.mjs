import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {JSDOM} from 'jsdom';

const file=path=>read(path,'utf8');
const base='https://hktcr.github.io/explorations/';
const doc=path=>new JSDOM(file(path),{url:base+path}).window.document;
const archive=doc('nyhetsrapporter/index.html');
const editions=JSON.parse(file('nyhetsrapporter/utgavor.json'));
const rows=JSON.parse(file('portal-senaste.json')).titles;
const manifest=JSON.parse(file('nyhetsrapporter/manifest.json'));
const old='EX-NYHET-20261215-';
test('The archive is usable offline and has one latest issue with unique article links',()=>{
 assert.equal(archive.querySelectorAll('#newsLatest').length,1);
 assert.equal(archive.querySelectorAll('section').length,editions.length);
 assert.equal(archive.querySelector('#newsLatest').dataset.edition,editions[0].id);
 assert.doesNotMatch(archive.body.textContent,/Ingen utgåva har publicerats/);
 assert.equal(archive.querySelectorAll('a[href*="utgavor/"]:not([href*="#"])').length,editions.length);
 assert.equal(archive.querySelectorAll('a[href*="/#"]').length,editions.flatMap(x=>x.articles).length);
});
test('Every public article has identical reviewed copy, heading, source URLs and direct link',()=>{
 const titles=new Set(), toc=doc('innehall/index.html');
 for(const e of editions){
  const path='nyhetsrapporter/utgavor/'+e.id.toLowerCase()+'/';
  const page=doc(path+'index.html');
  assert.equal(page.querySelector('main').dataset.newsId,e.id);
  assert.ok(!titles.has(page.title));titles.add(page.title);
  assert.equal(page.querySelectorAll('article').length,e.articles.length);
  assert.ok(toc.querySelector('a[href="../'+path+'"]'));
  const hits=rows.filter(x=>x.href===path);
  assert.equal(hits.length,1);
  assert.equal(hits[0].format,'Nyhetsrapport');
  if(e.id.startsWith(old)){
   assert.equal(hits[0].published,'');assert.equal(hits[0].updated,'');
   assert.equal(hits[0].archivedAt,e.archiveAt);
  } else {
   const registered=manifest.editions.find(x=>x.id===e.id);
   assert.equal(registered?.publishedAt||'',hits[0].published);
  }
  for(const a of e.articles){
   const n=page.getElementById(a.id);
   assert.equal(n.querySelector('h2').textContent,a.title);
   assert.deepEqual([...n.querySelectorAll('p')].map(p=>p.textContent),a.paragraphs);
   assert.deepEqual([...n.querySelectorAll('.sources a')].map(link=>link.href),a.sources.map(x=>x[1]));
   assert.ok(archive.querySelector('a[href="'+path.slice('nyhetsrapporter/'.length)+'#'+a.id+'"]'));
   assert.equal(n.querySelector('.permalink').hash,'#'+a.id);
  }
 }
});
test('Real scoped contents search finds body text outside the lead story',()=>{
 const url=base+'innehall/?del=nyhetsrapporter';
 const dom=new JSDOM(file('innehall/index.html'),{url,runScripts:'outside-only'});
 const w=dom.window;
 try{
  const t=[...w.document.scripts].find(s=>s.textContent.includes('const urlScope'));
  w.eval(t.textContent);
  const q=w.document.querySelector('#filters').elements.query;
  q.value='luftpelaren';q.dispatchEvent(new w.Event('input',{bubbles:true}));
  const paths=[...w.document.querySelectorAll('#entries li:not([hidden]) a')].map(x=>x.href);
  assert.ok(paths.some(h=>h.includes('20261215-lunch-')));
  assert.ok(paths.every(h=>h.includes('/nyhetsrapporter/')));
 }finally{w.close()}
});
