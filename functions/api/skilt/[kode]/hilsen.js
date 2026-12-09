import { GRENSER, feil, finnSkilt, json, lagInnlogging, osloDato, rens, sha256, tilfeldigHex } from '../../../../src/felles.js';
import { epostTilAlle, nyHilsenTilEier, tilKunde } from '../../../../src/epost.js';

async function menneske(env, svar, ip) {
    if (!env.TURNSTILE_HEMMELIGHET) return true;
    if (!svar) return false;
    const kropp = new FormData();
    kropp.append('secret', env.TURNSTILE_HEMMELIGHET);
    kropp.append('response', svar);
    kropp.append('remoteip', ip);
    const resultat = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: kropp });
    return resultat.ok && (await resultat.json()).success === true;
}

const gyldigDato = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) === s;

// Gjesten kan velge når de var der, en dag eller fra og til, inntil ett år tilbake.
// Uten dato blir hilsenen datert dagen den skrives, i norsk tid.
function lesDatoer(skjema) {
    let fra = rens(skjema.get('fra'));
    let til = rens(skjema.get('til'));
    if (!fra && til) [fra, til] = [til, ''];
    if (!fra) return { fra: osloDato(), til: null };
    if (!gyldigDato(fra) || (til && !gyldigDato(til))) throw new Error('Sjekk datoen.');
    const imorgen = osloDato(new Date(Date.now() + 86400000));
    const ettArSiden = osloDato(new Date(Date.now() - 366 * 86400000));
    if (fra > imorgen || (til && til > imorgen)) throw new Error('Datoen kan ikke være frem i tid.');
    if (fra < ettArSiden) throw new Error('Datoen kan være inntil ett år tilbake.');
    if (til && til < fra) throw new Error('Til-datoen må være samme dag som fra-datoen eller senere.');
    return { fra, til: til && til !== fra ? til : null };
}

// Eieren får høyst en e-post i døgnet om nye hilsener, med en lenke som logger rett inn.
async function varsleEier(env, skilt, navn) {
    const rad = await env.DB.prepare(
        "UPDATE skilt SET varslet = datetime('now') WHERE id = ? AND (varslet IS NULL OR varslet < datetime('now', '-1 day')) RETURNING id"
    ).bind(skilt.id).first();
    if (!rad) return;
    await tilKunde(env, skilt.epost, nyHilsenTilEier(skilt, navn, await lagInnlogging(env, skilt.id, 'varsel', 24 * 7)));
}

async function antall(env, sql, ...verdier) {
    return (await env.DB.prepare(sql).bind(...verdier).first('n')) || 0;
}

export async function onRequestPost({ request, env, params, waitUntil }) {
    const skilt = await finnSkilt(env, params.kode);
    if (!skilt) return feil(404, 'Fant ikke skiltet.');
    if (!skilt.gjestebok) return feil(403, 'Gjesteboka er ikke åpen.');

    if (Number(request.headers.get('Content-Length') || 0) > GRENSER.bildeBytes + 20000) {
        return feil(413, 'Bildet er for stort.');
    }

    let skjema;
    try {
        skjema = await request.formData();
    } catch {
        return feil(400, 'Kunne ikke lese skjemaet.');
    }

    // Skjult felt som bare roboter fyller ut.
    if (skjema.get('nettside')) return json({ ok: true }, 201);

    const navn = rens(skjema.get('navn'));
    const tekst = rens(skjema.get('tekst'));
    const tur = rens(skjema.get('tur'));
    if (!navn || navn.length > GRENSER.navn) return feil(400, 'Skriv et navn på inntil ' + GRENSER.navn + ' tegn.');
    if (!tekst || tekst.length > GRENSER.tekst) return feil(400, 'Skriv en hilsen på inntil ' + GRENSER.tekst + ' tegn.');
    if (tur.length > GRENSER.tur) return feil(400, 'Feltet for tur kan ha inntil ' + GRENSER.tur + ' tegn.');
    let datoer;
    try {
        datoer = lesDatoer(skjema);
    } catch (e) {
        return feil(400, e.message);
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'ukjent';
    if (!(await menneske(env, skjema.get('cf-turnstile-response'), ip))) {
        return feil(403, 'Kontrollen feilet. Last siden på nytt og prøv igjen.');
    }

    // Avsenderen lagres som en hash som skifter hver dag, ikke som IP-adresse.
    const avsender = (await sha256(ip + '|' + new Date().toISOString().slice(0, 10) + '|' + skilt.eier_hash)).slice(0, 24);
    if (await antall(env, "SELECT COUNT(*) AS n FROM hilsen WHERE avsender = ? AND opprettet > datetime('now', '-1 hour')", avsender) >= GRENSER.perAvsenderTime) {
        return feil(429, 'Det ble mange hilsener på kort tid. Prøv igjen om en time.');
    }
    if (await antall(env, "SELECT COUNT(*) AS n FROM hilsen WHERE skilt_id = ? AND opprettet > datetime('now', '-1 day')", skilt.id) >= GRENSER.perSkiltDogn) {
        return feil(429, 'Boka har fått mange hilsener i dag. Prøv igjen i morgen.');
    }
    if (await antall(env, "SELECT COUNT(*) AS n FROM hilsen WHERE skilt_id = ? AND opprettet >= strftime('%Y-01-01', 'now')", skilt.id) >= GRENSER.perSkiltAr) {
        return feil(403, 'Boka er full for i år.');
    }

    let bilde = null;
    const fil = skjema.get('bilde');
    if (fil && typeof fil !== 'string' && fil.size > 0) {
        if (fil.size > GRENSER.bildeBytes) return feil(413, 'Bildet er for stort.');
        const bytes = new Uint8Array(await fil.arrayBuffer());
        if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return feil(400, 'Bildet må være et JPEG-bilde.');
        bilde = tilfeldigHex(16);
        await env.BILDER.put(bilde, bytes, { httpMetadata: { contentType: 'image/jpeg' } });
    }

    try {
        await env.DB.prepare(
            "INSERT INTO hilsen (skilt_id, navn, tekst, tur, bilde, status, avsender, dato_fra, dato_til) VALUES (?, ?, ?, ?, ?, 'synlig', ?, ?, ?)"
        ).bind(skilt.id, navn, tekst, tur || null, bilde, avsender, datoer.fra, datoer.til).run();
    } catch (e) {
        if (bilde) await env.BILDER.delete(bilde);
        throw e;
    }

    if (skilt.epost && skilt.varsle && epostTilAlle(env)) waitUntil(varsleEier(env, skilt, navn));
    return json({ ok: true }, 201);
}
