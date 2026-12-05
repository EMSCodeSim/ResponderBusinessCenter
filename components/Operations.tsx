'use client';
import MarketingIntelligence from './MarketingIntelligence';
import Experiments from './Experiments';
import {useRef,useState} from 'react';
import type {GrowthData} from './Growth';
export default function Operations({data}:{data:GrowthData|null}){
 const [token,setToken]=useState('');
 const generation=useRef(0);
 const [accessVersion,setAccessVersion]=useState(0);
 function changeToken(value:string){generation.current++;setAccessVersion(v=>v+1);setToken(value);setRows([]);setBusy(false);setMessage('Private operations token and Google authorization required.');}
 const [rows,setRows]=useState<{id:string;agent:string;title:string;priority:string;deadline:string;status:string;result:string;completed:string}[]>([]);
 const [message,setMessage]=useState('Not loaded. Private operations token and Google authorization required.');
 const [busy,setBusy]=useState(false);
 async function refresh(){const request=++generation.current;setBusy(true);setRows([]);try{const r=await fetch('/api/agent-bridge',{cache:'no-store',headers:{'x-operations-token':token}});const v=await r.json();if(!r.ok)throw Error(v.error||'Unable to load assignments');if(request!==generation.current)return;setRows(v.assignments);setMessage('Updated '+new Date(v.updatedAt).toLocaleString()+' · first 500 assignment rows');}catch(e){if(request===generation.current)setMessage(e instanceof Error?e.message:'Unable to load assignments');}finally{if(request===generation.current)setBusy(false);}}
 const campaigns=data?.campaigns??[];
 const ranked=[...campaigns].sort((a,b)=>b.views-a.views);
 const leading=ranked.find(c=>c.views>0);
 const trackedViews=campaigns.reduce((n,c)=>n+c.views,0);
 const trackedDownloads=campaigns.reduce((n,c)=>n+c.downloads,0);
 const trackedReferrals=campaigns.reduce((n,c)=>n+c.referrals,0);
 const ems=data?.bySite.find(s=>s.site==='emscodesim');
 const top=data?.topPages.filter(p=>p.site==='emscodesim').slice(0,3)??[];
 return <section className="panels">
 <article><h2>Private operations access</h2><p>Enter your operations token to access private records. It is kept in memory only.</p><label>Operations token <input type="password" autoComplete="off" value={token} onChange={e=>changeToken(e.target.value)}/></label><p><button onClick={()=>changeToken('')}>Clear access</button></p></article>
 <article><h2>Agent Bridge</h2><p>Open the shared workbook to review assignments, results, approvals and activity. Use Refresh to load assignments when private access is configured.</p><a href="https://docs.google.com/spreadsheets/d/1P594d787Buh5_LfEpzVojZrVw0eQ080vLQDCE17979o/edit" target="_blank" rel="noopener noreferrer">Open Agent Bridge (Google sign-in required)</a><p><button disabled={busy} onClick={refresh}>{busy?'Loading…':'Refresh assignments'}</button></p><p role="status">{message}</p>{rows.map((r,i)=><div key={r.id+'-'+i}><h3>{r.title}</h3><p>{r.id} · {r.agent} · {r.status} · {r.priority}</p>{r.result&&<p>{r.result}</p>}</div>)}</article>
 <article><h2>Business goals</h2><p>EMSCodeSim: 1,000 estimated daily visitors.</p><p>Responder Roadmap: increase app downloads and department adoption.</p><p>FireOpsSim: grow training resource awareness.</p><p className="muted">App installs and department conversions are not measured here.</p></article>
 <article><h2>Website evidence</h2><p>{ems?ems.visitors+' estimated EMSCodeSim visitors in the selected period.':'EMSCodeSim visitor data unavailable for this selection.'}</p>{top.map(p=><p key={p.page_path}>{p.page_path} — {p.views} views</p>)}<p className="muted">Selected date range and website filter apply.</p></article>
 <article><h2>First-party marketing intelligence</h2><p>Source: Business Center website tracker · selected period and website filter.</p>{data?<><p>Tagged campaign page views: <b>{trackedViews}</b></p><p>Tagged download clicks: <b>{trackedDownloads}</b></p><p>Tagged Roadmap referrals: <b>{trackedReferrals}</b></p>{leading?<p>Leading campaign by page views: {leading.code} ({leading.views})</p>:<p>No tagged campaign page views recorded.</p>}<p className="muted">Clicks are not installs or registrations. Untagged traffic is excluded.</p></>:<p>Tracker data unavailable.</p>}</article>
 <MarketingIntelligence/>
 <Experiments key={accessVersion} token={token}/>
 <article><h2>Marketing experiment recommendations</h2>{data?<>{data.bySite.map(s=><div key={s.site}><h3>{s.site}</h3><p>{s.views} page views · {s.downloads} download clicks · {s.referrals} referral clicks</p><p>{s.views<100?'Collect a larger baseline before judging conversion performance.':s.downloads+s.referrals===0?'Verify click instrumentation and test a clearer relevant call to action.':'Compare a single call-to-action change against an equal-length baseline.'}</p></div>)}<p>Record the campaign code, change date, baseline and follow-up period in the Agent Bridge. Compare equal-length periods; traffic changes alone do not establish causation.</p></>:<p>Wait for tracker data before choosing experiments.</p>}</article>
 <article><h2>Suggested next actions</h2><p>GPT: {top.length?'Review the leading EMSCodeSim pages for content and referral improvements.':'Collect more website data before prioritizing content.'}</p><p>Muse: Draft educational content aligned with verified high-performing resources.</p><p>Dot: Review incoming support requests.</p><p>Suggestions only; no assignments are automatically created.</p></article>
 <article><h2>Approval policy</h2><p>Publishing, third-party contact and spending require owner approval. Department outreach remains on hold until 2027. Use the shared workbook for approval records.</p></article>
 <article><h2>Reporting connections</h2><p>Google Sheets: read-only assignment connection; requires server authorization.</p><p>Apple and Google Play: not connected.</p><p>Instagram: review the shared workbook.</p></article>
 </section>;
}
