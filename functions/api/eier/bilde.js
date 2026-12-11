import { GRENSER, feil, finnEier, json, tilfeldigHex } from '../../../src/felles.js';
import { INFO_GRENSER } from '../../../src/info.js';

// Bilder til gjestemappa. De vises til alle som skanner skiltet, og ligger for seg under info/ i R2,
// adskilt fra gjestenes bilder. Bildet blir med i gjestemappa når eieren lagrer.
export async function onRequestPost({ request, env }) {
    const skilt = await finnEier(request, env);
    if (!skilt) return feil(401, 'Ugyldig eiernøkkel.');
    if (skilt.type !== 'utleie') return feil(403, 'Bare gjestemapper kan ha bilder.');
    if (Number(request.headers.get('Content-Length') || 0) > GRENSER.bildeBytes) return feil(413, 'Bildet er for stort.');

    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length > GRENSER.bildeBytes) return feil(413, 'Bildet er for stort.');
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return feil(400, 'Bildet må være et JPEG-bilde.');

    const prefiks = 'info/' + skilt.id + '/';
    const liste = await env.BILDER.list({ prefix: prefiks, limit: INFO_GRENSER.bilderPerSkilt });
    if (liste.objects.length >= INFO_GRENSER.bilderPerSkilt) return feil(400, 'Det er for mange bilder. Lagre gjestemappa og prøv igjen.');

    const navn = tilfeldigHex(12) + '.jpg';
    await env.BILDER.put(prefiks + navn, bytes, { httpMetadata: { contentType: 'image/jpeg' } });
    return json({ navn }, 201);
}
