#!/usr/bin/env node
// Bestillinger av årboka.
//   npm run bestilling -- [--prod]                         alle bestillinger, nyeste først
//   npm run bestilling -- --lag 12 [--prod] [--mal <Gelatos mal.pdf>] [--rygg <mm>] [--sider 50]
//       lager trykkfilen og bestillingen til Gelato i utskrift/bestilling-12/
//   npm run bestilling -- --status 12 --til sendt_til_trykk|sendt|kansellert [--sporing <lenke>] [--stille] [--prod]
//       setter status, og kunden får e-post om sendt_til_trykk og sendt (ikke med --stille)
//   npm run bestilling -- --testskilt <skiltkode> [--av] [--prod]
//       lar skiltet bestille med testbetaling, så du kan prøve hele flyten
//   npm run bestilling -- --forhand [--prod]              forhåndsbestillinger av skiltet, og skiltet som er laget til hver
//   npm run bestilling -- --paminn 2026 [--send] [--prod]
//       eiere som har bedt om e-post når årboka kan bestilles; --send sender den
// E-post bruker EPOST_TOKEN, EPOST_KONTO, EPOST_TIL_MEG og EPOST_TIL_ALLE fra miljøet eller .dev.vars.
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { FORMAT, anslaOmslag, lagBokPdf } from '../public/arbok/arbok.js';
import { arbokTilEier, skiltfarger, statusTilKunde, tilKunde } from '../src/epost.js';
import { HILSEN_AR, ROT, hentHilsener, komma, lesFonter, lesMal, miljo, sky, stopp } from './felles.mjs';

const { values: valg } = parseArgs({
    options: {
        prod: { type: 'boolean', default: false },
        lag: { type: 'string' },
        status: { type: 'string' },
        til: { type: 'string' },
        testskilt: { type: 'string' },
        av: { type: 'boolean', default: false },
        mal: { type: 'string' },
        rygg: { type: 'string' },
        sider: { type: 'string' },
        sporing: { type: 'string' },
        stille: { type: 'boolean', default: false },
        forhand: { type: 'boolean', default: false },
        paminn: { type: 'string' },
        send: { type: 'boolean', default: false }
    }
});

const kilde = sky(valg.prod);
const STATUSER = ['venter_betaling', 'betalt', 'sendt_til_trykk', 'sendt', 'kansellert'];
const STATUSTEKST = {
    venter_betaling: 'venter på betaling',
    betalt: 'betalt, ikke sendt til trykk',
    sendt_til_trykk: 'sendt til trykk',
    sendt: 'sendt til kunden',
    kansellert: 'avbrutt'
};
const dato = (tid) => (tid ? new Date(tid.replace(' ', 'T') + 'Z').toLocaleString('nb-NO', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo'
}) : '');
const nummer = (tekst, navn) => {
    if (!/^\d{1,12}$/.test(tekst || '')) stopp(navn + ' må være et nummer.');
    return Number(tekst);
};

function liste() {
    const rader = kilde.d1('SELECT b.id, b.ar, b.status, b.betaling, b.sider, b.antall, b.belop, b.opprettet, s.kode, s.navn AS skilt '
        + 'FROM bestilling b JOIN skilt s ON s.id = b.skilt_id ORDER BY b.id DESC LIMIT 100');
    if (!rader.length) {
        console.log('Ingen bestillinger i ' + kilde.navn + '.');
        return;
    }
    for (const b of rader) {
        console.log('#' + b.id + '  ' + dato(b.opprettet) + '  ' + (b.skilt || 'uten navn') + ' (' + b.kode + '), årboka ' + b.ar);
        console.log('    ' + b.sider + ' sider, ' + b.antall + ' stk, ' + b.belop + ' kr, ' + STATUSTEKST[b.status]
            + (b.betaling === 'test' ? ' (testbetaling)' : ''));
    }
    console.log('\nLag filene til trykk med: npm run bestilling -- --lag <nr>' + (valg.prod ? ' --prod' : ''));
}

