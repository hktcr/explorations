const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const doc=path=>new JSDOM(fs.readFileSync(path,'utf8')).window.document;
const json=path=>JSON.parse(fs.readFileSync(path,'utf8'));

test('new format has the same article on the portal, format list, and public source catalogue',()=>{
  const entries=json('gransessa/index.json');
  const leadHref=doc('index.html').querySelector('.daily-picture a[href^="gransessa/"][href$=".html"]')?.getAttribute('href');
  const entry=entries.find(e=>'gransessa/'+e.slug+'.html'===leadHref);
  assert.ok(entry,'the verified lead links to a known boundary essay');
  const path='gransessa/'+entry.slug+'.html';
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
  assert.equal(sources.sources.filter(r=>r.uses.some(([key,url])=>key===id&&url===path+'#kallor')).length,doc(path).querySelectorAll('section[aria-labelledby=kallor] ol li').length);
  assert.ok(doc('gransessa/index.html').querySelector('footer a[href="../noveller/"]'));
});

test('verified date from the earlier circuit briefing is now reflected in contents order',()=>{
  const list=doc('innehall/index.html');
  const date=list.querySelector('a[href="../vetenskaplig-briefing/serie-och-parallell/"]').parentElement.querySelector('time[data-kind=published]');
  assert.equal(date.dateTime,'2026-11-30T21:46:41+00:00');
  const times=[...list.querySelectorAll('#entries time[data-kind=published]')].map(e=>Date.parse(e.dateTime));
  assert.deepEqual(times,[...times].sort((a,b)=>b-a));
});

test('håkäringens två källor har relevansnoter och unika återlänkar',()=>{
  const path='gransessa/aldern-inuti-ett-oga.html', id='g:aldern-inuti-ett-oga';
  assert.equal(doc(path).querySelector('h1').textContent,'Åldern inuti ett öga');
  assert.match(doc(path).querySelector('#efterord + p').textContent,/35,9/);
  assert.ok(doc('gransessa/index.html').querySelector('a[href="aldern-inuti-ett-oga.html"]'));
  const r=require('../kallor.js').validate(json('kallor-index-v2.json'));
  assert.equal(r.texts[id].href,path);
  const uses=r.sources.filter(s=>s.uses.some(([k,u])=>k===id&&u===path+'#kallor'));
  assert.equal(uses.length,2);
  assert.ok(uses.some(s=>s.doi==='10.1126/science.aaf1703'));
  assert.ok(uses.some(s=>s.url.includes('greenland-shark-2025')));
  assert.ok(uses.every(s=>s.notes.some(n=>n.doc===id&&n.text.length>50)));
});
