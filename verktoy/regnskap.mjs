#!/usr/bin/env node
// Årsrapporten: tallene til næringsspesifikasjonen i skattemeldingen, anslag på skatt og mva-grensen.
//   npm run regnskap -- [--ar 2027] [--skattesats 40] [--med-kvitteringer] [--prod]
// Skriver rapport.txt og bilag.csv (alle bilagene for året) til utskrift/regnskap-<år>/, med --med-kvitteringer også
// kopier av kvitteringene. Mappen er ikke i git. Ta vare på den i minst fem år.
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { osloDato } from '../src/felles.js';
import { BETALING, KATEGORIER, SKATTESATS, aretFor, erInntekt, kroner, mvaStatus, oppsummer } from '../src/regnskap.js';
import { ROT, sky, stopp } from './felles.mjs';

const { values: valg } = parseArgs({
    options: {
        prod: { type: 'boolean', default: false },
        ar: { type: 'string' },
        skattesats: { type: 'string' },
        'med-kvitteringer': { type: 'boolean', default: false }
    }
});

const kilde = sky(valg.prod);
const idag = osloDato();
const ar = valg.ar ?? idag.slice(0, 4);
if (!/^\d{4}$/.test(ar)) stopp('--ar må være et årstall.');
const sats = valg.skattesats === undefined ? SKATTESATS : Number(valg.skattesats.replace(',', '.')) / 100;
if (!(sats >= 0 && sats <= 0.6)) stopp('--skattesats må være prosent, som 40.');
const nesteAr = Number(ar) + 1;

function rapport(bilag, salg12) {
    const s = oppsummer(bilag);
    const linje = (tekst, ore) => '  ' + tekst.padEnd(46) + kroner(ore).padStart(16);
    const navn = (k) => (KATEGORIER[k] ? KATEGORIER[k].navn + ' (konto ' + KATEGORIER[k].konto + ')' : k);
    const poster = (inntekt) => Object.keys(s.sum).filter((k) => erInntekt(k) === inntekt && s.sum[k] !== 0).map((k) => linje(navn(k), s.sum[k]));
    const r = [
        'Regnskap for ' + ar + ', Takk for turen' + (valg.prod ? '' : ' (fra den lokale databasen, ikke ekte tall)'),
        ar < idag.slice(0, 4) ? 'Hele året.' : 'Så langt i år, til og med ' + idag + '.',
        '',
        'Inntekter', ...poster(true), linje('Sum inntekter', s.inntekt),
        '',
        'Kostnader', ...poster(false), linje('Sum kostnader', s.kostnad),
        '',
        linje(s.overskudd < 0 ? 'Underskudd' : 'Overskudd', Math.abs(s.overskudd)),
        '',
        'Skatt'
    ];
    if (s.overskudd > 0) {
        const skatt = Math.round((s.overskudd * sats) / 100) * 100;
        r.push('  Anslag på skatt av overskuddet (' + Math.round(sats * 100) + ' %): ' + kroner(skatt) + '.',
            '  Står ikke overskuddet i skattekortet ditt, kan du betale dette som tilleggsforskudd innen',
            '  31. mai ' + nesteAr + ', så slipper du renter. Kontonummer og KID finner du på skatteetaten.no.');
    } else if (s.overskudd < 0) {
        r.push('  Ingen skatt. Underskuddet trekkes fra i den andre inntekten din i skattemeldingen.');
    } else {
        r.push('  Ingen skatt.');
    }
    r.push('', 'Mva', '  ' + mvaStatus(salg12).tekst, '',
        'Til skattemeldingen',
        '  Lever skattemeldingen med næringsspesifikasjonen på skatteetaten.no innen 31. mai ' + nesteAr + '.',
        '  Tallene over går i resultatregnskapet. Kontonumrene er forslag, så velg den nærmeste posten i skjemaet.',
        '  Saldoen på foretakets konto 31. desember finner du i nettbanken.');
    if (s.privat) r.push('  Betalt med egne penger: ' + kroner(s.privat) + '. Det er penger du har skutt inn i foretaket.');
    r.push('', 'Kontroll', '  ' + bilag.length + ' bilag' + (bilag.length ? ', nr ' + bilag[0].nr + ' til ' + bilag.at(-1).nr : '') + '.');
    const utenFil = bilag.filter((b) => !b.fil && !b.retter && !erInntekt(b.kategori));
    if (utenFil.length) {
        r.push('  Uten kvittering: ' + utenFil.map((b) => '#' + b.nr).join(', ') + '. For gebyrer er oppgjøret fra Vipps eller Stripe dokumentasjonen.');
    }
    const rettinger = bilag.filter((b) => b.retter);
    if (rettinger.length) r.push('  Rettinger: ' + rettinger.map((b) => '#' + b.nr + ' retter #' + b.retter).join(', ') + '.');
    return r.join('\n') + '\n';
}

// Semikolon og desimalkomma, slik norsk Excel og Numbers leser det. Tekst som starter som en formel, får en ' foran.
function csv(bilag) {
    const tekst = (v) => {
        let t = String(v ?? '');
        if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
        return /[";\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
    };
    const desimal = (ore) => (ore / 100).toFixed(2).replace('.', ',');
    const rader = [['Bilag', 'Dato', 'Kategori', 'Konto', 'Tekst', 'Inn', 'Ut', 'Betalt med', 'Kunde eller leverandør', 'Referanse', 'Kvittering', 'Retter bilag', 'Ført']
        .map(tekst).join(';')];
    for (const b of bilag) {
        const k = KATEGORIER[b.kategori], inn = erInntekt(b.kategori);
        rader.push([
            b.nr, b.dato, tekst(k ? k.navn : b.kategori), k ? k.konto : '', tekst(b.tekst), inn ? desimal(b.belop) : '', inn ? '' : desimal(b.belop),
            tekst(BETALING[b.betaling]), tekst(b.motpart), tekst(b.referanse), tekst(b.fil ? basename(b.fil) : ''), b.retter ?? '', b.fort
        ].join(';'));
    }
    return '﻿' + rader.join('\r\n') + '\r\n';
}

try {
    const bilag = kilde.d1("SELECT * FROM bilag WHERE dato LIKE '" + ar + "-%' ORDER BY nr");
    const [salg12] = kilde.d1("SELECT COALESCE(SUM(belop), 0) AS sum FROM bilag WHERE kategori = 'salg' AND dato > '" + aretFor(idag) + "' AND dato <= '" + idag + "'");
    const tekst = rapport(bilag, salg12.sum);
    console.log(tekst);

    const mappe = join(ROT, 'utskrift', 'regnskap-' + ar);
    await mkdir(mappe, { recursive: true });
    await writeFile(join(mappe, 'rapport.txt'), tekst);
    await writeFile(join(mappe, 'bilag.csv'), csv(bilag));
    let kopier = 0;
    if (valg['med-kvitteringer']) {
        await mkdir(join(mappe, 'kvitteringer'), { recursive: true });
        for (const b of bilag.filter((x) => x.fil)) {
            kilde.hentBilde(b.fil, join(mappe, 'kvitteringer', b.nr + '-' + basename(b.fil)));
            kopier++;
        }
    }
    console.log('Lagret i ' + relative(process.cwd(), mappe) + ': rapport.txt og bilag.csv' + (kopier ? ', og ' + kopier + (kopier === 1 ? ' kvittering' : ' kvitteringer') : '') + '.');
} catch (feil) {
    stopp(feil.message);
}
