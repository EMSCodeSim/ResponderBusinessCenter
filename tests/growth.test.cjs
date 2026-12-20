const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const {transpileModule,ModuleKind,ScriptTarget}=require('typescript');
const {randomUUID}=require('node:crypto');
const filename=require.resolve('../lib/growth.ts');
const compiled=transpileModule(readFileSync(filename,'utf8'),{compilerOptions:{module:ModuleKind.CommonJS,target:ScriptTarget.ES2020}}).outputText;
const growth={};
runInNewContext(compiled,{exports:growth,URL});
const tracker=readFileSync(require.resolve('../public/tracker.js'),'utf8');
function track({site,url,storage=new Map(),privacy={},scenarioDestination}){
 const captured=[];
 class Element{}
 let onClick;
 const window={addEventListener:()=>{}};
 const loc=new URL(url);
 runInNewContext(tracker,{
  URL,URLSearchParams,Element,window,location:loc,navigator:privacy,crypto:{randomUUID},
  performance:{now:()=>0},setInterval:()=>0,
  sessionStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},
  document:{currentScript:{dataset:{rbcSite:site,rbcEndpoint:'https://example.net/api/collect'}},
   referrer:'https://example.com/private?secret=do-not-send',addEventListener:(event,fn)=>{if(event==='click')onClick=fn}},
  fetch:(_,options)=>{captured.push(JSON.parse(options.body));return Promise.resolve()},
 });
 if(scenarioDestination&&onClick){const node=new Element();node.closest=()=>({href:scenarioDestination,hasAttribute:()=>false,dataset:{}});onClick({target:node});}
 return captured;
}
test('all campaign links round-trip through the tracker and site-bound server validation',()=>{
 for(const id of growth.promotionIds)for(const channel of growth.channelIds){
  const url=growth.campaignLink(id,channel),site=growth.promotions[id].site;
  const tag=new URL(url).searchParams.get('rbc_campaign');
  assert.equal(growth.readCampaign(tag,site).promotion,id);
  assert.equal(growth.readCampaign(tag,site).channel,channel);
  assert.equal(growth.readCampaign(tag,'unknown'),null);
  const events=track({site,url});
  assert.equal(events.length,1);assert.equal(events[0].campaign,tag);
  assert.equal(events[0].referrer,'https://example.com');
  assert.ok(!events[0].path.includes('?'));
 }
 const breathing=new URL(growth.campaignLink('emt_breathing','instagram'));
 assert.equal(breathing.searchParams.get('case'),'breathing');
 assert.equal(breathing.searchParams.get('origin'),'social');
 assert.equal(new URL(growth.campaignLink('pcr_examples','newsletter')).hash,'#pcr-examples');
 assert.equal(growth.readCampaign('rbc.__proto__.instagram','emscodesim'),null);
});
test('campaign sticks to a tab; arbitrary query values and privacy preferences are respected',()=>{
 const storage=new Map(),site='emscodesim';
 const url=growth.campaignLink('emt_breathing','instagram');
 track({site,url,storage});
 const later=track({site,url:'https://emscodesim.com/another?email=person@example.test',storage,scenarioDestination:'https://responderroadmap.com/'});
 assert.deepEqual(later.map(event=>event.event),['page_view','roadmap_referral']);
 assert.ok(later.every(event=>event.campaign==='rbc.emt_breathing.instagram'));
 assert.ok(!JSON.stringify(later).includes('person@example.test'));
 const unknown=track({site,url:'https://emscodesim.com/?rbc_campaign=private-campaign'});
 assert.equal(unknown[0].campaign,null);
 assert.deepEqual(track({site,url,privacy:{globalPrivacyControl:true}}),[]);
 assert.deepEqual(track({site,url,privacy:{doNotTrack:'1'}}),[]);
});
