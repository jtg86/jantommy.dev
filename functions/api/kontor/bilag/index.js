import { feil, json, osloDato } from '../../../../src/felles.js';
import {
    BETALING, KATEGORIER, MAKS_FIL, MVA_GRENSE, MVA_VARSEL, SKATTESATS, aretFor, bilagNokkel, erInntekt, filtype, lesBelop,
    mvaStatus, oppsummer, sjekkBilag, skattAnslag
} from '../../../../src/regnskap.js';

const KOLONNER = ['dato', 'kategori', 'tekst', 'belop', 'betaling', 'motpart', 'referanse', 'fil', 'bestilling_id', 'forhand_id'];
const AKTIVT_SALG = "kategori = 'salg' AND retter IS NULL AND nr NOT IN (SELECT retter FROM bilag WHERE retter IS NOT NULL)";

async function salgSiste12(env, idag) {
    return env.DB.prepare("SELECT COALESCE(SUM(belop), 0) AS sum FROM bilag WHERE kategori = 'salg' AND dato > ? AND dato <= ?")
        .bind(aretFor(idag), idag).first('sum');
}

// Regnskapet for et år: summene, mva-grensen og bilagene, nyeste først.
export async function onRequestGet({ request, env }) {
    const idag = osloDato();
    const ar = new URL(request.url).searchParams.get('ar') || idag.slice(0, 4);
    if (!/^\d{4}$/.test(ar)) return feil(400, 'Ugyldig år.');
    const { results } = await env.DB.prepare('SELECT * FROM bilag WHERE dato LIKE ? ORDER BY nr DESC').bind(ar + '-%').all();
    const salg12 = await salgSiste12(env, idag);
    const sum = oppsummer(results);
    const rettet = new Set(results.filter((b) => b.retter).map((b) => b.retter));
    return json({
        ar: Number(ar),
        idag,
        sum,
        skatt: skattAnslag(sum.overskudd),
        skattesats: SKATTESATS,
        mva: { salg12, grense: MVA_GRENSE, varsel: MVA_VARSEL, ...mvaStatus(salg12) },
        kategorier: KATEGORIER,
        betaling: BETALING,
        bilag: results.map((b) => ({
            nr: b.nr, dato: b.dato, kategori: b.kategori, tekst: b.tekst, belop: b.belop, inntekt: erInntekt(b.kategori),
            betaling: b.betaling, motpart: b.motpart, referanse: b.referanse, fil: b.fil ? b.fil.slice(b.fil.lastIndexOf('.')) : null,
            retter: b.retter, rettet: rettet.has(b.nr), forhand: b.forhand_id, bestilling: b.bestilling_id
        }))
    });
}

function lesId(tekst) {
    return /^\d{1,9}$/.test(tekst || '') ? Number(tekst) : null;
}

// Et nytt kjøp med kvittering, eller et salg (med gebyr og kobling til en bestilling). Skjemaet er multipart.
export async function onRequestPost({ request, env }) {
    let skjema;
    try {
        skjema = await request.formData();
    } catch {
        return feil(400, 'Kunne ikke lese skjemaet.');
    }
    const felt = (navn) => {
        const v = skjema.get(navn);
        return typeof v === 'string' ? v : '';
    };
    const idag = osloDato();
    const sjekk = sjekkBilag({
        kategori: felt('kategori'), belop: felt('belop'), tekst: felt('tekst'), betaling: felt('betaling'),
        motpart: felt('motpart'), referanse: felt('referanse'), dato: felt('dato')
    }, idag);
    if (sjekk.feil) return feil(400, sjekk.feil);
    const b = sjekk.bilag;
    const salg = erInntekt(b.kategori);

    let gebyr = null;
    if (salg && felt('gebyr').trim()) {
        gebyr = lesBelop(felt('gebyr'));
        if (!gebyr) return feil(400, 'Gebyret må være et beløp, som 10,11.');
    }
    if (salg && (felt('forhand') || felt('bestilling'))) {
        const [tabell, kolonne, id] = felt('forhand') ? ['forhandsbestilling', 'forhand_id', lesId(felt('forhand'))] : ['bestilling', 'bestilling_id', lesId(felt('bestilling'))];
        if (!id || !await env.DB.prepare('SELECT 1 FROM ' + tabell + ' WHERE id = ?').bind(id).first()) return feil(400, 'Fant ikke bestillingen.');
        const forrige = await env.DB.prepare('SELECT nr FROM bilag WHERE ' + kolonne + ' = ? AND ' + AKTIVT_SALG).bind(id).first('nr');
        if (forrige && felt('likevel') !== 'ja') return json({ feil: 'Salget er alt ført som bilag ' + forrige + '.', likevel: true }, 409);
        b[kolonne] = id;
    }

    const fil = skjema.get('fil');
    const harFil = fil && typeof fil === 'object' && fil.size > 0;
    if (!salg && !harFil) return feil(400, 'Et kjøp trenger et bilde av kvitteringen.');
    let nokkel = null;
    if (harFil) {
        if (fil.size > MAKS_FIL) return feil(400, 'Kvitteringen er over 20 MB.');
        const type = filtype(new Uint8Array(await fil.slice(0, 12).arrayBuffer()));
        if (!type) return feil(400, 'Kvitteringen må være et bilde (JPG, PNG, WebP eller HEIC) eller en PDF.');
        nokkel = bilagNokkel(b.dato, type.ext);
        await env.BILDER.put(nokkel, await fil.arrayBuffer(), { httpMetadata: { contentType: type.type } });
    }

    const rader = [{ ...b, fil: nokkel }];
    if (gebyr) rader.push({ dato: b.dato, kategori: 'gebyr', tekst: ('Gebyr for salget: ' + b.tekst).slice(0, 200), belop: gebyr, betaling: b.betaling, motpart: '', referanse: b.referanse });
    const sett = (r) => env.DB.prepare('INSERT INTO bilag (' + KOLONNER.join(', ') + ') VALUES (' + KOLONNER.map(() => '?').join(', ') + ') RETURNING nr')
        .bind(...KOLONNER.map((k) => r[k] ?? null));
    let svar;
    try {
        svar = await env.DB.batch(rader.map(sett));
    } catch (e) {
        if (nokkel) await env.BILDER.delete(nokkel).catch(() => {});
        console.error('Kunne ikke lagre bilaget: ' + e.message);
        return feil(500, 'Bilaget ble ikke lagret. Prøv igjen.');
    }
    const [nr, gebyrNr] = svar.map((s) => s.results[0].nr);
    const salg12 = await salgSiste12(env, idag);
    return json({ nr, gebyr: gebyrNr || null, mva: { salg12, ...mvaStatus(salg12) } }, 201);
}
