#!/usr/bin/env node
// Lager printfiler (3MF) til et skilt: plate, hevet lag og fot, med den ekte QR-koden.
// Bruk: npm run skilt3d -- --kode <skiltkode> --type hytte|bat|utleie [--stil norsk|moderne] [--navn "Fjellro"]
//           [--lys krem] [--mork rod] [--fot] [--stl] [--bredde 150] [--plate 3] [--hevet 0.8] [--ut mappe]
// Eller rett fra en forhåndsbestilling: npm run skilt3d -- --forhand <nummer> --lokal | --prod
//           Valgene hentes fra bestillingen. Første gang opprettes skiltet, og eierkortet vises og lagres
//           i eierkort.lokal.txt (hemmelig, ikke i git).
// Tegningen kommer fra public/skilt.js, den samme som forsiden bruker. Den gjengis i en nettleser som er
// installert (Chrome, Brave eller Edge; NETTLESER i miljøet velger en annen), og omrisset blir til modellen.
// Filene havner i utskrift/skilt-<kode>/, sammen med se-modellen.html som viser dem i nettleseren (verktoy/vis3mf.html
// med filene lagt inn). Koden på dem kan skannes, så de skal ikke ut på nettsiden.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import vm from 'node:vm';
import { crc32, deflateRawSync, inflateSync } from 'node:zlib';
import { qrMatrise } from './qr.mjs';

const ROT = join(dirname(fileURLToPath(import.meta.url)), '..');
const Skilt = vm.runInNewContext(readFileSync(join(ROT, 'public/skilt.js'), 'utf8') + '\nSkilt');

// Ordet og de to formene for hver type. Samme som i VARIANTER i public/script.js.
const TYPER = {
    hytte: { ord: 'HYTTEBOK', former: ['norsk', 'moderne'] },
    bat: { ord: 'LOGGBOK', former: ['kuoye', 'dekk'] },
    utleie: { ord: 'VELKOMMEN', former: ['hus', 'staende'] }
};
const NETTLESERE = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
];
const ENHETER = 300;        // bredden på tegningen
const PIKSLER = 10;         // piksler per enhet når tegningen gjengis: 0,05 mm per piksel på et skilt på 150 mm
const FOT = { bredde: 104, dybde: 42, helning: 8, bunn: 5, forkant: 6, rygg: 30, klaring: 0.4 };

const { values: valg } = parseArgs({
    options: {
        kode: { type: 'string' },
        domene: { type: 'string', default: 'https://takkforturen.no' },
        type: { type: 'string' },
        stil: { type: 'string', default: 'norsk' },
        navn: { type: 'string', default: '' },
        lys: { type: 'string' },
        mork: { type: 'string' },
        fot: { type: 'boolean', default: false },
        stl: { type: 'boolean', default: false },
        forhand: { type: 'string' },
        lokal: { type: 'boolean', default: false },
        prod: { type: 'boolean', default: false },
        bredde: { type: 'string', default: '150' },
        plate: { type: 'string', default: '3' },
        hevet: { type: 'string', default: '0.8' },
        ut: { type: 'string' }
    }
});

function stopp(tekst) {
    console.error(tekst);
    process.exit(1);
}

// ---------- Tegningen som bilde ----------

function skrifter() {
    const css = readFileSync(join(ROT, 'public/styles.css'), 'utf8');
    return (css.match(/@font-face\s*\{[^}]*\}/g) || [])
        .filter((f) => /Young Serif|Instrument Sans/.test(f))
        .map((f) => f.replace(/url\("(fonter\/[^"]+)"\)/, (_, fil) => 'url("data:font/woff2;base64,' + readFileSync(join(ROT, 'public', fil)).toString('base64') + '")'))
        .join('\n');
}

function lesPng(buf) {
    let pos = 8, w = 0, h = 0, kanaler = 0;
    const biter = [];
    while (pos < buf.length) {
        const lengde = buf.readUInt32BE(pos), navn = buf.toString('latin1', pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + lengde);
        if (navn === 'IHDR') {
            w = data.readUInt32BE(0);
            h = data.readUInt32BE(4);
            kanaler = data[9] === 6 ? 4 : data[9] === 2 ? 3 : 0;
            if (data[8] !== 8 || !kanaler || data[12]) throw new Error('Bildet fra nettleseren har et format verktøyet ikke leser.');
        }
        if (navn === 'IDAT') biter.push(data);
        pos += 12 + lengde;
    }
    const raa = inflateSync(Buffer.concat(biter)), linje = w * kanaler, piksler = new Uint8Array(w * h * 4);
    let forrige = new Uint8Array(linje);
    for (let y = 0; y < h; y++) {
        const filter = raa[y * (linje + 1)], rad = Uint8Array.from(raa.subarray(y * (linje + 1) + 1, (y + 1) * (linje + 1)));
        for (let i = 0; i < linje; i++) {
            const a = i >= kanaler ? rad[i - kanaler] : 0, b = forrige[i], c = i >= kanaler ? forrige[i - kanaler] : 0;
            let p = 0;
            if (filter === 1) p = a;
            else if (filter === 2) p = b;
            else if (filter === 3) p = (a + b) >> 1;
            else if (filter === 4) {
                const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
                p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
            }
            rad[i] = (rad[i] + p) & 255;
        }
        for (let x = 0; x < w; x++) {
            piksler[(y * w + x) * 4] = rad[x * kanaler];
            piksler[(y * w + x) * 4 + 1] = rad[x * kanaler + 1];
            piksler[(y * w + x) * 4 + 2] = rad[x * kanaler + 2];
            piksler[(y * w + x) * 4 + 3] = kanaler === 4 ? rad[x * kanaler + 3] : 255;
        }
        forrige = rad;
    }
    return { w, h, piksler };
}