async function settStatus() {
    const nr = nummer(valg.status, '--status');
    if (!STATUSER.includes(valg.til)) stopp('--til må være en av ' + STATUSER.join(', ') + '.');
    if (valg.sporing && !/^https:\/\/\S+$/.test(valg.sporing)) stopp('--sporing må være en lenke som begynner med https://.');
    const [rad] = kilde.d1("UPDATE bestilling SET status = '" + valg.til + "', endret = datetime('now') WHERE id = " + nr + ' RETURNING *');
    if (!rad) stopp('Fant ikke bestilling ' + nr + ' i ' + kilde.navn + '.');
    console.log('Bestilling ' + nr + ' er nå ' + STATUSTEKST[rad.status] + '.');
    if (valg.stille || !['sendt_til_trykk', 'sendt'].includes(rad.status)) return;
    const b = { nr: rad.id, ar: rad.ar, adresse: JSON.parse(rad.adresse) };
    const sendt = await tilKunde(miljo(), b.adresse.epost, statusTilKunde(b, rad.status, valg.sporing));
    console.log(sendt ? 'Kunden har fått e-post om det.' : 'Kunden fikk ikke e-post (se over). Si fra selv til ' + b.adresse.epost + '.');
}

function forhand() {
    const rader = kilde.d1('SELECT f.*, s.kode FROM forhandsbestilling f LEFT JOIN skilt s ON s.id = f.skilt_id ORDER BY f.id DESC LIMIT 500');
    if (!rader.length) {
        console.log('Ingen forhåndsbestillinger i ' + kilde.navn + '.');
        return;
    }
    const BRUK = { hytte: 'hytte', bat: 'båt', utleie: 'utleie' };
    for (const f of rader) {
        console.log('#' + f.id + '  ' + dato(f.opprettet) + '  ' + BRUK[f.bruk] + ', ' + f.stil + (f.skiltnavn ? ', «' + f.skiltnavn + '»' : '')
            + ', ' + skiltfarger(f) + (f.fot ? ', med fot' : '')
            + '  ' + (f.navn || '(uten navn)') + ' <' + f.epost + '>' + (f.gave ? '  gave' : '') + (f.arbok ? '  vil ha årbok' : '')
            + '  ' + (f.kode ? 'skilt ' + f.kode : 'ikke laget'));
    }
    console.log('\n' + rader.length + (rader.length === 1 ? ' forhåndsbestilling.' : ' forhåndsbestillinger.')
        + ' Lag skilt og printfiler: npm run skilt3d -- --forhand <nummer> ' + (valg.prod ? '--prod' : '--lokal'));
}

async function paminn() {
    if (!/^\d{4}$/.test(valg.paminn)) stopp('--paminn må være et årstall.');
    const ar = valg.paminn;
    const eiere = kilde.d1('SELECT s.id, s.type, s.navn, s.epost FROM skilt s WHERE s.epost IS NOT NULL AND s.tips_arbok = 1 AND s.type != \'utleie\''
        + ' AND EXISTS (SELECT 1 FROM hilsen h WHERE h.skilt_id = s.id AND ' + HILSEN_AR.replace('dato_fra', 'h.dato_fra') + " = '" + ar + "')"
        + ' AND NOT EXISTS (SELECT 1 FROM bestilling b WHERE b.skilt_id = s.id AND b.ar = ' + Number(ar) + " AND b.status IN ('betalt', 'sendt_til_trykk', 'sendt'))");
    if (!eiere.length) {
        console.log('Ingen eiere å minne på om årboka for ' + ar + ' i ' + kilde.navn + '.');
        return;
    }
    for (const e of eiere) console.log('  ' + (e.navn || 'uten navn') + ' <' + e.epost + '>');
    if (!valg.send) {
        console.log((eiere.length === 1 ? '1 eier får' : eiere.length + ' eiere får') + ' e-post om årboka for ' + ar + '. Kjør på nytt med --send for å sende.');
        return;
    }
    const env = miljo();
    let sendt = 0;
    for (const e of eiere) if (await tilKunde(env, e.epost, arbokTilEier(e, ar))) sendt++;
    console.log('Sendte ' + sendt + ' av ' + eiere.length + ' e-poster.');
}

