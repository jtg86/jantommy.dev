// Det eieren skriver om stedet: velkomsten, og for utleie en gjestemappe av deler.
import { GRENSER, rens } from './felles.js';

export const SPRAK = ['en', 'de'];
// Delene eieren kan krysse av, i rekkefølgen gjestene ser dem. Overskrifter og hjelpetekst
// står i public/gjest.js og public/eier.js, og nøklene må være de samme der.
export const DELER = ['ankomst', 'wifi', 'parkering', 'tv', 'vask', 'torke', 'varme', 'avfall', 'regler', 'avreise', 'turer', 'transport', 'butikker', 'kontakt'];
export const INFO_GRENSER = { egne: 8, bilder: 4, lenker: 5, adresse: 500, bilderPerSkilt: 60 };
export const BILDENAVN = /^[a-f0-9]{24}\.jpg$/;
const KLOKKE = /^([01]\d|2[0-3]):[0-5]\d$/;

// Feil eieren kan rette selv. Meldingen vises på eiersiden.
export class Ugyldig extends Error {}

function kort(verdi, maks) {
    const tekst = typeof verdi === 'string' ? rens(verdi) : '';
    if (tekst.length > maks) throw new Ugyldig('En av tekstene er for lang.');
    return tekst;
}

function klokke(verdi) {
    const tekst = kort(verdi, 5);
    if (tekst && !KLOKKE.test(tekst)) throw new Ugyldig('Skriv klokkeslett som 15:00.');
    return tekst;
}

function renBilder(inn) {
    const bilder = Array.isArray(inn) ? inn : [];
    if (bilder.length > INFO_GRENSER.bilder) throw new Ugyldig('Hvert punkt kan ha inntil ' + INFO_GRENSER.bilder + ' bilder.');
    if (!bilder.every((navn) => typeof navn === 'string' && BILDENAVN.test(navn))) throw new Ugyldig('Et av bildene er ugyldig. Last det opp på nytt.');
    return [...new Set(bilder)];
}

