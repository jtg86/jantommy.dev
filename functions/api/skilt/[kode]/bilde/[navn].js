import { finnSkilt, lesInfo } from '../../../../../src/felles.js';
import { BILDENAVN } from '../../../../../src/info.js';

const IKKE_FUNNET = () => new Response('Fant ikke bildet.', { status: 404 });

// Bare bildene eieren har lagt i gjestemappa, og bare mens de står der.
// Hilsenene og bildene deres er eierens og hentes aldri her.
export async function onRequestGet({ env, params }) {
    if (!BILDENAVN.test(params.navn)) return IKKE_FUNNET();
    const skilt = await finnSkilt(env, params.kode);
    if (!skilt || skilt.type !== 'utleie') return IKKE_FUNNET();
    const iBruk = (lesInfo(skilt).deler || []).some((del) => (del.bilder || []).includes(params.navn));
    if (!iBruk) return IKKE_FUNNET();

    const objekt = await env.BILDER.get('info/' + skilt.id + '/' + params.navn);
    if (!objekt) return IKKE_FUNNET();

    return new Response(objekt.body, {
        headers: {
            'Content-Type': 'image/jpeg',
            'Cache-Control': 'public, max-age=86400',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'"
        }
    });
}
