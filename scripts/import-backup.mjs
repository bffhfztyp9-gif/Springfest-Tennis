// Reads an authenticated JSON export; never executes SQL from an untrusted backup.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {registration,uuid,eventSettings} from '../worker/security.mjs';
const file=process.argv[2];if(!file){console.error('Aufruf: pnpm exec node scripts/import-backup.mjs /absoluter/pfad/anmeldungen.json /absoluter/pfad/event.json');process.exit(1);}
const rows=JSON.parse(readFileSync(file,'utf8'));if(!Array.isArray(rows)||rows.length>10000)throw Error('Ungültige Sicherung.');
const escape=value=>"'"+String(value).replaceAll("'","''")+"'";
const lines=[];
const eventFile=process.argv[3];if(!eventFile)throw Error('Zusätzlich Veranstaltungsdaten als zweite JSON-Datei angeben.');
const event=eventSettings(JSON.parse(readFileSync(eventFile,'utf8')));const eventDate=event.date;
lines.push("INSERT INTO settings (id,value) VALUES ('event',"+escape(JSON.stringify(event))+') ON CONFLICT(id) DO UPDATE SET value=excluded.value;');
const cutoff=Math.floor(Date.parse(eventDate+'T23:59:59Z')/1000)+30*86400;
for(const row of rows){if(!uuid.test(row.id||''))throw Error('Ungültige Anmeldungs-ID.');const id=row.id;const v=registration({...row,requestId:crypto.randomUUID()});const date=new Date(row.createdAt);if(!Number.isFinite(date.getTime()))throw Error('Ungültiges Erstellungsdatum.');const maximum=Math.floor(date.getTime()/1000)+90*86400;if(maximum<=Date.now()/1000)continue;lines.push('INSERT INTO registrations (id,first_name,last_name,guests,category,contribution,note,created_at,expires_at) VALUES ('+[id,v.firstName,v.lastName,v.guests,v.category,v.contribution,v.note,date.toISOString(),Math.min(cutoff,maximum)].map(escape).join(',')+') ON CONFLICT(id) DO NOTHING;');}
mkdirSync('.local',{recursive:true});const target=resolve('.local/import.sql');writeFileSync(target,lines.join('\n')+'\n',{mode:0o600});console.log('Validierte Importdatei lokal erstellt: '+target+'\nSie enthält personenbezogene Daten und darf nicht hochgeladen werden.');
