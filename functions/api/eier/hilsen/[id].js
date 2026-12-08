import { feil, finnEier, json, visHilsen } from '../../../../src/felles.js';

async function finn(request, env, params) {
    const skilt = await finnEier(request, env);
    if (!skilt) return { svar: feil(401, 'Ugyldig eiernøkkel.') };
    const rad = /^\d{1,12}$/.test(params.id)
        ? await env.DB.prepare('SELECT * FROM hilsen WHERE id = ? AND skilt_id = ?').bind(Number(params.id), skilt.id).first()
        : null;
    return rad ? { rad } : { svar: feil(404, 'Fant ikke hilsenen.') };
}

export async function onRequestPatch({ request, env, params }) {
    const { rad, svar } = await finn(request, env, params);
    if (svar) return svar;

    let inn;
    try {
        inn = await request.json();
    } catch {
        return feil(400, 'Kunne ikke lese endringen.');
    }
    if (!inn || (inn.status !== 'synlig' && inn.status !== 'skjult')) return feil(400, 'Ugyldig status.');

    const ny = await env.DB.prepare('UPDATE hilsen SET status = ? WHERE id = ? RETURNING *').bind(inn.status, rad.id).first();
    return json({ hilsen: visHilsen(ny, true) });
}

export async function onRequestDelete({ request, env, params }) {
    const { rad, svar } = await finn(request, env, params);
    if (svar) return svar;

    await env.DB.prepare('DELETE FROM hilsen WHERE id = ?').bind(rad.id).run();
    if (rad.bilde) await env.BILDER.delete(rad.bilde);
    return json({ ok: true });
}
