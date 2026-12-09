import { feil, finnEier, json, visBestilling } from '../../../../src/felles.js';

// Eieren kan avbryte en bestilling som ikke er betalt.
export async function onRequestDelete({ request, env, params }) {
    const skilt = await finnEier(request, env);
    if (!skilt) return feil(401, 'Ugyldig eiernøkkel.');
    if (!/^\d{1,12}$/.test(params.nr)) return feil(404, 'Fant ikke bestillingen.');
    const rad = await env.DB.prepare(
        "UPDATE bestilling SET status = 'kansellert', endret = datetime('now') WHERE id = ? AND skilt_id = ? AND status = 'venter_betaling' RETURNING *"
    ).bind(Number(params.nr), skilt.id).first();
    if (!rad) return feil(409, 'Bare bestillinger som ikke er betalt, kan avbrytes her.');
    return json({ bestilling: visBestilling(rad) });
}
