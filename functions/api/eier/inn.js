import { feil, json, nyNokkel, sha256 } from '../../../src/felles.js';

// Bytter en engangslenke fra e-post mot en ny eiernøkkel. Eierkortet virker som før.
export async function onRequestPost({ request, env }) {
    let inn;
    try {
        inn = await request.json();
    } catch {
        return feil(400, 'Kunne ikke lese lenken.');
    }
    const token = String((inn && inn.token) || '');
    if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) return feil(400, 'Lenken er ikke gyldig.');
    const rad = await env.DB.prepare(
        "DELETE FROM innlogging WHERE hash = ? AND utloper > datetime('now') RETURNING skilt_id"
    ).bind(await sha256(token)).first();
    if (!rad) return feil(410, 'Lenken er brukt eller utløpt. Be om en ny, eller bruk eierkortet.');

    const nokkel = nyNokkel();
    await env.DB.batch([
        env.DB.prepare('INSERT INTO eiernokkel (hash, skilt_id) VALUES (?, ?)').bind(await sha256(nokkel), rad.skilt_id),
        // De 20 nyeste nøklene fra e-post beholdes.
        env.DB.prepare(
            'DELETE FROM eiernokkel WHERE skilt_id = ?1 AND hash NOT IN (SELECT hash FROM eiernokkel WHERE skilt_id = ?1 ORDER BY opprettet DESC, rowid DESC LIMIT 20)'
        ).bind(rad.skilt_id)
    ]);
    return json({ nokkel });
}
