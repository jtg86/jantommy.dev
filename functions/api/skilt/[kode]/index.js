import { feil, finnSkilt, json, visSkilt } from '../../../../src/felles.js';

// Gjester får aldri se hilsenene. De leses bare på eiersiden.
export async function onRequestGet({ env, params }) {
    const skilt = await finnSkilt(env, params.kode);
    if (!skilt) return feil(404, 'Fant ikke skiltet.');

    return json({
        skilt: visSkilt(skilt),
        turnstile: env.TURNSTILE_NOKKEL || null
    });
}