function testskilt() {
    if (!/^[a-z2-9]{8}$/.test(valg.testskilt)) stopp('--testskilt må være skiltkoden (8 tegn).');
    const [rad] = kilde.d1('UPDATE skilt SET testbestilling = ' + (valg.av ? 0 : 1) + " WHERE kode = '" + valg.testskilt + "' RETURNING navn, type");
    if (!rad) stopp('Fant ikke skiltet i ' + kilde.navn + '.');
    console.log((rad.navn || 'Skiltet') + (valg.av ? ' kan ikke lenger bestille med testbetaling.' : ' kan nå bestille årboka med testbetaling.'));
}

function bestillingTekst(b, plan, fil) {
    const a = b.adresse;
    return [
        'Bestilling ' + b.id + ' fra Takk for turen',
        'Status: ' + STATUSTEKST[b.status] + (b.betaling === 'test' ? ' (testbetaling, ingen penger er trukket)' : ''),
        'Bestilt: ' + dato(b.opprettet) + (b.betalt ? ', betalt ' + dato(b.betalt) : ''),
        'Skilt: ' + (b.skiltnavn || 'uten navn') + ' (' + b.type + ', kode ' + b.kode + '), årboka ' + b.ar,
        '',
        'Produkt: innbundet fotobok ' + FORMAT.navn + ', ' + plan.innsider + ' sider, matt laminert omslag',
        'Gelato productUid: ' + FORMAT.productUid,
        'Antall: ' + b.antall,
        'Betalt av kunden: ' + b.belop + ' kr',
        'Trykkfil: ' + fil + ' (' + (plan.innsider + 3) + ' sider: omslag, forsats, ' + plan.innsider + ' innsider, forsats)',
        '',
        'Send til:',
        a.fornavn + ' ' + a.etternavn,
        a.adresse1,
        ...(a.adresse2 ? [a.adresse2] : []),
        a.postnummer + ' ' + a.poststed,
        'Norge',
        a.epost + ', ' + a.telefon,
        '',
        'Hos Gelato: lag en ny bestilling av fotoboka over med samme sidetall og antall, last opp',
        fil + ' som trykkfil, og fyll inn adressen. gelato.json er den samme bestillingen for',
        'Gelatos API. Når den er sendt: npm run bestilling -- --status ' + b.id + ' --til sendt_til_trykk' + (valg.prod ? ' --prod' : ''),
        ''
    ].join('\n');
}

// Bestillingen slik Gelatos API vil ha den. Filen må ligge på en offentlig adresse før den kan sendes.
function gelatoBestilling(b, plan) {
    const a = b.adresse;
    return {
        orderType: 'draft',
        orderReferenceId: 'takkforturen-' + b.id,
        customerReferenceId: 'skilt-' + b.skilt_id,
        currency: 'NOK',
        items: [{
            itemReferenceId: 'takkforturen-' + b.id + '-1',
            productUid: FORMAT.productUid,
            pageCount: plan.innsider,
            files: [{ type: 'default', url: 'SETT_INN_ADRESSEN_TIL_PDF-EN' }],
            quantity: b.antall
        }],
        shippingAddress: {
            firstName: a.fornavn,
            lastName: a.etternavn,
            addressLine1: a.adresse1,
            addressLine2: a.adresse2 || '',
            city: a.poststed,
            postCode: a.postnummer,
            country: 'NO',
            email: a.epost,
            phone: a.telefon
        }
    };
}