// Gjengir SVG-innhold i en nettleser uten vindu og gir bildet tilbake. bakgrunn er en CSS-farge.
function gjengi(arbeid, navn, innhold, hoyde, piksler, bakgrunn) {
    const nettlesere = process.env.NETTLESER ? [process.env.NETTLESER] : NETTLESERE.filter((n) => existsSync(n));
    if (!nettlesere.length) stopp('Fant ingen nettleser til å gjengi tegningen. Installer Chrome, Edge eller Brave, eller sett NETTLESER til programmet.');
    const w = ENHETER * piksler, h = hoyde * piksler, side = join(arbeid, navn + '.html'), bilde = join(arbeid, navn + '.png');
    writeFileSync(side, '<!doctype html><meta charset="utf-8"><style>' + skrifter() + 'html,body{margin:0;background:' + bakgrunn + '}svg{display:block}</style>' +
        '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + ENHETER + ' ' + hoyde + '">' + innhold + '</svg>');
    // Ikke alle nettlesere svarer uten vindu, så de prøves etter tur.
    for (const nettleser of nettlesere) {
        spawnSync(nettleser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
            '--force-device-scale-factor=1', '--default-background-color=00000000', '--virtual-time-budget=4000', '--user-data-dir=' + join(arbeid, 'profil'),
            '--window-size=' + w + ',' + h, '--screenshot=' + bilde, pathToFileURL(side).href], { timeout: 45000, stdio: 'ignore' });
        if (existsSync(bilde)) break;
    }
    if (!existsSync(bilde)) stopp('Ingen av nettleserne laget noe bilde: ' + nettlesere.join(', ') + '.');
    const png = lesPng(readFileSync(bilde));
    if (png.w !== w || png.h !== h) stopp('Bildet fra nettleseren har feil størrelse: ' + png.w + ' x ' + png.h + ', ventet ' + w + ' x ' + h + '.');
    return { png, bilde };
}

// ---------- Fra bilde til omriss ----------

// Omrisset der feltet krysser 0,5, med plass mellom pikslene. Gir lukkede ringer i pikselkoordinater.
function omriss(felt, w, h) {
    const W = w + 2, H = h + 2, g = new Float32Array(W * H);
    for (let y = 0; y < h; y++) g.set(felt.subarray(y * w, (y + 1) * w), (y + 1) * W + 1);
    // En kant har nummer 2 * celle når den går bortover fra cellen, og 2 * celle + 1 når den går nedover.
    const neste = new Map(), punkter = new Map();
    const punkt = (id) => {
        let p = punkter.get(id);
        if (p) return p;
        const celle = id >> 1, x = celle % W, y = (celle - x) / W, a = g[celle], b = g[celle + (id & 1 ? W : 1)], t = (0.5 - a) / (b - a);
        p = id & 1 ? [x, y + t] : [x + t, y];
        punkter.set(id, p);
        return p;
    };
    // Streken går alltid med flaten på samme side. (hx, hy) er et hjørne, og inne sier om det ligger i flaten.
    const strek = (e1, e2, hx, hy, inne) => {
        const p = punkt(e1), q = punkt(e2);
        if (((q[0] - p[0]) * (hy - p[1]) - (q[1] - p[1]) * (hx - p[0]) > 0) === inne) neste.set(e1, e2);
        else neste.set(e2, e1);
    };
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
        const i = y * W + x, tl = g[i] >= 0.5, tr = g[i + 1] >= 0.5, bl = g[i + W] >= 0.5, br = g[i + W + 1] >= 0.5;
        const sak = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0);
        if (sak === 0 || sak === 15) continue;
        const topp = 2 * i, bunn = 2 * (i + W), venstre = 2 * i + 1, hoyre = 2 * (i + 1) + 1;
        const midt = (g[i] + g[i + 1] + g[i + W] + g[i + W + 1]) / 4 >= 0.5;
        if (sak === 1 || sak === 14) strek(venstre, bunn, x, y + 1, sak === 1);
        else if (sak === 2 || sak === 13) strek(bunn, hoyre, x + 1, y + 1, sak === 2);
        else if (sak === 4 || sak === 11) strek(topp, hoyre, x + 1, y, sak === 4);
        else if (sak === 8 || sak === 7) strek(venstre, topp, x, y, sak === 8);
        else if (sak === 3 || sak === 12) strek(venstre, hoyre, x, y + 1, sak === 3);
        else if (sak === 6 || sak === 9) strek(topp, bunn, x + 1, y, sak === 6);
        else if ((sak === 5) === midt) {
            // To hjørner på skrå: flaten henger sammen gjennom midten, og de to andre hjørnene skilles ut.
            strek(venstre, topp, x, y, sak !== 5);
            strek(bunn, hoyre, x + 1, y + 1, sak !== 5);
        } else {
            strek(topp, hoyre, x + 1, y, sak === 5);
            strek(venstre, bunn, x, y + 1, sak === 5);
        }
    }
    const ringer = [], brukt = new Set();
    for (const start of neste.keys()) {
        if (brukt.has(start)) continue;
        const ring = [];
        let k = start;
        do {
            brukt.add(k);
            const p = punkt(k);
            ring.push([p[0] - 0.5, p[1] - 0.5]);
            k = neste.get(k);
        } while (k !== start && k !== undefined);
        if (k === undefined) throw new Error('Et omriss lukket seg ikke.');
        ringer.push(ring);
    }
    return ringer;
}

