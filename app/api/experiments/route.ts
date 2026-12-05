import {NextRequest,NextResponse} from 'next/server';
import {db} from '../../../lib/db';
import {isAuthenticated,challenge} from '../../../lib/auth';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const reply=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:{'Cache-Control':'private, no-store'}});
function gate(req:NextRequest){if(!process.env.DASHBOARD_USER||!process.env.DASHBOARD_PASSWORD)return reply({error:'Private login required to store experiments.'},403);return isAuthenticated(req.headers)?null:challenge();}
export async function GET(req:NextRequest){
 const denied=gate(req);if(denied)return denied;const sql=db();if(!sql)return reply({error:'Database unavailable'},503);
 try{const rows=await sql`SELECT e.*,now()>=e.starts_at+e.days*interval '1 day' AS complete,
 (SELECT count(*)::int FROM analytics_events a WHERE a.site=e.site AND a.event_name='page_view' AND a.occurred_at>=e.starts_at-e.days*interval '1 day' AND a.occurred_at<e.starts_at) AS baseline,
 (SELECT count(*)::int FROM analytics_events a WHERE a.site=e.site AND a.event_name='page_view' AND a.occurred_at>=e.starts_at AND a.occurred_at<e.starts_at+e.days*interval '1 day') AS followup
 FROM marketing_experiments e ORDER BY created_at DESC LIMIT 100`;return reply({experiments:rows});}catch{return reply({error:'Experiment storage unavailable; migration required.'},503);}
}
export async function POST(req:NextRequest){
 const denied=gate(req);if(denied)return denied;if(req.headers.get('origin')!==req.nextUrl.origin||!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Invalid request origin or type'},403);
 const sql=db();if(!sql)return reply({error:'Database unavailable'},503);
 try{const raw=await req.text();if(raw.length>10000)return reply({error:'Request too large'},413);const b=JSON.parse(raw);
 if(typeof b.title!=='string'||!b.title.trim()||b.title.length>120||!['emscodesim','fireopssim','responderroadmap'].includes(b.site)||![7,14,30].includes(b.days)||!['GPT','Muse','GPT + Muse','Owner'].includes(b.agent)||typeof b.action!=='string'||!b.action.trim()||b.action.length>2000)return reply({error:'Invalid experiment'},400);
 const rows=await sql`INSERT INTO marketing_experiments(title,site,days,agent,action,starts_at) VALUES(${b.title.trim()},${b.site},${b.days},${b.agent},${b.action.trim()},now()) RETURNING id`;return reply(rows[0],201);
 }catch{return reply({error:'Unable to save experiment'},503);}
}