// Lenker åpnes av gjestene, så bare vanlige nettadresser slipper gjennom.
function renLenker(inn) {
    const lenker = Array.isArray(inn) ? inn : [];
    if (lenker.length > INFO_GRENSER.lenker) throw new Ugyldig('Hvert punkt kan ha inntil ' + INFO_GRENSER.lenker + ' lenker.');
    return lenker.map((lenke) => {
        const adresse = kort(lenke && lenke.adresse, INFO_GRENSER.adresse);
        if (!adresse) return null;
        let url;
        try {
            url = new URL(/^https?:\/\//i.test(adresse) ? adresse : 'https://' + adresse);
        } catch {
            url = null;
        }
        if (!url || !/^https?:$/.test(url.protocol) || !url.hostname.includes('.') || url.username || url.password) {
            throw new Ugyldig('Sjekk lenken «' + adresse.slice(0, 60) + '». Den må være en nettadresse, for eksempel akt.no/reise.');
        }
        return { tittel: kort(lenke.tittel, GRENSER.punktTittel), adresse: url.href };
    }).filter(Boolean);
}

function renDel(inn) {
    const type = inn && inn.type;
    if (type !== 'eget' && !DELER.includes(type)) throw new Ugyldig('Ukjent punkt i gjestemappa.');
    const del = { type };
    if (type === 'eget') del.tittel = kort(inn.tittel, GRENSER.punktTittel);
    if (type === 'ankomst') {
        del.innsjekk = klokke(inn.innsjekk);
        del.utsjekk = klokke(inn.utsjekk);
    }
    if (type === 'wifi') {
        del.navn = kort(inn.navn, GRENSER.kortTekst);
        del.passord = kort(inn.passord, GRENSER.kortTekst);
    }
    del.tekst = kort(inn.tekst, GRENSER.tekst);
    del.bilder = renBilder(inn.bilder);
    del.lenker = renLenker(inn.lenker);
    return del;
}

const harInnhold = (del) => !!(del.tekst || del.bilder.length || del.lenker.length || del.innsjekk || del.utsjekk || del.navn || del.passord);

// Det eieren sendte, renset. Oversettelsene legges til etterpå med medOversatt(), aldri fra det eieren sender.
export function renInfo(inn, type) {
    const info = { velkomst: kort(inn.velkomst, GRENSER.tekst) };
    if (type !== 'utleie') return info;

    // En eierside som ble åpnet før delene kom, sender ikke deler. Da skal ikke gjestemappa tømmes.
    if (!Array.isArray(inn.deler)) throw new Ugyldig('Siden er utdatert. Last den inn på nytt og prøv igjen.');
    const liste = inn.deler;
    if (liste.length > DELER.length + INFO_GRENSER.egne) throw new Ugyldig('Det er for mange punkter i gjestemappa.');
    const deler = liste.map(renDel).filter(harInnhold);
    const egne = deler.filter((del) => del.type === 'eget');
    if (egne.length > INFO_GRENSER.egne) throw new Ugyldig('Du kan ha inntil ' + INFO_GRENSER.egne + ' egne punkter.');
    if (egne.some((del) => !del.tittel)) throw new Ugyldig('Gi hvert eget punkt en overskrift.');
    const faste = DELER.map((navn) => deler.filter((del) => del.type === navn));
    if (faste.some((like) => like.length > 1)) throw new Ugyldig('Et punkt står to ganger i gjestemappa.');
    info.deler = [...faste.flat(), ...egne];
    return info;
}

// All tekst eieren har skrevet, og som gjestene kan lese på engelsk og tysk.
export function tekster(info) {
    const ut = new Set();
    const ta = (tekst) => { if (tekst) ut.add(tekst); };
    ta(info.velkomst);
    for (const del of info.deler || []) {
        ta(del.tittel);
        ta(del.tekst);
        for (const lenke of del.lenker || []) ta(lenke.tittel);
    }
    return [...ut];
}

// Oversettelsene ligger i info.oversatt som { en: { norsk tekst: engelsk tekst }, de: { ... } }.
// Bare tekst som står i info nå blir med, så gammel tekst ikke blir liggende.
export function medOversatt(info, kilde) {
    const oversatt = {};
    for (const sprak of SPRAK) {
        const fra = kilde && kilde[sprak] && typeof kilde[sprak] === 'object' ? kilde[sprak] : {};
        oversatt[sprak] = {};
        for (const tekst of tekster(info)) {
            if (Object.hasOwn(fra, tekst) && typeof fra[tekst] === 'string' && fra[tekst]) oversatt[sprak][tekst] = fra[tekst];
        }
    }
    return { ...info, oversatt };
}

export function uoversatt(info) {
    const har = (sprak, tekst) => !!(info.oversatt && info.oversatt[sprak] && Object.hasOwn(info.oversatt[sprak], tekst));
    return Object.fromEntries(SPRAK.map((sprak) => [sprak, tekster(info).filter((tekst) => !har(sprak, tekst))]));
}

export function antallUoversatt(info) {
    const mangler = uoversatt(info);
    return new Set(SPRAK.flatMap((sprak) => mangler[sprak])).size;
}

// Fjerner bilder som ikke finnes lenger fra info, og sletter opplastede bilder som ikke er i bruk.
export async function ryddBilder(env, skiltId, info) {
    const prefiks = 'info/' + skiltId + '/';
    const liste = await env.BILDER.list({ prefix: prefiks, limit: 1000 });
    const finnes = new Set(liste.objects.map((objekt) => objekt.key.slice(prefiks.length)));
    const deler = (info.deler || []).map((del) => ({ ...del, bilder: del.bilder.filter((navn) => finnes.has(navn)) }));
    const iBruk = new Set(deler.flatMap((del) => del.bilder));
    const bort = [...finnes].filter((navn) => !iBruk.has(navn)).map((navn) => prefiks + navn);
    if (bort.length) await env.BILDER.delete(bort);
    return { ...info, deler };
}
