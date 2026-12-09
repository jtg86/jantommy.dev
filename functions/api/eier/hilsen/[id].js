import { feil, finnEier, json } from '../../../../src/felles.js';

export async function onRequestDelete({ request, env, params }) {
    const skilt = await finnEier(request, env);
    if (!skilt) return feil(401, 'Ugyldig eiernøkkel.');
    const rad = /^\d{1,12}$/.test(params.id)
        ? await env.DB.prepare('SELECT * FROM hilsen WHERE id = ? AND skilt_id = ?').bind(Number(params.id), skilt.id).first()
        : null;
    if (!rad) return feil(404, 'Fant ikke hilsenen.');

    await env.DB.prepare('DELETE FROM hilsen WHERE id = ?').bind(rad.id).run();
    if (rad.bilde) await env.BILDER.delete(rad.bilde);
    return json({ ok: true });
}
