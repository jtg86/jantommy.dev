// E-post fra siden går gjennom Cloudflares Email Service. Pages Functions har ikke e-postkoblingen,
// så den sendes med REST-API-et. På Workers Free kan den bare sende til bekreftede adresser i
// kontoen, altså til deg (EPOST_TIL_MEG). E-post til eiere og kunder sendes først når
// EPOST_TIL_ALLE er "ja", og det krever Workers Paid. Koden brukes også av verktoy/bestilling.mjs.

import { PRIS_FOT, SKILTFARGER } from './felles.js';

export const SIDE = 'https://takkforturen.no';
export const AVSENDER = { address: 'post@takkforturen.no', name: 'Takk for turen' };

export const epostSattOpp = (env) => !!(env.EPOST_TOKEN && (env.EPOST_KONTO || env.EPOST_API));
export const epostTilAlle = (env) => env.EPOST_TIL_ALLE === 'ja' && epostSattOpp(env);

export async function sendEpost(env, { til, emne, tekst, svarTil }) {
    if (!epostSattOpp(env)) {
        console.log('E-post er ikke satt opp. Sendte ikke «' + emne + '».');
        return false;
    }
    const adresse = env.EPOST_API || 'https://api.cloudflare.com/client/v4/accounts/' + env.EPOST_KONTO + '/email/sending/send';
    try {
        const svar = await fetch(adresse, {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + env.EPOST_TOKEN, 'Content-Type': 'application/json' },
            body: JSON.stringify({ from: AVSENDER, to: til, reply_to: svarTil || AVSENDER.address, subject: emne, text: tekst })
        });
        if (!svar.ok) {
            console.error('E-posten «' + emne + '» feilet med status ' + svar.status + ': ' + (await svar.text()).slice(0, 300));
            return false;
        }
        return true;
    } catch (e) {
        console.error('E-posten «' + emne + '» feilet: ' + e.message);
        return false;
    }
}

// svarTil er kunden, så du kan svare rett fra innboksen.
export function tilMeg(env, { emne, tekst, svarTil }) {
    if (!env.EPOST_TIL_MEG) return Promise.resolve(false);
    return sendEpost(env, { til: env.EPOST_TIL_MEG, emne, tekst, svarTil });
}

export function tilKunde(env, til, { emne, tekst }) {
    if (!epostTilAlle(env)) {
        console.log('E-post til eiere og kunder er ikke slått på. Sendte ikke «' + emne + '».');
        return Promise.resolve(false);
    }
    return sendEpost(env, { til, emne, tekst });
}

// ---------- Tekstene ----------

const BOK = { hytte: 'hytteboka', bat: 'loggboka', utleie: 'gjesteboka' };
const BRUK = { hytte: 'hytta', bat: 'båten', utleie: 'utleieboligen' };
const kr = (n) => n.toLocaleString('nb-NO') + ' kr';
const flertall = (n, en, flere) => n + ' ' + (n === 1 ? en : flere);
const linjer = (...l) => l.filter((x) => x !== null && x !== undefined).join('\n') + '\n';
const HILSEN = '\nHilsen\nTakk for turen\n' + SIDE;

function adresselinjer(a) {
    return [a.fornavn + ' ' + a.etternavn, a.adresse1, a.adresse2 || null, a.postnummer + ' ' + a.poststed].filter(Boolean);
}

// Fargene i en forhåndsbestilling som tekst. Tomme felt er bestillinger uten fargevalg.
export function skiltfarger(f) {
    if (!f.lys && !f.mork) return 'stilens egne';
    return (SKILTFARGER.lys[f.lys] || 'stilens lyse') + ' og ' + (SKILTFARGER.mork[f.mork] || 'stilens mørke');
}

export function forhandTilMeg(f) {
    return {
        emne: 'Forhåndsbestilling til ' + BRUK[f.bruk] + (f.skiltnavn ? ': «' + f.skiltnavn + '»' : ''),
        svarTil: f.epost,
        tekst: linjer(
            'Ny forhåndsbestilling ' + f.id + ' på takkforturen.no.',
            '',
            'Skilt: ' + BRUK[f.bruk] + ', ' + f.stil + (f.skiltnavn ? ', «' + f.skiltnavn + '»' : ', uten navn'),
            'Farger: ' + skiltfarger(f),
            'Fot: ' + (f.fot ? 'ja, ' + PRIS_FOT + ' kr ekstra' : 'nei'),
            'Navn: ' + (f.navn || '(ikke oppgitt)'),
            'E-post: ' + f.epost,
            'Gave: ' + (f.gave ? 'ja' : 'nei'),
            'Vil ha tilbud om årboka: ' + (f.arbok ? 'ja' : 'nei'),
            '',
            'Lag skilt og printfiler: npm run skilt3d -- --forhand ' + f.id + ' --prod',
            'Alle forhåndsbestillinger: npm run bestilling -- --forhand --prod'
        )
    };
}

