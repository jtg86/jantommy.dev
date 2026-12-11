import { EPOST, SKILTFARGER, feil, json, rens, sha256 } from '../../src/felles.js';
import { forhandTilMeg, tilMeg } from '../../src/epost.js';

const PER_TIME = 5;
const PER_DOGN = 200;

async function antall(env, sql, ...verdier) {
    return (await env.DB.prepare(sql).bind(...verdier).first('n')) || 0;
}

// Forhåndsbestilling av skiltet fra forsiden. Den lagres, og du får en e-post om den.
export async function onRequestPost({ request, env, waitUntil }) {
    if (Number(request.headers.get('Content-Length') || 0) > 5000) return feil(413, 'Skjemaet er for stort.');
    let inn;
    try {
        inn = await request.json();
    } catch {
        return feil(400, 'Kunne ikke lese skjemaet.');
    }
    if (!inn || typeof inn !== 'object') return feil(400, 'Kunne ikke lese skjemaet.');
    // Feltet er skjult for folk. Er det fylt ut, er det en robot, og den får svar som om alt gikk bra.
    if (rens(inn.nettside)) return json({ ok: true }, 201);

    const bruk = ['hytte', 'bat', 'utleie'].includes(inn.bruk) ? inn.bruk : null;
    const stil = ['norsk', 'moderne'].includes(inn.stil) ? inn.stil : null;
    const skiltnavn = rens(inn.skiltnavn).replace(/\s+/g, ' ');
    const navn = rens(inn.navn).replace(/\s+/g, ' ');
    const epost = rens(inn.epost).toLowerCase();
    if (!bruk || !stil) return feil(400, 'Velg hvor skiltet skal henge og stil.');
    // Uten farger brukes stilens egne.
    const lys = rens(inn.lys), mork = rens(inn.mork);
    if ((lys && !Object.hasOwn(SKILTFARGER.lys, lys)) || (mork && !Object.hasOwn(SKILTFARGER.mork, mork))) return feil(400, 'Velg farger fra lista.');
    // Utleieskiltene har fot eller oppheng med fra før.
    const fot = inn.fot === true && bruk !== 'utleie' ? 1 : 0;
    if (skiltnavn.length > 22) return feil(400, 'Navnet på skiltet kan ha inntil 22 tegn.');
    if (navn.length > 60) return feil(400, 'Navnet ditt kan ha inntil 60 tegn.');
    if (epost.length > 120 || !EPOST.test(epost)) return feil(400, 'Skriv inn en gyldig e-postadresse.');

    const ip = request.headers.get('CF-Connecting-IP') || '';
    const avsender = (await sha256(ip + '|' + new Date().toISOString().slice(0, 10) + '|forhand')).slice(0, 24);
    if (await antall(env, "SELECT COUNT(*) AS n FROM forhandsbestilling WHERE avsender = ? AND opprettet > datetime('now', '-1 hour')", avsender) >= PER_TIME
        || await antall(env, "SELECT COUNT(*) AS n FROM forhandsbestilling WHERE opprettet > datetime('now', '-1 day')") >= PER_DOGN) {
        return feil(429, 'Det har kommet mange bestillinger på kort tid. Prøv igjen litt senere.');
    }

    const rad = await env.DB.prepare(
        'INSERT INTO forhandsbestilling (bruk, stil, skiltnavn, navn, epost, gave, arbok, lys, mork, fot, avsender) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *'
    ).bind(bruk, stil, skiltnavn, navn, epost, inn.gave ? 1 : 0, inn.arbok ? 1 : 0, lys, mork, fot, avsender).first();
    waitUntil(tilMeg(env, forhandTilMeg(rad)));
    return json({ ok: true }, 201);
}
