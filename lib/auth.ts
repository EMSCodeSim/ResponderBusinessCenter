import { timingSafeEqual } from 'node:crypto';
export function isAuthenticated(headers: Headers) {
 const user=process.env.DASHBOARD_USER, pass=process.env.DASHBOARD_PASSWORD;
 // Temporary public pilot: only when both credentials are absent.
 if(!user && !pass) return true;
 if(!user || !pass || pass==='replace-with-a-long-unique-password') return false;
 const header=headers.get('authorization');
 if(!header?.startsWith('Basic ')) return false;
 try {const a=Buffer.from(Buffer.from(header.slice(6),'base64').toString('utf8'));const b=Buffer.from(user+':'+pass);return a.length===b.length&&timingSafeEqual(a,b);}
 catch{return false;}
}
export function challenge() { return new Response('Authentication required',{status:401,headers:{'WWW-Authenticate':'Basic realm="Responder Business Center"','Cache-Control':'no-store'}}); }