// Tar bort punkter som ligger nærmere linja mellom naboene enn toleransen.
function forenkle(ring, toleranse) {
    const n = ring.length;
    if (n < 6) return ring;
    let fjern = 0, lengst = -1;
    for (let i = 1; i < n; i++) {
        const d = (ring[i][0] - ring[0][0]) ** 2 + (ring[i][1] - ring[0][1]) ** 2;
        if (d > lengst) { lengst = d; fjern = i; }
    }
    const behold = new Uint8Array(n), bunke = [[0, fjern], [fjern, n]];
    behold[0] = behold[fjern] = 1;
    while (bunke.length) {
        const [a, b] = bunke.pop(), A = ring[a], B = ring[b % n], dx = B[0] - A[0], dy = B[1] - A[1], l2 = dx * dx + dy * dy;
        let storst = toleranse * toleranse, hvor = -1;
        for (let i = a + 1; i < b; i++) {
            const px = ring[i][0] - A[0], py = ring[i][1] - A[1], t = l2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / l2)) : 0;
            const d = (px - t * dx) ** 2 + (py - t * dy) ** 2;
            if (d > storst) { storst = d; hvor = i; }
        }
        if (hvor >= 0) {
            behold[hvor] = 1;
            bunke.push([a, hvor], [hvor, b]);
        }
    }
    return ring.filter((_, i) => behold[i]);
}

const kryss = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

function areal(ring) {
    let sum = 0;
    for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        sum += a[0] * b[1] - b[0] * a[1];
    }
    return sum / 2;
}

function inneI(p, ring) {
    let inne = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i], b = ring[j];
        if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + (p[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1])) inne = !inne;
    }
    return inne;
}

// Ringene blir flater med hull: annenhver ring innover er kanten på en flate og kanten på et hull.
// Ytterkanter går mot klokka og hull med klokka.
function flater(ringer) {
    const liste = ringer.map((ring) => {
        const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
        return { ring, areal: Math.abs(areal(ring)), boks: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], dybde: 0, hull: [] };
    }).sort((a, b) => b.areal - a.areal);
    const ut = [];
    liste.forEach((r, i) => {
        const p = r.ring[0];
        let mor = null;
        for (let j = i - 1; j >= 0 && !mor; j--) {
            const m = liste[j];
            if (p[0] >= m.boks[0] && p[0] <= m.boks[2] && p[1] >= m.boks[1] && p[1] <= m.boks[3] && inneI(p, m.ring)) mor = m;
        }
        r.dybde = mor ? mor.dybde + 1 : 0;
        const motKlokka = areal(r.ring) > 0;
        if (r.dybde % 2 === 0) {
            if (!motKlokka) r.ring.reverse();
            ut.push(r);
        } else {
            if (motKlokka) r.ring.reverse();
            mor.hull.push(r.ring);
        }
    });
    return ut.map((r) => ({ ytre: r.ring, hull: r.hull }));
}

// Feltet blir flater i millimeter, med y oppover. Flekker mindre enn 0,15 x 0,15 mm tas bort.
function flaterAvFelt(felt, w, h, mm) {
    const ringer = omriss(felt, w, h)
        .map((ring) => forenkle(ring, 0.3).map((p) => [p[0] * mm, (h - p[1]) * mm]))
        .filter((ring) => ring.length >= 3 && Math.abs(areal(ring)) > 0.0225);
    return flater(ringer);
}

// ---------- Fra flater til trekanter ----------

