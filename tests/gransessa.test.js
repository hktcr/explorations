const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const doc=path=>new JSDOM(fs.readFileSync(path,'utf8')).window.document;
const json=path=>JSON.parse(fs.readFileSync(path,'utf8'));

test('new format has the same article on the portal, format list, and public source catalogue',()=>{
  const entry=json('gransessa/index.json')[0], path='gransessa/'+entry.slug+'.html';
  const lead=doc('index.html').querySelector('.daily-picture');
  assert.match(lead.textContent,/Gränsessä/);
  assert.doesNotMatch(lead.textContent,/Novell/i);
  assert.equal(lead.querySelector('a[href="'+path+'"]').textContent,entry.title);
  assert.equal(doc(path).querySelector('h1').textContent,entry.title);
  assert.match(doc('innehall/index.html').querySelector('a[href="../'+path+'"]').parentElement.textContent,/Gränsessäer/);
  const recent=json('portal-senaste.json').titles.find(e=>e.href===path);
  assert.equal(recent.format,'Gränsessä');
  const id='g:'+entry.slug, sources=require('../kallor.js').validate(json('kallor-index-v2.json'));
  assert.equal(sources.texts[id].href,path);
  assert.equal(sources.sources.filter(r=>r.uses.some(([key,url])=>key===id&&url===path+'#kallor')).length,4);
  assert.ok(doc('gransessa/index.html').querySelector('footer a[href="../noveller/"]'));
});

test('verified date from the earlier circuit briefing is now reflected in contents order',()=>{
  const list=doc('innehall/index.html');
  const date=list.querySelector('a[href="../vetenskaplig-briefing/serie-och-parallell/"]').parentElement.querySelector('time[data-kind=published]');
  assert.equal(date.dateTime,'2026-11-30T21:46:41+00:00');
  const times=[...list.querySelectorAll('#entries time[data-kind=published]')].map(e=>Date.parse(e.dateTime));
  assert.deepEqual(times,[...times].sort((a,b)=>b-a));
});
