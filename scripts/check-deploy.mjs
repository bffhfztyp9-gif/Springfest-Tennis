import {readFileSync} from 'node:fs';
const config=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8'));
const errors=[];
if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(config.d1_databases?.[0]?.database_id||'')||config.d1_databases[0].database_id==='00000000-0000-4000-8000-000000000000')errors.push('Echte D1-Datenbank-ID in wrangler.jsonc eintragen.');
for(const key of ['PRIVACY_CONTROLLER','PRIVACY_CONTACT','PRIVACY_ADDRESS'])if(!config.vars?.[key]?.trim())errors.push(key+' in wrangler.jsonc ausfüllen.');
if(config.vars?.PUBLIC_DEPLOYMENT!=='true')errors.push('PUBLIC_DEPLOYMENT muss für Veröffentlichung true sein.');
if(!config.vars?.TURNSTILE_SITE_KEY?.trim())errors.push('Öffentlichen TURNSTILE_SITE_KEY in wrangler.jsonc eintragen.');
for(const [key,value] of Object.entries(config.vars||{}))if(/SECRET|PASSWORD|CODE_HASH|TOKEN/.test(key)&&value)errors.push(key+' gehört in Cloudflare Secrets, nicht in die Konfigurationsdatei.');
if(errors.length){console.error('Noch nicht bereit zur Veröffentlichung:\n- '+errors.join('\n- '));process.exit(1);}
console.log('Öffentliche Konfiguration vollständig. Runtime-Secrets müssen zusätzlich in Cloudflare gesetzt sein.');
