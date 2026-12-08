import { GRENSER, feil, finnSkilt, json, rens, sha256, tilfeldigHex, visHilsen } from '../../../../src/felles.js';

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

async function antall(env, sql, ...verdier) {
    return (await env.DB.prepare(sql).bind(...verdier).first('n')) || 0;
}

export async function onRequestPost({ request, env, params }) {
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
    if (skjema.get('nettside')) return json({ ok: true, status: 'venter', hilsen: null }, 201);

    const navn = rens(skjema.get('navn'));
    const tekst = rens(skjema.get('tekst'));
    const tur = rens(skjema.get('tur'));
    if (!navn || navn.length > GRENSER.navn) return feil(400, 'Skriv et navn på inntil ' + GRENSER.navn + ' tegn.');
    if (!tekst || tekst.length > GRENSER.tekst) return feil(400, 'Skriv en hilsen på inntil ' + GRENSER.tekst + ' tegn.');
    if (tur.length > GRENSER.tur) return feil(400, 'Feltet for tur kan ha inntil ' + GRENSER.tur + ' tegn.');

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

    const status = skilt.godkjenning ? 'venter' : 'synlig';
    let rad;
    try {
        rad = await env.DB.prepare(
            'INSERT INTO hilsen (skilt_id, navn, tekst, tur, bilde, status, avsender) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *'
        ).bind(skilt.id, navn, tekst, tur || null, bilde, status, avsender).first();
    } catch (e) {
        if (bilde) await env.BILDER.delete(bilde);
        throw e;
    }

    return json({ ok: true, status, hilsen: status === 'synlig' ? visHilsen(rad, false) : null }, 201);
}
