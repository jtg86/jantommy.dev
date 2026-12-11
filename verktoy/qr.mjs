// Lager rutene i en QR-kode for en tekst, med feilretting på nivå M som på eiersiden.
// Dekker versjon 1 til 6, altså inntil 106 tegn, som er mer enn nok for adressen til et skilt.
// qrMatrise(tekst) gir en tabell med rader, der true er en mørk rute.

// Per versjon: kodeord i alt, feilrettingskodeord per blokk og antall blokker.
const VERSJONER = [null, [26, 10, 1], [44, 16, 1], [70, 26, 1], [100, 18, 2], [134, 24, 2], [172, 16, 4]];

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
}
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const gange = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function feilretting(data, antall) {
    const deler = new Uint8Array(antall);
    deler[antall - 1] = 1;
    for (let i = 0, rot = 1; i < antall; i++) {
        for (let j = 0; j < antall; j++) {
            deler[j] = gange(deler[j], rot);
            if (j + 1 < antall) deler[j] ^= deler[j + 1];
        }
        rot = gange(rot, 2);
    }
    const rest = new Uint8Array(antall);
    for (const b of data) {
        const faktor = b ^ rest[0];
        rest.copyWithin(0, 1);
        rest[antall - 1] = 0;
        for (let j = 0; j < antall; j++) rest[j] ^= gange(deler[j], faktor);
    }
    return rest;
}

const MASKER = [
    (x, y) => (x + y) % 2 === 0,
    (x, y) => y % 2 === 0,
    (x) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
    (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0,
    (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0
];

// Lavere tall er lettere å lese for en skanner (reglene i standarden).
function straff(m) {
    const n = m.length;
    let sum = 0, morke = 0;
    const linje = (hent) => {
        for (let a = 0; a < n; a++) {
            let lik = 1, bit = 0;
            for (let b = 0; b < n; b++) {
                const v = hent(a, b);
                if (b && v === hent(a, b - 1)) {
                    lik++;
                    if (lik === 5) sum += 3;
                    else if (lik > 5) sum++;
                } else lik = 1;
                bit = ((bit << 1) | (v ? 1 : 0)) & 0x7ff;
                if (b >= 10 && (bit === 0x5d0 || bit === 0x05d)) sum += 40;
            }
        }
    };
    linje((y, x) => m[y][x]);
    linje((x, y) => m[y][x]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (m[y][x]) morke++;
        if (y && x && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) sum += 3;
    }
    return sum + Math.floor(Math.abs(morke * 20 / (n * n) - 10)) * 10;
}

export function qrMatrise(tekst) {
    const bytes = new TextEncoder().encode(tekst);
    const versjon = VERSJONER.findIndex((v) => v && bytes.length <= v[0] - v[1] * v[2] - 2);
    if (versjon < 0) throw new Error('Teksten er for lang for QR-koden: ' + bytes.length + ' tegn.');
    const [iAlt, perBlokk, blokker] = VERSJONER[versjon];
    const plass = iAlt - perBlokk * blokker;

    // Modus «byte», lengde, teksten, avslutning og fyll.
    const bit = [];
    const legg = (verdi, antall) => { for (let i = antall - 1; i >= 0; i--) bit.push((verdi >> i) & 1); };
    legg(4, 4);
    legg(bytes.length, 8);
    bytes.forEach((b) => legg(b, 8));
    legg(0, Math.min(4, plass * 8 - bit.length));
    while (bit.length % 8) bit.push(0);
    for (let fyll = 0xec; bit.length < plass * 8; fyll ^= 0xec ^ 0x11) legg(fyll, 8);
    const data = new Uint8Array(plass);
    bit.forEach((b, i) => { data[i >> 3] |= b << (7 - (i & 7)); });

    // Blokkene flettes: først data, så feilretting.
    const lengde = plass / blokker, deler = [];
    for (let b = 0; b < blokker; b++) {
        const d = data.subarray(b * lengde, (b + 1) * lengde);
        deler.push([d, feilretting(d, perBlokk)]);
    }
    const kodeord = [];
    for (let i = 0; i < lengde; i++) deler.forEach((d) => kodeord.push(d[0][i]));
    for (let i = 0; i < perBlokk; i++) deler.forEach((d) => kodeord.push(d[1][i]));

    const n = 17 + 4 * versjon;
    const m = Array.from({ length: n }, () => new Array(n).fill(false));
    const fast = Array.from({ length: n }, () => new Array(n).fill(false));
    const sett = (x, y, mork) => { m[y][x] = mork; fast[y][x] = true; };

    for (let i = 0; i < n; i++) { sett(6, i, i % 2 === 0); sett(i, 6, i % 2 === 0); }
    [[3, 3], [n - 4, 3], [3, n - 4]].forEach(([cx, cy]) => {
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
            const x = cx + dx, y = cy + dy, avstand = Math.max(Math.abs(dx), Math.abs(dy));
            if (x >= 0 && x < n && y >= 0 && y < n) sett(x, y, avstand !== 2 && avstand !== 4);
        }
    });
    if (versjon > 1) {
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) sett(n - 7 + dx, n - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }

    // Formatet (nivå M og maske) står to steder. Rutene holdes av før dataene legges ut.
    const format = (maske) => {
        let rest = maske;
        for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >> 9) * 0x537);
        const b = ((maske << 10) | rest) ^ 0x5412;
        const hent = (i) => ((b >> i) & 1) === 1;
        for (let i = 0; i <= 5; i++) sett(8, i, hent(i));
        sett(8, 7, hent(6));
        sett(8, 8, hent(7));
        sett(7, 8, hent(8));
        for (let i = 9; i < 15; i++) sett(14 - i, 8, hent(i));
        for (let i = 0; i < 8; i++) sett(n - 1 - i, 8, hent(i));
        for (let i = 8; i < 15; i++) sett(8, n - 15 + i, hent(i));
        sett(8, n - 8, true);
    };
    format(0);

    let nr = 0;
    for (let hoyre = n - 1; hoyre >= 1; hoyre -= 2) {
        if (hoyre === 6) hoyre = 5;
        for (let v = 0; v < n; v++) for (let j = 0; j < 2; j++) {
            const x = hoyre - j, y = ((hoyre + 1) & 2) === 0 ? n - 1 - v : v;
            if (fast[y][x] || nr >= kodeord.length * 8) continue;
            m[y][x] = ((kodeord[nr >> 3] >> (7 - (nr & 7))) & 1) === 1;
            nr++;
        }
    }

    const bytt = (maske) => {
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fast[y][x] && MASKER[maske](x, y)) m[y][x] = !m[y][x];
    };
    let best = 0, lavest = Infinity;
    for (let maske = 0; maske < 8; maske++) {
        bytt(maske);
        format(maske);
        const s = straff(m);
        if (s < lavest) { lavest = s; best = maske; }
        bytt(maske);
    }
    bytt(best);
    format(best);
    return m;
}
