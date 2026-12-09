#!/usr/bin/env node
// Oppretter et skilt: skiltkode til QR-koden på skiltet, og eiernøkkel til eierkortet.
// Bruk: npm run skilt -- --type hytte [--navn "Fjellro"] [--lokal | --prod] [--domene https://eksempel.no]
// Uten --navn velger eieren navnet selv ved første skann av eierkortet, for eksempel når skiltet er en gave.
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { parseArgs } from 'node:util';

const { values: valg } = parseArgs({
    options: {
        type: { type: 'string' },
        navn: { type: 'string', default: '' },
        domene: { type: 'string', default: 'https://jantommy.dev' },
        godkjenning: { type: 'boolean', default: false },
        lokal: { type: 'boolean', default: false },
        prod: { type: 'boolean', default: false }
    }
});

if (!['hytte', 'bat', 'utleie'].includes(valg.type) || valg.navn.length > 60) {
    console.error('Bruk: npm run skilt -- --type hytte|bat|utleie [--navn "Navn på skiltet"] [--godkjenning] [--lokal | --prod] [--domene https://...]');
    process.exit(1);
}

// Uten tegn som er lette å forveksle (0/o, 1/l/i).
const TEGN = 'abcdefghjkmnpqrstuvwxyz23456789';
const kode = Array.from({ length: 8 }, () => TEGN[randomInt(TEGN.length)]).join('');
const nokkel = randomBytes(32).toString('base64url');
const hash = createHash('sha256').update(nokkel).digest('hex');
const tekst = (s) => "'" + s.replace(/'/g, "''") + "'";

const sql = 'INSERT INTO skilt (kode, eier_hash, type, navn, godkjenning, gjestebok) VALUES ('
    + [tekst(kode), tekst(hash), tekst(valg.type), tekst(valg.navn), valg.godkjenning ? 1 : 0, valg.type === 'utleie' ? 0 : 1].join(', ') + ');';

if (valg.lokal || valg.prod) {
    execFileSync('npx', ['wrangler', 'd1', 'execute', 'kvist', valg.prod ? '--remote' : '--local', '--yes', '--command', sql], { stdio: ['ignore', 'ignore', 'inherit'] });
    console.log('Skiltet er lagret i ' + (valg.prod ? 'produksjonsdatabasen' : 'den lokale databasen') + '.');
} else {
    console.log('Ikke lagret. Kjør denne SQL-en mot databasen, eller bruk --lokal eller --prod:\n' + sql + '\n');
}

console.log('Skilt (graveres som QR):      ' + valg.domene + '/s/' + kode);
console.log('Eierkort (hemmelig, vises nå): ' + valg.domene + '/eier#' + nokkel);
