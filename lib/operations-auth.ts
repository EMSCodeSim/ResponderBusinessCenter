import {timingSafeEqual} from 'node:crypto';
export function operationsGate(headers:Headers){
 const secret=process.env.OPERATIONS_TOKEN;
 const reply=(error:string,status:number)=>Response.json({error},{status,headers:{'Cache-Control':'private, no-store'}});
 if(!secret||secret.length<32)return reply('Private operations access is not configured.',503);
 const supplied=headers.get('x-operations-token')??'';
 const a=Buffer.from(supplied),b=Buffer.from(secret);
 if(a.length!==b.length||!timingSafeEqual(a,b))return reply('Private operations access required.',401);
 return null;
}
