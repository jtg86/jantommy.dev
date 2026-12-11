export const GRENSER = {
    navn: 60,
    tur: 80,
    tekst: 1500,
    bildeBytes: 1500000,
    perAvsenderTime: 5,
    perSkiltDogn: 60,
    perSkiltAr: 300,
    punktTittel: 60,
    kortTekst: 80
};

// Årboka: 749 kr for inntil 40 sider, 99 kr per 10 sider til. Frakt er med i prisen inntil videre.
export const PRIS_ARBOK = { grunn: 749, sider: 40, tillegg: 99, frakt: 0, maksAntall: 5 };

// Fargene kunden kan velge på skiltet: en lys og en mørk. Nøklene må være de samme som i FARGER i public/script.js.
export const SKILTFARGER = {
    lys: { krem: 'kremhvit', hvit: 'hvit', sand: 'sand', gra: 'lys grå' },
    mork: { svart: 'kullsvart', rod: 'låverød', bla: 'marineblå', gronn: 'skogsgrønn', brun: 'brun' }
};
export const PRIS_FOT = 79;

export function arbokPris(sider, antall) {
    const perBok = PRIS_ARBOK.grunn + Math.max(0, Math.ceil((sider - PRIS_ARBOK.sider) / 10)) * PRIS_ARBOK.tillegg;
    return perBok * antall + PRIS_ARBOK.frakt;
}

// Året en hilsen hører til i årboka, som SQL. dato_fra er i norsk tid.
export const HILSEN_AR = 'substr(dato_fra, 1, 4)';

export function osloDato(tid = new Date()) {
    return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Europe/Oslo' }).format(tid);
}

export function lesAr(tekst) {
    if (!/^\d{4}$/.test(String(tekst ?? ''))) return null;
    const ar = Number(tekst);
    return ar >= 2024 && ar <= new Date().getUTCFullYear() + 1 ? ar : null;
}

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

// Nøkkelen på eierkortet, eller en nøkkel eieren har fått ved å logge inn med en lenke på e-post.
export async function finnEier(request, env) {
    const treff = /^Bearer ([A-Za-z0-9_-]{40,64})$/.exec(request.headers.get('Authorization') || '');
    if (!treff) return null;
    return env.DB.prepare('SELECT * FROM skilt WHERE eier_hash = ?1 OR id = (SELECT skilt_id FROM eiernokkel WHERE hash = ?1)')
        .bind(await sha256(treff[1])).first();
}

export const EPOST = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function nyNokkel() {
    return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
        .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Engangslenke som logger eieren inn på eiersiden. Bare hashen lagres.
export async function lagInnlogging(env, skiltId, type, timer) {
    const token = nyNokkel();
    await env.DB.prepare("DELETE FROM innlogging WHERE utloper < datetime('now')").run();
    await env.DB.prepare(
        "INSERT INTO innlogging (hash, skilt_id, type, utloper) VALUES (?, ?, ?, datetime('now', ?))"
    ).bind(await sha256(token), skiltId, type, '+' + timer + ' hours').run();
    return 'https://takkforturen.no/eier#inn=' + token;
}

export function lesObjekt(tekst) {
    try {
        const verdi = JSON.parse(tekst);
        return verdi && typeof verdi === 'object' ? verdi : {};
    } catch {
        return {};
    }
}

// Gjestemapper lagret før delene kom hadde innsjekk, utsjekk og wifi som egne felt, og punkter med tittel og tekst.
function fraGammelGjestemappe(info) {
    const klokke = (tekst) => {
        const treff = /(\d{1,2})(?:[:.](\d{2}))?/.exec(tekst || '');
        return treff && Number(treff[1]) < 24 && Number(treff[2] || 0) < 60 ? treff[1].padStart(2, '0') + ':' + (treff[2] || '00') : '';
    };
    const deler = [];
    if (info.innsjekk || info.utsjekk) {
        const utenKlokke = [['Innsjekk', info.innsjekk], ['Utsjekk', info.utsjekk]].filter(([, tekst]) => tekst && !klokke(tekst));
        deler.push({
            type: 'ankomst',
            innsjekk: klokke(info.innsjekk),
            utsjekk: klokke(info.utsjekk),
            tekst: utenKlokke.map(([navn, tekst]) => navn + ': ' + tekst).join('\n'),
            bilder: [],
            lenker: []
        });
    }
    if (info.wifiNavn || info.wifiPassord) {
        deler.push({ type: 'wifi', navn: info.wifiNavn || '', passord: info.wifiPassord || '', tekst: '', bilder: [], lenker: [] });
    }
    for (const punkt of Array.isArray(info.punkter) ? info.punkter : []) {
        deler.push({ type: 'eget', tittel: punkt.tittel, tekst: punkt.tekst, bilder: [], lenker: [] });
    }
    return { velkomst: info.velkomst || '', deler };
}

// Det eieren har lagt inn. For utleie er det en gjestemappe av deler, se src/info.js.
export function lesInfo(skilt) {
    const info = lesObjekt(skilt.info);
    return skilt.type === 'utleie' && !Array.isArray(info.deler) ? fraGammelGjestemappe(info) : info;
}

export function visHilsen(rad) {
    return {
        id: rad.id,
        navn: rad.navn,
        tekst: rad.tekst,
        tur: rad.tur || '',
        datoFra: rad.dato_fra || rad.opprettet.slice(0, 10),
        datoTil: rad.dato_til || null,
        bilde: rad.bilde ? '/api/bilde/' + rad.bilde : null,
        opprettet: rad.opprettet.replace(' ', 'T') + 'Z'
    };
}

export function visSkilt(skilt) {
    return {
        kode: skilt.kode,
        type: skilt.type,
        navn: skilt.navn,
        gjestebok: !!skilt.gjestebok,
        oppsatt: !!skilt.oppsatt,
        info: lesInfo(skilt)
    };
}

// Det eieren ser om sitt eget skilt. visSkilt går også til gjestene, så e-posten må ikke stå der.
export function visEier(skilt) {
    return { ...visSkilt(skilt), epost: skilt.epost || '', varsle: !!skilt.varsle, tipsArbok: !!skilt.tips_arbok };
}

export function visBestilling(rad) {
    const iso = (tid) => (tid ? tid.replace(' ', 'T') + 'Z' : null);
    return {
        nr: rad.id,
        ar: rad.ar,
        status: rad.status,
        betaling: rad.betaling,
        sider: rad.sider,
        antall: rad.antall,
        belop: rad.belop,
        adresse: lesObjekt(rad.adresse),
        opprettet: iso(rad.opprettet),
        betalt: iso(rad.betalt)
    };
}

// Valgfritt varsel til deg når en bestilling er betalt, for eksempel til et emne i ntfy.
// Varselet har ingen personopplysninger. Detaljene står i npm run bestilling.
export async function varsleOmBestilling(env, rad) {
    if (!env.VARSEL_URL) return;
    const tekst = 'Bestilling ' + rad.id + ': årboka ' + rad.ar + ', ' + rad.sider + ' sider, ' + rad.antall + ' stk, '
        + rad.belop + ' kr' + (rad.betaling === 'test' ? ' (testbetaling)' : '') + '.';
    try {
        const svar = await fetch(env.VARSEL_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain; charset=utf-8', Title: 'Ny bestilling' },
            body: tekst
        });
        if (!svar.ok) console.error('Varselet om bestilling ' + rad.id + ' feilet med status ' + svar.status + '.');
    } catch (e) {
        console.error('Varselet om bestilling ' + rad.id + ' feilet: ' + e.message);
    }
}
