import { EPOST, feil, json, lagInnlogging, rens } from '../../../src/felles.js';
import { epostTilAlle, innloggingTilEier, tilKunde } from '../../../src/epost.js';

// Eieren har mistet eierkortet og ber om en innloggingslenke på e-post. Svaret er det samme
// enten e-posten finnes eller ikke, så ingen kan finne ut hvem som eier et skilt.
export async function onRequestPost({ request, env, waitUntil }) {
    if (!epostTilAlle(env)) return feil(503, 'Innlogging med e-post er ikke åpnet ennå. Skriv til post@takkforturen.no, så får du hjelp.');
    let inn;
    try {
        inn = await request.json();
    } catch {
        return feil(400, 'Kunne ikke lese skjemaet.');
    }
    const epost = rens(inn && inn.epost).toLowerCase();
    if (epost.length > 120 || !EPOST.test(epost)) return feil(400, 'Skriv inn en gyldig e-postadresse.');

    await env.DB.prepare("DELETE FROM innlogging WHERE utloper < datetime('now')").run();
    // Høyst tre lenker i timen per skilt, så ingen kan fylle innboksen til en eier.
    const skiltene = (await env.DB.prepare(
        "SELECT s.id, s.navn FROM skilt s WHERE s.epost = ? AND (SELECT COUNT(*) FROM innlogging i WHERE i.skilt_id = s.id AND i.type = 'glemt' AND i.opprettet > datetime('now', '-1 hour')) < 3 LIMIT 5"
    ).bind(epost).all()).results;
    if (skiltene.length) {
        const lenker = [];
        for (const s of skiltene) lenker.push({ navn: s.navn, lenke: await lagInnlogging(env, s.id, 'glemt', 1) });
        waitUntil(tilKunde(env, epost, innloggingTilEier(lenker)));
    }
    return json({ ok: true });
}
