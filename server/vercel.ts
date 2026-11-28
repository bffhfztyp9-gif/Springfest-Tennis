import worker,{cleanup,type Env} from '../worker/index.ts';
import {defaultEvent,equal,securityHeaders} from '../worker/security.mjs';
import {d1Rest} from './d1-rest.ts';
type Variables=Record<string,string|undefined>;
const unavailable='Die Anmeldung ist noch nicht freigeschaltet. Bitte wende dich an die Organisation.';
export async function handleVercel(original:Request,variables:Variables):Promise<Response>{
 const url=new URL(original.url);
 // Rewrites route all API paths to api/index.ts; keep the visitor's origin for CSRF checks.
 if(url.pathname==='/api'||url.pathname==='/api/index')url.pathname='/api/'+(url.searchParams.get('path')||'');
 url.searchParams.delete('path');
 const headers=new Headers(original.headers);headers.delete('CF-Connecting-IP');
 if(variables.VERCEL==='1')headers.set('CF-Connecting-IP',original.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim()||'unknown');
 const request=new Request(url, new Request(original,{headers}));
 const respond=(value:unknown,status=200)=>securityHeaders(Response.json(value,{status}),request);
 const hasDatabase=/^[a-f0-9]{32}$/i.test(variables.CLOUDFLARE_ACCOUNT_ID||'')&&/^[a-f0-9-]{36}$/i.test(variables.CLOUDFLARE_DATABASE_ID||'')&&Boolean(variables.CLOUDFLARE_API_TOKEN);
 if(!hasDatabase){
  if(request.method==='GET'&&url.pathname==='/api/event')return respond(defaultEvent);
  if(request.method==='GET'&&url.pathname==='/api/config')return respond({turnstileSiteKey:'',registrationEnabled:false,privacy:{controller:variables.PRIVACY_CONTROLLER||'',contact:variables.PRIVACY_CONTACT||'',address:variables.PRIVACY_ADDRESS||'',hosting:'Vercel',retentionDays:30}});
  return respond({error:unavailable},503);
 }
 const env:Env={...variables,HOSTING_PROVIDER:'Vercel',PUBLIC_DEPLOYMENT:variables.PUBLIC_DEPLOYMENT==='true'&&(variables.CRON_SECRET||'').length>=32?'true':undefined,DB:d1Rest({accountId:variables.CLOUDFLARE_ACCOUNT_ID!,databaseId:variables.CLOUDFLARE_DATABASE_ID!,token:variables.CLOUDFLARE_API_TOKEN!}),ASSETS:{async fetch(){return new Response('Not found',{status:404});}}};
 if(url.pathname==='/api/cron'){
  if(request.method!=='GET'||(variables.CRON_SECRET||'').length<32||!equal(request.headers.get('Authorization'),`Bearer ${variables.CRON_SECRET}`))return respond({error:'Nicht erlaubt.'},401);
  try{await cleanup(env);return respond({ok:true});}catch{return respond({error:'Der Löschlauf konnte nicht abgeschlossen werden.'},503);}
 }
 return worker.fetch(request,env);
}
