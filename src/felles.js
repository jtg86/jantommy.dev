export const GRENSER = {
    navn: 60,
    tur: 80,
    tekst: 1500,
    bildeBytes: 1500000,
    perAvsenderTime: 5,
    perSkiltDogn: 60,
    perSkiltAr: 300,
    punkter: 12,
    punktTittel: 60,
    kortTekst: 80
};

export function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff'
        }
    });
}

export function feil(status, melding) {
    return json({ feil: melding }, status);
}

export async function sha256(tekst) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(tekst));
    return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function tilfeldigHex(antallBytes) {
    const bytes = crypto.getRandomValues(new Uint8Array(antallBytes));
    return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Fjerner kontrolltegn, men beholder linjeskift og tabulator.
export function rens(verdi) {
    return String(verdi ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

export function finnSkilt(env, kode) {
    if (!/^[a-z2-9]{8}$/.test(kode || '')) return null;
    return env.DB.prepare('SELECT * FROM skilt WHERE kode = ?').bind(kode).first();
}

export async function finnEier(request, env) {
    const treff = /^Bearer ([A-Za-z0-9_-]{40,64})$/.exec(request.headers.get('Authorization') || '');
    if (!treff) return null;
    return env.DB.prepare('SELECT * FROM skilt WHERE eier_hash = ?').bind(await sha256(treff[1])).first();
}

export function lesInfo(skilt) {
    try {
        const info = JSON.parse(skilt.info);
        return info && typeof info === 'object' ? info : {};
    } catch {
        return {};
    }
}

export function visHilsen(rad, medStatus) {
    const hilsen = {
        id: rad.id,
        navn: rad.navn,
        tekst: rad.tekst,
        tur: rad.tur || '',
        bilde: rad.bilde ? '/api/bilde/' + rad.bilde : null,
        opprettet: rad.opprettet.replace(' ', 'T') + 'Z'
    };
    if (medStatus) hilsen.status = rad.status;
    return hilsen;
}

export function visSkilt(skilt) {
    return {
        kode: skilt.kode,
        type: skilt.type,
        navn: skilt.navn,
        godkjenning: !!skilt.godkjenning,
        gjestebok: !!skilt.gjestebok,
        oppsatt: !!skilt.oppsatt,
        info: lesInfo(skilt)
    };
}
