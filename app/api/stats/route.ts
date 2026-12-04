import {NextRequest,NextResponse} from 'next/server';
import {db} from '../../../lib/db';
import {isAuthenticated,challenge} from '../../../lib/auth';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest) {
 if(!isAuthenticated(req.headers))return challenge();
 const days=Number(req.nextUrl.searchParams.get('days')||7);
 if(![1,7,30].includes(days))return NextResponse.json({error:'Invalid days'},{status:400});
 const sql=db();if(!sql)return NextResponse.json({error:'Neon database not configured'},{status:503});
 try{
 const [totals,bySite,topPages,bySource,daily]=await Promise.all([
 sql`SELECT COUNT(*) FILTER(WHERE event_name='page_view')::int AS page_views,COUNT(DISTINCT visitor_id) FILTER(WHERE event_name='page_view')::int AS visitors,COUNT(DISTINCT session_id) FILTER(WHERE event_name='page_view')::int AS sessions,COUNT(*) FILTER(WHERE event_name='download_click')::int AS downloads,COUNT(*) FILTER(WHERE event_name='roadmap_referral')::int AS referrals FROM analytics_events WHERE occurred_at>=now()-(${days}::int*interval '1 day')`,
 sql`SELECT site,COUNT(*) FILTER(WHERE event_name='page_view')::int AS views,COUNT(DISTINCT visitor_id) FILTER(WHERE event_name='page_view')::int AS visitors FROM analytics_events WHERE occurred_at>=now()-(${days}::int*interval '1 day') GROUP BY site ORDER BY views DESC`,
 sql`SELECT site,page_path,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') GROUP BY site,page_path ORDER BY views DESC LIMIT 10`,
 sql`SELECT COALESCE(NULLIF(campaign_source,''),NULLIF(referrer_host,''),'Direct / unknown') AS source,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') GROUP BY 1 ORDER BY views DESC LIMIT 10`,
 sql`SELECT (occurred_at AT TIME ZONE 'UTC')::date::text AS day,COUNT(*)::int AS views FROM analytics_events WHERE event_name='page_view' AND occurred_at>=now()-(${days}::int*interval '1 day') GROUP BY 1 ORDER BY 1`
 ]);
 return NextResponse.json({days,totals:totals[0],bySite,topPages,bySource,daily},{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){console.error('Analytics read error',e instanceof Error?e.message:'unknown');return NextResponse.json({error:'Database unavailable'},{status:503});}
}
