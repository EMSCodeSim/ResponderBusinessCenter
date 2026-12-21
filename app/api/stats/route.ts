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
 const [totals,bySite,pages,bySource,daily,live,hourly,goal,devices,channels,comparison,campaigns]=await Promise.all([
 sql`SELECT COUNT(*) FILTER(WHERE event_name='page_view')::int AS page_views,COUNT(DISTINCT visitor_id) FILTER(WHERE event_name='page_view')::int AS visitors,COUNT(DISTINCT session_id) FILTER(WHERE event_name='page_view')::int AS sessions,COUNT(*) FILTER(WHERE event_name='download_click')::int AS downloads,COUNT(*) FILTER(WHERE event_name='roadmap_referral')::int AS referrals FROM analytics_events WHERE occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text)`,
 sql`SELECT site,COUNT(*) FILTER(WHERE event_name='page_view')::int AS views,COUNT(DISTINCT visitor_id) FILTER(WHERE event_name='page_view')::int AS visitors,COUNT(DISTINCT session_id) FILTER(WHERE event_name='page_view')::int AS sessions,COUNT(*) FILTER(WHERE event_name='download_click')::int AS downloads,COUNT(*) FILTER(WHERE event_name='roadmap_referral')::int AS referrals FROM analytics_events WHERE occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY site ORDER BY views DESC`,
 sql`WITH paths AS (SELECT site,CASE WHEN site IN ('emscodesim','fireopssim') THEN COALESCE(NULLIF(regexp_replace(regexp_replace(page_path,'/index[.]html/?`,
 sql`SELECT COALESCE(NULLIF(referrer_host,''),'Direct / unknown') AS source,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY views DESC LIMIT 10`,
 sql`SELECT (occurred_at AT TIME ZONE 'America/Denver')::date::text AS day,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY 1`,
 sql`SELECT COUNT(DISTINCT visitor_id) FILTER(WHERE occurred_at>=now()-interval '5 minutes')::int AS active, COUNT(DISTINCT visitor_id) FILTER(WHERE (occurred_at AT TIME ZONE 'America/Denver')::date=(now() AT TIME ZONE 'America/Denver')::date)::int AS today, COUNT(DISTINCT visitor_id) FILTER(WHERE (occurred_at AT TIME ZONE 'America/Denver')::date=(now() AT TIME ZONE 'America/Denver')::date-1)::int AS yesterday FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-interval '3 days' AND (${site}::text='all' OR site=${site}::text)`,
 sql`SELECT to_char(h AT TIME ZONE 'America/Denver','MM-DD HH24:MI') AS hour,COUNT(e.occurred_at)::int AS views FROM generate_series(date_trunc('hour',now())-interval '23 hours',date_trunc('hour',now()),interval '1 hour') h LEFT JOIN analytics_events e ON e.occurred_at>=h AND e.occurred_at<h+interval '1 hour' AND e.event_name='page_view' AND (${site}::text='all' OR e.site=${site}::text) GROUP BY h ORDER BY h`,
 sql`WITH snapshot AS (
 SELECT now() AS as_of, now() AT TIME ZONE 'America/Denver' AS local_now
 ), daily_counts AS (
 SELECT (e.occurred_at AT TIME ZONE 'America/Denver')::date AS day,
 COUNT(DISTINCT e.visitor_id)::int AS total,
 COUNT(DISTINCT e.visitor_id) FILTER (WHERE (e.occurred_at AT TIME ZONE 'America/Denver')::time < s.local_now::time)::int AS same_time
 FROM analytics_events e CROSS JOIN snapshot s
 WHERE e.site='emscodesim' AND e.event_name='page_view' AND e.occurred_at<s.as_of
 GROUP BY 1
 )
 SELECT COALESCE(MAX(total) FILTER (WHERE day=s.local_now::date),0)::int AS visitors,
 COALESCE(MAX(same_time) FILTER (WHERE day=s.local_now::date-1),0)::int AS yesterday_same_time,
 MAX(same_time) FILTER (WHERE day<s.local_now::date)::int AS best_same_time,
 MAX(total) FILTER (WHERE day<s.local_now::date)::int AS best_completed_day,
 s.as_of
 FROM snapshot s LEFT JOIN daily_counts d ON true GROUP BY s.as_of,s.local_now`,
 sql`SELECT device_type AS device,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY 2 DESC`,
 sql`SELECT CASE WHEN referrer_host LIKE '%facebook.com' OR referrer_host='fb.com' THEN 'Facebook' WHEN referrer_host LIKE '%instagram.com' THEN 'Instagram' WHEN referrer_host ~ '(^|[.])google[.]' THEN 'Google' WHEN referrer_host IN ('emscodesim.com','fireopssim.com','responderroadmap.com','www.emscodesim.com','www.fireopssim.com','www.responderroadmap.com') THEN 'Ecosystem / internal' WHEN referrer_host IS NULL OR referrer_host='' THEN 'Direct / unknown' ELSE 'Other referrals' END AS channel,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY 2 DESC`,
 sql`SELECT COUNT(*) FILTER(WHERE occurred_at>=now()-interval '7 days')::int AS current_week,COUNT(*) FILTER(WHERE occurred_at<now()-interval '7 days')::int AS prior_week FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-interval '14 days' AND (${site}::text='all' OR site=${site}::text)`,
 sql`SELECT site,campaign_source AS code,COUNT(*) FILTER(WHERE event_name='page_view')::int AS views,
   COUNT(DISTINCT session_id) FILTER(WHERE event_name='page_view')::int AS sessions,
   COUNT(*) FILTER(WHERE event_name='download_click')::int AS downloads,
   COUNT(*) FILTER(WHERE event_name='roadmap_referral')::int AS referrals
   FROM analytics_events WHERE occurred_at>=now()-(${days}::int*interval '1 day')
   AND (${site}::text='all' OR site=${site}::text)
   AND (campaign_source ~ '^rbc[.](emt_breathing|emt_classroom|pcr_examples|training_kit_2027|ems_ce_planner_2027|personal_roadmap)[.](instagram|facebook|linkedin|newsletter|classroom)$' OR campaign_source ~ ('^rbc[.]'||site||'[.]c[0-9]{1,16}[.](instagram|facebook|linkedin|youtube|tiktok)$'))
   GROUP BY site,campaign_source ORDER BY views DESC,campaign_source`
 ]);
 const rankedCounts:Record<string,number>={};
 const topPages=pages.filter(p=>{rankedCounts[p.site]=(rankedCounts[p.site]||0)+1;return rankedCounts[p.site]<=10;});
 const engagement=await (async()=>{try{
 const [summary,sites,pages,history]=await Promise.all([
 sql`WITH sessions AS (SELECT site,session_id,SUM(seconds)::int AS seconds FROM analytics_engagement WHERE occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY site,session_id) SELECT COALESCE(SUM(seconds),0)::float AS total_seconds,AVG(seconds)::float AS average_seconds,COUNT(*)::int AS measured_sessions,COUNT(*) FILTER(WHERE seconds>=30)::int AS engaged_sessions FROM sessions`,
 sql`WITH sessions AS (SELECT site,session_id,SUM(seconds)::int AS seconds FROM analytics_engagement WHERE occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY site,session_id) SELECT site,AVG(seconds)::float AS average_seconds,COUNT(*)::int AS samples FROM sessions GROUP BY site ORDER BY average_seconds DESC`,
 sql`WITH visits AS (SELECT site,page_path,session_id,SUM(seconds)::int AS seconds FROM analytics_engagement WHERE occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY site,page_path,session_id) SELECT site,page_path,AVG(seconds)::float AS average_seconds,COUNT(*)::int AS samples FROM visits GROUP BY site,page_path ORDER BY average_seconds DESC LIMIT 10`,
 sql`WITH local_events AS (SELECT site,session_id,seconds,occurred_at AT TIME ZONE 'America/Denver' AS local_time FROM analytics_engagement WHERE (${site}::text='all' OR site=${site}::text)), sessions AS (SELECT local_time::date AS day,site,session_id,SUM(seconds)::int AS seconds FROM local_events WHERE local_time::time <= (now() AT TIME ZONE 'America/Denver')::time GROUP BY 1,2,3), daily AS (SELECT day,AVG(seconds)::float AS average_seconds,SUM(seconds)::float AS total_seconds FROM sessions GROUP BY day) SELECT MAX(average_seconds) FILTER(WHERE day=(now() AT TIME ZONE 'America/Denver')::date) AS today,MAX(average_seconds) FILTER(WHERE day=(now() AT TIME ZONE 'America/Denver')::date-1) AS yesterday,MAX(average_seconds) FILTER(WHERE day<(now() AT TIME ZONE 'America/Denver')::date) AS best,MAX(total_seconds) FILTER(WHERE day=(now() AT TIME ZONE 'America/Denver')::date) AS today_seconds FROM daily`
 ]);return {summary:summary[0],sites,pages,history:history[0]};
 }catch{return null;}})();
 const measurement=await (async()=>{try{
 const [history,resources,actionsBySite]=await Promise.all([
 sql`WITH clock AS (SELECT (now() AT TIME ZONE 'America/Denver')::date AS today), counts AS (
 SELECT site,(occurred_at AT TIME ZONE 'America/Denver')::date AS day,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at<=now() GROUP BY 1,2
 ), sites AS (SELECT unnest(ARRAY['emscodesim','fireopssim','responderroadmap']) AS site)
 SELECT s.site,MIN(c.day)::text AS first_recorded_day,MAX(c.views) FILTER(WHERE c.day=k.today)::int AS today,MAX(c.views) FILTER(WHERE c.day=k.today-1)::int AS yesterday,
 (SELECT views FROM counts b WHERE b.site=s.site AND b.day<k.today ORDER BY views DESC,day DESC LIMIT 1) AS best,
 (SELECT day::text FROM counts b WHERE b.site=s.site AND b.day<k.today ORDER BY views DESC,day DESC LIMIT 1) AS best_day
 FROM sites s CROSS JOIN clock k LEFT JOIN counts c ON c.site=s.site GROUP BY s.site,k.today ORDER BY s.site`,
 sql`WITH resources AS (SELECT * FROM (VALUES ('fireopssim','starter-kit-2027','/2027-department-training-starter-kit'),('emscodesim','ems-ce-planner-2027','/2027-ems-continuing-education-planner')) AS r(site,code,path))
 SELECT r.code,COUNT(e.id) FILTER(WHERE e.event_name='page_view')::int AS views,
 COUNT(e.id) FILTER(WHERE e.event_name='roadmap_referral')::int AS referrals,
 COUNT(e.id) FILTER(WHERE e.event_detail='classified_page_view')::int AS classified_views,
 COUNT(e.id) FILTER(WHERE e.event_detail='starter_kit_download')::int AS kit_downloads,
 COUNT(e.id) FILTER(WHERE e.event_detail='ce_planner_export')::int AS planner_exports,
 COUNT(e.id) FILTER(WHERE e.event_detail='app_store_ios')::int AS ios_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='app_store_android')::int AS android_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='department_referral')::int AS department_referrals,
 COUNT(e.id) FILTER(WHERE e.event_detail='general_roadmap_referral')::int AS general_referrals,
 COUNT(e.id) FILTER(WHERE e.event_name IN ('download_click','roadmap_referral') AND e.event_detail IS NULL)::int AS legacy_clicks
 FROM resources r LEFT JOIN analytics_events e ON e.site=r.site AND e.page_path IN (r.path,r.path||'.html',r.path||'/',r.path||'.html/') AND e.occurred_at>=now()- (${days}::int*interval '1 day') GROUP BY r.code ORDER BY r.code`,
 sql`WITH sites AS (SELECT unnest(ARRAY['emscodesim','fireopssim','responderroadmap']) AS site)
 SELECT s.site,COUNT(e.id) FILTER(WHERE e.event_name='page_view')::int AS views,
 COUNT(e.id) FILTER(WHERE e.event_detail='classified_page_view')::int AS classified_views,
 COUNT(e.id) FILTER(WHERE e.event_detail IN ('file_download','starter_kit_download'))::int AS file_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='ce_planner_export')::int AS planner_exports,
 COUNT(e.id) FILTER(WHERE e.event_detail='app_store_ios')::int AS ios_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='app_store_android')::int AS android_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='department_referral')::int AS department_referrals,
 COUNT(e.id) FILTER(WHERE e.event_detail='general_roadmap_referral')::int AS general_referrals,
 COUNT(e.id) FILTER(WHERE e.event_name IN ('download_click','roadmap_referral') AND e.event_detail IS NULL)::int AS legacy_clicks
 FROM sites s LEFT JOIN analytics_events e ON e.site=s.site AND e.occurred_at>=now()- (${days}::int*interval '1 day')
 WHERE (${site}::text='all' OR s.site=${site}::text) GROUP BY s.site ORDER BY s.site`
 ]);return {history,resources,actionsBySite};
 }catch{return null;}})();
 const conversionSnapshot=await (async()=>{try{
 const rows=await sql`SELECT refreshed_at::text AS "asOf", campaigns, (refreshed_at < now()-interval '26 hours') AS stale FROM public.campaign_conversion_snapshot WHERE singleton=true`;
 return rows[0]??null;
 }catch{return null;}})();
 return NextResponse.json({conversionSnapshot,measurement,engagement,days,totals:totals[0],bySite,topPages,pages,bySource,daily,live:live[0],hourly,goal:goal[0],devices,channels,comparison:comparison[0],campaigns},{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){console.error('Analytics read error',e instanceof Error?e.message:'unknown');return NextResponse.json({error:'Database unavailable'},{status:503});}
}

