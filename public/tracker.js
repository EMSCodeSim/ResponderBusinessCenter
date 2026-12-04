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
function send(event,source=null){fetch(url.href,{method:'POST',mode:'cors',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({site,event,path:location.pathname,sessionId,visitorId,referrer:document.referrer.slice(0,400),source})}).catch(()=>{});}
send('page_view');
document.addEventListener('click',e=>{const a=e.target instanceof Element?e.target.closest('a[href]'):null;if(!a)return;let dest;try{dest=new URL(a.href);}catch{return;}
const host=dest.hostname.replace(/^www\./,'');
if(a.hasAttribute('download')||host==='apps.apple.com'||host==='play.google.com')send('download_click');
if(site!=='responderroadmap'&&host==='responderroadmap.com')send('roadmap_referral',a.dataset.rbcSource||null);
},true);
})();
