import { feil, finnEier, json, varsleOmBestilling, visBestilling } from '../../../../../src/felles.js';
import { bestillingTilKunde, bestillingTilMeg, tilKunde, tilMeg } from '../../../../../src/epost.js';

// Testbetaling: bestillingen blir betalt uten at penger trekkes. Bare for skilt med testbestilling,
// og byttes ut med den ekte betalingen når den er på plass.
export async function onRequestPost({ request, env, params, waitUntil }) {
    const skilt = await finnEier(request, env);
    if (!skilt) return feil(401, 'Ugyldig eiernøkkel.');
    if (!skilt.testbestilling) return feil(403, 'Testbetaling er ikke slått på for dette skiltet.');
    if (!/^\d{1,12}$/.test(params.nr)) return feil(404, 'Fant ikke bestillingen.');
    const rad = await env.DB.prepare(
        "UPDATE bestilling SET status = 'betalt', betaling = 'test', betalt = datetime('now'), endret = datetime('now') WHERE id = ? AND skilt_id = ? AND status = 'venter_betaling' RETURNING *"
    ).bind(Number(params.nr), skilt.id).first();
    if (!rad) return feil(409, 'Bestillingen er allerede betalt eller avbrutt.');
    const bestilling = visBestilling(rad);
    const epost = { ...bestilling, skiltnavn: rad.navn, kode: skilt.kode };
    waitUntil(Promise.all([
        varsleOmBestilling(env, rad),
        tilMeg(env, bestillingTilMeg(epost)),
        tilKunde(env, bestilling.adresse.epost, bestillingTilKunde(epost))
    ]));
    return json({ bestilling });
}
