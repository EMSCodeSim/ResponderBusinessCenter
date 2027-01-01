// No network and no database connection. Executes the actual source scripts and
// collector in a VM with synthetic in-memory requests; run under Node 22.13+.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'../..');
const read=(repo,file)=>fs.readFileSync(path.join(root,repo,file),'utf8');
const bc=(file)=>read('ResponderBusinessCenter',file);
const kit='/2027-department-training-starter-kit.html',planner='/2027-ems-continuing-education-planner.html';
const kitHtml=read('FireOpsSim',kit.slice(1)),plannerHtml=read('EMS_Code_SIM',planner.slice(1));
const fire=read('FireOpsSim','business-kit-analytics.js'),ems=read('EMS_Code_SIM','privacy-controls.js');
const road=JSON.parse(read('ResponderRoadmap','src/app/layout.tsx').match(/strategy="afterInteractive">\{("(?:[^"\\]|\\.)*")\}<\/Script>/)[1]);
const exportScript=[...plannerHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]).find(x=>x.includes('createObjectURL'));
const browserEvents=[];
function fixture(url,{gpc=false,dnt=false,storage=new Map()}={}){
 const listeners=new Map(),elements=new Map(),blobs=[],downloads=[],gtag=[],location=new URL(url);
 function on(evt,fn){const f= listeners.get(evt)||[];f.push(fn);listeners.set(evt,f);}
 class Element {
  constructor(href='',download=false){this.href=href?new URL(href.replaceAll('&amp;','&'),location).href:'';this.attrs=new Set(download?['download']:[]);this.dataset={};this.value='';this.listeners=new Map();}
  closest(){return this;} hasAttribute(a){return this.attrs.has(a);}
  addEventListener(e,fn){this.listeners.set(e,fn);}
  click(){if(this.href.startsWith('blob:'))downloads.push(this.download);else for(const f of listeners.get('click')||[])f({target:this});this.listeners.get('click')?.({target:this});}
 }
 const inputRows=Array.from({length:12},(_,i)=>{const values=[{value:'2'},{value:'1'},{value:'DO NOT COLLECT TEST DATA'}];return {cells:[{textContent:'Month '+(i+1)},{textContent:'Topic'}],querySelectorAll:()=>values};});
 const doc={documentElement:{},currentScript:{dataset:{rbcSite:location.hostname.split('.')[0],rbcEndpoint:'https://responderbusinesscenter.netlify.app/api/collect'}},referrer:'',hidden:false,head:{appendChild(){}},addEventListener:on,dispatchEvent:e=>{for(const f of listeners.get(e.type)||[])f(e);},createElement:()=>new Element(),querySelectorAll:s=>s==='tbody tr'?inputRows:[],getElementById:id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);}};
 class TestURL extends URL{static createObjectURL(blob){blobs.push(blob);return 'blob:fixture';}static revokeObjectURL(){}}
 const sent=[];
 const ctx={location,navigator:{doNotTrack:dnt?'1':'0',globalPrivacyControl:gpc},document:doc,window:{},Element,URL:TestURL,URLSearchParams,crypto:require('node:crypto').webcrypto,sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},fetch:(url,opts)=>{assert.equal(url,'https://responderbusinesscenter.netlify.app/api/collect');const payload=JSON.parse(opts.body);sent.push(payload);browserEvents.push({origin:location.origin,payload});return Promise.resolve({ok:true});},Event,Blob,Uint8Array,Date,console:{warn(){}},setTimeout:()=>{},setInterval:()=>{},performance:{now:()=>0}};
 ctx.window=ctx;ctx.addEventListener=()=>{};ctx.gtag=(...args)=>gtag.push(args);
 const context=vm.createContext(ctx);
 return {context,run:s=>vm.runInContext(s,context),sent,downloads,blobs,click:(a,d)=>new Element(a,d).click(),elements:doc,storage};
}
const links=html=>[...html.matchAll(/<a\b[^>]*href="([^"]+)"([^>]*)>/g)].map(m=>({href:m[1],download:/\bdownload(?:\s|$)/.test(m[2])}));
function details(f,detail,n){assert.equal(f.sent.filter(x=>x.eventDetail===detail).length,n,detail);}
(async()=>{
 let f=fixture('https://fireopssim.com'+kit);
 f.run(fire);details(f,'classified_page_view',1);
 let files=links(kitHtml).filter(a=>a.download);assert.equal(files.length,6);
 files.forEach(a=>f.click(a.href,true));details(f,'starter_kit_download',6);
 f.click(links(kitHtml).find(a=>a.href.includes('/register?source=starter-kit-2027')).href);details(f,'department_referral',1);
 f.click('/2027-unrelated.pdf',true);details(f,'file_download',1);
 f.click('https://responderroadmap.com/');details(f,'general_roadmap_referral',1);
 f.run(fire);details(f,'classified_page_view',1);
 f.click(files[0].href,true);details(f,'starter_kit_download',7);
 for(const path of [kit.replace('.html',''),kit.replace('.html','/'),kit+'/']){
  f=fixture('https://fireopssim.com'+path);f.run(fire);details(f,'classified_page_view',1);
 }
 f=fixture('https://fireopssim.com/?rbc_campaign=rbc.fireopssim.c123.instagram');f.run(fire);
 assert.equal(f.sent[0].campaign,'rbc.fireopssim.c123.instagram');
 f.click('https://apps.apple.com/us/app/responder-roadmap/id6800092347');f.click('https://play.google.com/store/apps/details?id=com.responderroadmap.app');details(f,'app_store_ios',1);details(f,'app_store_android',1);
 f=fixture('https://emscodesim.com'+planner+'?rbc_campaign=rbc.ems_ce_planner_2027.classroom');f.run(ems);f.run(exportScript);
 assert.equal(f.sent[0].campaign,'rbc.ems_ce_planner_2027.classroom');
 f.elements.getElementById('export').click();details(f,'ce_planner_export',1);assert.equal(f.downloads[0],'2027-ems-ce-planner.csv');
 assert((await f.blobs[0].text()).includes('DO NOT COLLECT TEST DATA'));
 for(const a of links(plannerHtml).filter(a=>/responderroadmap.com|apps.apple.com|play.google.com/.test(a.href)))f.click(a.href,a.download);
 details(f,'department_referral',1);details(f,'general_roadmap_referral',2);details(f,'app_store_ios',1);details(f,'app_store_android',1);
 f.click('https://responderroadmap.com/register?source=starter-kit-2027');details(f,'department_referral',1);details(f,'general_roadmap_referral',3);
 for(const [site,script,pathname] of [['fireopssim',fire,kit],['emscodesim',ems,planner],['responderroadmap',road,'/']]){
  for(const opt of [{gpc:true},{dnt:true}]){let g=fixture('https://'+site+'.com'+pathname,opt);g.run(script);assert.equal(g.sent.length,0);}
  const g=fixture('https://'+site+'.com/department/dashboard');g.run(script);assert.equal(g.sent.length,0);
  const h=fixture('http://'+site+'.com'+pathname);h.run(script);assert.equal(h.sent.length,0);
 }
 f=fixture('https://responderroadmap.com/');f.run(road);f.click('https://apps.apple.com/us/app/responder-roadmap/id6800092347');f.click('https://play.google.com/store/apps/details?id=com.responderroadmap.app');details(f,'app_store_ios',1);details(f,'app_store_android',1);
 f=fixture('https://emscodesim.com'+planner);f.run(bc('public/tracker.js'));f.run(exportScript);f.elements.getElementById('export').click();details(f,'ce_planner_export',1);f.run(bc('public/tracker.js'));details(f,'classified_page_view',1);
 assert(browserEvents.every(({payload})=>!JSON.stringify(payload).includes('DO NOT COLLECT TEST DATA')&&!payload.path.includes('?')));
 // Execute real POST handler with fixed mock DB; reject invalid actions before any insert.
 const transpile=s=>stripTypeScriptTypes(s,{mode:'strip'}).replace(/^import .*?;\s*$/gm,'').replace(/^export /gm,'');
 let writes=[];
 const sandbox={Response,Request,URL,console,db:()=>async(strings,...values)=>{writes.push({sql:strings.join('?'),values});return [];},};
 const server=vm.createContext(sandbox);
 vm.runInContext('(()=>{'+transpile(bc('lib/growth.ts'))+';globalThis.readCampaign=readCampaign;})()',server);
 vm.runInContext(transpile(bc('lib/measurement.ts')),server);
 vm.runInContext(transpile(bc('app/api/collect/route.ts'))+'\nthis.post=POST;',server);
 const request=(origin,payload)=>new Request('https://responderbusinesscenter.netlify.app/api/collect',{method:'POST',headers:{origin,'content-type':'application/json','user-agent':'Offline fixture browser'},body:JSON.stringify(payload)});
 for(const {origin,payload} of browserEvents){
  const response=await server.post(request(origin,payload));assert.equal(response.status,204,JSON.stringify(payload));
  assert.equal(writes.at(-1).values.at(-1),payload.eventDetail);
 }
 const sample=browserEvents.find(x=>x.payload.eventDetail==='ce_planner_export');assert(sample);
 const before=writes.length;
 for(const patch of [{eventDetail:'arbitrary personal data'},{event:'page_view'},{path:'/'},{site:'fireopssim'},{eventDetail:'department_referral'},{eventDetail:'__proto__'}]){
  assert.equal((await server.post(request(sample.origin,{...sample.payload,...patch}))).status,400);
 }
 assert.equal((await server.post(request('https://unknown.example',sample.payload))).status,403);
 assert.equal(writes.length,before);
 const legacy={...sample.payload};delete legacy.eventDetail;assert.equal((await server.post(request(sample.origin,legacy))).status,204);assert.equal(writes.at(-1).values.at(-1),null);
 const accepted=browserEvents.length;
 console.log('PASS: '+accepted+' isolated tracker events, six actual kit links, generated CSV, app clicks, exact campaign CTA, privacy, duplicate protection, private paths and actual collector validation.');
 console.log('PASS: invalid event detail, site, path, origin, event pair rejected; legacy accepted as unclassified. No production HTTP or database calls.');
})().catch(e=>{console.error(e);process.exitCode=1;});
