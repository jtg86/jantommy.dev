import { feil } from '../../../src/felles.js';
import { finnKontor, kontorSattOpp } from '../../../src/kontor.js';

// Alle rutene under /api/kontor/ er bare for deg, innlogget med Cloudflare Access.
export async function onRequest(context) {
    const { request, env } = context;
    let hvem;
    try {
        hvem = await finnKontor(request, env);
    } catch (e) {
        console.error('Kunne ikke sjekke innloggingen til kontoret: ' + e.message);
        return feil(503, 'Kunne ikke sjekke innloggingen. Prøv igjen om litt.');
    }
    if (!hvem) {
        return kontorSattOpp(env) || env.KONTOR_LOKAL === 'ja' ? feil(401, 'Du må logge inn.') : feil(503, 'Kontoret er ikke satt opp ennå.');
    }
    context.data.kontor = hvem;
    return context.next();
}
