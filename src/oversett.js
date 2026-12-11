// Oversetter eierens norske tekst til engelsk og tysk med Cloudflare Workers AI.
// Gratis inntil 10 000 enheter per dag. Uten Workers Paid stopper den der, og gjestene ser norsk til den virker igjen.
import { lesInfo, rens } from './felles.js';
import { SPRAK, medOversatt, uoversatt } from './info.js';

const MODELL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const SPRAKNAVN = { en: 'English', de: 'German' };
// Ord fra norske hytter og utleieboliger som modellen ellers ofte bommer på.
const ORDLISTE = 'Norwegian words that are often mistranslated: badstue/badstua = sauna, peis = fireplace, vedovn = wood stove, '
    + 'bod = storage shed, dunk = bin, pant/panteflasker = deposit bottles, brygge = jetty, anneks = annexe, '
    + 'badestamp/stamp = hot tub, utedo = outhouse, hems = sleeping loft, hytte = cabin. ';
const BOLK_TEGN = 2500;
const FRIST_MS = 25000;
const MAKS_KALL = 12;

function bolker(tekster) {
    const ut = [];
    let bolk = [];
    let tegn = 0;
    for (const tekst of tekster) {
        if (bolk.length && tegn + tekst.length > BOLK_TEGN) {
            ut.push(bolk);
            bolk = [];
            tegn = 0;
        }
        bolk.push(tekst);
        tegn += tekst.length;
    }
    if (bolk.length) ut.push(bolk);
    return ut;
}

// Modellen svarer med en JSON-liste, noen ganger pakket inn i annen tekst.
function lesSvar(svar, antall) {
    let liste = svar && svar.response;
    if (typeof liste === 'string') {
        const fra = liste.indexOf('[');
        const til = liste.lastIndexOf(']');
        try {
            liste = JSON.parse(liste.slice(fra, til + 1));
        } catch {
            return null;
        }
    }
    if (!Array.isArray(liste) || liste.length !== antall) return null;
    const ut = liste.map((tekst) => (typeof tekst === 'string' ? rens(tekst) : ''));
    return ut.every(Boolean) ? ut : null;
}

// Gir listen med oversettelser, null når svaret ikke kan brukes, og undefined når kallet feilet.
async function sporModellen(env, bolk, sprak) {
    let klokke;
    const frist = new Promise((ferdig) => { klokke = setTimeout(() => ferdig(undefined), FRIST_MS); });
    const kall = env.AI.run(MODELL, {
        messages: [
            {
                role: 'system',
                content: 'You translate short texts that a Norwegian host has written for guests at a holiday home, cabin or boat. '
                    + 'Translate every string in the JSON array from Norwegian to ' + SPRAKNAVN[sprak] + '. '
                    + 'Keep the meaning, tone, line breaks, numbers, names, brands and place names. '
                    + 'The strings are headings, instructions and link names from the same guest guide, so use them as context for each other. '
                    + ORDLISTE
                    + (sprak === 'de' ? 'Address the guests with "Sie". ' : '')
                    + 'Do not add or explain anything. Answer with only a JSON array of the translated strings, in the same order and with the same number of strings.'
            },
            { role: 'user', content: JSON.stringify(bolk) }
        ],
        max_tokens: 2400,
        temperature: 0.2
    }).then((svar) => lesSvar(svar, bolk.length), (feil) => {
        console.error('Oversettelsen til ' + sprak + ' feilet: ' + feil.message);
        return undefined;
    });
    try {
        return await Promise.race([kall, frist]);
    } finally {
        clearTimeout(klokke);
    }
}

async function oversettBolk(env, bolk, sprak, budsjett) {
    if (budsjett.igjen <= 0) return {};
    budsjett.igjen--;
    const svar = await sporModellen(env, bolk, sprak);
    if (svar) return Object.fromEntries(bolk.map((tekst, i) => [tekst, svar[i]]));
    if (svar === undefined || bolk.length < 2) return {};
    // Feil antall i svaret: prøv med færre tekster om gangen.
    const midt = Math.ceil(bolk.length / 2);
    const [forste, andre] = await Promise.all([
        oversettBolk(env, bolk.slice(0, midt), sprak, budsjett),
        oversettBolk(env, bolk.slice(midt), sprak, budsjett)
    ]);
    return { ...forste, ...andre };
}

// Gir { norsk tekst: oversatt tekst } for det som lot seg oversette.
export async function oversett(env, tekster, sprak) {
    if (!env.AI || !tekster.length) return {};
    const budsjett = { igjen: MAKS_KALL };
    const deler = await Promise.all(bolker(tekster).map((bolk) => oversettBolk(env, bolk, sprak, budsjett)));
    return Object.assign({}, ...deler);
}

// Oversetter det som mangler på et skilt og lagrer det. Kjøres etter at svaret er sendt til eieren,
// så en ny lagring i mellomtiden må ikke bli overskrevet.
export async function oversettSkilt(env, skiltId) {
    const les = () => env.DB.prepare('SELECT type, info FROM skilt WHERE id = ?').bind(skiltId).first();
    let rad = await les();
    if (!rad) return;
    const mangler = uoversatt(lesInfo(rad));
    const nye = {};
    await Promise.all(SPRAK.map(async (sprak) => { nye[sprak] = await oversett(env, mangler[sprak], sprak); }));
    if (!SPRAK.some((sprak) => Object.keys(nye[sprak]).length)) return;

    for (let forsok = 0; rad && forsok < 3; forsok++) {
        const info = lesInfo(rad);
        const kilde = Object.fromEntries(SPRAK.map((sprak) => [sprak, { ...(info.oversatt && info.oversatt[sprak]), ...nye[sprak] }]));
        const svar = await env.DB.prepare('UPDATE skilt SET info = ? WHERE id = ? AND info = ?')
            .bind(JSON.stringify(medOversatt(info, kilde)), skiltId, rad.info).run();
        if (svar.meta.changes) return;
        rad = await les();
    }
}
