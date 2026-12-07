import {NextRequest,NextResponse} from 'next/server';
import {db} from '../../../lib/db';
import {isAuthenticated,challenge} from '../../../lib/auth';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest) {
 if(!isAuthenticated(req.headers))return challenge();
 const days=Number(req.nextUrl.searchParams.get('days')||7);
 if(![1,7,30].includes(days))return NextResponse.json({error:'Invalid days'},{status:400});
 const site=req.nextUrl.searchParams.get('site')||'all';
 if(!['all','emscodesim','fireopssim','responderroadmap'].includes(site))return NextResponse.json({error:'Invalid site'},{status:400});
 const sql=db();if(!sql)return NextResponse.json({error:'Neon database not configured'},{status:503});
 try{
 const [totals,bySite,topPages,bySource,daily,live,hourly,goal,devices,channels,comparison,campaigns]=await Promise.all([
 sql`SELECT COUNT(*) FILTER(WHERE event_name='page_view')::int AS page_views,COUNT(DISTINCT visitor_id) FILTER(WHERE event_name='page_view')::int AS visitors,COUNT(DISTINCT session_id) FILTER(WHERE event_name='page_view')::int AS sessions,COUNT(*) FILTER(WHERE event_name='download_click')::int AS downloads,COUNT(*) FILTER(WHERE event_name='roadmap_referral')::int AS referrals FROM analytics_events WHERE occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text)`,
 sql`SELECT site,COUNT(*) FILTER(WHERE event_name='page_view')::int AS views,COUNT(DISTINCT visitor_id) FILTER(WHERE event_name='page_view')::int AS visitors,COUNT(DISTINCT session_id) FILTER(WHERE event_name='page_view')::int AS sessions,COUNT(*) FILTER(WHERE event_name='download_click')::int AS downloads,COUNT(*) FILTER(WHERE event_name='roadmap_referral')::int AS referrals FROM analytics_events WHERE occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY site ORDER BY views DESC`,
 sql`SELECT site,page_path,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY site,page_path ORDER BY views DESC LIMIT 10`,
 sql`SELECT COALESCE(NULLIF(referrer_host,''),'Direct / unknown') AS source,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY views DESC LIMIT 10`,
 sql`SELECT (occurred_at AT TIME ZONE 'UTC')::date::text AS day,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY 1`,
 sql`SELECT COUNT(DISTINCT visitor_id) FILTER(WHERE occurred_at>=now()-interval '5 minutes')::int AS active, COUNT(DISTINCT visitor_id) FILTER(WHERE (occurred_at AT TIME ZONE 'America/Denver')::date=(now() AT TIME ZONE 'America/Denver')::date)::int AS today, COUNT(DISTINCT visitor_id) FILTER(WHERE (occurred_at AT TIME ZONE 'America/Denver')::date=(now() AT TIME ZONE 'America/Denver')::date-1)::int AS yesterday FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-interval '3 days' AND (${site}::text='all' OR site=${site}::text)`,
 sql`SELECT to_char(h AT TIME ZONE 'America/Denver','MM-DD HH24:MI') AS hour,COUNT(e.occurred_at)::int AS views FROM generate_series(date_trunc('hour',now())-interval '23 hours',date_trunc('hour',now()),interval '1 hour') h LEFT JOIN analytics_events e ON e.occurred_at>=h AND e.occurred_at<h+interval '1 hour' AND e.event_name='page_view' AND (${site}::text='all' OR e.site=${site}::text) GROUP BY h ORDER BY h`,
 sql`WITH snapshot AS (
   SELECT now() AS as_of, now() AT TIME ZONE 'America/Denver' AS local_now
 ), goal_window AS (
   SELECT as_of, date_trunc('day',local_now) AT TIME ZONE 'America/Denver' AS today_start,
     (date_trunc('day',local_now)-interval '1 day') AT TIME ZONE 'America/Denver' AS yesterday_start,
     local_now-interval '1 day' AS yesterday_local_cutoff
   FROM snapshot
 )
 SELECT COUNT(DISTINCT e.visitor_id) FILTER (WHERE e.occurred_at>=g.today_start)::int AS visitors,
   COUNT(DISTINCT e.visitor_id) FILTER (WHERE e.occurred_at<g.today_start
     AND (e.occurred_at AT TIME ZONE 'America/Denver')<g.yesterday_local_cutoff)::int AS yesterday_same_time,
   g.as_of
 FROM goal_window g
 LEFT JOIN analytics_events e ON e.site='emscodesim' AND e.event_name='page_view'
   AND e.occurred_at>=g.yesterday_start AND e.occurred_at<g.as_of
 GROUP BY g.as_of`,
 sql`SELECT device_type AS device,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY 2 DESC`,
 sql`SELECT CASE WHEN referrer_host LIKE '%facebook.com' OR referrer_host='fb.com' THEN 'Facebook' WHEN referrer_host LIKE '%instagram.com' THEN 'Instagram' WHEN referrer_host ~ '(^|[.])google[.]' THEN 'Google' WHEN referrer_host IN ('emscodesim.com','fireopssim.com','responderroadmap.com','www.emscodesim.com','www.fireopssim.com','www.responderroadmap.com') THEN 'Ecosystem / internal' WHEN referrer_host IS NULL OR referrer_host='' THEN 'Direct / unknown' ELSE 'Other referrals' END AS channel,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY 2 DESC`,
 sql`SELECT COUNT(*) FILTER(WHERE occurred_at>=now()-interval '7 days')::int AS current_week,COUNT(*) FILTER(WHERE occurred_at<now()-interval '7 days')::int AS prior_week FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-interval '14 days' AND (${site}::text='all' OR site=${site}::text)`,
 sql`SELECT site,campaign_source AS code,COUNT(*) FILTER(WHERE event_name='page_view')::int AS views,
   COUNT(DISTINCT session_id) FILTER(WHERE event_name='page_view')::int AS sessions,
   COUNT(*) FILTER(WHERE event_name='download_click')::int AS downloads,
   COUNT(*) FILTER(WHERE event_name='roadmap_referral')::int AS referrals
   FROM analytics_events WHERE occurred_at>=now()-(${days}::int*interval '1 day')
   AND (${site}::text='all' OR site=${site}::text)
   AND (campaign_source ~ '^rbc[.](emt_breathing|emt_classroom|pcr_examples|training_kit_2027|personal_roadmap)[.](instagram|facebook|linkedin|newsletter|classroom)$' OR campaign_source ~ ('^rbc[.]'||site||'[.]c[0-9]{1,16}[.](instagram|facebook|linkedin|youtube|tiktok)$'))
   GROUP BY site,campaign_source ORDER BY views DESC,campaign_source`
 ]);
 return NextResponse.json({days,totals:totals[0],bySite,topPages,bySource,daily,live:live[0],hourly,goal:goal[0],devices,channels,comparison:comparison[0],campaigns},{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){console.error('Analytics read error',e instanceof Error?e.message:'unknown');return NextResponse.json({error:'Database unavailable'},{status:503});}
}
