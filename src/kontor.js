// Kontoret (/kontor) er bare for deg. Cloudflare Access logger deg inn, og hvert kall til /api/kontor/ sjekker
// tokenen fra Access her, siden siden også kan nås på pages.dev uten Access foran.
// ACCESS_TEAM er navnet foran .cloudflareaccess.com, ACCESS_AUD er Application Audience-taggen til appen i Access,
// og KONTOR_EPOST er e-postene som slipper inn (komma mellom). Mangler en av dem, slipper ingen inn.
// Lokalt (npm run dev:kontor) slipper KONTOR_LOKAL = "ja" deg inn uten Access, men bare på localhost.

let nokler = { team: null, utloper: 0, liste: [] };

async function hentNokler(team) {
    if (nokler.team === team && Date.now() < nokler.utloper) return nokler.liste;
    const svar = await fetch('https://' + team + '.cloudflareaccess.com/cdn-cgi/access/certs');
    if (!svar.ok) throw new Error('Fikk ikke nøklene fra Access (status ' + svar.status + ').');
    const { keys } = await svar.json();
    nokler = { team, utloper: Date.now() + 60 * 60 * 1000, liste: Array.isArray(keys) ? keys : [] };
    return nokler.liste;
}

function base64url(tekst) {
    const b64 = tekst.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (tekst.length % 4)) % 4);
    return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

const delJson = (del) => JSON.parse(new TextDecoder().decode(base64url(del)));

// E-posten i en gyldig token fra Access, ellers null. hent() gir nøklene (JWK) til Access-teamet.
export async function sjekkAccessToken(token, { team, aud, hent, na = Date.now() }) {
    const deler = String(token || '').split('.');
    if (deler.length !== 3) return null;
    let hode, innhold;
    try {
        hode = delJson(deler[0]);
        innhold = delJson(deler[1]);
    } catch {
        return null;
    }
    if (hode.alg !== 'RS256' || !hode.kid) return null;
    const jwk = (await hent()).find((k) => k.kid === hode.kid && k.kty === 'RSA');
    if (!jwk) return null;
    const nokkel = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    let signatur;
    try {
        signatur = base64url(deler[2]);
    } catch {
        return null;
    }
    if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', nokkel, signatur, new TextEncoder().encode(deler[0] + '.' + deler[1]))) return null;

    const sek = na / 1000;
    const auds = Array.isArray(innhold.aud) ? innhold.aud : [innhold.aud];
    if (!auds.includes(aud)) return null;
    if (innhold.iss !== 'https://' + team + '.cloudflareaccess.com') return null;
    if (typeof innhold.exp !== 'number' || innhold.exp + 60 < sek) return null;
    if (typeof innhold.nbf === 'number' && innhold.nbf - 60 > sek) return null;
    return typeof innhold.email === 'string' ? innhold.email.toLowerCase() : null;
}

function informasjonskapsel(request, navn) {
    for (const del of (request.headers.get('Cookie') || '').split(';')) {
        const [n, ...v] = del.trim().split('=');
        if (n === navn) return v.join('=');
    }
    return null;
}

export const kontorSattOpp = (env) => !!(env.ACCESS_TEAM && /^[a-z0-9-]+$/.test(env.ACCESS_TEAM) && env.ACCESS_AUD && env.KONTOR_EPOST);

// E-posten til den som er logget inn på kontoret, «lokal» når du tester på din egen maskin, ellers null.
export async function finnKontor(request, env) {
    const url = new URL(request.url);
    if (env.KONTOR_LOKAL === 'ja' && ['localhost', '127.0.0.1'].includes(url.hostname)) return 'lokal';
    if (!kontorSattOpp(env)) return null;
    const token = request.headers.get('Cf-Access-Jwt-Assertion') || informasjonskapsel(request, 'CF_Authorization');
    if (!token) return null;
    const epost = await sjekkAccessToken(token, { team: env.ACCESS_TEAM, aud: env.ACCESS_AUD, hent: () => hentNokler(env.ACCESS_TEAM) });
    const lov = env.KONTOR_EPOST.toLowerCase().split(',').map((e) => e.trim()).filter(Boolean);
    return epost && lov.includes(epost) ? epost : null;
}