export function bestillingTilMeg(b) {
    const a = b.adresse;
    return {
        emne: 'Bestilling ' + b.nr + ': årboka ' + b.ar + (b.betaling === 'test' ? ' (testbetaling)' : ''),
        svarTil: a.epost,
        tekst: linjer(
            'Bestilling ' + b.nr + ' er betalt' + (b.betaling === 'test' ? ' med testbetaling. Ingen penger er trukket.' : '.'),
            '',
            'Skilt: ' + (b.skiltnavn || 'uten navn') + ' (' + b.kode + '), årboka ' + b.ar,
            flertall(b.antall, 'bok', 'bøker') + ' med ' + b.sider + ' sider, ' + kr(b.belop),
            '',
            'Send til:',
            ...adresselinjer(a),
            a.epost + ', ' + a.telefon,
            '',
            'Lag trykkfilen og bestillingen til Gelato:',
            'npm run bestilling -- --lag ' + b.nr + ' --prod'
        )
    };
}

export function bestillingTilKunde(b) {
    const test = b.betaling === 'test';
    return {
        emne: 'Takk for bestillingen av årboka (bestilling ' + b.nr + ')',
        tekst: linjer(
            'Hei ' + b.adresse.fornavn + '!',
            '',
            'Takk for at du bestilte årboka for ' + b.ar + '. Dette har du bestilt:',
            '',
            'Årboka ' + b.ar + (b.skiltnavn ? ' fra ' + b.skiltnavn : '') + ', innbundet, 20 x 20 cm, ' + b.sider + ' sider',
            'Antall: ' + b.antall,
            'Betalt: ' + kr(b.belop) + (test ? ' (testbetaling, ingen penger er trukket)' : ', frakt er med'),
            '',
            'Boka sendes til:',
            ...adresselinjer(b.adresse),
            '',
            'Boka trykkes slik du godkjente den på eiersiden. Du får en e-post når den er sendt.',
            'Har du spørsmål, kan du svare på denne e-posten.',
            HILSEN
        )
    };
}

export function statusTilKunde(b, status, sporing) {
    if (status === 'sendt_til_trykk') {
        return {
            emne: 'Årboka er sendt til trykk (bestilling ' + b.nr + ')',
            tekst: linjer('Hei ' + b.adresse.fornavn + '!', '', 'Årboka for ' + b.ar + ' er sendt til trykkeriet. Du får en ny e-post når den er sendt til deg.', HILSEN)
        };
    }
    return {
        emne: 'Årboka er på vei (bestilling ' + b.nr + ')',
        tekst: linjer(
            'Hei ' + b.adresse.fornavn + '!',
            '',
            'Årboka for ' + b.ar + ' er sendt' + (sporing ? '. Du kan følge pakken her:' : ' og er på vei til deg.'),
            sporing || null,
            '',
            'Håper du blir glad i den.',
            HILSEN
        )
    };
}

export function nyHilsenTilEier(skilt, navn, lenke) {
    const bok = BOK[skilt.type];
    return {
        emne: 'Ny hilsen i ' + bok + (skilt.navn ? ' ' + skilt.navn : ''),
        tekst: linjer(
            navn + ' har skrevet i ' + bok + '.',
            '',
            'Les hilsenen på eiersiden:',
            lenke,
            '',
            'Lenken logger deg inn og virker en gang de neste sju dagene. Etterpå bruker du eierkortet.',
            'Du får høyst en slik e-post i døgnet. Du kan slå den av under Innstillinger på eiersiden.',
            HILSEN
        )
    };
}

export function innloggingTilEier(skiltene) {
    return {
        emne: 'Logg inn på eiersiden',
        tekst: linjer(
            'Noen ba om en innloggingslenke til eiersiden for denne e-postadressen.',
            '',
            ...skiltene.map((s) => (s.navn || 'Skiltet ditt') + ': ' + s.lenke),
            '',
            'Lenken virker en gang den neste timen. Etterpå kan du lagre adressen eiersiden får, eller legge den til på hjemskjermen.',
            'Var det ikke deg, kan du se bort fra denne e-posten. Eierkortet ditt virker som før.',
            HILSEN
        )
    };
}

export function arbokTilEier(skilt, ar) {
    const bok = BOK[skilt.type];
    return {
        emne: 'Årboka for ' + ar + ' er klar' + (skilt.navn ? ': ' + skilt.navn : ''),
        tekst: linjer(
            'Hilsenene i ' + bok + ' for ' + ar + ' kan nå bli en innbundet bok.',
            '',
            'Gå til fanen Årboka på eiersiden. Der ser du hele boka, velger design og tar ut det du ikke vil ha med, før du bestiller.',
            '',
            'Du får denne e-posten fordi du ba om det på eiersiden. Du kan slå den av under Innstillinger.',
            HILSEN
        )
    };
}