// Deler en flate med hull i trekanter (øreklipping). Gir punktene og trekantene som numre i punktlista.
function trekanter(flate) {
    const V = flate.ytre.slice();
    let rekke = V.map((_, i) => i);
    const hull = flate.hull.map((ring) => {
        const start = V.length;
        ring.forEach((p) => V.push(p));
        let hoyre = start;
        for (let i = start; i < V.length; i++) if (V[i][0] > V[hoyre][0]) hoyre = i;
        return { start, antall: ring.length, hoyre };
    }).sort((a, b) => V[b.hoyre][0] - V[a.hoyre][0]);

    // Hvert hull kobles til ytterkanten med en bro fra hullets punkt lengst til høyre.
    for (const h of hull) {
        const M = V[h.hoyre], n = rekke.length;
        let kant = -1, x = Infinity;
        for (let k = 0; k < n; k++) {
            const a = V[rekke[k]], b = V[rekke[(k + 1) % n]];
            if (a[1] > M[1] || b[1] < M[1] || a[1] === b[1]) continue;
            const kx = a[0] + (M[1] - a[1]) / (b[1] - a[1]) * (b[0] - a[0]);
            if (kx >= M[0] && kx < x) { x = kx; kant = k; }
        }
        if (kant < 0) throw new Error('Fant ingen kant å koble et hull til.');
        const a = V[rekke[kant]], b = V[rekke[(kant + 1) % n]];
        let plass = a[1] === M[1] ? kant : b[1] === M[1] ? (kant + 1) % n : a[0] > b[0] ? kant : (kant + 1) % n;
        // Ligger et annet punkt i trekanten mellom hullet, treffpunktet og kantens ende, er det i veien.
        // Da går broen til det av dem som ligger nærmest strålen. Et punkt som alt har en bro står flere
        // ganger i rekka, og broen må inn der hullet ses fra, altså mellom de to kantene som vender mot det.
        const I = [x, M[1]], P = V[rekke[plass]], mal = rekke[plass], snu = kryss(M, I, P) < 0;
        let best = Infinity, lengde = Infinity, valgt = -1;
        for (let j = 0; j < n; j++) {
            const q = V[rekke[j]];
            if (q[0] <= M[0]) continue;
            if (rekke[j] !== mal) {
                const k1 = kryss(M, I, q), k2 = kryss(I, P, q), k3 = kryss(P, M, q);
                if (snu ? (k1 > 0 || k2 > 0 || k3 > 0) : (k1 < 0 || k2 < 0 || k3 < 0)) continue;
            }
            const f = V[rekke[(j + n - 1) % n]], e = V[rekke[(j + 1) % n]];
            const apen = kryss(f, q, e) > 0 ? kryss(f, q, M) > 0 && kryss(q, e, M) > 0 : kryss(f, q, M) > 0 || kryss(q, e, M) > 0;
            if (!apen) continue;
            const vinkel = Math.abs(q[1] - M[1]) / (q[0] - M[0]), d = (q[0] - M[0]) ** 2 + (q[1] - M[1]) ** 2;
            if (vinkel < best || (vinkel === best && d < lengde)) { best = vinkel; lengde = d; valgt = j; }
        }
        if (valgt >= 0) plass = valgt;
        const runde = [];
        for (let i = 0; i <= h.antall; i++) runde.push(h.start + (h.hoyre - h.start + i) % h.antall);
        rekke = rekke.slice(0, plass + 1).concat(runde, [rekke[plass]], rekke.slice(plass + 1));
    }

    const n = rekke.length, neste = new Int32Array(n), forrige = new Int32Array(n), ut = [];
    for (let i = 0; i < n; i++) { neste[i] = (i + 1) % n; forrige[i] = (i + n - 1) % n; }
    let igjen = n, i = 0, uten = 0, tvang = 0;
    while (igjen > 3) {
        const a = forrige[i], c = neste[i], A = V[rekke[a]], B = V[rekke[i]], C = V[rekke[c]], k = kryss(A, B, C);
        // Tre punkter på linje, som i enden av en bro, klippes med en trekant uten flate så kantene fortsatt møtes.
        let ore = k >= -1e-12;
        if (k > 1e-12) {
            const x0 = Math.min(A[0], B[0], C[0]), x1 = Math.max(A[0], B[0], C[0]), y0 = Math.min(A[1], B[1], C[1]), y1 = Math.max(A[1], B[1], C[1]);
            for (let j = neste[c]; j !== a; j = neste[j]) {
                const q = rekke[j], Q = V[q];
                if (Q[0] < x0 || Q[0] > x1 || Q[1] < y0 || Q[1] > y1 || q === rekke[a] || q === rekke[i] || q === rekke[c]) continue;
                // Et hjørne som går innover stenger øret også når det ligger på kanten av det. Andre hjørner
                // stenger bare når de ligger helt inni, som enden av en bro til et hull kan gjøre.
                const k1 = kryss(A, B, Q), k2 = kryss(B, C, Q), k3 = kryss(C, A, Q);
                const innover = kryss(V[rekke[forrige[j]]], Q, V[rekke[neste[j]]]) <= 1e-12;
                if (innover ? k1 >= 0 && k2 >= 0 && k3 >= 0 : k1 > 1e-9 && k2 > 1e-9 && k3 > 1e-9) { ore = false; break; }
            }
        }
        if (ore || uten > igjen) {
            if (!ore) tvang++;
            ut.push([rekke[a], rekke[i], rekke[c]]);
            neste[a] = c;
            forrige[c] = a;
            igjen--;
            i = a;
            uten = 0;
        } else {
            i = c;
            uten++;
        }
    }
    ut.push([rekke[forrige[i]], rekke[i], rekke[neste[i]]]);
    return { V, ut, tvang };
}

// Trekker flatene opp fra z0 til z1 og legger trekantene i nettet. Gir tilbake hvor mye som ikke gikk opp.
function trekkOpp(nett, flateliste, z0, z1) {
    let avvik = 0;
    for (const flate of flateliste) {
        const { V, ut, tvang } = trekanter(flate);
        let sum = 0, utenfor = 0;
        for (const [a, b, c] of ut) {
            const A = V[a], B = V[b], C = V[c], flate2 = kryss(A, B, C);
            sum += flate2 / 2;
            // Midten av hver trekant skal ligge i flaten og ikke over et hull.
            if (flate2 > 1e-9) {
                const midt = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3];
                if (!inneI(midt, flate.ytre) || flate.hull.some((ring) => inneI(midt, ring))) utenfor++;
            } else if (flate2 < -1e-9) utenfor++;
            nett.push(A[0], A[1], z1, B[0], B[1], z1, C[0], C[1], z1);
            nett.push(A[0], A[1], z0, C[0], C[1], z0, B[0], B[1], z0);
        }
        const fasit = areal(flate.ytre) + flate.hull.reduce((s, r) => s + areal(r), 0);
        avvik += Math.abs(sum - fasit) + tvang + utenfor;
        for (const ring of [flate.ytre, ...flate.hull]) {
            for (let i = 0; i < ring.length; i++) {
                const a = ring[i], b = ring[(i + 1) % ring.length];
                nett.push(a[0], a[1], z0, b[0], b[1], z0, b[0], b[1], z1);
                nett.push(a[0], a[1], z0, b[0], b[1], z1, a[0], a[1], z1);
            }
        }
    }
    return avvik;
}

