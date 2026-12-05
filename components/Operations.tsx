'use client';
import {useState} from 'react';
import type {GrowthData} from './Growth';
export default function Operations({data}:{data:GrowthData|null}){
 const [rows,setRows]=useState<{id:string;agent:string;title:string;priority:string;deadline:string;status:string;result:string;completed:string}[]>([]);
 const [message,setMessage]=useState('Not loaded. Private dashboard login and Google authorization required.');
 const [busy,setBusy]=useState(false);
 async function refresh(){setBusy(true);setRows([]);try{const r=await fetch('/api/agent-bridge',{cache:'no-store'});const v=await r.json();if(!r.ok)throw Error(v.error||'Unable to load assignments');setRows(v.assignments);setMessage('Updated '+new Date(v.updatedAt).toLocaleString()+' · first 500 assignment rows');}catch(e){setMessage(e instanceof Error?e.message:'Unable to load assignments');}finally{setBusy(false);}}
 const ems=data?.bySite.find(s=>s.site==='emscodesim');
 const top=data?.topPages.filter(p=>p.site==='emscodesim').slice(0,3)??[];
 return <section className="panels">
 <article><h2>Agent Bridge</h2><p>Open the shared workbook to review assignments, results, approvals and activity. Use Refresh to load assignments when private access is configured.</p><a href="https://docs.google.com/spreadsheets/d/1P594d787Buh5_LfEpzVojZrVw0eQ080vLQDCE17979o/edit" target="_blank" rel="noopener noreferrer">Open Agent Bridge (Google sign-in required)</a><p><button disabled={busy} onClick={refresh}>{busy?'Loading…':'Refresh assignments'}</button></p><p role="status">{message}</p>{rows.map((r,i)=><div key={r.id+'-'+i}><h3>{r.title}</h3><p>{r.id} · {r.agent} · {r.status} · {r.priority}</p>{r.result&&<p>{r.result}</p>}</div>)}</article>
 <article><h2>Business goals</h2><p>EMSCodeSim: 1,000 estimated daily visitors.</p><p>Responder Roadmap: increase app downloads and department adoption.</p><p>FireOpsSim: grow training resource awareness.</p><p className="muted">App installs and department conversions are not measured here.</p></article>
 <article><h2>Website evidence</h2><p>{ems?ems.visitors+' estimated EMSCodeSim visitors in the selected period.':'EMSCodeSim visitor data unavailable for this selection.'}</p>{top.map(p=><p key={p.page_path}>{p.page_path} — {p.views} views</p>)}<p className="muted">Selected date range and website filter apply.</p></article>
 <article><h2>Suggested next actions</h2><p>GPT: {top.length?'Review the leading EMSCodeSim pages for content and referral improvements.':'Collect more website data before prioritizing content.'}</p><p>Muse: Draft educational content aligned with verified high-performing resources.</p><p>Dot: Review incoming support requests.</p><p>Suggestions only; no assignments are automatically created.</p></article>
 <article><h2>Approval policy</h2><p>Publishing, third-party contact and spending require owner approval. Department outreach remains on hold until 2027. Use the shared workbook for approval records.</p></article>
 <article><h2>Reporting connections</h2><p>Google Sheets: read-only assignment connection; requires server authorization.</p><p>Apple and Google Play: not connected.</p><p>Instagram: review the shared workbook.</p></article>
 </section>;
}
