import {execFileSync} from 'node:child_process';
let list;
try{list=JSON.parse(execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','secret','list','--format','json'],{encoding:'utf8',env:{...process.env,WRANGLER_SEND_METRICS:'false'},stdio:['ignore','pipe','pipe']}));}
catch{console.error('Cloudflare-Secrets konnten nicht geprüft werden. Worker zuerst anlegen und Secrets setzen.');process.exit(1);}
const required=['ADMIN_CODE_HASH','RATE_LIMIT_SECRET','TURNSTILE_SECRET_KEY'];
const missing=required.filter(name=>!list.some(item=>item.name===name));
if(missing.length){console.error('Fehlende Runtime-Secrets: '+missing.join(', '));process.exit(1);}
console.log('Erforderliche Runtime-Secrets vorhanden. Es wurden keine Werte ausgegeben.');
