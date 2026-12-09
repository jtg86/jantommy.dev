// Lager årboka som PDF etter Gelatos mal for innbundet fotobok: omslaget som ett oppslag,
// en blank side, innsidene og en blank side til slutt. Planen regnes i millimeter fra øvre
// venstre hjørne av den ferdig skårne siden, og gjøres om til punkter først når siden tegnes.
import {
    PDFDocument, clip, degrees, endPath, fontkit, popGraphicsState, pushGraphicsState, rectangle, rgb, setCharacterSpacing
} from './pdf.js';

const PT = 72 / 25.4;
const UTFALL = 3;
const MIN_SIDER = 30;
export const MAKS_SIDER = 120;

export const FORMAT = {
    navn: '20x20 cm',
    bredde: 200,
    hoyde: 200,
    productUid: 'photobooks-hardcover_pf_200x200-mm-8x8-inch_pt_170-gsm-65lb-coated-silk_cl_4-4_ccl_4-4_bt_glued-left_ct_matt-lamination_prt_1-0_cpt_130-gsm-65-lb-cover-coated-silk_ver'
};

// Ekstra marg mot ryggen, fordi limt rygg tar litt av innermargen.
const MARG = { topp: 16, bunn: 18, ytre: 15, indre: 19 };

// Filene ligger i public/arbok/fonter. Skriftene er de samme som eiersiden og gjestesiden bruker.
export const FONTFILER = {
    serif: 'young-serif-400.woff',
    sans: 'instrument-sans-400.woff',
    sansFet: 'instrument-sans-600.woff',
    hand: 'caveat-500.woff',
    handFet: 'caveat-700.woff'
};

const TYPER = {
    hytte: {
        tittel: 'Hytteboka', undertittel: 'Hilsener fra gjestene',
        aksent: '#a8321f', perm: '#5a2d1a', skriveblekk: '#22304a', lerret: '#e3d3b4'
    },
    bat: {
        tittel: 'Loggboka', undertittel: 'Hilsener fra mannskap og gjester',
        aksent: '#1b4f72', perm: '#14324a', skriveblekk: '#17324c', lerret: '#cdd6dc'
    }
};

export const DESIGN = {
    klassisk: {
        navn: 'Klassisk',
        beskrivelse: 'Kremhvite sider, titler med seriffer og bildet over hilsenen.',
        papir: '#fbf6ec', blekk: '#2a211b', dempet: '#6d5f50', linje: '#e2d6c2',
        tittel: 'serif',
        overskrift: { font: 'serif', storrelse: 15, linje: 1.2 },
        tekst: { font: 'sans', storrelse: 10.5, linje: 1.45, min: 8.5 },
        navnelinje: { font: 'sansFet', storrelse: 7.5, linje: 1.4, store: true, sperring: 1.1, farge: 'aksent' },
        bilde: 'boks', skille: 'kort', perSide: 3, omslag: 'perm'
    },
    fotoalbum: {
        navn: 'Fotoalbum',
        beskrivelse: 'Hvite sider der bildene går helt ut til kanten.',
        papir: '#ffffff', blekk: '#1f2326', dempet: '#5d666c', linje: '#d9d6d0',
        tittel: 'sansFet',
        overskrift: { font: 'sansFet', storrelse: 12, linje: 1.25 },
        tekst: { font: 'sans', storrelse: 10, linje: 1.45, min: 8.5 },
        navnelinje: { font: 'sans', storrelse: 8.5, linje: 1.4, farge: 'dempet', prefiks: '– ' },
        bilde: 'utfallende', skille: 'linje', perSide: 3, omslag: 'foto'
    },
    gjestebok: {
        navn: 'Gjestebok',
        beskrivelse: 'Linjerte sider, hilsenene i håndskrift og bildene som innlimte fotografier.',
        papir: '#fdfaf2', blekk: 'skriveblekk', dempet: '#6d5f50', linje: '#d8e0e8',
        tittel: 'handFet',
        rutenett: 6.4,
        overskrift: { font: 'serif', storrelse: 12, linje: 1.2 },
        tekst: { font: 'hand', storrelse: 15.5, linje: 1.2, min: 13 },
        navnelinje: { font: 'handFet', storrelse: 15.5, linje: 1.2, farge: 'aksent', prefiks: '– ' },
        bilde: 'polaroid', skille: 'ingen', perSide: 3, omslag: 'etikett'
    }
};

const ERSTATT = { 'Ł': 'L', 'ł': 'l', 'Đ': 'D', 'đ': 'd', 'Ħ': 'H', 'ħ': 'h', 'ı': 'i', 'Œ': 'OE', 'œ': 'oe' };
const KREM = '#f6eedd';
const HVIT = '#ffffff';

// Omslaget for innbundet bok har 17 mm som brettes rundt pappen og 3 mm utfall, 8 mm fuger
// og en rygg som vokser med sidetallet. Panelene er 7 mm smalere og 5 mm høyere enn siden.
// Tallene er lest av Gelatos eksempel for 21x28 og må sjekkes mot malen for 20x20.
export function anslaOmslag(innsider, { rygg, bredde, hoyde } = {}) {
    const kant = 20;
    const fuge = 8;
    const w = FORMAT.bredde - 7;
    const h = hoyde ? hoyde - 2 * kant : FORMAT.hoyde + 5;
    let r = rygg ?? Math.round((3.4 + innsider * 0.075) * 10) / 10;
    let kilde = rygg ? 'manuell' : 'anslag';
    if (bredde) {
        r = Math.round((bredde - 2 * kant - 2 * w - 2 * fuge) * 10) / 10;
        kilde = 'mal';
        if (r < 2 || r > 40) throw new Error('Malen passer ikke med formatet ' + FORMAT.navn + '.');
    }
    return {
        kilde,
        bredde: 2 * kant + 2 * w + 2 * fuge + r,
        hoyde: 2 * kant + h,
        ombrett: 17,
        bak: { x: kant, y: kant, w, h },
        rygg: { x: kant + w + fuge, y: kant, w: r, h },
        forside: { x: kant + w + 2 * fuge + r, y: kant, w, h }
    };
}

export async function lagFonter(fontfiler, doc = null) {
    const dokument = doc || await PDFDocument.create();
    dokument.registerFontkit(fontkit);
    const fonter = {};
    for (const [navn, bytes] of Object.entries(fontfiler)) {
        fonter[navn] = await dokument.embedFont(bytes, { subset: true });
    }
    return fonter;
}