async function lag() {
    const nr = nummer(valg.lag, '--lag');
    const [rad] = kilde.d1('SELECT b.*, s.kode, s.type, s.navn AS skiltnavn FROM bestilling b JOIN skilt s ON s.id = b.skilt_id WHERE b.id = ' + nr);
    if (!rad) stopp('Fant ikke bestilling ' + nr + ' i ' + kilde.navn + '.');
    const b = { ...rad, adresse: JSON.parse(rad.adresse), valg: JSON.parse(rad.valg), hilsener: JSON.parse(rad.hilsener) };
    if (b.status === 'venter_betaling' || b.status === 'kansellert') {
        console.warn('! Bestillingen er ' + STATUSTEKST[b.status] + '. Ikke send den til trykk.');
    }
    const ider = b.hilsener.filter(Number.isInteger);
    const tmp = await mkdtemp(join(tmpdir(), 'bestilling-'));
    try {
        const hilsener = ider.length ? await hentHilsener(kilde, 'SELECT id, navn, tekst, tur, bilde, opprettet, dato_fra, dato_til FROM hilsen WHERE skilt_id = '
            + b.skilt_id + ' AND id IN (' + ider.join(',') + ') ORDER BY dato_fra, opprettet, id', tmp) : [];
        if (hilsener.length < ider.length) {
            console.warn('! ' + (ider.length - hilsener.length) + ' av hilsenene i bestillingen er slettet siden. Boka lages uten dem.');
        }
        const sider = valg.sider ? Number(valg.sider) : b.sider;
        const mal = valg.mal ? await lesMal(valg.mal) : null;
        const rygg = valg.rygg ? Number(valg.rygg.replace(',', '.')) : undefined;
        let resultat;
        try {
            resultat = await lagBokPdf({
                skilt: { type: b.type, navn: b.navn },
                hilsener,
                fonter: await lesFonter(),
                valg: { ...b.valg, ar: b.ar, navn: b.navn, sider },
                omslag: (innsider) => anslaOmslag(innsider, mal || { rygg })
            });
        } catch (feil) {
            stopp(feil.message + '\nEieren betalte for ' + b.sider + ' sider. Snakk med eieren, eller lag boka med --sider.');
        }
        const { plan, omslag, pdf } = resultat;
        const mappe = join(ROT, 'utskrift', 'bestilling-' + b.id);
        await mkdir(mappe, { recursive: true });
        const fil = 'arbok-' + b.id + '.pdf';
        await writeFile(join(mappe, fil), pdf);
        await writeFile(join(mappe, 'gelato.json'), JSON.stringify(gelatoBestilling(b, plan), null, 2) + '\n');
        await writeFile(join(mappe, 'bestilling.txt'), bestillingTekst(b, plan, fil));

        console.log('Lagret i ' + relative(process.cwd(), mappe) + ': ' + fil + ', bestilling.txt og gelato.json');
        console.log('  ' + plan.innsider + ' sider, ' + plan.hilsener + ' hilsener, ' + plan.bilder + ' bilder, ' + b.antall + ' stk');
        console.log('  Omslag ' + komma(omslag.bredde) + ' x ' + komma(omslag.hoyde) + ' mm, rygg ' + komma(omslag.rygg.w) + ' mm'
            + { anslag: ' (anslag)', manuell: ' (fra --rygg)', mal: ' (fra malen)' }[omslag.kilde]);
        if (plan.innsider !== b.sider) console.warn('! Boka ble ' + plan.innsider + ' sider, men eieren betalte for ' + b.sider + '.');
        for (const a of plan.advarsler) console.log('  ! ' + a);
        if (omslag.kilde === 'anslag') {
            console.log('Ryggbredden er et anslag. Last ned Gelatos mal for ' + plan.innsider + ' sider og kjør på nytt med --mal <fil>.');
        }
    } finally {
        await rm(tmp, { recursive: true, force: true });
    }
}

try {
    if (valg.lag) await lag();
    else if (valg.status) await settStatus();
    else if (valg.forhand) forhand();
    else if (valg.paminn) await paminn();
    else if (valg.testskilt) testskilt();
    else liste();
} catch (feil) {
    stopp(feil.message);
}
