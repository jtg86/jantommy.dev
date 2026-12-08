// Alle skilt deler samme side. Koden i adressen leses av gjest.js.
export function onRequestGet({ request, env }) {
    const adresse = new URL(request.url);
    adresse.pathname = '/gjest';
    return env.ASSETS.fetch(new Request(adresse, request));
}
