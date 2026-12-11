/* Install once in shared layout; set data-rbc-site and data-rbc-endpoint attributes. */
(()=>{
'use strict';
const el=document.currentScript;
if(!el||navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true)return;
const site=el.dataset.rbcSite,endpoint=el.dataset.rbcEndpoint;
const domains={emscodesim:'emscodesim.com',fireopssim:'fireopssim.com',responderroadmap:'responderroadmap.com'};
if(!domains[site]||location.protocol!=='https:'||location.hostname.replace(/^www\./,'')!==domains[site])return;
let url;try{url=new URL(endpoint);if(url.protocol!=='https:')return;}catch{return;}
if(typeof crypto.randomUUID!=='function')return;
const getId=(key)=>{try{let id=sessionStorage.getItem(key);if(!id||!/^[a-f0-9-]{16,64}$/i.test(id)){id=crypto.randomUUID();sessionStorage.setItem(key,id);}return id;}catch{return crypto.randomUUID();}};
const sessionId=getId('rbc-session');
const visitorId=getId('rbc-visitor-'+new Date().toISOString().slice(0,10));
// Only fixed public campaign labels are sent. No arbitrary UTM values or full landing URL.
function validCampaign(code){
 return typeof code==='string' && /^rbc\.(emt_breathing|emt_classroom|pcr_examples|training_kit_2027|personal_roadmap)\.(instagram|facebook|linkedin|newsletter|classroom)$/.test(code);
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
function send(event,source=null){fetch(url.href,{method:'POST',mode:'cors',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({site,event,path:location.pathname,sessionId,visitorId,referrer,source,campaign})}).catch(()=>{});}
send('page_view');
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
const host=dest.hostname.replace(/^www\./,'');
if(a.hasAttribute('download')||host==='apps.apple.com'||host==='play.google.com')send('download_click');
if(site!=='responderroadmap'&&host==='responderroadmap.com')send('roadmap_referral',a.dataset.rbcSource||null);
},true);
})();
