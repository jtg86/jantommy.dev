#!/usr/bin/env node
// Oppretter et skilt: skiltkode til QR-koden på skiltet, og eiernøkkel til eierkortet.
// Bruk: npm run skilt -- --type hytte [--navn "Fjellro"] [--lokal | --prod] [--domene https://eksempel.no]
// Uten --navn velger eieren navnet selv ved første skann av eierkortet, for eksempel når skiltet er en gave.
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { nyttSkilt } from './felles.mjs';

const { values: valg } = parseArgs({
    options: {
        type: { type: 'string' },
        navn: { type: 'string', default: '' },
        domene: { type: 'string', default: 'https://takkforturen.no' },
        lokal: { type: 'boolean', default: false },
        prod: { type: 'boolean', default: false }
    }
});

if (!['hytte', 'bat', 'utleie'].includes(valg.type) || valg.navn.length > 60) {
    console.error('Bruk: npm run skilt -- --type hytte|bat|utleie [--navn "Navn på skiltet"] [--lokal | --prod] [--domene https://...]');
    process.exit(1);
}

const { kode, nokkel, sql } = nyttSkilt(valg.type, valg.navn);

if (valg.lokal || valg.prod) {
    execFileSync('npx', ['wrangler', 'd1', 'execute', 'kvist', valg.prod ? '--remote' : '--local', '--yes', '--command', sql], { stdio: ['ignore', 'ignore', 'inherit'] });
    console.log('Skiltet er lagret i ' + (valg.prod ? 'produksjonsdatabasen' : 'den lokale databasen') + '.');
} else {
    console.log('Ikke lagret. Kjør denne SQL-en mot databasen, eller bruk --lokal eller --prod:\n' + sql + '\n');
}

console.log('Skilt (printes som QR):       ' + valg.domene + '/s/' + kode);
console.log('Eierkort (hemmelig, vises nå): ' + valg.domene + '/eier#' + nokkel);