,'/'),'([.]html)?/+$|[.]html`,
 sql`SELECT COALESCE(NULLIF(referrer_host,''),'Direct / unknown') AS source,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY views DESC LIMIT 10`,
 sql`SELECT (occurred_at AT TIME ZONE 'America/Denver')::date::text AS day,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY 1`,
 sql`SELECT COUNT(DISTINCT visitor_id) FILTER(WHERE occurred_at>=now()-interval '5 minutes')::int AS active, COUNT(DISTINCT visitor_id) FILTER(WHERE (occurred_at AT TIME ZONE 'America/Denver')::date=(now() AT TIME ZONE 'America/Denver')::date)::int AS today, COUNT(DISTINCT visitor_id) FILTER(WHERE (occurred_at AT TIME ZONE 'America/Denver')::date=(now() AT TIME ZONE 'America/Denver')::date-1)::int AS yesterday FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-interval '3 days' AND (${site}::text='all' OR site=${site}::text)`,
 sql`SELECT to_char(h AT TIME ZONE 'America/Denver','MM-DD HH24:MI') AS hour,COUNT(e.occurred_at)::int AS views FROM generate_series(date_trunc('hour',now())-interval '23 hours',date_trunc('hour',now()),interval '1 hour') h LEFT JOIN analytics_events e ON e.occurred_at>=h AND e.occurred_at<h+interval '1 hour' AND e.event_name='page_view' AND (${site}::text='all' OR e.site=${site}::text) GROUP BY h ORDER BY h`,
 sql`WITH snapshot AS (
 SELECT now() AS as_of, now() AT TIME ZONE 'America/Denver' AS local_now
 ), daily_counts AS (
 SELECT (e.occurred_at AT TIME ZONE 'America/Denver')::date AS day,
 COUNT(DISTINCT e.visitor_id)::int AS total,
 COUNT(DISTINCT e.visitor_id) FILTER (WHERE (e.occurred_at AT TIME ZONE 'America/Denver')::time < s.local_now::time)::int AS same_time
 FROM analytics_events e CROSS JOIN snapshot s
 WHERE e.site='emscodesim' AND e.event_name='page_view' AND e.occurred_at<s.as_of
 GROUP BY 1
 )
 SELECT COALESCE(MAX(total) FILTER (WHERE day=s.local_now::date),0)::int AS visitors,
 COALESCE(MAX(same_time) FILTER (WHERE day=s.local_now::date-1),0)::int AS yesterday_same_time,
 MAX(same_time) FILTER (WHERE day<s.local_now::date)::int AS best_same_time,
 MAX(total) FILTER (WHERE day<s.local_now::date)::int AS best_completed_day,
 s.as_of
 FROM snapshot s LEFT JOIN daily_counts d ON true GROUP BY s.as_of,s.local_now`,
 sql`SELECT device_type AS device,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY 2 DESC`,
 sql`SELECT CASE WHEN referrer_host LIKE '%facebook.com' OR referrer_host='fb.com' THEN 'Facebook' WHEN referrer_host LIKE '%instagram.com' THEN 'Instagram' WHEN referrer_host ~ '(^|[.])google[.]' THEN 'Google' WHEN referrer_host IN ('emscodesim.com','fireopssim.com','responderroadmap.com','www.emscodesim.com','www.fireopssim.com','www.responderroadmap.com') THEN 'Ecosystem / internal' WHEN referrer_host IS NULL OR referrer_host='' THEN 'Direct / unknown' ELSE 'Other referrals' END AS channel,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY 2 DESC`,
 sql`SELECT COUNT(*) FILTER(WHERE occurred_at>=now()-interval '7 days')::int AS current_week,COUNT(*) FILTER(WHERE occurred_at<now()-interval '7 days')::int AS prior_week FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-interval '14 days' AND (${site}::text='all' OR site=${site}::text)`,
 sql`SELECT site,campaign_source AS code,COUNT(*) FILTER(WHERE event_name='page_view')::int AS views,
   COUNT(DISTINCT session_id) FILTER(WHERE event_name='page_view')::int AS sessions,
   COUNT(*) FILTER(WHERE event_name='download_click')::int AS downloads,
   COUNT(*) FILTER(WHERE event_name='roadmap_referral')::int AS referrals
   FROM analytics_events WHERE occurred_at>=now()-(${days}::int*interval '1 day')
   AND (${site}::text='all' OR site=${site}::text)
   AND (campaign_source ~ '^rbc[.](emt_breathing|emt_classroom|pcr_examples|training_kit_2027|ems_ce_planner_2027|personal_roadmap)[.](instagram|facebook|linkedin|newsletter|classroom)$' OR campaign_source ~ ('^rbc[.]'||site||'[.]c[0-9]{1,16}[.](instagram|facebook|linkedin|youtube|tiktok)$'))
   GROUP BY site,campaign_source ORDER BY views DESC,campaign_source`
 ]);
 const rankedCounts:Record<string,number>={};
 const topPages=pages.filter(p=>{rankedCounts[p.site]=(rankedCounts[p.site]||0)+1;return rankedCounts[p.site]<=10;});
 const engagement=await (async()=>{try{
 const [summary,sites,pages,history]=await Promise.all([
 sql`WITH sessions AS (SELECT site,session_id,SUM(seconds)::int AS seconds FROM analytics_engagement WHERE occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY site,session_id) SELECT COALESCE(SUM(seconds),0)::float AS total_seconds,AVG(seconds)::float AS average_seconds,COUNT(*)::int AS measured_sessions,COUNT(*) FILTER(WHERE seconds>=30)::int AS engaged_sessions FROM sessions`,
 sql`WITH sessions AS (SELECT site,session_id,SUM(seconds)::int AS seconds FROM analytics_engagement WHERE occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY site,session_id) SELECT site,AVG(seconds)::float AS average_seconds,COUNT(*)::int AS samples FROM sessions GROUP BY site ORDER BY average_seconds DESC`,
 sql`WITH visits AS (SELECT site,page_path,session_id,SUM(seconds)::int AS seconds FROM analytics_engagement WHERE occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY site,page_path,session_id) SELECT site,page_path,AVG(seconds)::float AS average_seconds,COUNT(*)::int AS samples FROM visits GROUP BY site,page_path ORDER BY average_seconds DESC LIMIT 10`,
 sql`WITH local_events AS (SELECT site,session_id,seconds,occurred_at AT TIME ZONE 'America/Denver' AS local_time FROM analytics_engagement WHERE (${site}::text='all' OR site=${site}::text)), sessions AS (SELECT local_time::date AS day,site,session_id,SUM(seconds)::int AS seconds FROM local_events WHERE local_time::time <= (now() AT TIME ZONE 'America/Denver')::time GROUP BY 1,2,3), daily AS (SELECT day,AVG(seconds)::float AS average_seconds,SUM(seconds)::float AS total_seconds FROM sessions GROUP BY day) SELECT MAX(average_seconds) FILTER(WHERE day=(now() AT TIME ZONE 'America/Denver')::date) AS today,MAX(average_seconds) FILTER(WHERE day=(now() AT TIME ZONE 'America/Denver')::date-1) AS yesterday,MAX(average_seconds) FILTER(WHERE day<(now() AT TIME ZONE 'America/Denver')::date) AS best,MAX(total_seconds) FILTER(WHERE day=(now() AT TIME ZONE 'America/Denver')::date) AS today_seconds FROM daily`
 ]);return {summary:summary[0],sites,pages,history:history[0]};
 }catch{return null;}})();
 const measurement=await (async()=>{try{
 const [history,resources,actionsBySite]=await Promise.all([
 sql`WITH clock AS (SELECT (now() AT TIME ZONE 'America/Denver')::date AS today), counts AS (
 SELECT site,(occurred_at AT TIME ZONE 'America/Denver')::date AS day,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at<=now() GROUP BY 1,2
 ), sites AS (SELECT unnest(ARRAY['emscodesim','fireopssim','responderroadmap']) AS site)
 SELECT s.site,MIN(c.day)::text AS first_recorded_day,MAX(c.views) FILTER(WHERE c.day=k.today)::int AS today,MAX(c.views) FILTER(WHERE c.day=k.today-1)::int AS yesterday,
 (SELECT views FROM counts b WHERE b.site=s.site AND b.day<k.today ORDER BY views DESC,day DESC LIMIT 1) AS best,
 (SELECT day::text FROM counts b WHERE b.site=s.site AND b.day<k.today ORDER BY views DESC,day DESC LIMIT 1) AS best_day
 FROM sites s CROSS JOIN clock k LEFT JOIN counts c ON c.site=s.site GROUP BY s.site,k.today ORDER BY s.site`,
 sql`WITH resources AS (SELECT * FROM (VALUES ('fireopssim','starter-kit-2027','/2027-department-training-starter-kit'),('emscodesim','ems-ce-planner-2027','/2027-ems-continuing-education-planner')) AS r(site,code,path))
 SELECT r.code,COUNT(e.id) FILTER(WHERE e.event_name='page_view')::int AS views,
 COUNT(e.id) FILTER(WHERE e.event_name='roadmap_referral')::int AS referrals,
 COUNT(e.id) FILTER(WHERE e.event_detail='classified_page_view')::int AS classified_views,
 COUNT(e.id) FILTER(WHERE e.event_detail='starter_kit_download')::int AS kit_downloads,
 COUNT(e.id) FILTER(WHERE e.event_detail='ce_planner_export')::int AS planner_exports,
 COUNT(e.id) FILTER(WHERE e.event_detail='app_store_ios')::int AS ios_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='app_store_android')::int AS android_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='department_referral')::int AS department_referrals,
 COUNT(e.id) FILTER(WHERE e.event_detail='general_roadmap_referral')::int AS general_referrals,
 COUNT(e.id) FILTER(WHERE e.event_name IN ('download_click','roadmap_referral') AND e.event_detail IS NULL)::int AS legacy_clicks
 FROM resources r LEFT JOIN analytics_events e ON e.site=r.site AND e.page_path IN (r.path,r.path||'.html',r.path||'/',r.path||'.html/') AND e.occurred_at>=now()- (${days}::int*interval '1 day') GROUP BY r.code ORDER BY r.code`,
 sql`WITH sites AS (SELECT unnest(ARRAY['emscodesim','fireopssim','responderroadmap']) AS site)
 SELECT s.site,COUNT(e.id) FILTER(WHERE e.event_name='page_view')::int AS views,
 COUNT(e.id) FILTER(WHERE e.event_detail='classified_page_view')::int AS classified_views,
 COUNT(e.id) FILTER(WHERE e.event_detail IN ('file_download','starter_kit_download'))::int AS file_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='ce_planner_export')::int AS planner_exports,
 COUNT(e.id) FILTER(WHERE e.event_detail='app_store_ios')::int AS ios_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='app_store_android')::int AS android_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='department_referral')::int AS department_referrals,
 COUNT(e.id) FILTER(WHERE e.event_detail='general_roadmap_referral')::int AS general_referrals,
 COUNT(e.id) FILTER(WHERE e.event_name IN ('download_click','roadmap_referral') AND e.event_detail IS NULL)::int AS legacy_clicks
 FROM sites s LEFT JOIN analytics_events e ON e.site=s.site AND e.occurred_at>=now()- (${days}::int*interval '1 day')
 WHERE (${site}::text='all' OR s.site=${site}::text) GROUP BY s.site ORDER BY s.site`
 ]);return {history,resources,actionsBySite};
 }catch{return null;}})();
 const conversionSnapshot=await (async()=>{try{
 const rows=await sql`SELECT refreshed_at::text AS "asOf", campaigns, (refreshed_at < now()-interval '26 hours') AS stale FROM public.campaign_conversion_snapshot WHERE singleton=true`;
 return rows[0]??null;
 }catch{return null;}})();
 return NextResponse.json({conversionSnapshot,measurement,engagement,days,totals:totals[0],bySite,topPages,pages,bySource,daily,live:live[0],hourly,goal:goal[0],devices,channels,comparison:comparison[0],campaigns},{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){console.error('Analytics read error',e instanceof Error?e.message:'unknown');return NextResponse.json({error:'Database unavailable'},{status:503});}
}

