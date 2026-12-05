import {NextRequest,NextResponse} from 'next/server';
import {isAuthenticated,challenge} from '../../../lib/auth';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
 if(!process.env.DASHBOARD_USER||!process.env.DASHBOARD_PASSWORD)return NextResponse.json({error:'Private reporting requires configured login'},{status:403});
 if(!isAuthenticated(req.headers))return challenge();
 const token=process.env.MARKETING_REPORT_TOKEN;
 const days=Number(req.nextUrl.searchParams.get('days')||30);
 if(![7,30,90].includes(days))return NextResponse.json({error:'Invalid period'},{status:400});
 if(!token||token.length<32)return NextResponse.json({error:'Conversion reporting not connected'},{status:503});
 try{
 const r=await fetch('https://responderroadmap.com/api/internal/marketing-conversions?days='+days,{headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Unavailable');
 return NextResponse.json(await r.json(),{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({error:'Conversion reporting unavailable'},{status:503});}
}
