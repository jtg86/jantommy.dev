#!/usr/bin/env node
// Oppretter et skilt: skiltkode til QR-koden på skiltet, og eiernøkkel til eierkortet.
// Bruk: npm run skilt -- --type hytte [--navn "Fjellro"] [--lokal | --prod] [--domene https://eksempel.no]
// Uten --navn velger eieren navnet selv ved første skann av eierkortet, for eksempel når skiltet er en gave.
// Eierkortet vises og lagres i eierkort.lokal.txt (hemmelig, ikke i git).
//       npm run skilt -- --husk "<eierlenke>" --lokal | --prod
// lagrer eierkortet til et skilt som finnes fra før, etter å ha sjekket lenken mot databasen.
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { eierHash, lagreEierkort, nyttSkilt, sky, stopp } from './felles.mjs';

const { values: valg } = parseArgs({
    options: {
        type: { type: 'string' },
        navn: { type: 'string', default: '' },
        domene: { type: 'string', default: 'https://takkforturen.no' },
        lokal: { type: 'boolean', default: false },
        prod: { type: 'boolean', default: false },
        husk: { type: 'string' }
    }
});

if (valg.husk !== undefined) {
    const lenke = valg.husk.trim(), treff = /^https?:\/\/[^\s#]+\/eier#([A-Za-z0-9_-]{20,})$/.exec(lenke);
    if (!treff || valg.prod === valg.lokal) stopp('Bruk: npm run skilt -- --husk "<eierlenke>" --lokal | --prod');
    const kilde = sky(valg.prod);
    const [skilt] = kilde.d1("SELECT kode, type, navn FROM skilt WHERE eier_hash = '" + eierHash(treff[1]) + "'");
    if (!skilt) stopp('Ingen skilt i ' + kilde.navn + ' har denne eierlenken.');
    const ny = lagreEierkort({ kode: skilt.kode, type: skilt.type, navn: skilt.navn, lenke, hvor: valg.prod ? 'prod' : 'lokal' });
    console.log('Eierkortet til skilt ' + skilt.kode + (skilt.navn ? ' («' + skilt.navn + '»)' : '') + (ny ? ' er lagret i eierkort.lokal.txt.' : ' sto alt i eierkort.lokal.txt.'));
    process.exit(0);
}

if (!['hytte', 'bat', 'utleie'].includes(valg.type) || valg.navn.length > 60) {
    stopp('Bruk: npm run skilt -- --type hytte|bat|utleie [--navn "Navn på skiltet"] [--lokal | --prod] [--domene https://...]');
}

const { kode, nokkel, sql } = nyttSkilt(valg.type, valg.navn);
const eierkort = valg.domene + '/eier#' + nokkel;

if (valg.lokal || valg.prod) {
    execFileSync('npx', ['wrangler', 'd1', 'execute', 'kvist', valg.prod ? '--remote' : '--local', '--yes', '--command', sql], { stdio: ['ignore', 'ignore', 'inherit'] });
    console.log('Skiltet er lagret i ' + (valg.prod ? 'produksjonsdatabasen' : 'den lokale databasen') + '.');
} else {
    console.log('Ikke lagret. Kjør denne SQL-en mot databasen, eller bruk --lokal eller --prod:\n' + sql + '\n');
}

console.log('Skilt (printes som QR): ' + valg.domene + '/s/' + kode);
console.log('Eierkort (hemmelig):    ' + eierkort);
try {
    lagreEierkort({ kode, type: valg.type, navn: valg.navn, lenke: eierkort, hvor: valg.prod ? 'prod' : valg.lokal ? 'lokal' : 'ikke lagret i databasen' });
    console.log('Eierkortet er også lagret i eierkort.lokal.txt.');
} catch (feil) {
    console.log('ADVARSEL: Eierkortet ble ikke lagret i eierkort.lokal.txt (' + feil.message + '). Ta vare på lenken nå.');
}
