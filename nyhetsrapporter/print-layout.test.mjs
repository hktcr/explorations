// Render the actual static reader and archive together on GitHub's Ubuntu Chrome runner.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';

test('Offline news layout at 390, 768, 1024 and 1440 px',()=>{
 const read=name=>readFileSync('nyhetsrapporter/'+name,'utf8');
 const editions=JSON.parse(read('utgavor.json'));
 const pages=['index.html', ...editions.slice(0,4).map(e=>'utgavor/'+e.id.toLowerCase()+'/index.html')];
 const css=read('news.css');
 const files=pages.map(path=>read(path).replace(/<script[^>]*><\/script>/g,'')
   .replace(/<link[^>]*>/g,'').replace('</head>','<style>'+css+'</style></head>'));
 const widths=[390,768,1024,1440];
 for(const doc of files){
  assert.ok(doc.includes('class="news-page"'));
  assert.ok(!doc.includes('<script'));
  assert.ok(doc.includes('name="viewport"'));
 }
 if(process.env.GITHUB_ACTIONS!=='true' || process.platform!=='linux')return;
 const dir=mkdtempSync(join(tmpdir(),'news-layout-'));
 try{
   const frames=[];
   files.forEach(doc=>{
     for(const width of widths)frames.push('<iframe width="'+width+'" height="720" srcdoc="'+doc.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'"></iframe>');
   });
   const testPage=join(dir,'layout.html');
   writeFileSync(testPage,'<!doctype html><meta charset="utf-8"><body>'+frames.join('')+`
    <script>
    onload=()=>{
      const errors=[];
      for(const f of document.querySelectorAll('iframe')){
        const doc=f.contentDocument, el=doc.documentElement;
        if (!doc.querySelector('main h1') || !doc.querySelector('article,.edition') ||
            el.scrollWidth>el.clientWidth+1 || Math.abs(f.contentWindow.innerWidth-Number(f.width))>1)
          errors.push([f.src,f.width,el.scrollWidth,el.clientWidth]);
      }
      document.body.textContent=errors.length?JSON.stringify(errors):'LAYOUT_PASS';
    }
    </script>`);
   const result=spawnSync('google-chrome',['--headless','--no-first-run','--disable-background-networking',
      '--user-data-dir='+join(dir,'profile'),'--dump-dom',pathToFileURL(testPage).href],
      {timeout:45000,encoding:'utf8'});
   assert.equal(result.status,0,result.stderr||String(result.error));
   assert.ok(result.stdout.includes('<body>LAYOUT_PASS</body>'),result.stdout.slice(-800));
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:3})}
});
