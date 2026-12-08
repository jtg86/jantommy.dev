import { feil, finnSkilt, json, visHilsen, visSkilt } from '../../../../src/felles.js';

const SIDE = 30;

export async function onRequestGet({ request, env, params }) {
    const skilt = await finnSkilt(env, params.kode);
    if (!skilt) return feil(404, 'Fant ikke skiltet.');

    let hilsener = [];
    let flere = false;
    if (skilt.gjestebok) {
        const eldreEnn = Number(new URL(request.url).searchParams.get('for')) || Number.MAX_SAFE_INTEGER;
        const svar = await env.DB.prepare(
            "SELECT * FROM hilsen WHERE skilt_id = ? AND status = 'synlig' AND id < ? ORDER BY id DESC LIMIT ?"
        ).bind(skilt.id, eldreEnn, SIDE + 1).all();
        flere = svar.results.length > SIDE;
        hilsener = svar.results.slice(0, SIDE).map((rad) => visHilsen(rad, false));
    }

    return json({
        skilt: visSkilt(skilt),
        hilsener,
        flere,
        turnstile: env.TURNSTILE_NOKKEL || null
    });
}
