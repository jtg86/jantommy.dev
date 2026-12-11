// Tegner skiltene som SVG. Forsiden (script.js) bruker Skilt.svg med et mønster som ikke kan skannes.
// verktoy/skilt3d.mjs bruker Skilt.flat med den ekte koden, og lager printfilene av den tegningen.
const Skilt = (function () {
    const HULL = '#ff0000';
    let teller = 0, flatt = false;

    function trygg(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    // Koden på skiltene her er bare et mønster som ligner en QR-kode. Den kan ikke skannes.
    const qrLager = {};
    function monster(fro) {
        if (qrLager[fro]) return qrLager[fro];
        const n = 25, m = [];
        let s = fro;
        for (let r = 0; r < n; r++) { m.push([]); for (let c = 0; c < n; c++) { s = (s * 1103515245 + 12345) & 0x7fffffff; m[r].push((s >> 16) % 2 === 0); } }
        [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (p) {
            for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) {
                let y = p[0] + i, x = p[1] + j; if (y < 0 || x < 0 || y >= n || x >= n) continue;
                let kant = i === 0 || i === 6 || j === 0 || j === 6, kjerne = i > 1 && i < 5 && j > 1 && j < 5;
                m[y][x] = i >= 0 && i < 7 && j >= 0 && j < 7 && (kant || kjerne);
            }
        });
        for (let i = 8; i < n - 8; i++) m[6][i] = m[i][6] = i % 2 === 0;
        for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) m[18 + i][18 + j] = Math.max(Math.abs(i), Math.abs(j)) !== 1;
        qrLager[fro] = m; return m;
    }

    function qrSti(m, x0, y0, str) {
        let n = m.length, c = str / n, d = '', f = (c + 0.12).toFixed(2);
        for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (m[r][k]) {
            d += 'M' + (x0 + k * c).toFixed(2) + ' ' + (y0 + r * c).toFixed(2) + 'h' + f + 'v' + f + 'h-' + f + 'z';
        }
        return d;
    }

    // Skiltet er 3D-printet i to farger: en plate, og kode, tekst og pynt som ligger hevet oppå.
    // Det hevede tegnes med currentColor, så hevet() bestemmer fargen.
    const HEVET = 'currentColor';
    // Kunden velger en lys og en mørk farge. Koden er alltid mørk på lys bunn, så den kan leses.
    // Nøklene må være de samme som i SKILTFARGER i src/felles.js.
    const FARGER = {
        lys: { krem: ['Kremhvit', '#eadfc9'], hvit: ['Hvit', '#f1eee8'], sand: ['Sand', '#dcc8a4'], gra: ['Lys grå', '#d4d6d2'] },
        mork: { svart: ['Kullsvart', '#24211e'], rod: ['Låverød', '#8a2c1e'], bla: ['Marineblå', '#1d3554'], gronn: ['Skogsgrønn', '#2c4a3b'], brun: ['Brun', '#4b3222'] }
    };
    // Fargene hver form har til kunden velger selv: [lys, mørk].
    const PLAST = { norsk: ['krem', 'rod'], moderne: ['hvit', 'svart'], kuoye: ['krem', 'bla'], dekk: ['hvit', 'bla'], hus: ['krem', 'gronn'], staende: ['hvit', 'svart'] };

    function rose(cx, cy, r) {
        let d = '';
        for (let k = 0; k < 6; k++) {
            let a = k * Math.PI / 3, px = (cx + r * Math.cos(a)).toFixed(2), py = (cy + r * Math.sin(a)).toFixed(2);
            d += 'M' + cx + ' ' + cy + 'A' + r + ' ' + r + ' 0 0 1 ' + px + ' ' + py + 'A' + r + ' ' + r + ' 0 0 1 ' + cx + ' ' + cy + 'z';
        }
        return '<path d="' + d + '" fill="' + HEVET + '"/><circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 1.6) + '" fill="none" stroke="' + HEVET + '" stroke-width="1"/>';
    }

    function stjerne(cx, cy, ytre, indre, vri) {
        let p = '';
        for (let k = 0; k < 8; k++) {
            const a = vri + k * Math.PI / 4, r = k % 2 ? indre : ytre;
            p += (cx + r * Math.sin(a)).toFixed(2) + ',' + (cy - r * Math.cos(a)).toFixed(2) + ' ';
        }
        return '<polygon points="' + p.trim() + '" fill="' + HEVET + '"/>';
    }

    function kompass(cx, cy) {
        return stjerne(cx, cy, 5.2, 1.6, Math.PI / 4) + stjerne(cx, cy, 8.6, 2, 0) +
            '<circle cx="' + cx + '" cy="' + cy + '" r="9.7" fill="none" stroke="' + HEVET + '" stroke-width="1"/>';
    }

    function anker(x, y) {
        return '<g fill="none" stroke="' + HEVET + '" stroke-width="1.4" stroke-linecap="round"><circle cx="' + x + '" cy="' + (y - 7.5) + '" r="2.2"/>' +
            '<path d="M' + x + ' ' + (y - 5.3) + 'v13.3M' + (x - 4.5) + ' ' + (y - 2) + 'h9M' + (x - 7.5) + ' ' + (y + 3.5) + 'q7.5 9 15 0"/></g>';
    }

    function rundPolygon(pkt, r) {
        let d = '';
        pkt.forEach((p, i) => {
            const mot = (q) => {
                const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
                return (p[0] + (q[0] - p[0]) / l * r).toFixed(1) + ' ' + (p[1] + (q[1] - p[1]) / l * r).toFixed(1);
            };
            d += (i ? 'L' : 'M') + mot(pkt[(i + pkt.length - 1) % pkt.length]) + 'Q' + p[0] + ' ' + p[1] + ' ' + mot(pkt[(i + 1) % pkt.length]);
        });
        return d + 'Z';
    }

    // Platen: farge, lagstriper fra printeren, litt lys fra oppe til venstre og en avfaset kant.
    function plate(id, form, farge, hoyde) {
        if (flatt) return '<g fill="' + farge + '">' + form + '</g>';
        const flate = '<rect width="300" height="' + hoyde + '" fill="';
        return '<defs><clipPath id="' + id + '">' + form + '</clipPath></defs><g clip-path="url(#' + id + ')">' +
            flate + farge + '"/>' + flate + 'url(#plast-lag)"/>' + flate + 'url(#plast-lys)"/>' +
            '<g fill="none" stroke="url(#plast-kant)" stroke-width="5">' + form + '</g></g>';
    }

    function fot(farge, y, hoyde, hjorne) {
        if (flatt) return '';
        const form = '<rect x="46" y="' + y + '" width="208" height="' + hoyde + '" rx="' + (hjorne || 6) + '" fill="';
        return form + farge + '"/>' + form + 'url(#plast-lys)"/>';
    }

    function hevet(farge, innhold) {
        return '<g color="' + farge + '"' + (flatt ? '' : ' filter="url(#hevet)"') + '>' + innhold + '</g>';
    }

    // Hull tvers gjennom platen. vanlig er utseendet på forsiden.
    function hull(cx, cy, r, vanlig) {
        return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" ' + (flatt ? 'fill="' + HULL + '"' : vanlig) + '/>';
    }

    function skrift(x, y, tekst, valg) {
        const familie = valg.serif ? "'Young Serif',Georgia,serif" : "'Instrument Sans',Arial,sans-serif";
        return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-family="' + familie + '"' + (valg.vekt ? ' font-weight="' + valg.vekt + '"' : '') +
            ' font-size="' + valg.str + '" letter-spacing="' + valg.sperr + '" fill="' + HEVET + '">' + trygg(tekst) + '</text>';
    }

    function qrFlate(m, x, y, str, farge) {
        return '<path d="' + qrSti(m, x, y, str) + '" fill="' + (farge || HEVET) + '" shape-rendering="crispEdges"/>';
    }

    // Hver form får fargene f = [plate, hevet] og returnerer [høyde i viewBox, innhold].
    const TEGN = {
        norsk(m, v, navn, id, f) {
            let r = '<g fill="none" stroke="' + HEVET + '"><rect x="10" y="10" width="280" height="280" rx="3" stroke-width="2.2"/><rect x="32" y="32" width="236" height="236" stroke-width="1.4"/></g>';
            let t = '';
            for (let i = 0; i < 20; i++) {
                const p = 40 + i * 11;
                t += 'M' + p + ' 13.5h11l-5.5 15zM' + p + ' 286.5h11l-5.5 -15zM13.5 ' + p + 'v11l15 -5.5zM286.5 ' + p + 'v11l-15 -5.5z';
            }
            r += '<path d="' + t + '" fill="' + HEVET + '"/>';
            r += rose(21, 21, 7.4) + rose(279, 21, 7.4) + rose(21, 279, 7.4) + rose(279, 279, 7.4);
            r += qrFlate(m, 81, 46, 138);
            r += '<path d="M104 200h36M160 200h36M150 195l5 5-5 5-5-5z" stroke="' + HEVET + '" stroke-width="1.2" fill="' + HEVET + '"/>';
            r += skrift(151.5, 232, v.ord, { serif: true, str: 24, sperr: 3 });
            if (navn) r += skrift(150, 254, '· ' + navn + ' ·', { serif: true, str: 12.5, sperr: 1 });
            return [300, plate(id, '<rect width="300" height="300" rx="9"/>', f[0], 300) + hevet(f[1], r)];
        },
        moderne(m, v, navn, id, f) {
            let r = '<rect x="14" y="14" width="272" height="272" rx="24" fill="none" stroke="' + HEVET + '" stroke-width="1.4"/>';
            r += qrFlate(m, 81, 56, 138);
            r += skrift(153.5, 234, v.ord, { str: 14, sperr: 7, vekt: 600 });
            if (navn) r += skrift(151.7, 256, navn.toUpperCase(), { str: 9.5, sperr: 3.4, vekt: 500 });
            return [300, plate(id, '<rect width="300" height="300" rx="36"/>', f[0], 300) + hull(150, 31, 4.6, 'fill="#15120f"') + hevet(f[1], r)];
        },
        kuoye(m, v, navn, id, f) {
            let r = '<g fill="none" stroke="' + HEVET + '"><circle cx="150" cy="150" r="143.5" stroke-width="2.2"/><circle cx="150" cy="150" r="122" stroke-width="1.4"/></g>';
            let tau = '';
            for (let k = 0; k < 52; k++) {
                const a = k * Math.PI / 26;
                tau += 'M' + (150 + 127 * Math.cos(a)).toFixed(1) + ' ' + (150 + 127 * Math.sin(a)).toFixed(1) +
                    'L' + (150 + 138.5 * Math.cos(a + 0.085)).toFixed(1) + ' ' + (150 + 138.5 * Math.sin(a + 0.085)).toFixed(1);
            }
            r += '<path d="' + tau + '" stroke="' + HEVET + '" stroke-width="3.2" stroke-linecap="round" fill="none"/>';
            r += qrFlate(m, 90, 92, 120) + anker(59, 152) + kompass(241, 152);
            r += '<text text-anchor="middle" font-family="\'Young Serif\',Georgia,serif" font-size="20" letter-spacing="4" fill="' + HEVET + '"><textPath href="#' + id + 'o" startOffset="50%">' + trygg(v.ord) + '</textPath></text>';
            if (navn) r += '<text text-anchor="middle" font-family="\'Young Serif\',Georgia,serif" font-size="12.5" letter-spacing="1.2" fill="' + HEVET + '"><textPath href="#' + id + 'u" startOffset="50%">' + trygg(navn) + '</textPath></text>';
            return [300, '<defs><path id="' + id + 'o" d="M50 150A100 100 0 0 1 250 150"/><path id="' + id + 'u" d="M38 150A112 112 0 0 0 262 150"/></defs>' +
                plate(id, '<circle cx="150" cy="150" r="150"/>', f[0], 300) + hevet(f[1], r)];
        },
        // Her er platen mørk, og koden står som hull i et lyst felt.
        dekk(m, v, navn, id, f) {
            let s = plate(id, '<rect width="300" height="300" rx="30"/>', f[0], 300);
            [[32, 32], [268, 32], [32, 268], [268, 268]].forEach((p) => {
                s += hull(p[0], p[1], 4.4, 'fill="#2a2420" stroke="#b8923f" stroke-width="1.6"');
            });
            let r = '<rect x="14" y="14" width="272" height="272" rx="20" fill="none" stroke="' + HEVET + '" stroke-width="1.4"/>';
            r += '<rect x="67" y="30" width="166" height="166" rx="8" fill="' + HEVET + '"/>';
            r += skrift(153.5, 220, v.ord, { str: 14, sperr: 7, vekt: 600 });
            if (navn) r += skrift(151.7, 240, navn.toUpperCase(), { str: 9.5, sperr: 3.4, vekt: 500 });
            r += '<path d="M96 258q9-7 18 0t18 0 18 0 18 0 18 0 18 0M96 268q9-7 18 0t18 0 18 0 18 0 18 0 18 0" fill="none" stroke="' + HEVET + '" stroke-width="1.6" stroke-linecap="round"/>';
            return [300, s + hevet(f[1], r) + qrFlate(m, 81, 44, 138, f[0])];
        },
        hus(m, v, navn, id, f) {
            const ytre = rundPolygon([[150, 6], [294, 112], [294, 334], [6, 334], [6, 112]], 14);
            const indre = rundPolygon([[150, 25], [280, 120], [280, 320], [20, 320], [20, 120]], 8);
            let r = '<path d="' + indre + '" fill="none" stroke="' + HEVET + '" stroke-width="1.4"/>';
            r += '<path d="M150 84C136 73 131 62 140 57.5C146 55 150 59.5 150 63C150 59.5 154 55 160 57.5C169 62 164 73 150 84Z" fill="' + HEVET + '"/>';
            r += qrFlate(m, 81, 122, 138);
            r += skrift(153.5, 287, v.ord, { str: 14, sperr: 7, vekt: 600 });
            if (navn) r += skrift(151.7, 306, navn.toUpperCase(), { str: 9.5, sperr: 3.4, vekt: 500 });
            return [340, plate(id, '<path d="' + ytre + '"/>', f[0], 340) + hevet(f[1], r)];
        },
        staende(m, v, navn, id, f) {
            let r = '<rect x="12" y="12" width="276" height="350" rx="13" fill="none" stroke="' + HEVET + '" stroke-width="1.4"/>';
            r += skrift(153.5, 56, v.ord, { str: 17, sperr: 7, vekt: 600 });
            r += skrift(150.5, 76, 'Skann med mobilkameraet', { str: 10, sperr: 1, vekt: 500 });
            r += qrFlate(m, 75, 94, 150);
            r += '<g fill="none" stroke="' + HEVET + '" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M67 281q11-9 22 0M71 286q7-6 14 0"/><circle cx="78" cy="291" r="1.4" fill="' + HEVET + '"/>' +
                '<rect x="115" y="275" width="22" height="14" rx="2"/><path d="M121 293.5h10"/>' +
                '<rect x="166" y="273" width="16" height="21" rx="2"/><path d="M170 279.5h8M170 284h8M170 288.5h5"/>' +
                '<circle cx="222" cy="284" r="10"/><path d="M222 278v6l4 2.5"/></g>';
            [['WIFI', 78], ['TV', 126], ['REGLER', 174], ['UTSJEKK', 222]].forEach((p) => {
                r += skrift(p[1] + 0.6, 312, p[0], { str: 7.5, sperr: 1.2, vekt: 600 });
            });
            if (navn) r += skrift(151.7, 342, navn.toUpperCase(), { str: 9.5, sperr: 3.4, vekt: 500 });
            return [400, fot(f[1], 366, 30) +
                plate(id, '<rect width="300" height="374" rx="22"/>', f[0], 374) + hevet(f[1], r)];
        }
    };

    // design er { form, navn } fra VARIANTER, og m er rutene i koden. valg.lys og valg.mork er kundens farger
    // (ellers formens egne), og valg.fot setter skiltet i en fot.
    function svg(design, ord, navn, m, valg) {
        const form = design.form;
        const lys = FARGER.lys[valg.lys || PLAST[form][0]][1], mork = FARGER.mork[valg.mork || PLAST[form][1]][1];
        const del = TEGN[form](m, { ord: ord }, navn, 'klipp' + (++teller), form === 'dekk' ? [mork, lys] : [lys, mork]);
        let hoyde = del[0], innhold = del[1];
        if (valg.fot && form === 'kuoye') {
            // Det runde skiltet står i en fot som tegnes bak platen.
            innhold = fot(mork, hoyde - 22, 48) + innhold;
            hoyde += 26;
        } else if (valg.fot && form !== 'staende') {
            // Foten har en lav leppe foran nederste kant, som den som printes (verktoy/skilt3d.mjs).
            innhold += fot(mork, hoyde - 7, 17, 2.5);
            hoyde += 10;
        }
        return '<svg viewBox="0 0 300 ' + hoyde + '" role="img" aria-label="' + trygg('3D-printet skilt, ' + design.navn + ', med kode og teksten ' + ord + (valg.fot ? ', i en fot' : '')) + '">' + innhold + '</svg>';
    }

    // Til 3D-modellen: rene flater uten lys, skygge og fot. farger er [plate, hevet], og hull er røde (HULL).
    function flat(form, ord, navn, m, farger) {
        flatt = true;
        try {
            return TEGN[form](m, { ord: ord }, navn, 'flat', farger);
        } finally {
            flatt = false;
        }
    }

    return { FARGER: FARGER, PLAST: PLAST, HULL: HULL, monster: monster, svg: svg, flat: flat };
})();
