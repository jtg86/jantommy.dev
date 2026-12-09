// Alle skilt deler samme side. Koden i adressen leses av gjest.js.
export async function onRequestGet({ request, env }) {
    const adresse = new URL(request.url);
    adresse.pathname = '/gjest';
    const side = await env.ASSETS.fetch(new Request(adresse, request));
    const svar = new Response(side.body, side);
    svar.headers.set('X-Robots-Tag', 'noindex');
    return svar;
}
