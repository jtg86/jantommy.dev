import {
    HILSEN_AR, PRIS_ARBOK, arbokPris, feil, finnEier, json, lesAr, lesObjekt, rens, visBestilling
} from '../../../../src/felles.js';

const ADRESSE = {
    fornavn: { maks: 60, navn: 'fornavn' },
    etternavn: { maks: 60, navn: 'etternavn' },
    adresse1: { maks: 80, navn: 'adresse' },
    adresse2: { maks: 80, valgfri: true },
    postnummer: { maks: 4, navn: 'postnummer' },
    poststed: { maks: 40, navn: 'poststed' },
    epost: { maks: 120, navn: 'e-post' },
    telefon: { maks: 20, navn: 'telefon' }
};

function renAdresse(inn) {
    const ut = {};
    for (const [felt, regel] of Object.entries(ADRESSE)) {
        const verdi = rens(inn && inn[felt]).replace(/\s+/g, ' ');
        if (!verdi && !regel.valgfri) throw new Error('Fyll ut ' + regel.navn + '.');
        if (verdi.length > regel.maks) throw new Error('Et av adressefeltene er for langt.');
        ut[felt] = verdi;
    }
    if (!/^\d{4}$/.test(ut.postnummer)) throw new Error('Postnummeret må være fire siffer.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ut.epost)) throw new Error('Sjekk e-postadressen.');
    const telefon = ut.telefon.replace(/[\s-]/g, '');
    if (!/^(\+\d{8,15}|\d{8})$/.test(telefon)) throw new Error('Sjekk telefonnummeret.');
    ut.telefon = /^\d{8}$/.test(telefon) ? '+47' + telefon : telefon;
    return ut;
}

export async function onRequestGet({ request, env }) {
    const skilt = await finnEier(request, env);
    if (!skilt) return feil(401, 'Ugyldig eiernøkkel.');
    const rader = await env.DB.prepare('SELECT * FROM bestilling WHERE skilt_id = ? ORDER BY id DESC LIMIT 50').bind(skilt.id).all();
    const apen = skilt.type !== 'utleie' && !!skilt.testbestilling;
    return json({ apen, betaling: apen ? 'test' : null, pris: PRIS_ARBOK, bestillinger: rader.results.map(visBestilling) });
}

// Bestillingen fryser boka slik den er nå: eierens lagrede valg og hilsenene som er med.
// Sidetallet kommer fra forhåndsvisningen, og npm run bestilling sjekker det før trykk. Å regne det
// ut her tar rundt 200 ms CPU, mer enn Workers Free tillater, så det venter til Workers Paid.
export async function onRequestPost({ request, env }) {
    const skilt = await finnEier(request, env);
    if (!skilt) return feil(401, 'Ugyldig eiernøkkel.');
    if (skilt.type === 'utleie') return feil(400, 'Bare hytte- og båtskilt har årbok.');
    if (!skilt.testbestilling) return feil(403, 'Bestilling av årboka er ikke åpnet ennå.');
    if (Number(request.headers.get('Content-Length') || 0) > 10000) return feil(413, 'Bestillingen er for stor.');

    let inn;
    try {
        inn = await request.json();
    } catch {
        return feil(400, 'Kunne ikke lese bestillingen.');
    }
    if (!inn || typeof inn !== 'object') return feil(400, 'Kunne ikke lese bestillingen.');

    const ar = lesAr(inn.ar);
    if (!ar) return feil(400, 'Ugyldig år.');
    const { antall, sider } = inn;
    if (!Number.isInteger(antall) || antall < 1 || antall > PRIS_ARBOK.maksAntall) {
        return feil(400, 'Du kan bestille fra 1 til ' + PRIS_ARBOK.maksAntall + ' bøker.');
    }
    if (!Number.isInteger(sider) || sider % 2 || sider < 30 || sider > 120) return feil(400, 'Ugyldig sidetall.');
    if (inn.godkjent !== true) return feil(400, 'Godkjenn boka før du bestiller.');
    let adresse;
    try {
        adresse = renAdresse(inn.adresse);
    } catch (e) {
        return feil(400, e.message);
    }

    const lagret = await env.DB.prepare('SELECT valg FROM arbok WHERE skilt_id = ? AND ar = ?').bind(skilt.id, ar).first();
    const valg = lagret ? lesObjekt(lagret.valg) : {};
    const utelatt = new Set(Array.isArray(valg.utelatt) ? valg.utelatt : []);
    const rader = await env.DB.prepare(
        'SELECT id FROM hilsen WHERE skilt_id = ? AND ' + HILSEN_AR + ' = ? ORDER BY dato_fra, opprettet, id'
    ).bind(skilt.id, String(ar)).all();
    const hilsener = rader.results.map((r) => r.id).filter((id) => !utelatt.has(id));
    if (!hilsener.length) return feil(400, 'Boka har ingen hilsener.');

    // Bare en ubetalt bestilling om gangen per bok.
    const [, ny] = await env.DB.batch([
        env.DB.prepare(
            "UPDATE bestilling SET status = 'kansellert', endret = datetime('now') WHERE skilt_id = ? AND ar = ? AND status = 'venter_betaling'"
        ).bind(skilt.id, ar),
        env.DB.prepare(
            "INSERT INTO bestilling (skilt_id, ar, status, valg, hilsener, navn, sider, antall, belop, adresse) VALUES (?, ?, 'venter_betaling', ?, ?, ?, ?, ?, ?, ?) RETURNING *"
        ).bind(skilt.id, ar, JSON.stringify(valg), JSON.stringify(hilsener), skilt.navn, sider, antall, arbokPris(sider, antall), JSON.stringify(adresse))
    ]);
    return json({ bestilling: visBestilling(ny.results[0]) }, 201);
}
