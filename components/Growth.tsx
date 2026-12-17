'use client';
import {useRef,useState} from 'react';
import {campaignLink,channelIds,channels,promotionIds,promotions,readCampaign,sites,type ChannelId,type PromotionId,type SiteId} from '../lib/growth';

type Counts={views:number;sessions:number;downloads:number;referrals:number};
export type GrowthData={
  bySite: (Counts & {site:string;visitors:number})[];
  bySource:{source:string;views:number}[];
  topPages:{site:string;page_path:string;views:number}[];
  campaigns?: (Counts & {site:string;code:string})[];
};
const n=(v:number)=>v.toLocaleString('en-US');
export default function Growth({data,days,site}:{data:GrowthData|null;days:number;site:string}){
 const allowed=promotionIds.filter(id=>site==='all'||promotions[id].site===site);
 const [desired,setDesired]=useState<PromotionId>('emt_breathing');
 const promotion=allowed.includes(desired)?desired:allowed[0];
 const [channel,setChannel]=useState<ChannelId>('instagram');
 const [copied,setCopied]=useState('');
 const field=useRef<HTMLInputElement>(null);
 const url=campaignLink(promotion,channel);
 const period=days===1?'Last 24 hours':`Last ${days} days`;
 const source=data?.bySource.find(s=>s.source!=='Direct / unknown');
 const page=data?.topPages.find(p=>p.page_path!=='/');
 const campaignRows=(data?.campaigns||[]).flatMap(row=>{
   const meta=readCampaign(row.code,row.site);
   return meta?[{...row,...meta}]:[];
 });
 async function copy(){
   try{await navigator.clipboard.writeText(url);setCopied(url);}
   catch{field.current?.select();setCopied('manual');}
 }
 return <section className="growth" aria-label="Growth Brief">
  <header className="growth-intro"><small>MARKETING PERFORMANCE</small><h2>Growth Brief</h2><p>Pick something worth sharing, copy a tracked link, then see which channels brought people in.</p></header>
  <div className="panels growth-grid">
   <article><h2>What to promote</h2>
    <ul className="promo-list">{allowed.map(id=>{const p=promotions[id];return <li key={id}>
     <div><b>{p.title}</b><p className="muted">{p.audience} · {p.pitch}</p></div>
     <button aria-pressed={promotion===id} onClick={()=>{setDesired(id);setCopied('');}}>Use link<span className="sr-only"> for {p.title}</span></button>
    </li>;})}</ul>
   </article>
   <article><h2>Share a tracked link</h2>
    <div className="growth-fields">
     <div className="growth-input"><label htmlFor="growth-resource">Resource</label><select id="growth-resource" value={promotion} onChange={e=>{setDesired(e.target.value as PromotionId);setCopied('');}}>{allowed.map(id=><option key={id} value={id}>{promotions[id].title}</option>)}</select></div>
     <div className="growth-input"><label htmlFor="growth-channel">Channel</label><select id="growth-channel" value={channel} onChange={e=>{setChannel(e.target.value as ChannelId);setCopied('');}}>{channelIds.map(id=><option key={id} value={id}>{channels[id].label}</option>)}</select></div>
     <div className="growth-input"><label htmlFor="growth-link">Share URL</label><input id="growth-link" ref={field} readOnly value={url} onFocus={e=>e.currentTarget.select()}/></div>
     <button onClick={copy}>Copy tracked link</button>
     <p className="muted" role="status">{copied===url?'Link copied.':copied==='manual'?'Select and copy the URL above.':'Nothing is posted from here.'}</p>
    </div>
   </article>
   <article className="growth-wide"><h2>Campaign results · {period}</h2>
    {!data?<p className="muted">Campaign totals will appear when analytics loads.</p>:campaignRows.length?
    <div className="growth-table"><table><caption className="sr-only">Campaign results by resource and channel</caption><thead><tr><th scope="col">Resource / channel</th><th scope="col">Pageviews</th><th scope="col">Sessions</th><th scope="col">File / export / store actions</th><th scope="col">Roadmap clicks</th></tr></thead>
    <tbody>{campaignRows.map(r=><tr key={r.code}><th scope="row">{promotions[r.promotion].title}<small>{channels[r.channel].label}</small></th><td>{n(r.views)}</td><td>{n(r.sessions)}</td><td>{n(r.downloads)}</td><td>{n(r.referrals)}</td></tr>)}</tbody></table></div>:
    <p className="muted">No campaign visits recorded in this window. A zero here can also mean the destination does not yet send campaign data. Older campaigns are not backfilled.</p>}
    <p className="muted">Actions include file and store clicks and CSV export initiations, not installs, confirmed downloads, sign-ups or training completions. When the Business Center tracker is installed, attribution uses the latest supported link opened in the same browser tab. The links also include standard UTM tags for Google Analytics where it is configured.</p>
   </article>
   <article className="growth-wide"><h2>Website snapshot · {period}</h2>
    {data?<><div className="growth-table"><table><caption className="sr-only">Traffic and next actions by website</caption><thead><tr><th scope="col">Website</th><th scope="col">Pageviews</th><th scope="col">Sessions</th><th scope="col">File / export / store actions</th><th scope="col">Roadmap clicks</th></tr></thead>
    <tbody>{Object.entries(sites).filter(([id])=>site==='all'||site===id).map(([id,label])=>{const row=data.bySite.find(r=>r.site===id);return <tr key={id}><th scope="row">{label}</th><td>{n(row?.views??0)}</td><td>{n(row?.sessions??0)}</td><td>{n(row?.downloads??0)}</td><td>{id==='responderroadmap'?'—':n(row?.referrals??0)}</td></tr>;})}</tbody></table></div>
    <p className="muted">Leading known referrer: {source?<><b>{source.source}</b> ({n(source.views)} views)</>:'none recorded'}. Most-viewed non-home page: {page?<><b>{sites[page.site as SiteId]} {page.page_path}</b> ({n(page.views)} views)</>:'none recorded'}.</p></>:<p className="muted">Website totals will appear when analytics loads.</p>}
   </article>
  </div>
 </section>;
}

