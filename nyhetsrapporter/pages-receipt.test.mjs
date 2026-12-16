import test from 'node:test';
import {readFileSync as read, mkdtempSync} from 'node:fs';
import {execFileSync as run} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const sha = b => createHash('sha256').update(b).digest('hex');
test('Pages release verification',{skip:!process.env.GITHUB_ACTIONS},async()=>{
  const urls=['nyhetsrapporter/index.html',...run('git',['ls-files','nyhetsrapporter/utgavor/*/index.html'],{encoding:'utf8'}).trim().split('\n'),'portal-senaste.json','nyhetsrapporter/manifest.json','innehall/index.html','nyhetsrapporter/news.css'];
  for (const path of urls) {
    const res=await fetch('https://hktcr.github.io/explorations/'+path,{signal:AbortSignal.timeout(15000),cache:'no-store'});
    const got=sha(new Uint8Array(await res.arrayBuffer()));
    console.log('PAGES_VERIFY',path,res.status,got,got===sha(read(path)));
    assert.equal(res.status,200);
    assert.equal(got,sha(read(path)));
  }
  const cwd=mkdtempSync(join(tmpdir(),'news-receipt-'));
  run('tar',['-xf','-','-C',cwd],{input:run('git',['archive','HEAD'],{maxBuffer:250000000})});
  const report=run('python3',['scripts/portal_publication_receipt.py','89e8accc16b472a0242e2949551578c3608d7f71'],{cwd,encoding:'utf8'});
  console.log('PAGES_RECEIPT',report.trim());
  assert.ok(report.includes('pages_success_utc'));
});