,'','g'),''),'/') ELSE page_path END AS page_path,session_id FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text)) SELECT site,page_path,COUNT(*)::int AS views,COUNT(DISTINCT session_id)::int AS sessions FROM paths GROUP BY site,page_path ORDER BY site,views DESC,page_path`,
 sql`SELECT COALESCE(NULLIF(referrer_host,''),'Direct / unknown') AS source,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY views DESC LIMIT 10`,
 sql`SELECT (occurred_at AT TIME ZONE 'America/Denver')::date::text AS day,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY 1`,
 sql`SELECT COUNT(DISTINCT visitor_id) FILTER(WHERE occurred_at>=now()-interval '5 minutes')::int AS active, COUNT(DISTINCT visitor_id) FILTER(WHERE (occurred_at AT TIME ZONE 'America/Denver')::date=(now() AT TIME ZONE 'America/Denver')::date)::int AS today, COUNT(DISTINCT visitor_id) FILTER(WHERE (occurred_at AT TIME ZONE 'America/Denver')::date=(now() AT TIME ZONE 'America/Denver')::date-1)::int AS yesterday FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-interval '3 days' AND (${site}::text='all' OR site=${site}::text)`,
 sql`SELECT to_char(h AT TIME ZONE 'America/Denver','MM-DD HH24:MI') AS hour,COUNT(e.occurred_at)::int AS views FROM generate_series(date_trunc('hour',now())-interval '23 hours',date_trunc('hour',now()),interval '1 hour') h LEFT JOIN analytics_events e ON e.occurred_at>=h AND e.occurred_at<h+interval '1 hour' AND e.event_name='page_view' AND (${site}::text='all' OR e.site=${site}::text) GROUP BY h ORDER BY h`,
 sql`WITH snapshot AS (
 SELECT now() AS as_of, now() AT TIME ZONE 'America/Denver' AS local_now
 ), daily_counts AS (
 SELECT (e.occurred_at AT TIME ZONE 'America/Denver')::date AS day,
 COUNT(DISTINCT e.visitor_id)::int AS total,
 COUNT(DISTINCT e.visitor_id) FILTER (WHERE (e.occurred_at AT TIME ZONE 'America/Denver')::time < s.local_now::time)::int AS same_time
 FROM analytics_events e CROSS JOIN snapshot s
 WHERE e.site='emscodesim' AND e.event_name='page_view' AND e.occurred_at<s.as_of
 GROUP BY 1
 )
 SELECT COALESCE(MAX(total) FILTER (WHERE day=s.local_now::date),0)::int AS visitors,
 COALESCE(MAX(same_time) FILTER (WHERE day=s.local_now::date-1),0)::int AS yesterday_same_time,
 MAX(same_time) FILTER (WHERE day<s.local_now::date)::int AS best_same_time,
 MAX(total) FILTER (WHERE day<s.local_now::date)::int AS best_completed_day,
 s.as_of
 FROM snapshot s LEFT JOIN daily_counts d ON true GROUP BY s.as_of,s.local_now`,
 sql`SELECT device_type AS device,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY 2 DESC`,
 sql`SELECT CASE WHEN referrer_host LIKE '%facebook.com' OR referrer_host='fb.com' THEN 'Facebook' WHEN referrer_host LIKE '%instagram.com' THEN 'Instagram' WHEN referrer_host ~ '(^|[.])google[.]' THEN 'Google' WHEN referrer_host IN ('emscodesim.com','fireopssim.com','responderroadmap.com','www.emscodesim.com','www.fireopssim.com','www.responderroadmap.com') THEN 'Ecosystem / internal' WHEN referrer_host IS NULL OR referrer_host='' THEN 'Direct / unknown' ELSE 'Other referrals' END AS channel,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY 1 ORDER BY 2 DESC`,
 sql`SELECT COUNT(*) FILTER(WHERE occurred_at>=now()-interval '7 days')::int AS current_week,COUNT(*) FILTER(WHERE occurred_at<now()-interval '7 days')::int AS prior_week FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-interval '14 days' AND (${site}::text='all' OR site=${site}::text)`,
 sql`SELECT site,campaign_source AS code,COUNT(*) FILTER(WHERE event_name='page_view')::int AS views,
   COUNT(DISTINCT session_id) FILTER(WHERE event_name='page_view')::int AS sessions,
   COUNT(*) FILTER(WHERE event_name='download_click')::int AS downloads,
   COUNT(*) FILTER(WHERE event_name='roadmap_referral')::int AS referrals
   FROM analytics_events WHERE occurred_at>=now()-(${days}::int*interval '1 day')
   AND (${site}::text='all' OR site=${site}::text)
   AND (campaign_source ~ '^rbc[.](emt_breathing|emt_classroom|pcr_examples|training_kit_2027|ems_ce_planner_2027|personal_roadmap)[.](instagram|facebook|linkedin|newsletter|classroom)$' OR campaign_source ~ ('^rbc[.]'||site||'[.]c[0-9]{1,16}[.](instagram|facebook|linkedin|youtube|tiktok)$'))
   GROUP BY site,campaign_source ORDER BY views DESC,campaign_source`
 ]);
 const rankedCounts:Record<string,number>={};
 const topPages=pages.filter(p=>{rankedCounts[p.site]=(rankedCounts[p.site]||0)+1;return rankedCounts[p.site]<=10;});
 const engagement=await (async()=>{try{
 const [summary,sites,pages,history]=await Promise.all([
 sql`WITH sessions AS (SELECT site,session_id,SUM(seconds)::int AS seconds FROM analytics_engagement WHERE occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY site,session_id) SELECT COALESCE(SUM(seconds),0)::float AS total_seconds,AVG(seconds)::float AS average_seconds,COUNT(*)::int AS measured_sessions,COUNT(*) FILTER(WHERE seconds>=30)::int AS engaged_sessions FROM sessions`,
 sql`WITH sessions AS (SELECT site,session_id,SUM(seconds)::int AS seconds FROM analytics_engagement WHERE occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY site,session_id) SELECT site,AVG(seconds)::float AS average_seconds,COUNT(*)::int AS samples FROM sessions GROUP BY site ORDER BY average_seconds DESC`,
 sql`WITH visits AS (SELECT site,page_path,session_id,SUM(seconds)::int AS seconds FROM analytics_engagement WHERE occurred_at>=now()-(${days}::int*interval '1 day') AND (${site}::text='all' OR site=${site}::text) GROUP BY site,page_path,session_id) SELECT site,page_path,AVG(seconds)::float AS average_seconds,COUNT(*)::int AS samples FROM visits GROUP BY site,page_path ORDER BY average_seconds DESC LIMIT 10`,
 sql`WITH local_events AS (SELECT site,session_id,seconds,occurred_at AT TIME ZONE 'America/Denver' AS local_time FROM analytics_engagement WHERE (${site}::text='all' OR site=${site}::text)), sessions AS (SELECT local_time::date AS day,site,session_id,SUM(seconds)::int AS seconds FROM local_events WHERE local_time::time <= (now() AT TIME ZONE 'America/Denver')::time GROUP BY 1,2,3), daily AS (SELECT day,AVG(seconds)::float AS average_seconds,SUM(seconds)::float AS total_seconds FROM sessions GROUP BY day) SELECT MAX(average_seconds) FILTER(WHERE day=(now() AT TIME ZONE 'America/Denver')::date) AS today,MAX(average_seconds) FILTER(WHERE day=(now() AT TIME ZONE 'America/Denver')::date-1) AS yesterday,MAX(average_seconds) FILTER(WHERE day<(now() AT TIME ZONE 'America/Denver')::date) AS best,MAX(total_seconds) FILTER(WHERE day=(now() AT TIME ZONE 'America/Denver')::date) AS today_seconds FROM daily`
 ]);return {summary:summary[0],sites,pages,history:history[0]};
 }catch{return null;}})();
 const measurement=await (async()=>{try{
 const [history,resources,actionsBySite]=await Promise.all([
 sql`WITH clock AS (SELECT (now() AT TIME ZONE 'America/Denver')::date AS today), counts AS (
 SELECT site,(occurred_at AT TIME ZONE 'America/Denver')::date AS day,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at<=now() GROUP BY 1,2
 ), sites AS (SELECT unnest(ARRAY['emscodesim','fireopssim','responderroadmap']) AS site)
 SELECT s.site,MIN(c.day)::text AS first_recorded_day,MAX(c.views) FILTER(WHERE c.day=k.today)::int AS today,MAX(c.views) FILTER(WHERE c.day=k.today-1)::int AS yesterday,
 (SELECT views FROM counts b WHERE b.site=s.site AND b.day<k.today ORDER BY views DESC,day DESC LIMIT 1) AS best,
 (SELECT day::text FROM counts b WHERE b.site=s.site AND b.day<k.today ORDER BY views DESC,day DESC LIMIT 1) AS best_day
 FROM sites s CROSS JOIN clock k LEFT JOIN counts c ON c.site=s.site GROUP BY s.site,k.today ORDER BY s.site`,
 sql`WITH resources AS (SELECT * FROM (VALUES ('fireopssim','starter-kit-2027','/2027-department-training-starter-kit'),('emscodesim','ems-ce-planner-2027','/2027-ems-continuing-education-planner')) AS r(site,code,path))
 SELECT r.code,COUNT(e.id) FILTER(WHERE e.event_name='page_view')::int AS views,
 COUNT(e.id) FILTER(WHERE e.event_name='roadmap_referral')::int AS referrals,
 COUNT(e.id) FILTER(WHERE e.event_detail='classified_page_view')::int AS classified_views,
 COUNT(e.id) FILTER(WHERE e.event_detail='starter_kit_download')::int AS kit_downloads,
 COUNT(e.id) FILTER(WHERE e.event_detail='ce_planner_export')::int AS planner_exports,
 COUNT(e.id) FILTER(WHERE e.event_detail='app_store_ios')::int AS ios_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='app_store_android')::int AS android_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='department_referral')::int AS department_referrals,
 COUNT(e.id) FILTER(WHERE e.event_detail='general_roadmap_referral')::int AS general_referrals,
 COUNT(e.id) FILTER(WHERE e.event_name IN ('download_click','roadmap_referral') AND e.event_detail IS NULL)::int AS legacy_clicks
 FROM resources r LEFT JOIN analytics_events e ON e.site=r.site AND e.page_path IN (r.path,r.path||'.html',r.path||'/',r.path||'.html/') AND e.occurred_at>=now()- (${days}::int*interval '1 day') GROUP BY r.code ORDER BY r.code`,
 sql`WITH sites AS (SELECT unnest(ARRAY['emscodesim','fireopssim','responderroadmap']) AS site)
 SELECT s.site,COUNT(e.id) FILTER(WHERE e.event_name='page_view')::int AS views,
 COUNT(e.id) FILTER(WHERE e.event_detail='classified_page_view')::int AS classified_views,
 COUNT(e.id) FILTER(WHERE e.event_detail IN ('file_download','starter_kit_download'))::int AS file_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='ce_planner_export')::int AS planner_exports,
 COUNT(e.id) FILTER(WHERE e.event_detail='app_store_ios')::int AS ios_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='app_store_android')::int AS android_clicks,
 COUNT(e.id) FILTER(WHERE e.event_detail='department_referral')::int AS department_referrals,
 COUNT(e.id) FILTER(WHERE e.event_detail='general_roadmap_referral')::int AS general_referrals,
 COUNT(e.id) FILTER(WHERE e.event_name IN ('download_click','roadmap_referral') AND e.event_detail IS NULL)::int AS legacy_clicks
 FROM sites s LEFT JOIN analytics_events e ON e.site=s.site AND e.occurred_at>=now()- (${days}::int*interval '1 day')
 WHERE (${site}::text='all' OR s.site=${site}::text) GROUP BY s.site ORDER BY s.site`
 ]);return {history,resources,actionsBySite};
 }catch{return null;}})();
 const conversionSnapshot=await (async()=>{try{
 const rows=await sql`SELECT refreshed_at::text AS "asOf", campaigns, (refreshed_at < now()-interval '26 hours') AS stale FROM public.campaign_conversion_snapshot WHERE singleton=true`;
 return rows[0]??null;
 }catch{return null;}})();
 return NextResponse.json({conversionSnapshot,measurement,engagement,days,totals:totals[0],bySite,topPages,pages,bySource,daily,live:live[0],hourly,goal:goal[0],devices,channels,comparison:comparison[0],campaigns},{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){console.error('Analytics read error',e instanceof Error?e.message:'unknown');return NextResponse.json({error:'Database unavailable'},{status:503});}
}

