const { chromium } = require(process.env.RUNNER_TEMP + '/xr-qa/node_modules/playwright');
const assert = require('node:assert/strict');
(async () => {
  const live = process.env.QA_LIVE === 'true';
  const base = live ? 'https://hktcr.github.io/explorations/' : 'http://127.0.0.1:8765/';
  if (live) {
    let released = false;
    for(let i=0;i<90;i++){
      try {
        const resp = await fetch(base+'?qa='+Date.now(), {cache:'no-store'});
        if ((await resp.text()).includes('landing.js?v=20261202-kallsok')) { released = true; break; }
      } catch {}
      await new Promise(resolve=>setTimeout(resolve,4000));
    }
    assert.ok(released, 'Pages has not served the search release');
  }
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for(const width of live ? [390,1440] : [390,768,1024,1440]) {
      const context = await browser.newContext({viewport:{width,height:900},hasTouch:width===390,
        isMobile:width===390,colorScheme:width===390?'dark':'light',reducedMotion:'reduce'});
      const page = await context.newPage();
      await page.goto(base+'?qa='+Date.now(),{waitUntil:'domcontentloaded'});
      const search = page.getByRole('searchbox');
      const article = page.getByRole('link',{name:'Development of a two-tier instrument on simple electric circuits',exact:true});
      await search.fill('10.1103/physrevphyseducres.17.020123');
      await article.waitFor();
      assert.match(await article.getAttribute('href'),/doi\.org\/10\.1103/i);
      const checkbox = page.getByRole('checkbox',{name:/Vetenskapliga publikationer/});
      await checkbox.focus();
      await page.keyboard.press('Space');
      await article.waitFor({state:'hidden'});
      await page.keyboard.press('Space');
      await article.waitFor();
      await search.fill('"development of a two-tier instrument"');
      await article.waitFor();
      const recordHref = await page.locator('li.search-result').filter({has:article}).getByRole('link',{name:'Visa källpost'}).getAttribute('href');
      await page.goto(new URL(recordHref,base).href,{waitUntil:'domcontentloaded'});
      await page.locator('#sourceList details[open]').waitFor();
      assert.equal(await page.locator('#sourceList details').count(),1);
      await page.getByText('Development of a two-tier instrument on simple electric circuits',{exact:true}).waitFor();
      await page.goto(base+'?q=krets&qa='+Date.now(),{waitUntil:'domcontentloaded'});
      await page.getByRole('heading',{name:'Vetenskapliga briefingar',exact:true}).waitFor();
      await page.getByRole('heading',{name:'Övriga källor',exact:true}).waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await context.close();
      console.log((live ? 'Pages' : 'Local') + ' Chrome ' + width + 'px: DOI, exact phrase, keyboard filter, linked record and mixed results verified');
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
