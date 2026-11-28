import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handleVercel} from '../server/vercel.ts';
import {d1Rest} from '../server/d1-rest.ts';
import {randomToken,sha256} from '../worker/security.mjs';
const origin='https://festival.example';
const req=(path,method='GET',body,headers={})=>new Request(origin+path,{method,headers:{Origin:origin,...(body?{'Content-Type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})});
const credentials={accountId:'a'.repeat(32),databaseId:'00000000-0000-4000-8000-000000000001',token:'test-only-token'};
async function setup(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 for(const file of ['0001_original_schema.sql','0002_security.sql'])db.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
 const code=randomToken(),env={VERCEL:'1',CLOUDFLARE_ACCOUNT_ID:credentials.accountId,CLOUDFLARE_DATABASE_ID:credentials.databaseId,CLOUDFLARE_API_TOKEN:credentials.token,ADMIN_CODE_HASH:await sha256(code),RATE_LIMIT_SECRET:randomToken(),CRON_SECRET:randomToken(),PUBLIC_DEPLOYMENT:'true',PRIVACY_CONTROLLER:'Test club',PRIVACY_CONTACT:'test@example.invalid',PRIVACY_ADDRESS:'Test address',TURNSTILE_SITE_KEY:'test-site',TURNSTILE_SECRET_KEY:'test-only-secret'};
 const seen=[];
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(String(url).includes('turnstile'))return Response.json({success:true,hostname:'festival.example',action:'registration'});
  assert.equal(String(url),`https://api.cloudflare.com/client/v4/accounts/${credentials.accountId}/d1/database/${credentials.databaseId}/query`);
  assert.equal(options.headers.Authorization,'Bearer '+credentials.token);
  const body=JSON.parse(options.body),batch=body.batch||[body];seen.push(body);db.exec('BEGIN');
  try{const result=batch.map(({sql,params})=>{const statement=db.prepare(sql);return {success:true,results:statement.columns().length?statement.all(...params):(statement.run(...params),[])};});db.exec('COMMIT');return Response.json({success:true,result});}
  catch{db.exec('ROLLBACK');return Response.json({success:false,result:[]},{status:400});}
 });
 return {db,env,code,seen};
}
test('Vercel serves a usable closed invitation without database configuration',async()=>{
 for(const path of ['/api/event','/api?path=event']){const r=await handleVercel(req(path),{});assert.equal(r.status,200);assert.equal((await r.json()).date,'');}
 const r=await handleVercel(req('/api/config'),{}),config=await r.json();assert.equal(config.registrationEnabled,false);assert.equal(config.privacy.hosting,'Vercel');assert.match(r.headers.get('Cache-Control'),/no-store/);
 for(const path of ['/api/register','/api/login','/api/admin'])assert.equal((await handleVercel(req(path,'POST',{}),{})).status,503);
});
test('Vercel uses the same protected registration and organisation flow',async t=>{
 const {db,env,code,seen}=await setup(t);
 assert.equal((await handleVercel(req('/api/admin'),env)).status,401);
 const login=await handleVercel(req('/api?path=login','POST',{password:code},{'x-vercel-forwarded-for':'203.0.113.7','CF-Connecting-IP':'forged'}),env);assert.equal(login.status,200);
 const Cookie=login.headers.get('Set-Cookie').split(';')[0];
 const event={club:'SV Greven',date:new Date(Date.now()+10*86400000).toISOString().slice(0,10),time:'16:00',place:'Vereinsheim'};
 assert.equal((await handleVercel(req('/api/admin','PUT',event,{Cookie}),env)).status,200);
 assert.ok(seen.some(b=>b.batch?.length===2));
 assert.equal((await(await handleVercel(req('/api/config'),env)).json()).registrationEnabled,true);
 const person={firstName:'Test',lastName:'Person',guests:1,category:'Salat',contribution:'Nudelsalat',note:'',requestId:crypto.randomUUID(),turnstileToken:'test'};
 for(let i=0;i<2;i++)assert.equal((await handleVercel(req('/api/register','POST',person,{'x-vercel-forwarded-for':'203.0.113.7'}),env)).status,200);
 const rows=await(await handleVercel(req('/api/admin','GET',undefined,{Cookie}),env)).json();assert.equal(rows.length,1);assert.equal(rows[0].guests,1);
 assert.equal((await handleVercel(req('/api/admin/'+rows[0].id,'DELETE',undefined,{Cookie}),env)).status,200);assert.equal(db.prepare('SELECT COUNT(*) n FROM registrations').get().n,0);
 assert.equal((await handleVercel(req('/api/login','DELETE',undefined,{Cookie}),env)).status,200);assert.equal((await handleVercel(req('/api/admin','GET',undefined,{Cookie}),env)).status,401);
});
test('Vercel preserves CSRF checks and masks remote errors',async t=>{
 const {env}=await setup(t);
 assert.equal((await handleVercel(req('/api/login','POST',{password:'x'},{Origin:'https://other.example'}),env)).status,403);
 t.mock.method(globalThis,'fetch',async()=>Response.json({success:false,errors:[{message:'secret SQL diagnostic '+credentials.token}]},{status:500}));
 const r=await handleVercel(req('/api/event'),env);assert.equal(r.status,503);assert.ok(!(await r.text()).includes(credentials.token));
});
test('Vercel cannot open registration without a configured cleanup secret',async t=>{
 const {env,db}=await setup(t);db.prepare('INSERT INTO settings VALUES (?,?)').run('event',JSON.stringify({club:'Club',date:'2099-04-01',time:'16:00',place:'Heim'}));delete env.CRON_SECRET;
 assert.equal((await(await handleVercel(req('/api/config'),env)).json()).registrationEnabled,false);
 assert.equal((await handleVercel(req('/api/register','POST',{}),env)).status,503);
});
test('Vercel scheduled deletion requires the cron secret',async t=>{
 const {env,db}=await setup(t);db.prepare('INSERT INTO rate_limits VALUES (?,?,?)').run('expired',1,0);
 assert.equal((await handleVercel(req('/api/cron'),env)).status,401);assert.equal(db.prepare('SELECT COUNT(*) n FROM rate_limits').get().n,1);
 assert.equal((await handleVercel(req('/api/cron','GET',undefined,{Authorization:'Bearer '+env.CRON_SECRET}),env)).status,200);assert.equal(db.prepare('SELECT COUNT(*) n FROM rate_limits').get().n,0);
});
test('D1 HTTP batch is one request and rejects failed results',async t=>{
 const {seen}=await setup(t),db=d1Rest(credentials);
 await db.batch([db.prepare('INSERT INTO settings VALUES (?,?)').bind('a','1'),db.prepare('INSERT INTO settings VALUES (?,?)').bind('b','2')]);assert.equal(seen.length,1);assert.equal(seen[0].batch.length,2);
 await assert.rejects(()=>db.batch([db.prepare('INSERT INTO settings VALUES (?,?)').bind('c','3'),db.prepare('INSERT INTO settings VALUES (?,?)').bind('a','duplicate')]));assert.equal(await db.prepare('SELECT * FROM settings WHERE id=?').bind('c').first(),null);
});
