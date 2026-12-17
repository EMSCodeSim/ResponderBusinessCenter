/* Install once in shared layout; set data-rbc-site and data-rbc-endpoint attributes. */
(()=>{
'use strict';
const el=document.currentScript;
if(!el||navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true)return;
const site=el.dataset.rbcSite,endpoint=el.dataset.rbcEndpoint;
const domains={emscodesim:'emscodesim.com',fireopssim:'fireopssim.com',responderroadmap:'responderroadmap.com'};
if(!domains[site]||location.protocol!=='https:'||location.hostname.replace(/^www\./,'')!==domains[site])return;
let url;try{url=new URL(endpoint);if(url.protocol!=='https:')return;}catch{return;}
if(typeof crypto.randomUUID!=='function'||window.__rbcPilotLoaded)return;
window.__rbcPilotLoaded=true;
const getId=(key)=>{try{let id=sessionStorage.getItem(key);if(!id||!/^[a-f0-9-]{16,64}$/i.test(id)){id=crypto.randomUUID();sessionStorage.setItem(key,id);}return id;}catch{return crypto.randomUUID();}};
const sessionId=getId('rbc-session');
const visitorId=getId('rbc-visitor-'+new Date().toISOString().slice(0,10));
// Only fixed public campaign labels are sent. No arbitrary UTM values or full landing URL.
function validCampaign(code){
 return typeof code==='string' && /^rbc\.(emt_breathing|emt_classroom|pcr_examples|training_kit_2027|ems_ce_planner_2027|personal_roadmap)\.(instagram|facebook|linkedin|newsletter|classroom)$/.test(code);
}
const incoming=new URLSearchParams(location.search).get('rbc_campaign');
let campaign=validCampaign(incoming)?incoming:null;
try{
 const key='rbc-campaign-'+site;
 if(campaign)sessionStorage.setItem(key,campaign);
 else {const saved=sessionStorage.getItem(key);if(validCampaign(saved))campaign=saved;}
}catch{}
let referrer=null;
try{const ref=new URL(document.referrer);if(ref.protocol==='https:'||ref.protocol==='http:')referrer=ref.origin;}catch{}
function send(event,eventDetail=null,source=null){fetch(url.href,{method:'POST',mode:'cors',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({site,event,path:location.pathname,sessionId,visitorId,referrer,source,campaign,eventDetail})}).catch(()=>{});}
  const kitPath = /^\/2027-department-training-starter-kit(?:\.html)?\/?$/.test(location.pathname);
  const plannerPath = /^\/2027-ems-continuing-education-planner(?:\.html)?\/?$/.test(location.pathname);
  function trackLink(a,u) {
    if (u.protocol !== 'https:') return;
    const host = u.hostname.replace(/^www\./,'');
    if (host === 'apps.apple.com' || host === 'play.google.com') {
      send('download_click',host === 'apps.apple.com' ? 'app_store_ios' : 'app_store_android');
    } else if (a.hasAttribute('download')) {
      const kitFile = kitPath && u.origin === location.origin && /^\/2027-(training-calendar\.(csv|xlsx|pdf)|instructor-workbook\.(pdf|html)|skills-evaluation\.pdf)$/.test(u.pathname);
      send('download_click',kitFile ? 'starter_kit_download' : 'file_download');
    }
    if (site !== 'responderroadmap' && host === 'responderroadmap.com') {
      const expected = site === 'fireopssim' && kitPath ? 'starter-kit-2027' : site === 'emscodesim' && plannerPath ? 'ems-ce-planner-2027' : null;
      const department = expected && /^\/register\/?$/.test(u.pathname) && u.searchParams.get('source') === expected;
      send('roadmap_referral',department ? 'department_referral' : 'general_roadmap_referral',a.dataset.rbcSource||null);
    }
  }
  if (site === 'emscodesim' && plannerPath) document.addEventListener('rbc:ce-planner-export',()=>send('download_click','ce_planner_export'));
send('page_view','classified_page_view');
// Count only visible, recently active time; never catch up after suspension.
let last=performance.now(), activity=last, pending=0, path=location.pathname;
function flush(){
 const seconds=Math.min(15,Math.floor(pending/1000));
 pending=0;
 if(seconds<1)return;
 fetch(url.href,{method:'POST',mode:'cors',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({site,event:'engagement',path,sessionId,visitorId,eventId:crypto.randomUUID(),seconds})}).catch(()=>{});
}
let visible=!document.hidden;
function tick(){
 const now=performance.now(), elapsed=now-last;
 if(visible&&elapsed<=2000)pending+=Math.max(0,Math.min(elapsed,activity+60000-last));
 last=now;
 if(location.pathname!==path){flush();path=location.pathname;}
 if(pending>=15000)flush();
}
for(const event of ['pointerdown','keydown','scroll','touchstart'])document.addEventListener(event,()=>{tick();activity=performance.now();},{passive:true,capture:true});
setInterval(tick,1000);
document.addEventListener('visibilitychange',()=>{tick();flush();visible=!document.hidden;last=performance.now();if(visible)activity=last;});
window.addEventListener('pagehide',()=>{tick();flush();visible=false;});
window.addEventListener('pageshow',()=>{last=performance.now();activity=last;visible=!document.hidden;});

document.addEventListener('click',e=>{const a=e.target instanceof Element?e.target.closest('a[href]'):null;if(!a)return;let dest;try{dest=new URL(a.href);}catch{return;}
trackLink(a,dest);
},true);
})();

