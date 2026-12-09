// Forhåndsvisning av årboka på eiersiden. Sidene planlegges av den samme motoren som lager
// PDF-en, med de samme skriftene, og tegnes her som SVG i millimeter.
import { DESIGN, FONTFILER, FORMAT, lagFonter, planlegg } from './arbok.js?v=2';

export { DESIGN, FORMAT, planlegg };

const NS = 'http://www.w3.org/2000/svg';
const PT = 72 / 25.4;
const FAMILIE = {
    serif: 'arbok-serif',
    sans: 'arbok-sans',
    sansFet: 'arbok-sans-fet',
    hand: 'arbok-hand',
    handFet: 'arbok-hand-fet'
};
const LOGO_RAMME = 'M8.5 1.5h15a7 7 0 0 1 7 7v15a7 7 0 0 1-7 7h-15a7 7 0 0 1-7-7v-15a7 7 0 0 1 7-7z';
const LOGO_HJERTE = 'M16 23.5c-6-4.6-8-7.6-8-10.4 0-2.4 1.8-4.1 4-4.1 1.6 0 3 .9 4 2.4 1-1.5 2.4-2.4 4-2.4 2.2 0 4 1.7 4 4.1 0 2.8-2 5.8-8 10.4z';

// Skriftene hentes som filer, så pdf-lib kan måle teksten og nettleseren kan tegne den med de samme glyfene.
export async function lastFonter() {
    const filer = {};
    await Promise.all(Object.entries(FONTFILER).map(async ([navn, fil]) => {
        const svar = await fetch('/arbok/fonter/' + fil);
        if (!svar.ok) throw new Error('Fikk ikke hentet skriftene til årboka.');
        filer[navn] = new Uint8Array(await svar.arrayBuffer());
    }));
    await Promise.all(Object.entries(filer).map(async ([navn, bytes]) => {
        const skrift = new FontFace(FAMILIE[navn], bytes.slice());
        document.fonts.add(await skrift.load());
    }));
    return lagFonter(filer);
}

function lag(tag, attributter = {}) {
    const e = document.createElementNS(NS, tag);
    for (const [navn, verdi] of Object.entries(attributter)) e.setAttribute(navn, verdi);
    return e;
}

const rund = (n) => Math.round(n * 100) / 100;
const roter = (rot, cx, cy) => 'rotate(' + rund(-rot) + ' ' + rund(cx) + ' ' + rund(cy) + ')';

// bilde(element, id) kalles for hvert bilde, så eiersiden kan hente det når siden blir synlig.
function tegnElementer(svg, elementer, bilde, mal) {
    for (const e of elementer) {
        if (e.t === 'flate') {
            const r = lag('rect', { x: rund(e.x), y: rund(e.y), width: rund(e.w), height: rund(e.h), fill: e.farge });
            if (e.rot) r.setAttribute('transform', roter(e.rot, e.x + e.w / 2, e.y + e.h / 2));
            svg.append(r);
        } else if (e.t === 'ramme') {
            svg.append(lag('rect', {
                x: rund(e.x), y: rund(e.y), width: rund(e.w), height: rund(e.h), fill: 'none', stroke: e.farge, 'stroke-width': rund(e.tykkelse / PT)
            }));
        } else if (e.t === 'strek') {
            svg.append(lag('line', {
                x1: rund(e.x1), y1: rund(e.y1), x2: rund(e.x2), y2: rund(e.y2), stroke: e.farge, 'stroke-width': rund(e.tykkelse / PT)
            }));
        } else if (e.t === 'tekst') {
            tegnTekst(svg, e);
        } else if (e.t === 'ryggtekst') {
            const s = e.storrelse / PT;
            const x = e.x - s * 0.35;
            const t = lag('text', {
                x: rund(x), y: rund(e.y), 'font-family': FAMILIE[e.font], 'font-size': rund(s), fill: e.farge,
                'text-anchor': 'middle', transform: 'rotate(90 ' + rund(x) + ' ' + rund(e.y) + ')'
            });
            t.textContent = e.tekst;
            svg.append(t);
        } else if (e.t === 'bilde') {
            svg.append(tegnBilde(e, bilde, mal));
        } else if (e.t === 'polaroid') {
            const g = lag('g', { transform: roter(e.rot, e.x + e.w / 2, e.y + e.h / 2) });
            g.append(
                lag('rect', { x: rund(e.x + 0.8), y: rund(e.y + 1), width: rund(e.w), height: rund(e.h), fill: '#d6cdbd' }),
                lag('rect', { x: rund(e.x), y: rund(e.y), width: rund(e.w), height: rund(e.h), fill: '#ffffff' })
            );
            const img = lag('image', {
                x: rund(e.x + e.kant), y: rund(e.y + e.kant), width: rund(e.w - 2 * e.kant), height: rund(e.h - e.kant - e.bunn),
                preserveAspectRatio: 'none'
            });
            bilde(img, e.id);
            g.append(img);
            svg.append(g);
        } else if (e.t === 'logo') {
            const g = lag('g', { transform: 'translate(' + rund(e.x) + ' ' + rund(e.y) + ') scale(' + rund(e.storrelse / 32) + ')' });
            g.append(
                lag('path', { d: LOGO_RAMME, fill: 'none', stroke: e.farge, 'stroke-width': 1.6 }),
                lag('path', { d: LOGO_HJERTE, fill: e.farge })
            );
            svg.append(g);
        }
    }
}

