#!/usr/bin/env node
// Regnskapet: bilag for kjøp, salg og gebyrer. Et bilag kan ikke endres eller slettes, bare rettes med et nytt.
//   npm run bilag -- [--ar 2027] [--prod]                         bilagene for året
//   npm run bilag -- --kjop --belop 349 --tekst "Filament PLA" --kategori varer --betalt konto --fil kvittering.jpg
//       [--hos "Butikken"] [--dato 2027-01-14] [--prod]
//   npm run bilag -- --salg --belop 549 --tekst "Skilt, hytte" --betalt vipps [--kunde "Kari Nordmann"] [--ref <fra Vipps>]
//       [--forhand 3 | --bestilling 12] [--gebyr 10,11] [--fil <kvittering>] [--dato 2027-01-14] [--prod]
//   npm run bilag -- --rett 7 --grunn "Feil beløp" [--prod]       nytt bilag som opphever bilag 7
//   npm run bilag -- --kvittering 7 [--prod]                      henter kvitteringen til bilag 7 til utskrift/bilag/
//   npm run bilag -- --kategorier                                 kategoriene og kontoene de føres på
// Bilaget vises før det lagres. --ja lagrer uten å spørre.
import { closeSync, openSync, readSync, statSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { basename, join, relative } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { osloDato } from '../src/felles.js';
import {
    BETALING, KATEGORIER, MAKS_FIL, aretFor, bilagNokkel, erInntekt, filtype, kroner, lesBelop, mvaStatus, oppsummer, rettelse, sjekkBilag
} from '../src/regnskap.js';
import { ROT, sky, sqlTekst, stopp } from './felles.mjs';

const { values: valg } = parseArgs({
    options: {
        prod: { type: 'boolean', default: false },
        ja: { type: 'boolean', default: false },
        ar: { type: 'string' },
        kjop: { type: 'boolean', default: false },
        salg: { type: 'boolean', default: false },
        belop: { type: 'string' },
        tekst: { type: 'string' },
        kategori: { type: 'string' },
        betalt: { type: 'string' },
        fil: { type: 'string' },
        hos: { type: 'string', default: '' },
        kunde: { type: 'string', default: '' },
        ref: { type: 'string', default: '' },
        forhand: { type: 'string' },
        bestilling: { type: 'string' },
        gebyr: { type: 'string' },
        dato: { type: 'string' },
        rett: { type: 'string' },
        grunn: { type: 'string' },
        kvittering: { type: 'string' },
        kategorier: { type: 'boolean', default: false }
    }
});

const kilde = sky(valg.prod);
const KOSTNADER = Object.keys(KATEGORIER).filter((k) => !erInntekt(k));

const nummer = (tekst, navn) => {
    if (!/^\d{1,9}$/.test(tekst || '')) stopp(navn + ' må være et nummer.');
    return Number(tekst);
};

function lesFil(sti) {
    let info;
    try {
        info = statSync(sti);
    } catch {
        stopp('Fant ikke ' + sti + '.');
    }
    if (!info.isFile()) stopp(sti + ' er ikke en fil.');
    if (info.size > MAKS_FIL) stopp('Kvitteringen er over 20 MB.');
    const start = Buffer.alloc(12);
    const fd = openSync(sti, 'r');
    readSync(fd, start, 0, 12, 0);
    closeSync(fd);
    const type = filtype(new Uint8Array(start));
    if (!type) stopp('Kvitteringen må være et bilde (JPG, PNG, WebP eller HEIC) eller en PDF.');
    return { sti, ...type };
}

// Sjekker kjøpet eller salget med de samme reglene som kontoret bruker.
function grunnlag(kategori, motpart) {
    const sjekk = sjekkBilag({
        kategori, belop: valg.belop, tekst: valg.tekst, betaling: valg.betalt, motpart, referanse: valg.ref, dato: valg.dato
    }, osloDato());
    if (sjekk.feil) stopp(sjekk.feil);
    return sjekk.bilag;
}

function vis(b, fil) {
    const k = KATEGORIER[b.kategori];
    return [
        '  Dato:      ' + b.dato,
        '  Kategori:  ' + k.navn + ' (konto ' + k.konto + ')',
        '  Tekst:     ' + b.tekst,
        '  Beløp:     ' + kroner(b.belop),
        '  Betalt:    ' + BETALING[b.betaling],
        ...(b.motpart ? [(erInntekt(b.kategori) ? '  Kunde:     ' : '  Hos:       ') + b.motpart] : []),
        ...(b.referanse ? ['  Referanse: ' + b.referanse] : []),
        ...(fil ? ['  Fil:       ' + fil.sti] : [])
    ];
}

async function bekreft(linjer) {
    console.log(linjer.join('\n'));
    if (valg.ja) return;
    if (!process.stdin.isTTY) stopp('Legg til --ja for å lagre uten å spørre.');
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const svar = await rl.question('Lagre i ' + kilde.navn + '? Bilaget kan ikke endres etterpå. (j/n) ');
    rl.close();
    if (!/^ja?$/i.test(svar.trim())) stopp('Ikke lagret.');
}

// Lagrer bilagene i én operasjon, så alle eller ingen blir lagret. Gir numrene i samme rekkefølge.
function lagre(...bilag) {
    const kolonner = ['dato', 'kategori', 'tekst', 'belop', 'betaling', 'motpart', 'referanse', 'fil', 'retter', 'bestilling_id', 'forhand_id'];
    const verdi = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(Math.trunc(v)) : sqlTekst(v));
    const rader = bilag.map((b) => '(' + kolonner.map((k) => verdi({ motpart: '', referanse: '', ...b }[k])).join(', ') + ')');
    return kilde.d1('INSERT INTO bilag (' + kolonner.join(', ') + ') VALUES ' + rader.join(', ') + ' RETURNING nr').map((r) => r.nr);
}