// Hele boka som data: sidene, omslagets mål og elementene på omslaget. hilsener[].bilde er
// { bredde, hoyde } i piksler eller null. Forhåndsvisningen på eiersiden tegner det samme som PDF-en.
export function planlegg({ skilt, hilsener, valg = {}, fonter, omslag = null }) {
    const plan = planleggBok({ skilt, hilsener, valg, fonter });
    const geo = typeof omslag === 'function' ? omslag(plan.innsider) : (omslag || anslaOmslag(plan.innsider));
    const forside = hilsener.find((h) => h.id === valg.forsidebilde && h.bilde
        && !(valg.utelatt || []).includes(h.id) && !(valg.utenBilde || []).includes(h.id)) || null;
    return { plan, omslag: geo, omslagsplan: planleggOmslag({ plan, fonter, geo, forside }) };
}

export async function lagBokPdf({ skilt, hilsener, valg = {}, fonter: fontfiler, omslag = null }) {
    const doc = await PDFDocument.create();
    const fonter = await lagFonter(fontfiler, doc);

    const bilder = new Map();
    for (const h of hilsener) {
        if (!h.bilde) continue;
        const png = h.bilde[0] === 0x89 && h.bilde[1] === 0x50;
        bilder.set(h.id, png ? await doc.embedPng(h.bilde) : await doc.embedJpg(h.bilde));
    }
    const medMal = hilsener.map((h) => {
        const b = bilder.get(h.id);
        return { ...h, bilde: b ? { bredde: b.width, hoyde: b.height } : null };
    });

    const { plan, omslag: geo, omslagsplan } = planlegg({ skilt, hilsener: medMal, valg, fonter, omslag });

    const ctx = { fonter, bilder, farger: plan.farger, design: DESIGN[plan.design], hjelpelinjer: !!valg.hjelpelinjer };

    const forsideSide = doc.addPage([geo.bredde * PT, geo.hoyde * PT]);
    tegn(forsideSide, omslagsplan, ctx, { off: 0, hoyde: geo.hoyde });
    if (ctx.hjelpelinjer) omslagslinjer(forsideSide, geo);

    innside(doc);
    for (const side of plan.sider) {
        const pdfSide = innside(doc);
        tegnInnside(pdfSide, side, ctx);
    }
    innside(doc);

    doc.setTitle(plan.info.tittel + ' ' + plan.info.ar + (plan.info.navn ? ', ' + plan.info.navn : ''));
    doc.setAuthor('Takk for turen');
    doc.setCreator('Takk for turen');
    doc.setProducer('Takk for turen');
    return { pdf: await doc.save(), plan, omslag: geo };
}

export function planleggBok({ skilt, hilsener, valg = {}, fonter }) {
    const type = TYPER[skilt.type];
    if (!type) throw new Error('Bare hytte- og båtskilt har gjestebok.');
    const designNavn = DESIGN[valg.design] ? valg.design : 'klassisk';
    const design = DESIGN[designNavn];
    const ctx = {
        design, fonter, type,
        farger: lagFarger(design, type),
        sider: [], advarsler: [], fjernetHos: new Set(), bildeTeller: 0
    };

    const utelatt = new Set(valg.utelatt || []);
    const utenBilde = new Set(valg.utenBilde || []);
    const utvalg = hilsener
        .filter((h) => !utelatt.has(h.id))
        .map((h) => (utenBilde.has(h.id) ? { ...h, bilde: null } : h))
        .sort((a, b) => fraDato(a).localeCompare(fraDato(b)) || String(a.opprettet).localeCompare(String(b.opprettet)) || a.id - b.id);

    const info = {
        tittel: (valg.tittel || type.tittel).trim(),
        navn: String(valg.navn ?? skilt.navn ?? '').trim(),
        ar: valg.ar || (utvalg.length ? Number(fraDato(utvalg[0]).slice(0, 4)) : new Date().getFullYear()),
        undertittel: type.undertittel
    };

    tittelside(ctx, info);
    if (valg.forord && valg.forord.trim()) forordside(ctx, valg.forord);
    else tallside(ctx, info, utvalg);
    leggUtHilsener(ctx, utvalg);

    const behov = ctx.sider.length + 1;
    if (behov > MAKS_SIDER) {
        throw new Error('Boka trenger ' + behov + ' sider, men den største boka har ' + MAKS_SIDER
            + '. Velg bort noen hilsener eller bilder.');
    }
    const innsider = valg.sider ? Number(valg.sider) : Math.max(40, Math.ceil(behov / 10) * 10);
    if (!Number.isInteger(innsider) || innsider % 2 || innsider < MIN_SIDER || innsider > MAKS_SIDER) {
        throw new Error('Sidetallet må være et partall fra ' + MIN_SIDER + ' til ' + MAKS_SIDER + '.');
    }
    if (behov > innsider) {
        throw new Error('Hilsenene trenger ' + behov + ' sider. Velg minst så mange sider, eller velg bort noen hilsener.');
    }
    while (ctx.sider.length < innsider - 1) notatside(ctx);
    kolofon(ctx, info);
    for (const side of ctx.sider) fullfor(ctx, side);

    for (const navn of ctx.fjernetHos) {
        ctx.advarsler.push('Tegn som skriften mangler (for eksempel emoji) ble fjernet fra hilsenen fra ' + navn + '.');
    }

    return {
        design: designNavn,
        info,
        farger: ctx.farger,
        sider: ctx.sider,
        innsider,
        hilsener: utvalg.length,
        bilder: utvalg.filter((h) => h.bilde).length,
        advarsler: ctx.advarsler
    };
}

function lagFarger(design, type) {
    return {
        papir: design.papir,
        blekk: design.blekk === 'skriveblekk' ? type.skriveblekk : design.blekk,
        dempet: design.dempet,
        linje: design.linje,
        aksent: type.aksent,
        perm: type.perm,
        lerret: type.lerret
    };
}

// ---------- Tekst ----------

const tegnsettLager = new WeakMap();

function tegnsett(font) {
    let sett = tegnsettLager.get(font);
    if (!sett) {
        sett = new Set(font.getCharacterSet());
        tegnsettLager.set(font, sett);
    }
    return sett;
}

