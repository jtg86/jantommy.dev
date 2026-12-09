import { GRENSER, feil, finnEier, json, lesInfo, rens, visHilsen, visSkilt } from '../../../src/felles.js';

export async function onRequestGet({ request, env }) {
    const skilt = await finnEier(request, env);
    if (!skilt) return feil(401, 'Ugyldig eiernøkkel.');

    const hilsener = await env.DB.prepare(
        'SELECT * FROM hilsen WHERE skilt_id = ? ORDER BY id DESC LIMIT 1000'
    ).bind(skilt.id).all();
    const iAr = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM hilsen WHERE skilt_id = ? AND opprettet >= strftime('%Y-01-01', 'now')"
    ).bind(skilt.id).first('n');

    return json({
        skilt: visSkilt(skilt),
        hilsener: hilsener.results.map((rad) => visHilsen(rad, true)),
        iAr: iAr || 0,
        grense: GRENSER.perSkiltAr
    });
}

function kort(verdi, maks) {
    const tekst = rens(verdi);
    if (tekst.length > maks) throw new Error('For lang tekst.');
    return tekst;
}

function renInfo(inn, type) {
    const info = { velkomst: kort(inn.velkomst, GRENSER.tekst) };
    if (type !== 'utleie') return info;

    info.innsjekk = kort(inn.innsjekk, GRENSER.kortTekst);
    info.utsjekk = kort(inn.utsjekk, GRENSER.kortTekst);
    info.wifiNavn = kort(inn.wifiNavn, GRENSER.kortTekst);
    info.wifiPassord = kort(inn.wifiPassord, GRENSER.kortTekst);
    const punkter = Array.isArray(inn.punkter) ? inn.punkter : [];
    if (punkter.length > GRENSER.punkter) throw new Error('For mange punkter.');
    info.punkter = punkter
        .map((p) => ({ tittel: kort(p && p.tittel, GRENSER.punktTittel), tekst: kort(p && p.tekst, GRENSER.tekst) }))
        .filter((p) => p.tittel && p.tekst);
    return info;
}

export async function onRequestPatch({ request, env }) {
    const skilt = await finnEier(request, env);
    if (!skilt) return feil(401, 'Ugyldig eiernøkkel.');

    let inn;
    try {
        inn = await request.json();
    } catch {
        return feil(400, 'Kunne ikke lese endringen.');
    }
    if (!inn || typeof inn !== 'object') return feil(400, 'Kunne ikke lese endringen.');

    const navn = 'navn' in inn ? rens(inn.navn) : skilt.navn;
    if (navn.length > GRENSER.navn) return feil(400, 'Navnet kan ha inntil ' + GRENSER.navn + ' tegn.');
    const godkjenning = 'godkjenning' in inn ? (inn.godkjenning ? 1 : 0) : skilt.godkjenning;
    const gjestebok = 'gjestebok' in inn ? (inn.gjestebok ? 1 : 0) : skilt.gjestebok;
    const oppsatt = inn.oppsatt === true ? 1 : skilt.oppsatt;

    let info = lesInfo(skilt);
    if (inn.info && typeof inn.info === 'object') {
        try {
            info = renInfo(inn.info, skilt.type);
        } catch {
            return feil(400, 'En av tekstene er for lang, eller det er for mange punkter.');
        }
    }

    const rad = await env.DB.prepare(
        'UPDATE skilt SET navn = ?, godkjenning = ?, gjestebok = ?, oppsatt = ?, info = ? WHERE id = ? RETURNING *'
    ).bind(navn, godkjenning, gjestebok, oppsatt, JSON.stringify(info), skilt.id).first();

    return json({ skilt: visSkilt(rad) });
}