// Kvitteringen lastes opp først, siden bilaget ikke kan endres etterpå. Feiler lagringen, fjernes den igjen.
function lagreMedFil(b, fil, ...flere) {
    if (!fil) return lagre(b, ...flere);
    const nokkel = bilagNokkel(b.dato, fil.ext);
    kilde.lastOpp(nokkel, fil.sti, fil.type);
    try {
        return lagre({ ...b, fil: nokkel }, ...flere);
    } catch (feil) {
        try {
            kilde.slett(nokkel);
        } catch {
            console.warn('Kvitteringen ' + nokkel + ' ble liggende i R2 uten bilag.');
        }
        throw feil;
    }
}

function visMva() {
    const idag = osloDato();
    const [r] = kilde.d1("SELECT COALESCE(SUM(belop), 0) AS sum FROM bilag WHERE kategori = 'salg' AND dato > '" + aretFor(idag) + "' AND dato <= '" + idag + "'");
    const status = mvaStatus(r.sum);
    if (status.niva === 'ok') console.log(status.tekst);
    else console.warn('! ' + status.tekst);
}

async function kjop() {
    if (!KOSTNADER.includes(valg.kategori)) stopp('--kategori må være en av: ' + KOSTNADER.join(', ') + '. Se npm run bilag -- --kategorier');
    const bilag = grunnlag(valg.kategori, valg.hos);
    if (!valg.fil) stopp('Et kjøp trenger kvitteringen: --fil <bilde eller pdf>.');
    const fil = lesFil(valg.fil);
    await bekreft(['Nytt kjøp:', ...vis(bilag, fil)]);
    console.log('Lagret som bilag ' + lagreMedFil(bilag, fil)[0] + '.');
}

async function salg() {
    if (valg.forhand && valg.bestilling) stopp('Bruk --forhand eller --bestilling, ikke begge.');
    let gebyr = null;
    if (valg.gebyr !== undefined) {
        gebyr = lesBelop(valg.gebyr);
        if (!gebyr) stopp('--gebyr må være et beløp, som 10,11.');
    }
    const kobling = {};
    let kunde = valg.kunde.trim();
    if (valg.forhand) {
        const id = nummer(valg.forhand, '--forhand');
        const [f] = kilde.d1('SELECT id, navn FROM forhandsbestilling WHERE id = ' + id);
        if (!f) stopp('Fant ikke forhåndsbestilling ' + id + ' i ' + kilde.navn + '.');
        kobling.forhand_id = id;
        kunde ||= f.navn;
    }
    if (valg.bestilling) {
        const id = nummer(valg.bestilling, '--bestilling');
        const [r] = kilde.d1('SELECT id, adresse FROM bestilling WHERE id = ' + id);
        if (!r) stopp('Fant ikke bestilling ' + id + ' i ' + kilde.navn + '.');
        const a = JSON.parse(r.adresse);
        kobling.bestilling_id = id;
        kunde ||= (a.fornavn + ' ' + a.etternavn).trim();
    }
    const kolonne = kobling.forhand_id ? 'forhand_id = ' + kobling.forhand_id : kobling.bestilling_id ? 'bestilling_id = ' + kobling.bestilling_id : null;
    if (kolonne) {
        const tidligere = kilde.d1("SELECT nr FROM bilag WHERE kategori = 'salg' AND retter IS NULL AND " + kolonne
            + ' AND nr NOT IN (SELECT retter FROM bilag WHERE retter IS NOT NULL)');
        if (tidligere.length) console.warn('! Dette salget er alt ført som bilag ' + tidligere.map((r) => r.nr).join(', ') + '.');
    }
    const b = grunnlag('salg', kunde);
    const fil = valg.fil ? lesFil(valg.fil) : null;
    const bilag = { ...b, ...kobling };
    await bekreft(['Nytt salg:', ...vis(bilag, fil), ...(gebyr ? ['  Gebyr:     ' + kroner(gebyr) + ' (eget bilag)'] : [])]);
    const gebyrBilag = gebyr && { dato: b.dato, kategori: 'gebyr', tekst: ('Gebyr for salget: ' + b.tekst).slice(0, 200), belop: gebyr, betaling: b.betaling, referanse: b.referanse };
    const [nr, g] = lagreMedFil(bilag, fil, ...(gebyrBilag ? [gebyrBilag] : []));
    console.log('Lagret som bilag ' + nr + (g ? ', og gebyret som bilag ' + g : '') + '.');
    visMva();
}