// Fjerner tegn skriften ikke har, og bytter bokstaver med aksenter til grunnbokstaven når det trengs.
function vask(tekst, font, ctx, hvem) {
    const tegn = tegnsett(font);
    let ut = '';
    let borte = 0;
    for (const c of String(tekst ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, ' ')) {
        if (c === '\n' || tegn.has(c.codePointAt(0))) {
            ut += c;
            continue;
        }
        let funnet = false;
        for (const d of ERSTATT[c] || c.normalize('NFD')) {
            if (/[̀-ͯ]/.test(d) || !tegn.has(d.codePointAt(0))) continue;
            ut += d;
            funnet = true;
        }
        if (!funnet && !/[\s‍︎️]/u.test(c)) borte++;
    }
    if (borte && hvem && ctx.fjernetHos) ctx.fjernetHos.add(hvem);
    return ut.replace(/[  ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

// Å måle tekst med fontkit er tregt, så hver tekst måles bare en gang per font. Bredden er
// proporsjonal med skriftstørrelsen, og lagres for størrelse 1.
const breddelager = new WeakMap();

function enhetsbredde(font, tekst) {
    let lager = breddelager.get(font);
    if (!lager) breddelager.set(font, lager = new Map());
    let w = lager.get(tekst);
    if (w === undefined) {
        w = font.widthOfTextAtSize(tekst, 1);
        lager.set(tekst, w);
    }
    return w;
}

function bredde(tekst, font, storrelse, sperring = 0) {
    return (enhetsbredde(font, tekst) * storrelse + sperring * Math.max(0, [...tekst].length - 1)) / PT;
}

// En linje er like bred som ordene og mellomrommene til sammen, så hvert ord måles bare en gang.
function brytLinjer(tekst, font, storrelse, maks, sperring) {
    const mal = (s) => bredde(s, font, storrelse, sperring);
    const linjemal = (enheter, tegn) => (enheter * storrelse + sperring * Math.max(0, tegn - 1)) / PT;
    const mellomrom = enhetsbredde(font, ' ');
    const linjer = [];
    for (const avsnitt of tekst.split('\n')) {
        const ord = avsnitt.split(' ').filter(Boolean);
        if (!ord.length) {
            linjer.push('');
            continue;
        }
        let linje = '';
        let enheter = 0;
        let tegn = 0;
        for (let o of ord) {
            while (mal(o) > maks && o.length > 1) {
                let n = o.length - 1;
                while (n > 1 && mal(o.slice(0, n)) > maks) n--;
                if (linje) linjer.push(linje);
                linjer.push(o.slice(0, n));
                linje = '';
                o = o.slice(n);
            }
            const w = enhetsbredde(font, o);
            const n = [...o].length;
            const provEnheter = linje ? enheter + mellomrom + w : w;
            const provTegn = linje ? tegn + 1 + n : n;
            if (!linje || linjemal(provEnheter, provTegn) <= maks) {
                linje = linje ? linje + ' ' + o : o;
                enheter = provEnheter;
                tegn = provTegn;
            } else {
                linjer.push(linje);
                linje = o;
                enheter = w;
                tegn = n;
            }
        }
        if (linje) linjer.push(linje);
    }
    while (linjer.length && !linjer[linjer.length - 1]) linjer.pop();
    return linjer;
}

function stil(ctx, def, storrelse = def.storrelse) {
    const rutenett = ctx.design.rutenett && def.rutenett !== false;
    return {
        font: def.font,
        storrelse,
        lh: rutenett ? ctx.design.rutenett : storrelse * (def.linje || 1.3) / PT,
        farge: def.fargeVerdi || ctx.farger[def.farge || 'blekk'],
        sperring: def.sperring || 0,
        store: !!def.store
    };
}

function tekst(ctx, innhold, s, x, y, maks, justering = 'venstre', hvem = '') {
    const font = ctx.fonter[s.font];
    const kilde = s.store ? String(innhold ?? '').toLocaleUpperCase('nb-NO') : innhold;
    const vasket = vask(kilde, font, ctx, hvem);
    const linjer = vasket ? brytLinjer(vasket, font, s.storrelse, maks, s.sperring) : [];
    return {
        t: 'tekst', x, y, bredde: maks, linjer, font: s.font, storrelse: s.storrelse,
        lh: s.lh, farge: s.farge, sperring: s.sperring, justering, hoyde: linjer.length * s.lh
    };
}

// ---------- Datoer ----------
// Datoene er når gjesten var der, som YYYY-MM-DD. Teksten lages her og ikke med Intl, så
// forhåndsvisningen i nettleseren og trykkfilen fra Node blir like.

const MANEDER = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
const osloDag = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Europe/Oslo' });

function fraDato(h) {
    if (h.datoFra) return h.datoFra;
    const s = String(h.opprettet);
    return osloDag.format(new Date(/T/.test(s) ? s : s.replace(' ', 'T') + 'Z'));
}

const dagOgManed = (iso) => Number(iso.slice(8, 10)) + '. ' + MANEDER[Number(iso.slice(5, 7)) - 1];

function datoTekst(h) {
    const fra = fraDato(h);
    const til = h.datoTil && h.datoTil > fra ? h.datoTil : null;
    if (!til) return dagOgManed(fra);
    if (fra.slice(0, 4) !== til.slice(0, 4)) return dagOgManed(fra) + ' ' + fra.slice(0, 4) + ' – ' + dagOgManed(til) + ' ' + til.slice(0, 4);
    if (fra.slice(5, 7) !== til.slice(5, 7)) return dagOgManed(fra) + ' – ' + dagOgManed(til);
    return Number(fra.slice(8, 10)) + '.–' + dagOgManed(til);
}

// ---------- Sider ----------

function nySide(ctx, type) {
    const nummer = ctx.sider.length + 1;
    const side = { nummer, venstre: nummer % 2 === 0, type, elementer: [], sidetall: false, linjert: false };
    ctx.sider.push(side);
    return side;
}

function innhold(side) {
    return {
        x: side.venstre ? MARG.ytre : MARG.indre,
        y: MARG.topp,
        bredde: FORMAT.bredde - MARG.ytre - MARG.indre,
        bunn: FORMAT.hoyde - MARG.bunn
    };
}

function snapp(ctx, y) {
    const L = ctx.design.rutenett;
    if (!L) return y;
    return MARG.topp + Math.ceil((y - MARG.topp) / L - 0.001) * L;
}

// Papirfarge, linjer og sidetall legges til til slutt, så hver side er komplett som data.
function fullfor(ctx, side) {
    const bakgrunn = [];
    if (ctx.farger.papir !== HVIT) {
        bakgrunn.push({ t: 'flate', x: -UTFALL, y: -UTFALL, w: FORMAT.bredde + 2 * UTFALL, h: FORMAT.hoyde + 2 * UTFALL, farge: ctx.farger.papir });
    }
    if (side.linjert) {
        const L = ctx.design.rutenett;
        for (let y = MARG.topp + L; y <= FORMAT.hoyde - MARG.bunn + 0.01; y += L) {
            bakgrunn.push({ t: 'strek', x1: -UTFALL, y1: y, x2: FORMAT.bredde + UTFALL, y2: y, farge: ctx.farger.linje, tykkelse: 0.5 });
        }
    }
    side.elementer.unshift(...bakgrunn);
    if (side.sidetall) {
        const s = stil(ctx, { font: 'sans', storrelse: 7.5, linje: 1.4, rutenett: false, farge: 'dempet' });
        const x = side.venstre ? MARG.ytre : FORMAT.bredde - MARG.ytre - 30;
        const grunnlinje = FORMAT.hoyde - MARG.bunn + 9.5;
        side.elementer.push(tekst(ctx, String(side.nummer), s, x, grunnlinje - s.lh * 0.5 - (s.storrelse / PT) * 0.35, 30,
            side.venstre ? 'venstre' : 'hoyre'));
    }
}

function hilsenside(ctx) {
    const side = nySide(ctx, 'hilsen');
    side.sidetall = true;
    side.linjert = !!ctx.design.rutenett;
    return side;
}

function etikett(ctx, overstyr = {}) {
    return { font: 'sansFet', storrelse: 8, linje: 1.4, store: true, sperring: 1.4, farge: 'aksent', rutenett: false, ...overstyr };
}

function tittelside(ctx, info) {
    const side = nySide(ctx, 'tittel');
    const d = ctx.design;
    const x = 20;
    const b = FORMAT.bredde - 40;
    const hoved = info.navn || info.tittel;
    let y = 64;
    if (info.navn) {
        const e = tekst(ctx, info.tittel, stil(ctx, etikett(ctx)), x, y, b, 'midt');
        side.elementer.push(e);
        y += e.hoyde + 5;
    }
    const stor = { font: d.tittel, storrelse: d.tittel === 'handFet' ? 46 : 32, linje: 1.1, rutenett: false };
    const e2 = tekst(ctx, hoved, stil(ctx, stor), x, y, b, 'midt');
    const e3 = tekst(ctx, String(info.ar), stil(ctx, { font: 'serif', storrelse: 16, linje: 1.2, rutenett: false, farge: 'dempet' }),
        x, y + e2.hoyde + 3, b, 'midt');
    const ystrek = e3.y + e3.hoyde + 14;
    const e4 = tekst(ctx, info.undertittel, stil(ctx, { font: 'sans', storrelse: 9.5, linje: 1.4, rutenett: false, farge: 'dempet' }),
        x, ystrek + 8, b, 'midt');
    side.elementer.push(e2, e3, kortStrek(ctx, ystrek), e4);
}

function kortStrek(ctx, y) {
    const midt = FORMAT.bredde / 2;
    return { t: 'strek', x1: midt - 7, y1: y, x2: midt + 7, y2: y, farge: ctx.farger.aksent, tykkelse: 0.7 };
}

function tallside(ctx, info, hilsener) {
    const side = nySide(ctx, 'tall');
    if (!hilsener.length) return;
    const d = ctx.design;
    const x = 20;
    const b = FORMAT.bredde - 40;
    const bilder = hilsener.filter((h) => h.bilde).length;
    const maaneder = new Map();
    for (const h of hilsener) {
        const m = MANEDER[Number(fraDato(h).slice(5, 7)) - 1];
        maaneder.set(m, (maaneder.get(m) || 0) + 1);
    }
    const travlest = [...maaneder.entries()].sort((a, c) => c[1] - a[1])[0][0];
    const rader = [
        [String(hilsener.length), hilsener.length === 1 ? 'hilsen' : 'hilsener'],
        [String(bilder), bilder === 1 ? 'bilde' : 'bilder'],
        [dagOgManed(fraDato(hilsener[0])), 'første hilsen'],
        [dagOgManed(fraDato(hilsener[hilsener.length - 1])), 'siste hilsen']
    ];
    if (hilsener.length > 2) rader.push([travlest[0].toLocaleUpperCase('nb-NO') + travlest.slice(1), 'flest hilsener']);

    const overskrift = tekst(ctx, info.ar + ' i tall', stil(ctx, { font: d.tittel, storrelse: d.tittel === 'handFet' ? 30 : 20, linje: 1.2, rutenett: false }),
        x, 34, b, 'midt');
    side.elementer.push(overskrift, kortStrek(ctx, overskrift.y + overskrift.hoyde + 7));
    const verdi = stil(ctx, { font: d.tittel, storrelse: d.tittel === 'handFet' ? 30 : 21, linje: 1.15, rutenett: false, farge: 'aksent' });
    const navn = stil(ctx, etikett(ctx, { farge: 'dempet', storrelse: 7.5 }));
    let y = 64;
    for (const [v, n] of rader) {
        const e1 = tekst(ctx, v, verdi, x, y, b, 'midt');
        const e2 = tekst(ctx, n, navn, x, y + e1.hoyde + 1, b, 'midt');
        side.elementer.push(e1, e2);
        y += 23;
    }
}

function forordside(ctx, forord) {
    const side = nySide(ctx, 'forord');
    const d = ctx.design;
    side.linjert = !!d.rutenett;
    const p = innhold(side);
    const overskrift = tekst(ctx, 'Forord', stil(ctx, { font: d.tittel, storrelse: d.tittel === 'handFet' ? 28 : 20, linje: 1.2, rutenett: false }),
        p.x, p.y, p.bredde);
    side.elementer.push(overskrift);
    const start = snapp(ctx, p.y + overskrift.hoyde + 6);
    let e;
    for (const s of storrelser(d.tekst, true)) {
        e = tekst(ctx, forord, stil(ctx, d.tekst, s), p.x, start, p.bredde);
        if (start + e.hoyde <= p.bunn) break;
    }
    if (start + e.hoyde > p.bunn) ctx.advarsler.push('Forordet er for langt for en side og går utenfor margen.');
    side.elementer.push(e);
}

function notatside(ctx) {
    const side = nySide(ctx, 'notater');
    side.sidetall = true;
    const p = innhold(side);
    side.elementer.push(tekst(ctx, 'Notater', stil(ctx, etikett(ctx, { farge: 'dempet' })), p.x, p.y, p.bredde));
    if (ctx.design.rutenett) {
        side.linjert = true;
        return;
    }
    for (let y = p.y + 18; y <= p.bunn; y += 8) {
        side.elementer.push({ t: 'strek', x1: p.x, y1: y, x2: p.x + p.bredde, y2: y, farge: ctx.farger.linje, tykkelse: 0.5 });
    }
}

function kolofon(ctx, info) {
    const side = nySide(ctx, 'kolofon');
    const x = 20;
    const b = FORMAT.bredde - 40;
    side.elementer.push({ t: 'logo', x: FORMAT.bredde / 2 - 8, y: 60, storrelse: 16, farge: ctx.farger.aksent });
    const e1 = tekst(ctx, 'Takk for turen', stil(ctx, { font: 'serif', storrelse: 15, linje: 1.2, rutenett: false }), x, 82, b, 'midt');
    const e2 = tekst(ctx, 'takkforturen.no', stil(ctx, { font: 'sans', storrelse: 9, linje: 1.4, rutenett: false, farge: 'dempet' }),
        x, e1.y + e1.hoyde + 1, b, 'midt');
    const linje = 'Laget av hilsenene i ' + info.tittel.toLocaleLowerCase('nb-NO') + (info.navn ? ' for ' + info.navn : '') + ', ' + info.ar + '.';
    const e3 = tekst(ctx, linje, stil(ctx, { font: 'sans', storrelse: 8.5, linje: 1.45, rutenett: false, farge: 'dempet' }),
        FORMAT.bredde / 2 - 55, e2.y + e2.hoyde + 10, 110, 'midt');
    side.elementer.push(e1, e2, e3);
}

// ---------- Hilsener ----------

function storrelser(def, krymp) {
    const ut = [def.storrelse];
    if (!krymp) return ut;
    for (let s = def.storrelse - 0.5; s >= def.min - 0.001; s -= 0.5) ut.push(Math.round(s * 10) / 10);
    return ut;
}

function hilsenTekst(ctx, h, x, y, maks, storrelse) {
    const d = ctx.design;
    const L = d.rutenett;
    const dato = datoTekst(h);
    const deler = [
        [h.tur || dato, stil(ctx, d.overskrift), L ? 0 : 2.5],
        [h.tekst, stil(ctx, d.tekst, storrelse), L ? 0 : 3.5],
        [(d.navnelinje.prefiks || '') + h.navn + (h.tur ? ' · ' + dato : ''), stil(ctx, d.navnelinje), 0]
    ];
    const elementer = [];
    let yy = y;
    for (const [innholdet, s, gap] of deler) {
        const e = tekst(ctx, innholdet, s, x, yy, maks, 'venstre', h.navn);
        elementer.push(e);
        yy += e.hoyde + gap;
    }
    return { elementer, hoyde: yy - y };
}

function passHilsen(ctx, h, x, y, maks, plass, krymp) {
    let blokk;
    for (const s of storrelser(ctx.design.tekst, krymp)) {
        blokk = hilsenTekst(ctx, h, x, y, maks, s);
        if (blokk.hoyde <= plass + 0.01) return blokk;
    }
    if (!krymp) return null;
    ctx.advarsler.push('Hilsenen fra ' + h.navn + ' er for lang for en side og går utenfor margen.');
    return blokk;
}

function skillelinje(ctx, p, y) {
    const skille = ctx.design.skille;
    if (skille === 'kort') {
        const midt = p.x + p.bredde / 2;
        return [{ t: 'strek', x1: midt - 7, y1: y, x2: midt + 7, y2: y, farge: ctx.farger.aksent, tykkelse: 0.6 }];
    }
    if (skille === 'linje') {
        return [{ t: 'strek', x1: p.x, y1: y, x2: p.x + p.bredde, y2: y, farge: ctx.farger.linje, tykkelse: 0.5 }];
    }
    return [];
}

// Hilsener med bilde starter alltid en ny side. Korte hilsener uten bilde fyller plassen som er igjen.
function leggUtHilsener(ctx, hilsener) {
    const L = ctx.design.rutenett;
    let side = null;
    let y = 0;
    let antall = 0;
    hilsener.forEach((h, i) => {
        if (h.bilde) {
            const folgende = [];
            for (let j = i + 1; j < hilsener.length && !hilsener[j].bilde && folgende.length < ctx.design.perSide - 1; j++) {
                folgende.push(hilsener[j]);
            }
            ({ side, y } = bildeHilsen(ctx, h, folgende));
            antall = 1;
            return;
        }
        if (side && antall < ctx.design.perSide) {
            const p = innhold(side);
            const skille = L || 10;
            const start = snapp(ctx, y + skille);
            const blokk = passHilsen(ctx, h, p.x, start, p.bredde, p.bunn - start, false);
            if (blokk) {
                side.elementer.push(...skillelinje(ctx, p, y + skille / 2), ...blokk.elementer);
                y = start + blokk.hoyde;
                antall++;
                return;
            }
        }
        side = hilsenside(ctx);
        const p = innhold(side);
        const blokk = passHilsen(ctx, h, p.x, p.y, p.bredde, p.bunn - p.y, true);
        side.elementer.push(...blokk.elementer);
        y = p.y + blokk.hoyde;
        antall = 1;
    });
}

// Bildet krymper litt hvis det gir plass til de korte hilsenene som kommer rett etter,
// så de ikke havner alene på en ny side.
function bildeHilsen(ctx, h, folgende) {
    const side = hilsenside(ctx);
    const p = innhold(side);
    const L = ctx.design.rutenett;
    const plassTil = (n) => folgende.slice(0, n).reduce((sum, f) =>
        sum + (L ? 2 * L : 10) + hilsenTekst(ctx, f, p.x, 0, p.bredde, ctx.design.tekst.storrelse).hoyde, 0);
    for (let n = folgende.length; n >= 0; n--) {
        const ekstra = plassTil(n);
        for (const s of storrelser(ctx.design.tekst, n === 0)) {
            const malt = hilsenTekst(ctx, h, p.x, 0, p.bredde, s);
            const bilde = plasserBilde(ctx, p, h, malt.hoyde + ekstra);
            if (!bilde) continue;
            const blokk = hilsenTekst(ctx, h, p.x, bilde.tekstY, p.bredde, s);
            side.elementer.push(...bilde.elementer, ...blokk.elementer);
            return { side, y: bilde.tekstY + blokk.hoyde };
        }
    }
    // Lang tekst: bildet får en side alene, og teksten kommer på neste.
    const alene = plasserBilde(ctx, p, h, null);
    side.elementer.push(...alene.elementer);
    if (alene.utenSidetall) side.sidetall = false;
    const neste = hilsenside(ctx);
    const q = innhold(neste);
    const blokk = passHilsen(ctx, h, q.x, q.y, q.bredde, q.bunn - q.y, true);
    neste.elementer.push(...blokk.elementer);
    return { side: neste, y: q.y + blokk.hoyde };
}

function sjekkOpplosning(ctx, h, w, hoyde) {
    const dpi = Math.min(h.bilde.bredde / (w / 25.4), h.bilde.hoyde / (hoyde / 25.4));
    if (dpi < 150) {
        ctx.advarsler.push('Bildet fra ' + h.navn + ' blir ' + Math.round(dpi) + ' dpi i boka og kan se uskarpt ut.');
    }
}

function plasserBilde(ctx, p, h, tekstHoyde) {
    const alene = tekstHoyde === null;
    const plass = p.bunn - p.y;
    const { bredde: bw, hoyde: bh } = h.bilde;
    const modus = ctx.design.bilde;

    if (modus === 'utfallende') {
        const w = FORMAT.bredde + 2 * UTFALL;
        if (alene) {
            sjekkOpplosning(ctx, h, w, w);
            return { elementer: [{ t: 'bilde', id: h.id, x: -UTFALL, y: -UTFALL, w, h: w, modus: 'dekk' }], utenSidetall: true };
        }
        const bunn = Math.min(FORMAT.hoyde * 0.6, p.bunn - 9 - tekstHoyde);
        if (bunn < 72) return null;
        sjekkOpplosning(ctx, h, w, bunn + UTFALL);
        return { elementer: [{ t: 'bilde', id: h.id, x: -UTFALL, y: -UTFALL, w, h: bunn + UTFALL, modus: 'dekk' }], tekstY: bunn + 9 };
    }

    if (modus === 'polaroid') {
        const kant = 3.5;
        const bunnkant = 11;
        const ramme = alene ? plass - 8 : plass - tekstHoyde - (ctx.design.rutenett || 6) - 9;
        const maksH = ramme - kant - bunnkant;
        if (!alene && maksH < 55) return null;
        const skala = Math.min((p.bredde * 0.72) / bw, maksH / bh);
        const iw = bw * skala;
        const ih = bh * skala;
        const w = iw + 2 * kant;
        const hh = ih + kant + bunnkant;
        const x = p.x + (p.bredde - w) / 2;
        const y = p.y + 4;
        const rot = ctx.bildeTeller++ % 2 ? 1.6 : -1.4;
        sjekkOpplosning(ctx, h, iw, ih);
        return {
            elementer: [
                { t: 'polaroid', id: h.id, x, y, w, h: hh, kant, bunn: bunnkant, rot },
                { t: 'flate', x: x + w / 2 - 15, y: y - 4, w: 30, h: 8, farge: '#e9dcbc', rot: -rot * 2 }
            ],
            tekstY: snapp(ctx, y + hh + 5)
        };
    }

    const maksH = alene ? plass : Math.min(plass * 0.64, plass - tekstHoyde - 7);
    if (!alene && maksH < plass * 0.36) return null;
    const skala = Math.min(p.bredde / bw, maksH / bh);
    const w = bw * skala;
    const hh = bh * skala;
    sjekkOpplosning(ctx, h, w, hh);
    return { elementer: [{ t: 'bilde', id: h.id, x: p.x + (p.bredde - w) / 2, y: p.y, w, h: hh, modus: 'pass' }], tekstY: p.y + hh + 7 };
}

// ---------- Omslag ----------

function planleggOmslag({ plan, fonter, geo, forside }) {
    const design = DESIGN[plan.design];
    const ctx = { design, fonter, farger: plan.farger, advarsler: plan.advarsler };
    const { info, farger } = plan;
    const F = geo.forside;
    const B = geo.bak;
    const R = geo.rygg;
    const el = [];
    const fx = F.x + 14;
    const fb = F.w - 28;
    const navnOgAr = (info.navn ? info.navn + ' · ' : '') + info.ar;

    let lys = farger.blekk;
    if (design.omslag === 'perm') {
        lys = KREM;
        el.push({ t: 'flate', x: 0, y: 0, w: geo.bredde, h: geo.hoyde, farge: farger.perm });
        const tittel = stil(ctx, { font: 'serif', storrelse: forside ? 25 : 32, linje: 1.1, fargeVerdi: lys });
        const navn = stil(ctx, etikett(ctx, { fargeVerdi: lys, storrelse: 8.5 }));
        const ar = stil(ctx, { font: 'serif', storrelse: 15, linje: 1.2, fargeVerdi: lys });
        if (forside) {
            const t = tekst(ctx, info.tittel, tittel, fx, F.y + 22, fb, 'midt');
            el.push(t);
            let over = t.y + t.hoyde;
            if (info.navn) {
                const n = tekst(ctx, info.navn, navn, fx, over + 3, fb, 'midt');
                el.push(n);
                over = n.y + n.hoyde;
            }
            // Bildet midt mellom tittelen og årstallet.
            const under = F.y + F.h - 34;
            const skala = Math.min((F.w - 56) / forside.bilde.bredde, (under - over - 24) / forside.bilde.hoyde);
            const w = forside.bilde.bredde * skala;
            const h = forside.bilde.hoyde * skala;
            const x = F.x + (F.w - w) / 2;
            const y = over + (under - over - h) / 2;
            el.push({ t: 'flate', x: x - 2.2, y: y - 2.2, w: w + 4.4, h: h + 4.4, farge: lys });
            el.push({ t: 'bilde', id: forside.id, x, y, w, h, modus: 'pass' });
        } else {
            el.push({ t: 'ramme', x: F.x + 11, y: F.y + 11, w: F.w - 22, h: F.h - 22, farge: lys, tykkelse: 0.6 });
            const t = tekst(ctx, info.tittel, tittel, fx, F.y + F.h * 0.33, fb, 'midt');
            el.push(t);
            if (info.navn) el.push(tekst(ctx, info.navn, navn, fx, t.y + t.hoyde + 5, fb, 'midt'));
        }
        el.push(tekst(ctx, String(info.ar), ar, fx, F.y + F.h - 34, fb, 'midt'));
    } else if (design.omslag === 'foto') {
        el.push({ t: 'flate', x: 0, y: 0, w: geo.bredde, h: geo.hoyde, farge: HVIT });
        const tittel = stil(ctx, { font: 'sansFet', storrelse: 22, linje: 1.15 });
        const liten = stil(ctx, { font: 'sans', storrelse: 10, linje: 1.4, farge: 'dempet' });
        if (forside) {
            const bunn = F.y + F.h * 0.64;
            el.push({ t: 'bilde', id: forside.id, x: F.x, y: 0, w: geo.bredde - F.x, h: bunn, modus: 'dekk' });
            const t = tekst(ctx, info.tittel, tittel, fx, bunn + 12, fb);
            el.push(t, tekst(ctx, navnOgAr, liten, fx, t.y + t.hoyde + 2, fb));
        } else {
            const ar = tekst(ctx, String(info.ar), stil(ctx, { font: 'sansFet', storrelse: 64, linje: 1, farge: 'aksent' }), fx, F.y + 26, fb);
            const t = tekst(ctx, info.tittel, tittel, fx, ar.y + ar.hoyde + 6, fb);
            el.push(ar, t);
            if (info.navn) el.push(tekst(ctx, info.navn, liten, fx, t.y + t.hoyde + 2, fb));
        }
    } else {
        el.push({ t: 'flate', x: 0, y: 0, w: geo.bredde, h: geo.hoyde, farge: farger.lerret });
        if (forside) {
            const kant = 3.5;
            const bunnkant = 11;
            const skala = Math.min((F.w * 0.55) / forside.bilde.bredde, (F.h * 0.4) / forside.bilde.hoyde);
            const w = forside.bilde.bredde * skala + 2 * kant;
            const h = forside.bilde.hoyde * skala + kant + bunnkant;
            el.push({ t: 'polaroid', id: forside.id, x: F.x + (F.w - w) / 2, y: F.y + 20, w, h, kant, bunn: bunnkant, rot: -2 });
        }
        const lw = 124;
        const lh = 52;
        const lx = F.x + (F.w - lw) / 2;
        const ly = forside ? F.y + F.h - lh - 26 : F.y + (F.h - lh) / 2;
        el.push({ t: 'flate', x: lx, y: ly, w: lw, h: lh, farge: HVIT });
        el.push({ t: 'ramme', x: lx + 3, y: ly + 3, w: lw - 6, h: lh - 6, farge: farger.aksent, tykkelse: 0.9 });
        el.push({ t: 'ramme', x: lx + 4.6, y: ly + 4.6, w: lw - 9.2, h: lh - 9.2, farge: farger.aksent, tykkelse: 0.3 });
        const stor = stil(ctx, { font: 'handFet', storrelse: 32, linje: 1.1, rutenett: false });
        const liten = stil(ctx, { font: 'hand', storrelse: 18, linje: 1.2, rutenett: false });
        const malt = tekst(ctx, info.tittel, stor, 0, 0, lw - 16).hoyde + 1 + liten.lh;
        const t = tekst(ctx, info.tittel, stor, lx + 8, ly + (lh - malt) / 2, lw - 16, 'midt');
        el.push(t, tekst(ctx, navnOgAr, liten, lx + 8, t.y + t.hoyde + 1, lw - 16, 'midt'));
    }

    // Baksiden: logoen øverst, og den nederste delen fri for strekkoden Gelato trykker.
    const logoFarge = design.omslag === 'perm' ? KREM : farger.blekk;
    const bx = B.x + 14;
    const bb = B.w - 28;
    el.push({ t: 'logo', x: B.x + B.w / 2 - 5, y: B.y + 26, storrelse: 10, farge: logoFarge });
    const ord = tekst(ctx, 'Takk for turen', stil(ctx, { font: 'serif', storrelse: 11, linje: 1.2, rutenett: false, fargeVerdi: logoFarge }), bx, B.y + 39, bb, 'midt');
    el.push(ord, tekst(ctx, 'takkforturen.no', stil(ctx, { font: 'sans', storrelse: 7.5, linje: 1.4, rutenett: false, fargeVerdi: logoFarge }),
        bx, ord.y + ord.hoyde + 0.5, bb, 'midt'));

    if (R.w >= 8) {
        const font = fonter.sansFet;
        const ryggtekst = vask(info.tittel + ' ' + info.ar + (info.navn ? ' · ' + info.navn : ''), font, ctx);
        el.push({ t: 'ryggtekst', x: R.x + R.w / 2, y: R.y + R.h / 2, tekst: ryggtekst, font: 'sansFet',
            storrelse: Math.min(9, R.w * PT * 0.45), farge: design.omslag === 'perm' ? KREM : farger.blekk });
    }
    return el;
}

// ---------- Tegning ----------

function farge(hex) {
    const n = parseInt(hex.slice(1), 16);
    return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function innside(doc) {
    const s = (FORMAT.bredde + 2 * UTFALL) * PT;
    const side = doc.addPage([s, (FORMAT.hoyde + 2 * UTFALL) * PT]);
    side.setBleedBox(0, 0, s, (FORMAT.hoyde + 2 * UTFALL) * PT);
    side.setTrimBox(UTFALL * PT, UTFALL * PT, FORMAT.bredde * PT, FORMAT.hoyde * PT);
    return side;
}

function tegnInnside(pdfSide, side, ctx) {
    const geo = { off: UTFALL, hoyde: FORMAT.hoyde + 2 * UTFALL };
    tegn(pdfSide, side.elementer, ctx, geo);
    if (ctx.hjelpelinjer) {
        const p = innhold(side);
        tegn(pdfSide, [
            { t: 'ramme', x: 0, y: 0, w: FORMAT.bredde, h: FORMAT.hoyde, farge: '#ff00ff', tykkelse: 0.4 },
            { t: 'ramme', x: p.x, y: p.y, w: p.bredde, h: p.bunn - p.y, farge: '#00b4ff', tykkelse: 0.4 }
        ], ctx, geo);
    }
}

function omslagslinjer(pdfSide, geo) {
    const linjer = [
        { t: 'ramme', x: geo.ombrett, y: geo.ombrett, w: geo.bredde - 2 * geo.ombrett, h: geo.hoyde - 2 * geo.ombrett, farge: '#ff00ff', tykkelse: 0.5 },
        { t: 'ramme', ...geo.bak, farge: '#00b4ff', tykkelse: 0.5 },
        { t: 'ramme', ...geo.rygg, farge: '#ff00ff', tykkelse: 0.5 },
        { t: 'ramme', ...geo.forside, farge: '#00b4ff', tykkelse: 0.5 }
    ];
    tegn(pdfSide, linjer, { farger: {} }, { off: 0, hoyde: geo.hoyde });
}

function tegn(side, elementer, ctx, geo) {
    const X = (x) => (x + geo.off) * PT;
    const Y = (y) => (geo.hoyde - (y + geo.off)) * PT;
    for (const e of elementer) {
        if (e.t === 'flate') {
            rektangel(side, X(e.x), Y(e.y + e.h), e.w * PT, e.h * PT, { color: farge(e.farge) }, e.rot);
        } else if (e.t === 'ramme') {
            side.drawRectangle({ x: X(e.x), y: Y(e.y + e.h), width: e.w * PT, height: e.h * PT, borderColor: farge(e.farge), borderWidth: e.tykkelse });
        } else if (e.t === 'strek') {
            side.drawLine({ start: { x: X(e.x1), y: Y(e.y1) }, end: { x: X(e.x2), y: Y(e.y2) }, thickness: e.tykkelse, color: farge(e.farge) });
        } else if (e.t === 'tekst') {
            tegnTekst(side, e, ctx, X, Y);
        } else if (e.t === 'ryggtekst') {
            const font = ctx.fonter[e.font];
            const w = enhetsbredde(font, e.tekst) * e.storrelse;
            side.drawText(e.tekst, {
                x: X(e.x) - e.storrelse * 0.35, y: Y(e.y) + w / 2, size: e.storrelse, font, color: farge(e.farge), rotate: degrees(-90)
            });
        } else if (e.t === 'bilde') {
            tegnBilde(side, ctx.bilder.get(e.id), X(e.x), Y(e.y + e.h), e.w * PT, e.h * PT, e.modus);
        } else if (e.t === 'polaroid') {
            tegnPolaroid(side, e, ctx.bilder.get(e.id), X, Y);
        } else if (e.t === 'logo') {
            tegnLogo(side, e, X, Y);
        }
    }
}

function tegnTekst(side, e, ctx, X, Y) {
    const font = ctx.fonter[e.font];
    const storMm = e.storrelse / PT;
    e.linjer.forEach((linje, i) => {
        if (!linje) return;
        const w = bredde(linje, font, e.storrelse, e.sperring);
        let x = e.x;
        if (e.justering === 'midt') x += (e.bredde - w) / 2;
        else if (e.justering === 'hoyre') x += e.bredde - w;
        const grunnlinje = e.y + i * e.lh + e.lh * 0.5 + storMm * 0.35;
        if (e.sperring) side.pushOperators(setCharacterSpacing(e.sperring));
        side.drawText(linje, { x: X(x), y: Y(grunnlinje), size: e.storrelse, font, color: farge(e.farge) });
        if (e.sperring) side.pushOperators(setCharacterSpacing(0));
    });
}

// pdf-lib roterer rundt nedre venstre hjørne, så vi regner ut hvor hjørnet må ligge
// for at elementet skal rotere rundt sitt eget sentrum.
function hjorne(cx, cy, w, h, rot) {
    const r = rot * Math.PI / 180;
    return [cx - (w / 2) * Math.cos(r) + (h / 2) * Math.sin(r), cy - (w / 2) * Math.sin(r) - (h / 2) * Math.cos(r)];
}

function rektangel(side, x, y, w, h, valg, rot = 0) {
    if (!rot) {
        side.drawRectangle({ x, y, width: w, height: h, ...valg });
        return;
    }
    const [rx, ry] = hjorne(x + w / 2, y + h / 2, w, h, rot);
    side.drawRectangle({ x: rx, y: ry, width: w, height: h, rotate: degrees(rot), ...valg });
}

function tegnBilde(side, bilde, x, y, w, h, modus) {
    if (modus === 'pass') {
        const s = Math.min(w / bilde.width, h / bilde.height);
        const bw = bilde.width * s;
        const bh = bilde.height * s;
        side.drawImage(bilde, { x: x + (w - bw) / 2, y: y + (h - bh) / 2, width: bw, height: bh });
        return;
    }
    // Dekk: fyll hele boksen og skjær bort det som stikker utenfor, mest nedenfra, der ansikter sjelden er.
    const s = Math.max(w / bilde.width, h / bilde.height);
    const bw = bilde.width * s;
    const bh = bilde.height * s;
    side.pushOperators(pushGraphicsState(), rectangle(x, y, w, h), clip(), endPath());
    side.drawImage(bilde, { x: x + (w - bw) / 2, y: y + h - bh + (bh - h) * 0.4, width: bw, height: bh });
    side.pushOperators(popGraphicsState());
}

function tegnPolaroid(side, e, bilde, X, Y) {
    const w = e.w * PT;
    const h = e.h * PT;
    const cx = X(e.x + e.w / 2);
    const cy = Y(e.y + e.h / 2);
    rektangel(side, cx - w / 2 + 0.8 * PT, cy - h / 2 - 1 * PT, w, h, { color: farge('#d6cdbd') }, e.rot);
    rektangel(side, cx - w / 2, cy - h / 2, w, h, { color: farge(HVIT) }, e.rot);
    const iw = (e.w - 2 * e.kant) * PT;
    const ih = (e.h - e.kant - e.bunn) * PT;
    const dy = ((e.bunn - e.kant) / 2) * PT;
    const r = e.rot * Math.PI / 180;
    const [x, y] = hjorne(cx - dy * Math.sin(r), cy + dy * Math.cos(r), iw, ih, e.rot);
    side.drawImage(bilde, { x, y, width: iw, height: ih, rotate: degrees(e.rot) });
}

const LOGO_RAMME = 'M8.5 1.5h15a7 7 0 0 1 7 7v15a7 7 0 0 1-7 7h-15a7 7 0 0 1-7-7v-15a7 7 0 0 1 7-7z';
const LOGO_HJERTE = 'M16 23.5c-6-4.6-8-7.6-8-10.4 0-2.4 1.8-4.1 4-4.1 1.6 0 3 .9 4 2.4 1-1.5 2.4-2.4 4-2.4 2.2 0 4 1.7 4 4.1 0 2.8-2 5.8-8 10.4z';

function tegnLogo(side, e, X, Y) {
    const skala = (e.storrelse * PT) / 32;
    const plass = { x: X(e.x), y: Y(e.y), scale: skala };
    side.drawSvgPath(LOGO_RAMME, { ...plass, borderColor: farge(e.farge), borderWidth: 1.6 });
    side.drawSvgPath(LOGO_HJERTE, { ...plass, color: farge(e.farge) });
}
