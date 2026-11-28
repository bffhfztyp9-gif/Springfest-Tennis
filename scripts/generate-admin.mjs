import {randomBytes,createHash} from 'node:crypto';
const code=randomBytes(32).toString('base64url');
console.log('Einmalig erzeugter Admin-Zugangscode (im Passwortmanager speichern):\n'+code);
console.log('\nAls Cloudflare-Secret ADMIN_CODE_HASH speichern:\n'+createHash('sha256').update(code).digest('hex'));
console.log('\nAls Cloudflare-Secret RATE_LIMIT_SECRET speichern:\n'+randomBytes(32).toString('base64url'));
console.log('\nKeine dieser Angaben in GitHub-Dateien oder Screenshots veröffentlichen.');