async function rett() {
    const nr = nummer(valg.rett, '--rett');
    const grunn = (valg.grunn || '').trim();
    if (!grunn) stopp('Skriv hvorfor med --grunn, for eksempel --grunn "Feil beløp".');
    const [b] = kilde.d1('SELECT * FROM bilag WHERE nr = ' + nr);
    if (!b) stopp('Fant ikke bilag ' + nr + ' i ' + kilde.navn + '.');
    if (b.retter) stopp('Bilag ' + nr + ' er selv en retting. Før det riktige som et nytt bilag.');
    const [rettet] = kilde.d1('SELECT nr FROM bilag WHERE retter = ' + nr);
    if (rettet) stopp('Bilag ' + nr + ' er alt rettet med bilag ' + rettet.nr + '.');
    if (!KATEGORIER[b.kategori]) stopp('Bilag ' + nr + ' har en kategori som ikke finnes lenger: ' + b.kategori + '.');
    const ny = rettelse(b, grunn);
    await bekreft(['Nytt bilag som opphever bilag ' + nr + ' (' + b.tekst + ', ' + kroner(b.belop) + '):', ...vis(ny)]);
    console.log('Lagret som bilag ' + lagre(ny)[0] + '. Bilag ' + nr + ' teller ikke lenger. Før det riktige som et nytt bilag.');
    if (b.dato.slice(0, 4) < osloDato().slice(0, 4)) {
        console.warn('! Bilag ' + nr + ' er fra ' + b.dato.slice(0, 4) + '. Har du levert skattemeldingen for det året, må den også rettes.');
    }
}

async function kvittering() {
    const nr = nummer(valg.kvittering, '--kvittering');
    const [b] = kilde.d1('SELECT nr, fil FROM bilag WHERE nr = ' + nr);
    if (!b) stopp('Fant ikke bilag ' + nr + ' i ' + kilde.navn + '.');
    if (!b.fil) stopp('Bilag ' + nr + ' har ingen kvittering.');
    const mappe = join(ROT, 'utskrift', 'bilag');
    await mkdir(mappe, { recursive: true });
    const fil = join(mappe, nr + '-' + basename(b.fil));
    kilde.hentBilde(b.fil, fil);
    console.log('Kvitteringen er lagret i ' + relative(process.cwd(), fil));
}

function kategorier() {
    for (const [nokkel, k] of Object.entries(KATEGORIER)) {
        console.log(nokkel.padEnd(9) + k.navn.padEnd(26) + 'konto ' + k.konto + (k.eksempel ? '   ' + k.eksempel : ''));
    }
    console.log('\nKontoene er forslag fra standard kontoplan til næringsspesifikasjonen.');
}

function liste() {
    const ar = valg.ar ?? osloDato().slice(0, 4);
    if (!/^\d{4}$/.test(ar)) stopp('--ar må være et årstall.');
    const rader = kilde.d1("SELECT * FROM bilag WHERE dato LIKE '" + ar + "-%' ORDER BY nr");
    if (!rader.length) {
        console.log('Ingen bilag for ' + ar + ' i ' + kilde.navn + '. Før et kjøp med: npm run bilag -- --kjop ...');
    }
    const rettet = new Set(rader.filter((r) => r.retter).map((r) => r.retter));
    for (const b of rader) {
        const belop = erInntekt(b.kategori) ? b.belop : -b.belop;
        console.log(('#' + b.nr).padEnd(6) + b.dato + ((belop > 0 ? '+' : '') + kroner(belop)).padStart(16) + '  '
            + (KATEGORIER[b.kategori]?.navn || b.kategori) + ': ' + b.tekst + (b.motpart ? ' (' + b.motpart + ')' : '')
            + ', ' + BETALING[b.betaling] + (b.fil ? ', kvittering' : '') + (rettet.has(b.nr) ? '  [rettet]' : ''));
    }
    if (rader.length) {
        const s = oppsummer(rader);
        console.log('\nInntekter ' + kroner(s.inntekt) + ', kostnader ' + kroner(s.kostnad) + ', overskudd ' + kroner(s.overskudd) + '.');
    }
    visMva();
    if (rader.length) console.log('Årsrapport: npm run regnskap -- --ar ' + ar + (valg.prod ? ' --prod' : ''));
}

try {
    if (valg.kjop && valg.salg) stopp('Velg --kjop eller --salg.');
    if (valg.kategorier) kategorier();
    else if (valg.kjop) await kjop();
    else if (valg.salg) await salg();
    else if (valg.rett) await rett();
    else if (valg.kvittering) await kvittering();
    else liste();
} catch (feil) {
    stopp(feil.message);
}
