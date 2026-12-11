// Regnskapet til foretaket: kategoriene bilagene føres på, sjekken av nye bilag, mva-grensen og summene.
// Brukes både av verktøyene (npm run bilag og regnskap) og av kontoret (/kontor). Beløp er i øre.
// Så lenge foretaket ikke er mva-registrert, føres alt med mva.
import { rens, tilfeldigHex } from './felles.js';

// konto er et forslag fra standard kontoplan (NS 4102) til næringsspesifikasjonen. Salg står på 3200 (utenfor
// merverdiavgiftsloven) til foretaket er mva-registrert. Kontoene ligger bare her, ikke i bilagene, så de kan endres.
export const KATEGORIER = {
    salg: { navn: 'Salg', konto: '3200', inntekt: true },
    varer: { navn: 'Materialer og varer', konto: '4000', eksempel: 'filament, deler, trykk av årbøker' },
    frakt: { navn: 'Frakt og porto', konto: '6940', eksempel: 'porto for skilt' },
    utstyr: { navn: 'Utstyr under 30 000 kr', konto: '6540', eksempel: 'printer, verktøy' },
    nett: { navn: 'Nettsted og programvare', konto: '6810', eksempel: 'domene, Cloudflare' },
    reklame: { navn: 'Reklame', konto: '7320', eksempel: 'annonser, trykksaker' },
    gebyr: { navn: 'Betalingsgebyrer', konto: '7770', eksempel: 'Vipps, Stripe, bank' },
    annet: { navn: 'Annen kostnad', konto: '7790', eksempel: '' }
};

export const BETALING = { vipps: 'Vipps', kort: 'kort', konto: 'foretakets konto', privat: 'egne penger' };

// Utstyr fra 30 000 kr skal avskrives over flere år i stedet for å føres som kostnad med en gang.
export const UTSTYR_GRENSE = 30000 * 100;

// Foretaket må registreres i Mva-registeret når salget passerer 50 000 kr i løpet av 12 måneder.
export const MVA_GRENSE = 50000 * 100;
export const MVA_VARSEL = 40000 * 100;

// Anslag på skatt av overskuddet ved siden av en vanlig lønn: 22 % + trinnskatt + 10,8 % trygdeavgift.
export const SKATTESATS = 0.4;

export const MAKS_FIL = 20 * 1024 * 1024;

export const erInntekt = (kategori) => !!KATEGORIER[kategori]?.inntekt;

export function kroner(ore) {
    return (ore / 100).toLocaleString('nb-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr';
}

// «549», «349,50» og «1 234,50» blir øre. Gir null for alt annet, også null og negative beløp.
export function lesBelop(tekst) {
    const t = String(tekst ?? '').replace(/[\s ]/g, '').replace(',', '.');
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(t)) return null;
    const ore = Math.round(Number(t) * 100);
    return ore > 0 ? ore : null;
}

// Første dato som ikke er med i de siste 12 månedene til og med dato (YYYY-MM-DD).
export function aretFor(dato) {
    const d = new Date(dato + 'T12:00:00Z');
    d.setUTCFullYear(d.getUTCFullYear() - 1);
    return d.toISOString().slice(0, 10);
}

const linje = (verdi) => rens(verdi).replace(/\s+/g, ' ');

