// Run with Node + Playwright, with the three website checkouts beside this repo.
// All browser network requests are intercepted; no external service receives test events.
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const root = join(__dirname, '../..');
const read = (repo,path) => readFileSync(join(root,repo,path),'utf8');
const kit = '/2027-department-training-starter-kit.html';
const planner = '/2027-ems-continuing-education-planner.html';
const rrLayout = read('ResponderRoadmap','src/app/layout.tsx');
const rrScript = JSON.parse(rrLayout.match(/strategy="afterInteractive">\{("(?:[^"\\]|\\.)*")\}<\/Script>/)[1]);
const fireTracker=read('FireOpsSim','business-kit-analytics.js');
const emsTracker=read('EMS_Code_SIM','privacy-controls.js');
const fireShell=read('FireOpsSim','site-shell.js');
const centralTracker=read('ResponderBusinessCenter','public/tracker.js');
const fakeHome = script => '<!doctype html><script defer src="'+script+'"></script><a href="https://apps.apple.com/us/app/responder-roadmap/id6800092347">iOS</a><a href="https://play.google.com/store/apps/details?id=com.responderroadmap.app">Android</a>';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 let total=0;
 try {
 for(const mobile of [false,true]){
  const captured=[];
  const context=await browser.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile});
  // Block every nonfixture URL, including GA, Roadmap registration and the app stores.
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url()), host=url.hostname,p=url.pathname;
   if(host==='responderbusinesscenter.netlify.app'&&p==='/api/collect'){
    if(req.method()==='POST')captured.push(JSON.parse(req.postData()));
    return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':req.headers()['origin']||'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS'}});
   }
   let body,type='text/html';
   if(host==='fireopssim.com'){
    if([kit,kit.replace('.html',''),kit.replace('.html','/')].includes(p))body=read('FireOpsSim',kit.slice(1));
    else if(p==='/business-kit-analytics.js'){body=fireTracker;type='application/javascript';}
    else if(p==='/site-shell.js'){body=fireShell;type='application/javascript';}
    else if(p==='/site-shell-core.js'){body='';type='application/javascript';}
    else if(p==='/')body=fakeHome('/site-shell.js');
   } else if(host==='emscodesim.com'){
    if(p===planner)body=read('EMS_Code_SIM',planner.slice(1));
    else if(p==='/privacy-controls.js'){body=emsTracker;type='application/javascript';}
   } else if(host==='responderroadmap.com'&&(p==='/'||p==='/department/dashboard')){
    body=fakeHome('/rbc-fixture.js');
   } else if(host==='responderbusinesscenter.netlify.app'&&p==='/tracker.js'){
    body=centralTracker;type='application/javascript';
   }
   if(host==='responderroadmap.com'&&p==='/rbc-fixture.js'){body=rrScript;type='application/javascript';}
   if(body!==undefined)return route.fulfill({status:200,body,contentType:type});
   return route.abort();
  });
  const page=await context.newPage();
  async function expect(count,detail){
   await page.waitForFunction(()=>true);
   for(let i=0;i<80&&captured.filter(x=>x.eventDetail===detail).length<count;i++)await new Promise(r=>setTimeout(r,25));
   assert.equal(captured.filter(x=>x.eventDetail===detail).length,count,detail);
  }
  const click=async selector=>page.locator(selector).evaluateAll(anchors=>{
   // No navigation / external download; still exercise actual DOM click handlers.
   for(const a of anchors){a.addEventListener('click',e=>e.preventDefault(),{once:true});a.click();}
  });
  await page.goto('https://fireopssim.com'+kit);
  await expect(1,'classified_page_view');
  assert.equal(captured[0].campaign,null);
  assert.equal(await page.locator('tbody tr').count(),52);
  const downloads=await page.locator('a[download]').count();assert.equal(downloads,6);
  await click('a[download]');await expect(6,'starter_kit_download');
  await click('a[href*="responderroadmap.com/register"]');await expect(1,'department_referral');
  // Loading the same pilot again must not double-send page views or clicks.
  await page.addScriptTag({content:fireTracker});
  await click('a[download]');await expect(12,'starter_kit_download');
  await expect(1,'classified_page_view');
  await page.goto('https://fireopssim.com/');
  await expect(2,'classified_page_view');
  await click('a[href*="apps.apple.com"]');await expect(1,'app_store_ios');
  await click('a[href*="play.google.com"]');await expect(1,'app_store_android');

  await page.goto('https://emscodesim.com'+planner+'?rbc_campaign=rbc.ems_ce_planner_2027.classroom');
  await expect(3,'classified_page_view');
  assert.equal(captured.find(x=>x.site==='emscodesim'&&x.event==='page_view').campaign,'rbc.ems_ce_planner_2027.classroom');
  await page.locator('#credential').selectOption('EMT');
  await page.locator('input[aria-label="Provider and category"]').first().fill('PRIVATE FIXTURE DO NOT COLLECT');
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  assert.equal(download.suggestedFilename(),'2027-ems-ce-planner.csv');
  assert.equal(await download.failure(),null);
  await expect(1,'ce_planner_export');
  await click('a[href*="apps.apple.com"]');await expect(2,'app_store_ios');
  await click('a[href*="play.google.com"]');await expect(2,'app_store_android');
  await click('a[href*="responderroadmap.com/register"]');await expect(2,'department_referral');
  await click('a[href*="responderroadmap.com/ems-career-log-app"]');await expect(2,'general_roadmap_referral');

  await page.goto('https://responderroadmap.com/');
  await expect(4,'classified_page_view');
  await click('a[href*="apps.apple.com"]');await expect(3,'app_store_ios');
  await click('a[href*="play.google.com"]');await expect(3,'app_store_android');
  await page.goto('https://responderroadmap.com/department/dashboard');
  await page.waitForTimeout(100);await expect(4,'classified_page_view');
  assert(!captured.some(x=>JSON.stringify(x).includes('PRIVATE FIXTURE')));
  assert(!captured.some(x=>x.path.includes('?')));
  assert(captured.every(x=>['page_view','download_click','roadmap_referral'].includes(x.event)));
  assert(captured.every(x=>Object.keys(x).sort().join(',')==='campaign,event,eventDetail,path,referrer,sessionId,site,visitorId'));
  // GPC blocks the Business Center collector, including on actual resource pages.
  await context.addInitScript(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}));
  const before=captured.length;
  await page.goto('https://fireopssim.com'+kit);
  await click('a[download]');
  await page.goto('https://emscodesim.com'+planner);
  await click('a[href*="play.google.com"]');
  await page.waitForTimeout(100);assert.equal(captured.length,before);
  console.log((mobile?'Mobile':'Desktop')+': '+captured.length+' intercepted events; views, six kit files, CSV, store clicks, referrals, privacy and private-path checks PASS');
  total+=captured.length;
  await context.close();
 }
 console.log('No live requests: '+total+' captured events were fulfilled in-memory.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
