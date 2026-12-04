import {headers} from 'next/headers';
import {isAuthenticated} from '../lib/auth';
import Dashboard from '../components/Dashboard';
export const dynamic='force-dynamic';
export default async function Page(){
 const h=await headers();
 if(!isAuthenticated(h))return <main className="locked"><h1>Responder Business Center</h1><p>This dashboard is private. Open <a href="/api/stats">Sign in to analytics</a> to enter your dashboard credentials, then return here.</p><p>Set DASHBOARD_USER and DASHBOARD_PASSWORD in your hosting environment first.</p></main>;
 return <Dashboard/>;
}