// Hver kant skal brukes av nøyaktig to trekanter, en gang i hver retning. Gir antall kanter som ikke gjør det.
function apneKanter(nett) {
    const nr = new Map(), kanter = new Map();
    const punkt = (i) => {
        const n = nett[i].toFixed(4) + ' ' + nett[i + 1].toFixed(4) + ' ' + nett[i + 2].toFixed(4);
        if (!nr.has(n)) nr.set(n, nr.size);
        return nr.get(n);
    };
    for (let t = 0; t < nett.length; t += 9) {
        const p = [punkt(t), punkt(t + 3), punkt(t + 6)];
        for (let k = 0; k < 3; k++) {
            const n = p[k] + '>' + p[(k + 1) % 3];
            kanter.set(n, (kanter.get(n) || 0) + 1);
        }
    }
    let feil = 0;
    for (const [n, antall] of kanter) {
        const [a, b] = n.split('>');
        if (antall !== 1 || kanter.get(b + '>' + a) !== 1) feil++;
    }
    return feil;
}

function skrivStl(fil, nett) {
    const antall = nett.length / 9, buf = Buffer.alloc(84 + antall * 50);
    buf.write('Takk for turen', 0, 'latin1');
    buf.writeUInt32LE(antall, 80);
    for (let t = 0; t < antall; t++) {
        const p = nett.slice(t * 9, t * 9 + 9), o = 84 + t * 50;
        const ux = p[3] - p[0], uy = p[4] - p[1], uz = p[5] - p[2], vx = p[6] - p[0], vy = p[7] - p[1], vz = p[8] - p[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
        buf.writeFloatLE(nx / l, o);
        buf.writeFloatLE(ny / l, o + 4);
        buf.writeFloatLE(nz / l, o + 8);
        for (let k = 0; k < 9; k++) buf.writeFloatLE(p[k], o + 12 + k * 4);
    }
    writeFileSync(fil, buf);
    return antall;
}

function skrivZip(fil, innhold) {
    const na = new Date(), biter = [], katalog = [];
    let sted = 0;
    for (const [navn, tekst] of innhold) {
        const n = Buffer.from(navn), data = Buffer.from(tekst), pakket = deflateRawSync(data, { level: 9 });
        // Feltene som er like i hodet foran fila og i katalogen bakerst.
        const felt = Buffer.alloc(26);
        felt.writeUInt16LE(20, 0);
        felt.writeUInt16LE(8, 4);
        felt.writeUInt16LE((na.getHours() << 11) | (na.getMinutes() << 5) | (na.getSeconds() >> 1), 6);
        felt.writeUInt16LE(((na.getFullYear() - 1980) << 9) | ((na.getMonth() + 1) << 5) | na.getDate(), 8);
        felt.writeUInt32LE(crc32(data), 10);
        felt.writeUInt32LE(pakket.length, 14);
        felt.writeUInt32LE(data.length, 18);
        felt.writeUInt16LE(n.length, 22);
        const hode = Buffer.alloc(4), linje = Buffer.alloc(6), hale = Buffer.alloc(14);
        hode.writeUInt32LE(0x04034b50, 0);
        linje.writeUInt32LE(0x02014b50, 0);
        linje.writeUInt16LE(20, 4);
        hale.writeUInt32LE(sted, 10);
        biter.push(hode, felt, n, pakket);
        katalog.push(linje, felt, hale, n);
        sted += 30 + n.length + pakket.length;
    }
    const lengde = katalog.reduce((sum, b) => sum + b.length, 0), slutt = Buffer.alloc(22);
    slutt.writeUInt32LE(0x06054b50, 0);
    slutt.writeUInt16LE(innhold.length, 8);
    slutt.writeUInt16LE(innhold.length, 10);
    slutt.writeUInt32LE(lengde, 12);
    slutt.writeUInt32LE(sted, 16);
    writeFileSync(fil, Buffer.concat([...biter, ...katalog, slutt]));
}

// 3MF er en zip med modellen som XML. Hver del [navn, nett, [fargenavn, farge]] blir en egen kropp med sin
// farge, og flere deler samles i en gjenstand, så sliceren kan gi dem hver sin farge.
function skriv3mf(fil, tittel, deler) {
    const xml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const tall = (v) => String(Number(v.toFixed(4)));
    let farger = '', kropper = '', antall = 0;
    deler.forEach(([navn, nett, farge], d) => {
        const nr = new Map(), punkter = [], flater = [];
        for (let t = 0; t < nett.length; t += 9) {
            const p = [0, 3, 6].map((k) => {
                const n = '<vertex x="' + tall(nett[t + k]) + '" y="' + tall(nett[t + k + 1]) + '" z="' + tall(nett[t + k + 2]) + '"/>';
                if (!nr.has(n)) {
                    nr.set(n, punkter.length);
                    punkter.push(n);
                }
                return nr.get(n);
            });
            if (p[0] !== p[1] && p[1] !== p[2] && p[2] !== p[0]) flater.push('<triangle v1="' + p[0] + '" v2="' + p[1] + '" v3="' + p[2] + '"/>');
        }
        farger += '   <base name="' + xml(farge[0]) + '" displaycolor="' + farge[1].toUpperCase() + '"/>\n';
        kropper += '  <object id="' + (d + 2) + '" type="model" name="' + xml(navn) + '" pid="1" pindex="' + d + '">\n   <mesh>\n    <vertices>\n' +
            punkter.join('\n') + '\n    </vertices>\n    <triangles>\n' + flater.join('\n') + '\n    </triangles>\n   </mesh>\n  </object>\n';
        antall += flater.length;
    });
    const samlet = deler.length + 2;
    if (deler.length > 1) {
        kropper += '  <object id="' + samlet + '" type="model" name="' + xml(tittel) + '">\n   <components>\n' +
            deler.map((del, d) => '    <component objectid="' + (d + 2) + '"/>\n').join('') + '   </components>\n  </object>\n';
    }
    const start = '<?xml version="1.0" encoding="UTF-8"?>\n';
    skrivZip(fil, [
        ['[Content_Types].xml', start + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n' +
            ' <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n' +
            ' <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n</Types>\n'],
        ['_rels/.rels', start + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n' +
            ' <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n</Relationships>\n'],
        ['3D/3dmodel.model', start + '<model unit="millimeter" xml:lang="nb" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n' +
            ' <metadata name="Title">' + xml(tittel) + '</metadata>\n <metadata name="Application">Takk for turen</metadata>\n' +
            ' <resources>\n  <basematerials id="1">\n' + farger + '  </basematerials>\n' + kropper + ' </resources>\n' +
            ' <build>\n  <item objectid="' + (deler.length > 1 ? samlet : 2) + '"/>\n </build>\n</model>\n']
    ]);
    return antall;
}

// ---------- Foten ----------

// Foten sett fra siden (y bakover, z opp), trukket ut i bredden. Skiltet står i et spor som heller bakover,
// med en lav leppe foran og en høyere rygg bak. spor er bredden på sporet og leppe høyden på leppa.
function fot(spor, leppe) {
    const v = FOT.helning * Math.PI / 180, s = Math.sin(v), c = Math.cos(v);
    const p0 = [FOT.forkant, FOT.bunn], l = [p0[0] + leppe * s, p0[1] + leppe * c];
    const p1 = [p0[0] + spor * c, p0[1] - spor * s], b = [p1[0] + FOT.rygg * s, p1[1] + FOT.rygg * c];
    const profil = [[0, 0], [FOT.dybde, 0], [FOT.dybde, 6], [b[0] + 4, b[1]], b, p1, p0, l, [2, l[1]], [0, l[1] - 2]];
    const flatt = [];
    trekkOpp(flatt, [{ ytre: profil, hull: [] }], 0, FOT.bredde);
    const nett = [];
    for (let i = 0; i < flatt.length; i += 3) nett.push(flatt[i + 2], flatt[i], flatt[i + 1]);
    return { nett, hoyde: b[1] };
}

// ---------- Kjøringen ----------

// Med --forhand kommer valgene fra forhåndsbestillingen. Har den ikke noe skilt ennå, lages koden her,
// og skiltet lagres først når modellen er ferdig, rett før filene skrives.
let ordre = null, eierkort = null, lagret = false;
if (valg.forhand !== undefined) {
    if (!/^\d{1,9}$/.test(valg.forhand) || valg.prod === valg.lokal) stopp('Bruk: npm run skilt3d -- --forhand <nummer> --lokal | --prod [--stl] [--bredde 150] [--plate 3] [--hevet 0.8]');
    const { lagreEierkort, nyttSkilt, sky } = await import('./felles.mjs');
    const kilde = sky(valg.prod), nr = Number(valg.forhand);
    const [rad] = kilde.d1('SELECT f.*, s.kode FROM forhandsbestilling f LEFT JOIN skilt s ON s.id = f.skilt_id WHERE f.id = ' + nr);
    if (!rad) stopp('Fant ikke forhåndsbestilling ' + nr + ' i ' + kilde.navn + '.');
    ordre = { nr, kilde, lagreEierkort, nytt: rad.kode ? null : nyttSkilt(rad.bruk, rad.skiltnavn) };
    Object.assign(valg, { kode: rad.kode || ordre.nytt.kode, type: rad.bruk, stil: rad.stil, navn: rad.skiltnavn, lys: rad.lys || undefined, mork: rad.mork || undefined, fot: rad.fot === 1 });
    // Nøkkelen kan ikke lages på nytt, så eierkortet vises til slutt også om noe går galt etter at skiltet er lagret.
    process.on('exit', () => {
        if (!eierkort) return;
        console.log('\nSkiltet er lagret i ' + kilde.navn + ' og koblet til forhåndsbestilling ' + nr + '.');
        console.log('Eierkort (hemmelig): ' + eierkort);
        console.log(lagret ? 'Eierkortet er også lagret i eierkort.lokal.txt.' : 'ADVARSEL: Eierkortet ble ikke lagret i eierkort.lokal.txt. Ta vare på lenken nå.');
    });
}

const type = TYPER[valg.type];
if (!type || !['norsk', 'moderne'].includes(valg.stil) || !/^[a-z0-9]{4,20}$/.test(valg.kode || '') || valg.navn.length > 22) {
    stopp('Bruk: npm run skilt3d -- --kode <skiltkode> --type hytte|bat|utleie [--stil norsk|moderne] [--navn "inntil 22 tegn"]\n' +
        '          [--lys ' + Object.keys(Skilt.FARGER.lys).join('|') + '] [--mork ' + Object.keys(Skilt.FARGER.mork).join('|') + '] [--fot] [--stl] [--bredde 150] [--plate 3] [--hevet 0.8]');
}
const form = type.former[valg.stil === 'norsk' ? 0 : 1];
const lys = valg.lys || Skilt.PLAST[form][0], mork = valg.mork || Skilt.PLAST[form][1];
if (!Skilt.FARGER.lys[lys] || !Skilt.FARGER.mork[mork]) stopp('Ukjent farge. Lyse: ' + Object.keys(Skilt.FARGER.lys).join(', ') + '. Mørke: ' + Object.keys(Skilt.FARGER.mork).join(', ') + '.');
const bredde = Number(valg.bredde), tykk = Number(valg.plate), opp = Number(valg.hevet);
if (!(bredde >= 60 && bredde <= 300) || !(tykk >= 1.6 && tykk <= 8) || !(opp >= 0.4 && opp <= 2)) stopp('Bredden må være 60 til 300 mm, platen 1,6 til 8 mm og det hevede 0,4 til 2 mm.');
const medFot = valg.fot && !['kuoye', 'staende'].includes(form);
if (valg.fot && !medFot) console.log('Denne formen har ikke fot i verktøyet ennå, så det lages ingen fot.');

const adresse = valg.domene + '/s/' + valg.kode;
const mappe = valg.ut || join(ROT, 'utskrift', 'skilt-' + valg.kode);
const arbeid = mkdtempSync(join(tmpdir(), 'skilt3d-'));
const mm = bredde / ENHETER / PIKSLER, komma = (n, d = 1) => n.toFixed(d).replace('.', ',');

try {
    // Platen tegnes svart, det hevede hvitt og hull røde. Da kan lagene skilles i bildet.
    const [hoyde, tegning] = Skilt.flat(form, type.ord, valg.navn.trim(), qrMatrise(adresse), ['#000000', '#ffffff']);
    const { png } = gjengi(arbeid, 'lag', tegning, hoyde, PIKSLER, 'transparent');
    const { w, h, piksler } = png, plateFelt = new Float32Array(w * h), hevetFelt = new Float32Array(w * h);
    let nederst = 0;
    for (let i = 0; i < w * h; i++) {
        const dekning = piksler[i * 4 + 3] / 255, gronn = piksler[i * 4 + 1];
        plateFelt[i] = dekning * (1 - Math.max(0, piksler[i * 4] - gronn) / 255);
        hevetFelt[i] = Math.min(dekning * gronn / 255, plateFelt[i]);
        if (hevetFelt[i] >= 0.5) nederst = Math.floor(i / w);
    }
    const plate = flaterAvFelt(plateFelt, w, h, mm), hevet = flaterAvFelt(hevetFelt, w, h, mm);
    if (!plate.length || !hevet.length) stopp('Fant ikke platen eller det hevede laget i tegningen.');

    const plateNett = [], hevetNett = [], samlet = [];
    let avvik = trekkOpp(plateNett, plate, 0, tykk) + trekkOpp(hevetNett, hevet, tykk, tykk + opp);
    // I den samlede fila går det hevede litt ned i platen, så de to delene blir en kropp hos sliceren.
    trekkOpp(samlet, plate, 0, tykk);
    trekkOpp(samlet, hevet, tykk - 0.05, tykk + opp);

    const side = readFileSync(join(ROT, 'verktoy/vis3mf.html'), 'utf8').split('<script id="filer-data" type="application/json">[]</script>');
    if (side.length !== 2) stopp('Fant ikke plassen til filene i verktoy/vis3mf.html.');
    if (ordre && ordre.nytt) {
        ordre.kilde.d1(ordre.nytt.sql + " UPDATE forhandsbestilling SET skilt_id = (SELECT id FROM skilt WHERE kode = '" + valg.kode + "') WHERE id = " + ordre.nr + ' AND skilt_id IS NULL;');
        eierkort = valg.domene + '/eier#' + ordre.nytt.nokkel;
        try {
            ordre.lagreEierkort({ kode: valg.kode, type: valg.type, navn: valg.navn.trim(), lenke: eierkort, hvor: valg.prod ? 'prod' : 'lokal', forhand: ordre.nr });
            lagret = true;
        } catch (feil) {
            console.error('Kunne ikke skrive eierkort.lokal.txt: ' + feil.message);
        }
    }

    mkdirSync(mappe, { recursive: true });
    const stl = [['skilt.stl', samlet], ['plate.stl', plateNett], ['hevet.stl', hevetNett]];
    // Leppa foran på foten skal ikke dekke noe hevet, så den holder seg under det nederste på tegningen.
    const fri = (h - 1 - nederst) * mm, leppe = Math.min(4, fri - 0.8);
    let fotInfo = null;
    if (medFot) {
        const tynn = leppe >= 2.5;
        fotInfo = fot(tykk + (tynn ? 0 : opp) + FOT.klaring, tynn ? leppe : 4);
        fotInfo.leppe = tynn ? leppe : 4;
        stl.push(['fot.stl', fotInfo.nett]);
    }
    const apne = stl.map(([, nett]) => apneKanter(nett)).reduce((a, b) => a + b, 0);

    // Bildet er tegnet av de samme omrissene som modellen, sett rett ovenfra i fargene som er valgt.
    const sti = (liste) => liste.map((f) => [f.ytre, ...f.hull].map((ring) => 'M' + ring.map((p) => (p[0] / bredde * ENHETER).toFixed(3) + ' ' + (hoyde - p[1] / bredde * ENHETER).toFixed(3)).join('L') + 'Z').join('')).join('');
    const farger = form === 'dekk' ? [Skilt.FARGER.mork[mork], Skilt.FARGER.lys[lys]] : [Skilt.FARGER.lys[lys], Skilt.FARGER.mork[mork]];
    const visning = gjengi(arbeid, 'visning', '<path d="' + sti(plate) + '" fill="' + farger[0][1] + '" fill-rule="evenodd"/><path d="' + sti(hevet) + '" fill="' + farger[1][1] + '" fill-rule="evenodd"/>', hoyde, 4, '#8a8a8a');
    writeFileSync(join(mappe, 'ovenfra.png'), readFileSync(visning.bilde));

    const merke = 'Skilt ' + valg.kode + (valg.navn.trim() ? ' ' + valg.navn.trim() : '');
    const filer = [['skilt.3mf', skriv3mf(join(mappe, 'skilt.3mf'), merke, [['Plate', plateNett, farger[0]], ['Hevet', hevetNett, farger[1]]])]];
    if (fotInfo) filer.push(['fot.3mf', skriv3mf(join(mappe, 'fot.3mf'), 'Fot til skilt ' + valg.kode, [['Fot', fotInfo.nett, farger[1]]])]);
    // Siden viser de samme bytene som ligger i 3MF-filene.
    const lagt = JSON.stringify(filer.map(([navn]) => ({ navn, data: readFileSync(join(mappe, navn)).toString('base64') })));
    writeFileSync(join(mappe, 'se-modellen.html'), side[0] + '<script id="filer-data" type="application/json">' + lagt + '</script>' + side[1]);
    if (valg.stl) stl.forEach(([navn, nett]) => filer.push([navn, skrivStl(join(mappe, navn), nett)]));

    const hoydeMm = hoyde / ENHETER * bredde, lagbytte = komma(tykk, 2).replace(/,?0+$/, '');
    writeFileSync(join(mappe, 'LES-MEG.txt'), [
        'Skilt ' + valg.kode + ': ' + valg.type + ', ' + form + (valg.navn.trim() ? ', «' + valg.navn.trim() + '»' : ', uten navn'),
        'Koden går til ' + adresse,
        ordre ? 'Forhåndsbestilling ' + ordre.nr : null,
        '',
        'Mål: ' + komma(bredde, 0) + ' x ' + komma(hoydeMm, 0) + ' mm. Platen er ' + komma(tykk) + ' mm, og kode, tekst og pynt ligger ' + komma(opp) + ' mm oppå.',
        'Platen: ' + farger[0][0].toLowerCase() + '. Det hevede: ' + farger[1][0].toLowerCase() + '.',
        '',
        'Filene',
        '  skilt.3mf    Hele skiltet: en gjenstand med to deler, «Plate» og «Hevet», som ligger riktig oppå hverandre.',
        '               Printer med flere farger: gi hver del sin farge. Spør sliceren om fila skal lastes som',
        '               en gjenstand med flere deler, er svaret ja.',
        '               Printer med en farge om gangen: legg inn fargebytte ved ' + lagbytte + ' mm, der det hevede begynner.',
        fotInfo ? '  fot.3mf      Foten, ' + FOT.bredde + ' x ' + FOT.dybde + ' x ' + komma(fotInfo.hoyde, 0) + ' mm. Skiltet står i sporet og heller ' + FOT.helning + ' grader bakover.' : null,
        fotInfo ? '               Leppa foran er ' + komma(fotInfo.leppe) + ' mm høy. Printes som den ligger, uten støtter, i samme farge som det hevede.' : null,
        '  ovenfra.png  Skiltet rett ovenfra, tegnet av de samme omrissene som modellen.',
        valg.stl ? '  skilt.stl, plate.stl, hevet.stl' + (fotInfo ? ', fot.stl' : '') + '   De samme modellene som STL. I skilt.stl er platen og det hevede en kropp.' : null,
        '',
        'Åpne se-modellen.html i nettleseren for å se 3MF-filene før de sendes til print: dra for å snu, rull for å komme nærmere.',
        'Print skiltet liggende med baksiden ned, uten støtter. Lag på 0,2 mm passer til høydene.',
        'Skann koden på det ferdige skiltet med mobilen før det sendes.',
        ''
    ].filter((l) => l !== null).join('\n'));

    console.log('Skilt ' + valg.kode + ' (' + form + (valg.navn.trim() ? ', «' + valg.navn.trim() + '»' : '') + '), koden går til ' + adresse);
    console.log(komma(bredde, 0) + ' x ' + komma(hoydeMm, 0) + ' mm, plate ' + komma(tykk) + ' mm, hevet ' + komma(opp) + ' mm' + (fotInfo ? ', med fot' : '') + '.');
    filer.forEach(([navn, antall]) => console.log('  ' + navn.padEnd(10) + antall + ' trekanter'));
    console.log('Fri kant nederst: ' + komma(fri) + ' mm. Hevede flater: ' + hevet.length + '.');
    if (avvik > 1e-6 || apne) console.log('ADVARSEL: modellen er ikke helt tett (' + apne + ' åpne kanter, avvik ' + avvik.toFixed(6) + '). Se over den i sliceren.');
    else console.log('Modellen er tett: ingen åpne kanter.');
    console.log('Filene ligger i ' + relative(process.cwd(), mappe) + '. Se LES-MEG.txt der.');
    if (ordre && !ordre.nytt) console.log('Forhåndsbestilling ' + ordre.nr + ' hadde alt dette skiltet, så det er ikke laget noe nytt skilt eller eierkort.');
} finally {
    rmSync(arbeid, { recursive: true, force: true });
}