// Sjekker et nytt kjøp eller salg. inn har kategori, belop (tekst), tekst, betaling, motpart, referanse og dato.
// Gir { bilag } eller { feil }.
export function sjekkBilag(inn, idag) {
    const kategori = String(inn.kategori || '');
    if (!KATEGORIER[kategori]) return { feil: 'Velg en kategori: ' + Object.keys(KATEGORIER).join(', ') + '.' };
    const belop = lesBelop(inn.belop);
    if (!belop) return { feil: 'Beløpet må være over null, som 349 eller 349,50.' };
    const tekst = linje(inn.tekst);
    if (!tekst || tekst.length > 200) return { feil: 'Skriv hva det gjelder (høyst 200 tegn).' };
    const betaling = String(inn.betaling || '');
    if (!BETALING[betaling]) return { feil: 'Betalt med må være en av: ' + Object.keys(BETALING).join(', ') + '.' };
    if (erInntekt(kategori) && betaling === 'privat') return { feil: 'Et salg betales med Vipps, kort eller til foretakets konto.' };
    if (kategori === 'utstyr' && belop >= UTSTYR_GRENSE) {
        return { feil: 'Utstyr fra ' + kroner(UTSTYR_GRENSE) + ' skal avskrives over flere år. Snakk med en regnskapsfører før du fører det.' };
    }
    const dato = inn.dato ? String(inn.dato) : idag;
    const d = new Date(dato + 'T12:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dato) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== dato) {
        return { feil: 'Datoen må være som 2027-01-14.' };
    }
    if (dato > idag) return { feil: 'Datoen kan ikke være fram i tid.' };
    const motpart = linje(inn.motpart), referanse = linje(inn.referanse);
    if (motpart.length > 120 || referanse.length > 120) return { feil: 'Navn og referanse kan ha høyst 120 tegn.' };
    return { bilag: { dato, kategori, tekst, belop, betaling, motpart, referanse } };
}

// Bilaget som opphever et annet. Det får samme dato, så summene for året blir riktige.
export function rettelse(b, grunn) {
    return {
        dato: b.dato, kategori: b.kategori, tekst: ('Retter bilag ' + b.nr + ': ' + linje(grunn)).slice(0, 200), belop: -b.belop,
        betaling: b.betaling, motpart: b.motpart, referanse: b.referanse, fil: null, retter: b.nr,
        bestilling_id: b.bestilling_id, forhand_id: b.forhand_id
    };
}

// Kvitteringens type ut fra de første 12 bytene, ikke fra navnet eller det nettleseren sier.
export function filtype(b) {
    const tekst = (fra, til) => String.fromCharCode(...b.slice(fra, til));
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: '.jpg', type: 'image/jpeg' };
    if (b[0] === 0x89 && tekst(1, 4) === 'PNG') return { ext: '.png', type: 'image/png' };
    if (tekst(0, 4) === 'RIFF' && tekst(8, 12) === 'WEBP') return { ext: '.webp', type: 'image/webp' };
    if (tekst(0, 4) === '%PDF') return { ext: '.pdf', type: 'application/pdf' };
    if (tekst(4, 8) === 'ftyp' && ['heic', 'heix', 'hevc', 'mif1', 'msf1'].includes(tekst(8, 12))) return { ext: '.heic', type: 'image/heic' };
    return null;
}

export const bilagNokkel = (dato, ext) => 'bilag/' + dato.slice(0, 4) + '/' + dato + '-' + tilfeldigHex(6) + ext;

export function mvaStatus(salg12) {
    const sum = kroner(salg12) + ' av ' + kroner(MVA_GRENSE);
    if (salg12 > MVA_GRENSE) {
        return { niva: 'over', tekst: 'Salget de siste 12 månedene er ' + kroner(salg12) + ', over grensen på ' + kroner(MVA_GRENSE)
            + '. Foretaket må registreres i Mva-registeret nå, og prisene må ha mva fra da av.' };
    }
    if (salg12 >= MVA_VARSEL) {
        return { niva: 'varsel', tekst: 'Salget de siste 12 månedene er ' + sum + '. Snart må foretaket registreres i Mva-registeret.' };
    }
    return { niva: 'ok', tekst: 'Salget de siste 12 månedene er ' + sum + ' (grensen for mva).' };
}

export const skattAnslag = (overskudd, sats = SKATTESATS) => (overskudd > 0 ? Math.round((overskudd * sats) / 100) * 100 : 0);

// Summene for en liste bilag: per kategori, inntekter, kostnader, overskudd og det som er betalt med egne penger.
export function oppsummer(bilag) {
    const sum = Object.fromEntries(Object.keys(KATEGORIER).map((k) => [k, 0]));
    let inntekt = 0, kostnad = 0, privat = 0;
    for (const b of bilag) {
        sum[b.kategori] = (sum[b.kategori] || 0) + b.belop;
        if (erInntekt(b.kategori)) {
            inntekt += b.belop;
        } else {
            kostnad += b.belop;
            if (b.betaling === 'privat') privat += b.belop;
        }
    }
    return { sum, inntekt, kostnad, overskudd: inntekt - kostnad, privat };
}
