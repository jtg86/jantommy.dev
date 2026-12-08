import { finnEier } from '../../../src/felles.js';

const IKKE_FUNNET = () => new Response('Fant ikke bildet.', { status: 404 });

export async function onRequestGet({ request, env, params }) {
    if (!/^[a-f0-9]{32}$/.test(params.nokkel)) return IKKE_FUNNET();

    const rad = await env.DB.prepare(
        'SELECT h.status, h.skilt_id FROM hilsen h WHERE h.bilde = ?'
    ).bind(params.nokkel).first();
    if (!rad) return IKKE_FUNNET();

    // Bilder som venter eller er skjult vises bare til eieren.
    if (rad.status !== 'synlig') {
        const eier = await finnEier(request, env);
        if (!eier || eier.id !== rad.skilt_id) return IKKE_FUNNET();
    }

    const objekt = await env.BILDER.get(params.nokkel);
    if (!objekt) return IKKE_FUNNET();

    return new Response(objekt.body, {
        headers: {
            'Content-Type': 'image/jpeg',
            'Cache-Control': rad.status === 'synlig' ? 'private, max-age=3600' : 'no-store',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'"
        }
    });
}
