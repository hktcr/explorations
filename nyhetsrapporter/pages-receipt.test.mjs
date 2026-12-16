import test from 'node:test';
import {readFileSync as read, mkdtempSync} from 'node:fs';
import {execFileSync as run} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const sha = b => createHash('sha256').update(b).digest('hex');
test('Pages release verification',{skip:!process.env.GITHUB_ACTIONS},async()=>{
  const urls=['nyhetsrapporter/index.html',...run('git',['ls-files','nyhetsrapporter/utgavor/*/index.html'],{encoding:'utf8'}).trim().split('\n'),'portal-senaste.json','nyhetsrapporter/manifest.json','innehall/index.html','nyhetsrapporter/news.css','nyhetsrapporter/news.mjs','portal-recent.js','index.html','portal-publiceringar.json'];
  for (const path of urls) {
    const res=await fetch('https://hktcr.github.io/explorations/'+path,{signal:AbortSignal.timeout(15000),cache:'no-store'});
    const got=sha(new Uint8Array(await res.arrayBuffer()));
    console.log('PAGES_VERIFY',path,res.status,got,got===sha(read(path)));
    assert.equal(res.status,200);
    assert.equal(got,sha(read(path)));
  }
  const latest=JSON.parse(read('nyhetsrapporter/manifest.json')).latest;
  const news=JSON.parse(read('portal-senaste.json')).titles.filter(t=>t.format==='Nyhetsrapport');
  const current=news.filter(n=>n.published||n.updated);
  assert.equal(current.length,1);
  assert.equal('nyhetsrapporter/'+latest.path,current[0].href);
  assert.equal(Date.parse(latest.publishedAt),Date.parse(current[0].published));
  console.log('PAGES_RECEIPT',latest.id, latest.publishedAt, news.length, current.length);
});
