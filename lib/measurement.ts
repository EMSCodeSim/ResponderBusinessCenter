export const details = {
 classified_page_view:'page_view',
 file_download:'download_click',
 starter_kit_download:'download_click',
 ce_planner_export:'download_click',
 app_store_ios:'download_click',
 app_store_android:'download_click',
 department_referral:'roadmap_referral',
 general_roadmap_referral:'roadmap_referral',
} as const;
export function readEventDetail(detail:unknown,event:string,site:string,path:string):string|null|undefined {
 if(detail===null||detail===undefined)return null; // legacy tracker
 if(typeof detail!=='string'||!Object.prototype.hasOwnProperty.call(details,detail)||details[detail as keyof typeof details]!==event)return undefined;
 const kit=site==='fireopssim'&&/^\/2027-department-training-starter-kit(?:\.html)?\/?$/.test(path);
 const planner=site==='emscodesim'&&/^\/2027-ems-continuing-education-planner(?:\.html)?\/?$/.test(path);
 if(detail==='starter_kit_download'&&!kit||detail==='ce_planner_export'&&!planner||detail==='department_referral'&&!kit&&!planner)return undefined;
 if(event==='roadmap_referral'&&site==='responderroadmap')return undefined;
 return detail;
}
