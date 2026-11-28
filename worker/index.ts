import {COOKIE,HttpError,sha256,randomToken,equal,cookie,getToken,verifyOrigin,jsonBody,registration,eventSettings,defaultEvent,securityHeaders,uuid} from './security.mjs';
interface Statement {bind(...values:unknown[]):Statement;first<T=Record<string,unknown>>():Promise<T|null>;all<T=Record<string,unknown>>():Promise<{results:T[]}>;run():Promise<unknown>}
export interface Database {prepare(sql:string):Statement;batch(statements:Statement[]):Promise<unknown[]>}
export interface Env {HOSTING_PROVIDER?:string;DB:Database;ASSETS:{fetch(request:Request):Promise<Response>};ADMIN_CODE_HASH?:string;RATE_LIMIT_SECRET?:string;PUBLIC_DEPLOYMENT?:string;RETENTION_DAYS?:string;PRIVACY_CONTROLLER?:string;PRIVACY_CONTACT?:string;PRIVACY_ADDRESS?:string;TURNSTILE_SITE_KEY?:string;TURNSTILE_SECRET_KEY?:string}
const seconds=()=>Math.floor(Date.now()/1000);
const response=(body:unknown,status=200,headers:HeadersInit={})=>Response.json(body,{status,headers});
function adminConfiguration(env:Env){if(!/^[a-f0-9]{64}$/i.test(env.ADMIN_CODE_HASH||'')||(env.RATE_LIMIT_SECRET||'').length<32)throw new HttpError(503,'Der Organisationsbereich ist momentan nicht verfügbar.');}
async function rate(request:Request,env:Env,kind:string,limit:number,window:number,global=false){
 if((env.RATE_LIMIT_SECRET||'').length<32)throw new HttpError(503,'Bitte versuche es später erneut.');
 const ip=global?'global':(request.headers.get('CF-Connecting-IP')||'unknown');
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.RATE_LIMIT_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const signature=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(kind+'\0'+ip));
 const opaque=Array.from(new Uint8Array(signature),b=>b.toString(16).padStart(2,'0')).join('');const now=seconds();
 const row=await env.DB.prepare('INSERT INTO rate_limits (key,count,reset_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN reset_at<=? THEN 1 ELSE count+1 END, reset_at=CASE WHEN reset_at<=? THEN excluded.reset_at ELSE reset_at END RETURNING count,reset_at').bind(opaque,now+window,now,now).first<{count:number;reset_at:number}>();
 if(!row||row.count>limit)throw new HttpError(429,'Zu viele Versuche. Bitte warte einige Minuten.');
}
async function authenticated(request:Request,env:Env){adminConfiguration(env);const token=getToken(request);if(!token)throw new HttpError(401,'Bitte anmelden.');const hash=await sha256(token),version=await sha256('version:'+env.ADMIN_CODE_HASH);const row=await env.DB.prepare('SELECT token_hash FROM admin_sessions WHERE token_hash=? AND auth_version=? AND expires_at>?').bind(hash,version,seconds()).first();if(!row)throw new HttpError(401,'Bitte erneut anmelden.');return hash;}
async function readEvent(env:Env){const row=await env.DB.prepare('SELECT value FROM settings WHERE id=?').bind('event').first<{value:string}>();if(!row)return defaultEvent;try{return eventSettings(JSON.parse(row.value));}catch{throw new HttpError(503,'Die Veranstaltungsdaten sind momentan nicht verfügbar.');}}
function registrationEnabled(env:Env,request:Request){const local=['localhost','127.0.0.1','[::1]'].includes(new URL(request.url).hostname);if(local&&env.PUBLIC_DEPLOYMENT==='false')return true;return env.PUBLIC_DEPLOYMENT==='true'&&Boolean(env.PRIVACY_CONTROLLER?.trim()&&env.PRIVACY_CONTACT?.trim()&&env.PRIVACY_ADDRESS?.trim()&&env.TURNSTILE_SITE_KEY&&env.TURNSTILE_SECRET_KEY);}
function publicReady(env:Env,request:Request){if(!registrationEnabled(env,request))throw new HttpError(503,'Die Anmeldung ist noch nicht freigeschaltet. Bitte wende dich an die Organisation.');}
async function turnstile(request:Request,env:Env,value:Record<string,unknown>){
 if(!env.TURNSTILE_SITE_KEY&&!env.TURNSTILE_SECRET_KEY)return;
 if(!env.TURNSTILE_SITE_KEY||!env.TURNSTILE_SECRET_KEY)throw new HttpError(503,'Bitte versuche es später erneut.');
 if(typeof value.turnstileToken!=='string'||value.turnstileToken.length<1||value.turnstileToken.length>2048)throw new HttpError(400,'Bitte bestätige die Sicherheitsprüfung.');
 const form=new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:value.turnstileToken});const ip=request.headers.get('CF-Connecting-IP');if(ip)form.set('remoteip',ip);
 const verify=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:form,signal:AbortSignal.timeout(8000)});
 const data=await verify.json() as {success?:boolean;hostname?:string;action?:string};
 if(!verify.ok||!data.success||data.hostname!==new URL(request.url).hostname||data.action!=='registration')throw new HttpError(400,'Die Sicherheitsprüfung ist abgelaufen. Bitte versuche es erneut.');
}
export async function api(request:Request,env:Env):Promise<Response>{
 const {pathname}=new URL(request.url),method=request.method;
 if(['POST','PUT','DELETE','PATCH'].includes(method))verifyOrigin(request);
 if(pathname==='/api/event'&&method==='GET')return response(await readEvent(env));
 if(pathname==='/api/config'&&method==='GET'){const event=await readEvent(env);return response({turnstileSiteKey:env.TURNSTILE_SITE_KEY||'',registrationEnabled:registrationEnabled(env,request)&&Boolean(event.date&&event.time)&&Date.now()<=Date.parse(event.date+'T23:59:59Z'),privacy:{controller:env.PRIVACY_CONTROLLER||'',contact:env.PRIVACY_CONTACT||'',address:env.PRIVACY_ADDRESS||'',hosting:env.HOSTING_PROVIDER||'Cloudflare',retentionDays:retention(env)}});}
 if(pathname==='/api/login'&&method==='POST'){
  adminConfiguration(env);await rate(request,env,'login',10,600);const body=await jsonBody(request);
  // Only a randomly generated 256-bit access code is accepted, never a human password.
  const supplied=typeof body.password==='string'&&/^[A-Za-z0-9_-]{43}$/.test(body.password)?body.password:'invalid';
  if(!equal(await sha256(supplied),env.ADMIN_CODE_HASH))throw new HttpError(401,'Der Zugangscode ist nicht korrekt.');
  const token=randomToken(),now=seconds();await env.DB.prepare('INSERT INTO admin_sessions (token_hash,auth_version,expires_at) VALUES (?,?,?)').bind(await sha256(token),await sha256('version:'+env.ADMIN_CODE_HASH),now+3600).run();
  return response({ok:true},200,{'Set-Cookie':cookie(token,3600)});
 }
 if(pathname==='/api/login'&&method==='DELETE'){
  const token=getToken(request);if(token)await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash=?').bind(await sha256(token)).run();
  return response({ok:true},200,{'Set-Cookie':cookie('',0)});
 }
 if(pathname==='/api/register'&&method==='POST'){
  publicReady(env,request);const body=await jsonBody(request),v=registration(body);
  await rate(request,env,'registration',5,600);await rate(request,env,'registrations-global',200,3600,true);
  const event=await readEvent(env);if(!event.date||!event.time)throw new HttpError(503,'Die Anmeldung öffnet, sobald der Termin feststeht.');if(Date.now()>Date.parse(event.date+'T23:59:59Z'))throw new HttpError(400,'Die Anmeldung für diese Veranstaltung ist geschlossen.');
  const fingerprint=await sha256(JSON.stringify(v));const previous=await env.DB.prepare('SELECT request_fingerprint FROM registrations WHERE request_id=?').bind(v.requestId).first<{request_fingerprint:string}>();
  if(previous){if(previous.request_fingerprint!==fingerprint)throw new HttpError(409,'Bitte starte die Anmeldung erneut.');return response({ok:true});}
  await turnstile(request,env,body);
  const expires=Math.min(Math.floor(Date.parse(event.date+'T23:59:59Z')/1000)+retention(env)*86400,seconds()+90*86400);
  try{await env.DB.prepare('INSERT INTO registrations (id,first_name,last_name,guests,category,contribution,note,created_at,expires_at,request_id,request_fingerprint) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),v.firstName,v.lastName,v.guests,v.category,v.contribution,v.note,new Date().toISOString(),expires,v.requestId,fingerprint).run();}
  catch(error){const concurrent=await env.DB.prepare('SELECT request_fingerprint FROM registrations WHERE request_id=?').bind(v.requestId).first<{request_fingerprint:string}>();if(!concurrent||concurrent.request_fingerprint!==fingerprint)throw error;}
  return response({ok:true});
 }
 if(pathname==='/api/admin'&&method==='GET'){
  await authenticated(request,env);const {results}=await env.DB.prepare('SELECT id,first_name AS firstName,last_name AS lastName,guests,category,contribution,note,created_at AS createdAt FROM registrations WHERE expires_at IS NULL OR expires_at>? ORDER BY created_at DESC LIMIT 10001').bind(seconds()).all();
  if(results.length>10000)throw new HttpError(503,'Bitte sichere ältere Anmeldungen und kontaktiere die Organisation.');return response(results);
 }
 if(pathname==='/api/admin'&&method==='PUT'){
  await authenticated(request,env);const v=eventSettings(await jsonBody(request));const expiry=v.date?Math.floor(Date.parse(v.date+'T23:59:59Z')/1000)+retention(env)*86400:seconds()+90*86400;await env.DB.batch([env.DB.prepare('INSERT INTO settings (id,value) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value').bind('event',JSON.stringify(v)),env.DB.prepare("UPDATE registrations SET expires_at=MIN(?,CAST(strftime('%s',created_at) AS INTEGER)+?)").bind(expiry,90*86400)]);return response({ok:true});
 }
 if(pathname.startsWith('/api/admin/')&&method==='DELETE'){
  await authenticated(request,env);const id=pathname.slice('/api/admin/'.length);if(!uuid.test(id))throw new HttpError(400,'Ungültige Anmeldung.');await env.DB.prepare('DELETE FROM registrations WHERE id=?').bind(id).run();return response({ok:true});
 }
 return response({error:'Dieser Aufruf ist nicht verfügbar.'},404);
}
export function retention(env:Env){const days=Number(env.RETENTION_DAYS||30);return Number.isInteger(days)&&days>=1&&days<=90?days:30;}
export async function cleanup(env:Env){const now=seconds();await env.DB.prepare('DELETE FROM admin_sessions WHERE expires_at<=?').bind(now).run();await env.DB.prepare('DELETE FROM rate_limits WHERE reset_at<=?').bind(now).run();await env.DB.prepare('DELETE FROM registrations WHERE expires_at<=? OR (expires_at IS NULL AND created_at<?)').bind(now,new Date(Date.now()-90*86400000).toISOString()).run();}
export default {
 async fetch(request:Request,env:Env):Promise<Response>{
  try{const url=new URL(request.url);if(url.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname))return securityHeaders(response({error:'Bitte HTTPS verwenden.'},400),request);
   const result=url.pathname.startsWith('/api/')?await api(request,env):await env.ASSETS.fetch(request);return securityHeaders(result,request);
  }catch(error){const status=error instanceof HttpError?error.status:503;return securityHeaders(response({error:error instanceof HttpError?error.message:'Die Anfrage konnte nicht verarbeitet werden. Bitte versuche es später erneut.'},status,status===429?{'Retry-After':'600'}:{}),request);}
 },
 async scheduled(_controller:unknown,env:Env){await cleanup(env);}
};
