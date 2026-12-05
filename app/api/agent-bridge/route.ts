import {headers} from 'next/headers';
import {createSign} from 'node:crypto';
import {isAuthenticated,challenge} from '../../../lib/auth';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){
 if(!process.env.DASHBOARD_USER||!process.env.DASHBOARD_PASSWORD)return reply({error:'Private dashboard authentication must be configured.'},503);
 if(!isAuthenticated(await headers()))return challenge();
 const email=process.env.BRIDGE_GOOGLE_EMAIL,key=process.env.BRIDGE_GOOGLE_PRIVATE_KEY,id=process.env.BRIDGE_SHEET_ID;
 if(!email||!key||!id)return reply({error:'Google Sheets authorization is not configured.'},503);
 try{
 const now=Math.floor(Date.now()/1000);
 const enc=(x:unknown)=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const unsigned=enc({alg:'RS256',typ:'JWT'})+'.'+enc({iss:email,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+300});
 const assertion=unsigned+'.'+createSign('RSA-SHA256').update(unsigned).sign(key.replace(/\\n/g,'\n')).toString('base64url');
 const token=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!token.ok)throw Error('authorization');
 const {access_token}=await token.json();
 const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id)+'/values/Assignments!A1:O501');
 const res=await fetch(url,{headers:{Authorization:'Bearer '+access_token},cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error('read');
 const payload=await res.json();
 const rows:unknown[][]=Array.isArray(payload.values)?payload.values:[];
 const expected=['Task ID','Created','Created By','Assigned Agent','Type','Title','Details','Links','Priority','Deadline','Status','Success Criteria','Result Summary','Result Links','Completed At'];
 if(!expected.every((v,i)=>rows[0]?.[i]===v))return reply({error:'Assignment column layout has changed.'},502);
 const assignments=rows.slice(1).filter(r=>r[0]).map(r=>({id:String(r[0]),agent:String(r[3]??''),title:String(r[5]??''),priority:String(r[8]??''),deadline:String(r[9]??''),status:String(r[10]??''),result:String(r[12]??''),completed:String(r[14]??'')}));
 return reply({assignments,updatedAt:new Date().toISOString(),limit:500});
 }catch{return reply({error:'Agent Bridge could not be read. Check server configuration and workbook access.'},502);}
}
