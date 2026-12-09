import { GRENSER, feil, finnEier, json, rens } from '../../../../src/felles.js';

const DESIGN = ['klassisk', 'fotoalbum', 'gjestebok'];
const MAKS_ID = 1000;

function lesAr(tekst) {
    if (!/^\d{4}$/.test(tekst || '')) return null;
    const ar = Number(tekst);
    return ar >= 2024 && ar <= new Date().getUTCFullYear() + 1 ? ar : null;
}

function lesValg(tekst) {
    try {
        const valg = JSON.parse(tekst);
        return valg && typeof valg === 'object' ? valg : {};
    } catch {
        return {};
    }
}

const idListe = (liste) => [...new Set((Array.isArray(liste) ? liste : [])
    .filter((id) => Number.isInteger(id) && id > 0))].slice(0, MAKS_ID);

function renValg(inn) {
    const forord = rens(inn.forord);
    if (forord.length > GRENSER.tekst) throw new Error('Forordet kan ha inntil ' + GRENSER.tekst + ' tegn.');
    return {
        design: DESIGN.includes(inn.design) ? inn.design : 'klassisk',
        forord,
        forsidebilde: Number.isInteger(inn.forsidebilde) && inn.forsidebilde > 0 ? inn.forsidebilde : null,
        utelatt: idListe(inn.utelatt),
        utenBilde: idListe(inn.utenBilde)
    };
}

// Bredde og høyde står i SOF-markøren i JPEG-hodet, så det holder å lese starten av filen.
function jpegMal(b) {
    if (b[0] !== 0xff || b[1] !== 0xd8) return null;
    let i = 2;
    while (i + 9 < b.length) {
        if (b[i] !== 0xff) return null;
        const m = b[i + 1];
        if (m === 0xff) {
            i++;
        } else if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
            return [(b[i + 7] << 8) | b[i + 8], (b[i + 5] << 8) | b[i + 6]];
        } else if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) {
            i += 2;
        } else {
            i += 2 + ((b[i + 2] << 8) | b[i + 3]);
        }
    }
    return null;
}

async function bildemal(env, nokkel) {
    const start = await env.BILDER.get(nokkel, { range: { offset: 0, length: 65536 } });
    if (!start) return null;
    const mal = jpegMal(new Uint8Array(await start.arrayBuffer()));
    if (mal) return mal;
    const hele = await env.BILDER.get(nokkel);
    return hele ? jpegMal(new Uint8Array(await hele.arrayBuffer())) : null;
}

async function forbered(request, env, params) {
    const skilt = await finnEier(request, env);
    if (!skilt) return { svar: feil(401, 'Ugyldig eiernøkkel.') };
    if (skilt.type === 'utleie') return { svar: feil(400, 'Bare hytte- og båtskilt har årbok.') };
    const ar = lesAr(params.ar);
    if (!ar) return { svar: feil(400, 'Ugyldig år.') };
    return { skilt, ar };
}

// Valgene for boka, og målene på bildene, som forhåndsvisningen trenger før bildene er hentet.
export async function onRequestGet({ request, env, params }) {
    const { svar, skilt, ar } = await forbered(request, env, params);
    if (svar) return svar;

    const rad = await env.DB.prepare('SELECT valg FROM arbok WHERE skilt_id = ? AND ar = ?').bind(skilt.id, ar).first();
    const medBilde = await env.DB.prepare(
        "SELECT id, bilde FROM hilsen WHERE skilt_id = ? AND bilde IS NOT NULL AND strftime('%Y', opprettet, '+1 hour') = ?"
    ).bind(skilt.id, String(ar)).all();
    const bilder = {};
    await Promise.all(medBilde.results.map(async (h) => {
        const mal = await bildemal(env, h.bilde);
        if (mal) bilder[h.id] = mal;
    }));

    return json({ ar, valg: rad ? lesValg(rad.valg) : null, bilder });
}

export async function onRequestPut({ request, env, params }) {
    const { svar, skilt, ar } = await forbered(request, env, params);
    if (svar) return svar;
    if (Number(request.headers.get('Content-Length') || 0) > 50000) return feil(413, 'For mange valg.');

    let inn;
    try {
        inn = await request.json();
    } catch {
        return feil(400, 'Kunne ikke lese valgene.');
    }
    if (!inn || typeof inn !== 'object') return feil(400, 'Kunne ikke lese valgene.');

    let valg;
    try {
        valg = renValg(inn);
    } catch (e) {
        return feil(400, e.message);
    }
    await env.DB.prepare(
        "INSERT INTO arbok (skilt_id, ar, valg) VALUES (?, ?, ?) ON CONFLICT (skilt_id, ar) DO UPDATE SET valg = excluded.valg, endret = datetime('now')"
    ).bind(skilt.id, ar, JSON.stringify(valg)).run();
    return json({ ar, valg });
}
