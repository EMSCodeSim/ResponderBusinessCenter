import {NextRequest,NextResponse} from 'next/server';
import {db} from '../../../lib/db';
import {isAuthenticated,challenge} from '../../../lib/auth';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(req:NextRequest){
 if(!isAuthenticated(req.headers))return challenge();
 const sql=db();const reply=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:{'Cache-Control':'private, no-store'}});
 if(!sql)return reply({error:'Tracker unavailable'},503);
 try{
 const rows=await sql`SELECT site,page_path, count(*) FILTER(WHERE occurred_at>=now()-interval '7 days')::int AS current, count(*) FILTER(WHERE occurred_at<now()-interval '7 days')::int AS previous FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-interval '14 days' GROUP BY site,page_path HAVING count(*)>=10 ORDER BY count(*) DESC LIMIT 100`;
 const coverage=await sql`SELECT site,min(occurred_at) AS first_seen FROM analytics_events WHERE event_name='page_view' GROUP BY site`;
 const covered=new Set(coverage.filter(r=>Date.now()-new Date(r.first_seen).getTime()>=14*86400000).map(r=>r.site));
 const actions=rows.flatMap(r=>{
 const current=Number(r.current),previous=Number(r.previous);
 if(!covered.has(r.site)||previous<10)return [];
 const change=(current-previous)/previous;
 if(change>=0.25&&current-previous>=5)return [{site:r.site,page:r.page_path,current,previous,agent:'Muse',action:'Draft a tracked social promotion for this growing resource.',priority:current}];
 if(change<=-0.25&&previous-current>=5)return [{site:r.site,page:r.page_path,current,previous,agent:'GPT',action:'Review content, search visibility and tracker coverage before making changes.',priority:previous-current}];
 return [];
 }).sort((a,b)=>b.priority-a.priority).slice(0,10);
 return reply({generatedAt:new Date().toISOString(),coverage,actions,window:'Two consecutive rolling seven-day periods',note:'Observed page views, not causal effects. First recorded event is not proof of continuous tracking. Recommendations only.'});
 }catch{return reply({error:'Unable to calculate marketing intelligence'},503);}
}
