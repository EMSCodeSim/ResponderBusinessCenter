import {NextRequest} from 'next/server';
import {readCampaign} from '../../../lib/growth';
import {readEventDetail} from '../../../lib/measurement';
import {db} from '../../../lib/db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const sites:Record<string,string>={emscodesim:'emscodesim.com',fireopssim:'fireopssim.com',responderroadmap:'responderroadmap.com'};
const events=new Set(['page_view','download_click','roadmap_referral','engagement']);
function siteFromOrigin(origin:string|null) {
 try {if(!origin)return null; const u=new URL(origin);if(u.protocol!=='https:')return null;return Object.keys(sites).find(s=>sites[s]===u.hostname.replace(/^www\./,'').toLowerCase())||null;}
 catch{return null;}
}
export async function OPTIONS(req:NextRequest){
 const site=siteFromOrigin(req.headers.get('origin'));
 if(!site)return new Response(null,{status:403});
 return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':req.headers.get('origin')!,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'}});
}
export async function POST(req:NextRequest){
 const origin=req.headers.get('origin'),site=siteFromOrigin(origin);
 if(!site)return new Response('Forbidden',{status:403});
 const headers={'Access-Control-Allow-Origin':origin!,'Vary':'Origin','Cache-Control':'no-store'};
 if(Number(req.headers.get('content-length')||0)>4096)return new Response('Too large',{status:413,headers});
 let body:Record<string,unknown>;
 try {const raw=await req.text();if(raw.length>4096)return new Response('Too large',{status:413,headers});body=JSON.parse(raw);}
 catch{return new Response('Invalid JSON',{status:400,headers});}
 if(!body||typeof body!=='object'||Array.isArray(body)||body.site!==site||typeof body.event!=='string'||!events.has(body.event))return new Response('Invalid event',{status:400,headers});
 const path=body.path,visitor=body.visitorId,session=body.sessionId;
 if(typeof path!=='string'||!/^\/[^?#\r\n]*$/.test(path)||path.length>300||typeof visitor!=='string'||!/^[a-f0-9-]{16,64}$/i.test(visitor)||typeof session!=='string'||!/^[a-f0-9-]{16,64}$/i.test(session))return new Response('Invalid fields',{status:400,headers});
 const detail=readEventDetail(body.eventDetail,body.event,site,path);
 if(detail===undefined)return new Response('Invalid event detail',{status:400,headers});
 let referrer:string|null=null;
 if(typeof body.referrer==='string'&&body.referrer.length<=400){try{const u=new URL(body.referrer);if(['http:','https:'].includes(u.protocol))referrer=u.hostname.toLowerCase().slice(0,100);}catch{}}
 const campaign=readCampaign(body.campaign,site)||(typeof body.campaign==='string'&&new RegExp('^rbc[.]'+site+'[.]c[0-9]{1,16}[.](instagram|facebook|linkedin|youtube|tiktok)$').test(body.campaign));
 const source=campaign ? String(body.campaign) :
   typeof body.source==='string'&&!body.source.startsWith('rbc.')&&/^[a-zA-Z0-9_.-]{1,60}$/.test(body.source)?body.source:null;
 const ua=req.headers.get('user-agent')||'';
 if(/bot\b|crawler|spider|headlesschrome|curl\/|wget\/|python-requests/i.test(ua))return new Response(null,{status:204,headers});
 const device=!ua?'Unknown':/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)?'Tablet':/Mobile|iPhone|Android/i.test(ua)?'Mobile':'Desktop';
 const sql=db();if(!sql)return new Response('Database not configured',{status:503,headers});
 if(body.event==='engagement'){
 const id=body.eventId,seconds=body.seconds;
 if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||typeof seconds!=='number'||!Number.isInteger(seconds)||seconds<1||seconds>15)return new Response('Invalid engagement',{status:400,headers});
 try{await sql`INSERT INTO analytics_engagement(event_id,site,page_path,session_id,seconds) VALUES (${id},${site},${path},${session},${seconds}) ON CONFLICT(event_id) DO NOTHING`;return new Response(null,{status:204,headers});}catch{return new Response('Engagement unavailable',{status:503,headers});}
 }
 try{await sql`INSERT INTO analytics_events (site,event_name,page_path,referrer_host,campaign_source,session_id,visitor_id,device_type,event_detail) VALUES (${site},${body.event},${path},${referrer},${source},${session},${visitor},${device},${detail})`;return new Response(null,{status:204,headers});}
 catch(e){console.error('Analytics write error',e instanceof Error?e.message:'unknown');return new Response('Database unavailable',{status:503,headers});}
}