function tegnTekst(svg, e) {
    const s = e.storrelse / PT;
    const sperring = e.sperring / PT;
    let x = e.x;
    let anker = 'start';
    // SVG legger sperringen også etter siste tegn, så midtstilt tekst flyttes en halv sperring tilbake.
    if (e.justering === 'midt') {
        x += e.bredde / 2 + sperring / 2;
        anker = 'middle';
    } else if (e.justering === 'hoyre') {
        x += e.bredde + sperring;
        anker = 'end';
    }
    e.linjer.forEach((linje, i) => {
        if (!linje) return;
        const t = lag('text', {
            x: rund(x), y: rund(e.y + i * e.lh + e.lh * 0.5 + s * 0.35),
            'font-family': FAMILIE[e.font], 'font-size': rund(s), fill: e.farge, 'text-anchor': anker
        });
        if (sperring) t.setAttribute('letter-spacing', rund(sperring));
        t.textContent = linje;
        svg.append(t);
    });
}

// «dekk» fyller hele boksen og skjærer bort mest nedenfra, slik PDF-en gjør.
function tegnBilde(e, bilde, mal) {
    const img = lag('image', { preserveAspectRatio: 'none' });
    bilde(img, e.id);
    const dim = mal(e.id);
    if (e.modus === 'pass' || !dim) {
        img.setAttribute('preserveAspectRatio', e.modus === 'pass' ? 'xMidYMid meet' : 'xMidYMid slice');
        for (const [k, v] of [['x', e.x], ['y', e.y], ['width', e.w], ['height', e.h]]) img.setAttribute(k, rund(v));
        if (e.modus === 'pass') return img;
        const boks = lag('svg', { x: rund(e.x), y: rund(e.y), width: rund(e.w), height: rund(e.h), viewBox: [e.x, e.y, e.w, e.h].map(rund).join(' ') });
        boks.append(img);
        return boks;
    }
    const s = Math.max(e.w / dim.bredde, e.h / dim.hoyde);
    const bw = dim.bredde * s;
    const bh = dim.hoyde * s;
    for (const [k, v] of [['x', (e.w - bw) / 2], ['y', -(bh - e.h) * 0.4], ['width', bw], ['height', bh]]) img.setAttribute(k, rund(v));
    const boks = lag('svg', { x: rund(e.x), y: rund(e.y), width: rund(e.w), height: rund(e.h), viewBox: '0 0 ' + rund(e.w) + ' ' + rund(e.h) });
    boks.append(img);
    return boks;
}

export function tegnSide(side, { bilde, mal, etikett }) {
    const svg = lag('svg', { viewBox: '0 0 ' + FORMAT.bredde + ' ' + FORMAT.hoyde, role: 'img', 'aria-label': etikett });
    svg.append(lag('rect', { width: FORMAT.bredde, height: FORMAT.hoyde, fill: '#ffffff' }));
    tegnElementer(svg, side.elementer, bilde, mal);
    return svg;
}

// Omslaget slik det ser ut på den ferdige boka: bakside, rygg og forside, uten det som brettes rundt pappen.
export function tegnOmslag(elementer, geo, { bilde, mal, etikett }) {
    const x = geo.bak.x;
    const w = geo.forside.x + geo.forside.w - x;
    const svg = lag('svg', { viewBox: [x, geo.bak.y, w, geo.bak.h].map(rund).join(' '), role: 'img', 'aria-label': etikett });
    tegnElementer(svg, elementer, bilde, mal);
    return svg;
}
