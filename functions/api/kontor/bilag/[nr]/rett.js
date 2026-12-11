import { feil, json } from '../../../../../src/felles.js';
import { rettelse } from '../../../../../src/regnskap.js';

const KOLONNER = ['dato', 'kategori', 'tekst', 'belop', 'betaling', 'motpart', 'referanse', 'fil', 'retter', 'bestilling_id', 'forhand_id'];

// Opphever et bilag med et nytt bilag med motsatt beløp. Det riktige føres etterpå som et nytt bilag.
export async function onRequestPost({ request, env, params }) {
    if (!/^\d{1,9}$/.test(params.nr)) return feil(404, 'Fant ikke bilaget.');
    let inn;
    try {
        inn = await request.json();
    } catch {
        return feil(400, 'Kunne ikke lese rettingen.');
    }
    const grunn = String(inn?.grunn ?? '').trim();
    if (!grunn || grunn.length > 150) return feil(400, 'Skriv kort hvorfor bilaget rettes.');
    const b = await env.DB.prepare('SELECT * FROM bilag WHERE nr = ?').bind(Number(params.nr)).first();
    if (!b) return feil(404, 'Fant ikke bilaget.');
    if (b.retter) return feil(409, 'Bilag ' + b.nr + ' er selv en retting. Før det riktige som et nytt bilag.');
    const ny = rettelse(b, grunn);
    try {
        const rad = await env.DB.prepare('INSERT INTO bilag (' + KOLONNER.join(', ') + ') VALUES (' + KOLONNER.map(() => '?').join(', ') + ') RETURNING nr')
            .bind(...KOLONNER.map((k) => ny[k] ?? null)).first();
        return json({ nr: rad.nr }, 201);
    } catch (e) {
        if (/UNIQUE/i.test(e.message)) return feil(409, 'Bilag ' + b.nr + ' er alt rettet.');
        throw e;
    }
}
