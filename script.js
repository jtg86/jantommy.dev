(function () {
    // Sett inn adressen til skjematjenesten her når siden legges ut. Tom verdi gir testmodus.
    const SKJEMA_ADRESSE = '';

    const VARIANTER = {
        hytte: {
            type: 'Hyttebok', motiv: 'rose', stilNavn: ['Norsk stil', 'Furu med karveskurd i kanten og seksbladrose i hjørnene.'], ord: 'HYTTEBOK', navn: 'Fjellro', navnLedetekst: 'Navn på skiltet (hyttenavnet)',
            merke: 'Digital hyttebok på et skilt i tre',
            h1: 'Hytteboka som gjestene faktisk skriver i',
            ingress: 'Heng skiltet på veggen. Gjestene skanner koden, skriver en hilsen og legger ved et bilde. Ingen app og ingen innlogging. Når året er omme, kan du få hele hytteåret trykt som bok.',
            egH2: 'Årets gjester og turer, samlet på ett sted',
            egenskaper: [
                ['Årets gjester', 'Hver hilsen får dato, navn og bilde. Du ser hvem som var der sist, og hva de skrev til dere.'],
                ['Turene', 'Gjestene legger inn turen de gikk: toppen, føret og fiskevannet. Neste gjest får tipsene med på kjøpet.'],
                ['Årboka', 'Hilsenene og bildene blir satt sammen til en innbundet bok når året er omme. Den får plass i hylla ved siden av de gamle hyttebøkene.']
            ],
            steg: [
                ['Skiltet kommer i posten', 'Gravert med navnet på hytta og klart til bruk. Heng det ved døra eller peisen.'],
                ['Gjestene skanner og skriver', 'Kameraet på mobilen åpner hytteboka. En hilsen, et bilde og turen de gikk.'],
                ['Du samler hytteåret', 'Les hilsenene hjemmefra, og bestill årboka når året er omme.']
            ],
            hilsener: [
                ['Påsken 2026 · Familien Nordli', 'Fem dager med sol og skare. Takk for lånet!', 'Tur: Storenut, 9 km'],
                ['Vinterferien 2026 · Ingrid og Tor', 'Minus 18 på trappa og 24 inne. Peisen trekker best med spjeldet halvt åpent.', '']
            ],
            bok: { h2: 'Hele hytteåret, innbundet',
                ingress: 'Når året er omme, blir hilsenene, bildene og turene satt sammen til en bok. Du blar gjennom, retter det du vil og bestiller bare hvis du vil ha den.',
                sider: ['Påsken 2026', 'Fem dager med sol og skare. Ungene gikk til Storenut for første gang, og vi grillet pølser i snøhula på vei ned.', 'Familien Nordli',
                    'Vinterferien 2026', 'Minus 18 på trappa og 24 inne. Peisen trekker best med spjeldet halvt åpent.', 'Ingrid og Tor',
                    'Første tur over vannet etter at isen la seg. Tre røyer og en kald bestefar.', 'Bestefar og Jonas'] },
            prisH2: 'Skiltet kjøper du en gang',
            priser: [
                ['Skiltet', '549 kr', 'engangskjøp', ['Lasergravert i tre, 15 × 15 cm', 'Valgfri stil og navn', 'Hyttebok i to år', 'Rom for 300 hilsener i året']],
                ['Årboka', '749 kr', 'per bok, bare hvis du vil', ['Innbundet, inntil 40 sider', 'Rundt 80 hilsener med bilde', '99 kr per 10 ekstra sider', 'Du retter og godkjenner før trykk']],
                ['Etter to år', '149 kr', 'per år', ['Hytteboka fortsetter som før', 'Alt som er skrevet blir liggende', 'Last ned alt hvis du sier opp']]
            ]
        },
        bat: {
            type: 'Loggbok', motiv: 'maritim', stilNavn: ['Maritim', 'Teak med tauverk i kanten, kompassrose i hjørnene og anker under koden.'], ord: 'LOGGBOK', navn: 'Havblikk', navnLedetekst: 'Navn på skiltet (båtnavnet)',
            merke: 'Digital loggbok på et skilt i tre',
            h1: 'Loggboka som mannskapet fyller ut selv',
            ingress: 'Fest skiltet i kahytten. Alle om bord skanner koden og legger inn dagens tur, havnen og et bilde. Etter sesongen kan du få hele sommeren trykt som bok.',
            egH2: 'Årets mannskap og turer, samlet på ett sted',
            egenskaper: [
                ['Årets mannskap og gjester', 'Alle som er med om bord kan skrive en hilsen med navn, dato og bilde. Ingen trenger app eller innlogging.'],
                ['Turene og havnene', 'Fra og til, distanse, vær og hvor dere lå for natten. Neste sommer ser du hvilken uthavn som var best.'],
                ['Årboka', 'Sesongens turer og hilsener blir satt sammen til en innbundet bok etter opptak. Fin å bla i når båten ligger under presenning.']
            ],
            steg: [
                ['Skiltet kommer i posten', 'Gravert med båtnavnet og klart til bruk. Fest det i kahytten eller ved styreplassen.'],
                ['Mannskapet skanner og loggfører', 'Fra og til, vær, havn og et bilde. Det tar under et minutt.'],
                ['Du samler sesongen', 'Bla i turene i vinter, og bestill årboka etter opptak.']
            ],
            hilsener: [
                ['12. juli 2026 · Familien Aas', 'Lett sønnavind hele veien. Is på brygga og bading fra akterdekket.', 'Tur: Lyngør til Risør, 14 nm'],
                ['28. juni 2026 · Kari og Per', 'Lå langs gjestebrygga i Brekkestø. Makrellen bet rett utenfor.', '']
            ],
            bok: { h2: 'Hele sesongen, innbundet',
                ingress: 'Etter opptak blir turene, hilsenene og bildene satt sammen til en bok. Du blar gjennom, retter det du vil og bestiller bare hvis du vil ha den.',
                sider: ['12. juli 2026', 'Lyngør til Risør, 14 nautiske mil i lett sønnavind. Is på brygga og bading fra akterdekket til sola gikk ned.', 'Familien Aas',
                    '28. juni 2026', 'Lå langs gjestebrygga i Brekkestø. Makrellen bet rett utenfor, og vi stekte den på primusen.', 'Kari og Per',
                    'Første natt for anker i Ny-Hellesund. Blikkstille, og ikke en lyd før måkene våknet.', 'Mannskapet på fire'] },
            prisH2: 'Skiltet kjøper du en gang',
            priser: [
                ['Skiltet', '549 kr', 'engangskjøp', ['Lasergravert i tre, 15 × 15 cm', 'Valgfri stil og båtnavn', 'Loggbok i to år', 'Rom for 300 innlegg i året']],
                ['Årboka', '749 kr', 'per bok, bare hvis du vil', ['Innbundet, inntil 40 sider', 'Rundt 80 turer og hilsener med bilde', '99 kr per 10 ekstra sider', 'Du retter og godkjenner før trykk']],
                ['Etter to år', '149 kr', 'per år', ['Loggboka fortsetter som før', 'Alt som er skrevet blir liggende', 'Last ned alt hvis du sier opp']]
            ]
        },
        utleie: {
            type: 'Gjestemappe', motiv: 'rose', stilNavn: ['Norsk stil', 'Furu med karveskurd i kanten og seksbladrose i hjørnene.'], ord: 'VELKOMMEN', navn: 'Bryggekanten 4', navnLedetekst: 'Navn på skiltet (stedet eller adressen)',
            merke: 'Digital gjestemappe på et skilt i tre',
            h1: 'Svar på det gjestene spør om, før de spør',
            ingress: 'Sett skiltet i gangen. Gjestene skanner koden og finner wifi, husregler, utsjekk og hvordan TV-en virker, på sitt eget språk. Du slipper meldingene sent på kvelden.',
            egH2: 'Praktisk info, regler og guider på ett sted',
            egenskaper: [
                ['Praktisk info', 'Wifi, parkering, nøkler og søppel. Alt det gjestene ellers sender melding om klokka ti på kvelden.'],
                ['Husregler og utsjekk', 'Ro etter 23, røyking og dyr. Utsjekklista krysser gjesten av på mobilen før avreise.'],
                ['Guider til det som er vrient', 'TV-en, varmepumpa, oppvaskmaskinen og badstua. Korte steg med bilde av riktig knapp.'],
                ['Gjestens eget språk', 'Du skriver på norsk. Gjesten leser på norsk, engelsk, tysk eller nederlandsk.']
            ],
            steg: [
                ['Skiltet kommer i posten', 'Gravert med navnet på stedet. Sett det i gangen eller på kjøkkenbenken.'],
                ['Du legger inn det gjestene trenger', 'Wifi, husregler, utsjekk og guider med bilder. Start fra en ferdig mal.'],
                ['Gjestene finner svaret selv', 'De skanner og leser på sitt eget språk. Du endrer teksten fra mobilen når noe forandrer seg.']
            ],
            punkter: [
                ['Wifi', '<b>Nett:</b> Bryggekanten<br><b>Passord:</b> sommerbris27'],
                ['TV-en i stua', '<ol><li>Slå på med den svarte fjernkontrollen.</li><li>Trykk Home og velg NRK TV eller Netflix.</li><li>Lyden styres med den lille grå.</li></ol>'],
                ['Husregler', 'Ro etter kl. 23. Ingen røyking inne. Hund er velkommen, men ikke i sengene.'],
                ['Utsjekk', 'Senest kl. 11. Sett på oppvaskmaskinen, ta ut søpla og legg nøkkelen i boksen.']
            ],
            prisH2: 'Skiltet kjøper du en gang',
            priser: [
                ['Skiltet', '549 kr', 'engangskjøp', ['Lasergravert i tre, 15 × 15 cm', 'Valgfri stil og navn', 'Gjestemappe i ett år', 'Ubegrenset antall gjester']],
                ['Videre', '349 kr', 'per bolig per år', ['Alle maler og guider', 'Norsk, engelsk, tysk og nederlandsk', 'Endre innholdet når du vil']],
                ['Ekstra skilt', '349 kr', 'til samme bolig', ['Til soverom, anneks eller badstue', 'Peker til samme gjestemappe', 'Samme stil og navn']]
            ]
        }
    };

    const tilstand = { variant: 'hytte', stil: 'norsk', stilValgt: false, navn: {}, };
    let teller = 0;

    function el(id) { return document.getElementById(id); }
    function trygg(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    const qrLager = {};
    function qrMatrise(tekst) {
        if (qrLager[tekst]) return qrLager[tekst];
        let m = [], n, r, c;
        if (window.qrcode) {
            let q = window.qrcode(0, 'M'); q.addData(tekst); q.make(); n = q.getModuleCount();
            for (r = 0; r < n; r++) { m.push([]); for (c = 0; c < n; c++) m[r].push(q.isDark(r, c)); }
        } else {
            // Reserve hvis QR-biblioteket ikke lastes: et mønster som ligner, men ikke kan skannes.
            n = 25; let s = 7;
            for (r = 0; r < n; r++) { m.push([]); for (c = 0; c < n; c++) { s = (s * 1103515245 + 12345) & 0x7fffffff; m[r].push((s >> 16) % 2 === 0); } }
            [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (p) {
                for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) {
                    let y = p[0] + i, x = p[1] + j; if (y < 0 || x < 0 || y >= n || x >= n) continue;
                    let kant = i === 0 || i === 6 || j === 0 || j === 6, kjerne = i > 1 && i < 5 && j > 1 && j < 5;
                    m[y][x] = i >= 0 && i < 7 && j >= 0 && j < 7 && (kant || kjerne);
                }
            });
        }
        qrLager[tekst] = m; return m;
    }

    function qrSti(m, x0, y0, str) {
        let n = m.length, c = str / n, d = '', f = (c + 0.12).toFixed(2);
        for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (m[r][k]) {
            d += 'M' + (x0 + k * c).toFixed(2) + ' ' + (y0 + r * c).toFixed(2) + 'h' + f + 'v' + f + 'h-' + f + 'z';
        }
        return d;
    }

    function rose(cx, cy, r) {
        let d = '';
        for (let k = 0; k < 6; k++) {
            let a = k * Math.PI / 3, px = (cx + r * Math.cos(a)).toFixed(2), py = (cy + r * Math.sin(a)).toFixed(2);
            d += 'M' + cx + ' ' + cy + 'A' + r + ' ' + r + ' 0 0 1 ' + px + ' ' + py + 'A' + r + ' ' + r + ' 0 0 1 ' + cx + ' ' + cy + 'z';
        }
        return '<path d="' + d + '" fill="#3b2416"/><circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 1.6) + '" fill="none" stroke="#3b2416" stroke-width="1"/>';
    }

    function stjerne(cx, cy, ytre, indre, vri) {
        let p = '';
        for (let k = 0; k < 8; k++) {
            const a = vri + k * Math.PI / 4, r = k % 2 ? indre : ytre;
            p += (cx + r * Math.sin(a)).toFixed(2) + ',' + (cy - r * Math.cos(a)).toFixed(2) + ' ';
        }
        return '<polygon points="' + p.trim() + '" fill="#3b2416"/>';
    }

    function kompass(cx, cy) {
        return stjerne(cx, cy, 5.2, 1.6, Math.PI / 4) + stjerne(cx, cy, 8.6, 2, 0) +
            '<circle cx="' + cx + '" cy="' + cy + '" r="9.7" fill="none" stroke="#3b2416" stroke-width="1"/>';
    }

    function skiltSVG(stil, v, navn, adresse, variant) {
        const id = 'klipp' + (++teller), m = qrMatrise(adresse), maritim = v.motiv === 'maritim';
        const stilNavn = stil === 'norsk' ? v.stilNavn[0] : 'Moderne';
        let s = '<svg viewBox="0 0 300 300" role="img" aria-label="' + trygg('Treskilt, ' + stilNavn + ', med QR-kode og teksten ' + v.ord) + '">';
        if (stil === 'norsk') {
            s += '<defs><clipPath id="' + id + '"><rect width="300" height="300" rx="9"/></clipPath></defs>';
            s += '<g clip-path="url(#' + id + ')"><rect width="300" height="300" fill="' + (maritim ? '#c58d55' : '#d6ab6e') + '"/><rect width="300" height="300" filter="url(#aarer-furu)"/>';
            if (!maritim) {
                s += '<ellipse cx="243" cy="214" rx="13" ry="7.5" fill="none" stroke="#8a5a2b" stroke-width="1.4" opacity=".4"/><ellipse cx="243" cy="214" rx="7" ry="3.8" fill="#7a4b22" opacity=".55"/>';
                s += '<ellipse cx="58" cy="92" rx="5" ry="2.6" fill="#7a4b22" opacity=".4"/>';
            }
            s += '</g>';
            s += '<g fill="none" stroke="#3b2416"><rect x="10" y="10" width="280" height="280" rx="3" stroke-width="2.2"/><rect x="32" y="32" width="236" height="236" stroke-width="1.4"/></g>';
            if (maritim) {
                let tau = '';
                for (let i = 0; i < 28; i++) {
                    const p = 37 + i * 8;
                    tau += 'M' + p + ' 27l6-12M' + p + ' 285l6-12M15 ' + (p + 6) + 'l12-6M273 ' + (p + 6) + 'l12-6';
                }
                s += '<path d="' + tau + '" stroke="#3b2416" stroke-width="3.4" stroke-linecap="round" fill="none" opacity=".88"/>';
                s += kompass(21, 21) + kompass(279, 21) + kompass(21, 279) + kompass(279, 279);
            } else {
                let t = '';
                for (let i = 0; i < 20; i++) {
                    const p = 40 + i * 11;
                    t += 'M' + p + ' 13.5h11l-5.5 15zM' + p + ' 286.5h11l-5.5 -15zM13.5 ' + p + 'v11l15 -5.5zM286.5 ' + p + 'v11l-15 -5.5z';
                }
                s += '<path d="' + t + '" fill="#3b2416" opacity=".88"/>';
                s += rose(21, 21, 7.4) + rose(279, 21, 7.4) + rose(21, 279, 7.4) + rose(279, 279, 7.4);
            }
            s += '<path d="' + qrSti(m, 81, 46, 138) + '" fill="#3b2416" shape-rendering="crispEdges"/>';
            if (maritim) {
                s += '<g fill="none" stroke="#3b2416" stroke-width="1.4" stroke-linecap="round"><path d="M100 200h36M164 200h36"/><circle cx="150" cy="192.5" r="2.2"/><path d="M150 194.7v13.3M145.5 198h9M142.5 203.5q7.5 9 15 0"/></g>';
            } else {
                s += '<path d="M104 200h36M160 200h36M150 195l5 5-5 5-5-5z" stroke="#3b2416" stroke-width="1.2" fill="#3b2416"/>';
            }
            s += '<text x="151.5" y="232" text-anchor="middle" font-family="\'Young Serif\',Georgia,serif" font-size="24" letter-spacing="3" fill="#3b2416">' + trygg(v.ord) + '</text>';
            if (navn) s += '<text x="150" y="254" text-anchor="middle" font-family="\'Young Serif\',Georgia,serif" font-size="12.5" letter-spacing="1" fill="#3b2416" opacity=".85">· ' + trygg(navn) + ' ·</text>';
        } else {
            s += '<defs><clipPath id="' + id + '"><rect width="300" height="300" rx="36"/></clipPath></defs>';
            s += '<g clip-path="url(#' + id + ')"><rect width="300" height="300" fill="#ead9ba"/><rect width="300" height="300" filter="url(#aarer-bjork)"/></g>';
            s += '<rect x="14" y="14" width="272" height="272" rx="24" fill="none" stroke="#3b2416" stroke-width="1"/>';
            s += '<circle cx="150" cy="31" r="4.6" fill="' + (variant === 'utleie' ? '#b3aca2' : '#15120f') + '"/>';
            s += '<path d="' + qrSti(m, 81, 56, 138) + '" fill="#3b2416" shape-rendering="crispEdges"/>';
            s += '<text x="153.5" y="234" text-anchor="middle" font-family="\'Instrument Sans\',Arial,sans-serif" font-weight="600" font-size="14" letter-spacing="7" fill="#3b2416">' + trygg(v.ord) + '</text>';
            if (navn) s += '<text x="151.7" y="256" text-anchor="middle" font-family="\'Instrument Sans\',Arial,sans-serif" font-weight="500" font-size="9.5" letter-spacing="3.4" fill="#3b2416" opacity=".75">' + trygg(navn.toUpperCase()) + '</text>';
        }
        return s + '</svg>';
    }

    function tegnSkilt() {
        let v = VARIANTER[tilstand.variant], navn = tilstand.navn[tilstand.variant];
        if (navn === undefined) navn = v.navn;
        let adresse = 'https://jantommy.dev/#' + tilstand.variant;
        document.querySelectorAll('[data-skilt]').forEach(function (n) {
            let stil = n.dataset.skilt === 'valgt' ? tilstand.stil : n.dataset.skilt;
            n.innerHTML = skiltSVG(stil, v, navn, adresse, tilstand.variant);
        });
        el('m-sted').textContent = navn || v.navn;
    }

    function hilsenHTML(h) {
        return '<div class="hilsen"><small>' + trygg(h[0]) + '</small>' + trygg(h[1]) + (h[2] ? '<em>' + trygg(h[2]) + '</em>' : '') + '</div>';
    }

    function tegnMobil() {
        let v = VARIANTER[tilstand.variant], boks = el('m-innhold');
        el('m-type').textContent = v.type;
        if (v.hilsener) {
            boks.innerHTML = '<div id="m-liste" style="display:grid;gap:10px">' + v.hilsener.map(hilsenHTML).join('') + '</div>' +
                '<form class="skriv" id="m-skriv"><label for="m-tekst" style="font-weight:600;font-size:12px">Prøv selv</label>' +
                '<input id="m-tekst" type="text" maxlength="90" placeholder="Skriv en hilsen"><button type="submit">Legg igjen hilsen</button></form>';
            el('m-skriv').addEventListener('submit', function (e) {
                e.preventDefault();
                let felt = el('m-tekst'), tekst = felt.value.trim(); if (!tekst) { felt.focus(); return; }
                el('m-liste').insertAdjacentHTML('afterbegin', hilsenHTML(['I dag · Deg', tekst, '']));
                let liste = el('m-liste'); if (liste.children.length > 3) liste.lastElementChild.remove();
                felt.value = '';
            });
        } else {
            boks.innerHTML = '<div class="tider"><div><small>Innsjekk</small><b>fra 15:00</b></div><div><small>Utsjekk</small><b>før 11:00</b></div></div><div class="sprak"><span>NO</span><span>EN</span><span>DE</span><span>NL</span></div>' +
                v.punkter.map(function (p, i) {
                    return '<div class="punkt' + (i === 1 ? ' apen' : '') + '"><button type="button" aria-expanded="' + (i === 1) + '">' + trygg(p[0]) + '</button><div>' + p[1] + '</div></div>';
                }).join('');
            boks.querySelectorAll('.punkt button').forEach(function (b) {
                b.addEventListener('click', function () {
                    let apen = b.parentNode.classList.toggle('apen'); b.setAttribute('aria-expanded', apen);
                });
            });
        }
    }

    function tegnTekst() {
        let v = VARIANTER[tilstand.variant];
        el('t-merke').textContent = v.merke; el('t-h1').textContent = v.h1; el('t-ingress').textContent = v.ingress;
        el('t-eg-h2').textContent = v.egH2; el('t-pris-h2').textContent = v.prisH2;
        el('egenskaper').innerHTML = v.egenskaper.map(function (e) {
            return '<div class="egenskap"><h3>' + trygg(e[0]) + '</h3><p>' + trygg(e[1]) + '</p></div>';
        }).join('');
        el('steg').innerHTML = v.steg.map(function (s) {
            return '<li><h3>' + trygg(s[0]) + '</h3><p>' + trygg(s[1]) + '</p></li>';
        }).join('');
        el('priser').innerHTML = v.priser.map(function (p) {
            return '<div class="pris"><h3>' + trygg(p[0]) + '</h3><p class="pris__sum">' + trygg(p[1]) + '</p><p class="pris__enhet">' + trygg(p[2]) + '</p><ul>' +
                p[3].map(function (x) { return '<li>' + trygg(x) + '</li>'; }).join('') + '</ul></div>';
        }).join('');
        if (v.bok) {
            el('b-h2').textContent = v.bok.h2; el('b-ingress').textContent = v.bok.ingress;
            ['b-dato', 'b-tekst1', 'b-hvem1', 'b-dato2', 'b-tekst2', 'b-hvem2', 'b-tekst3', 'b-hvem3'].forEach(function (id, i) { el(id).textContent = v.bok.sider[i]; });
        }
        el('l-skiltnavn').textContent = v.navnLedetekst;
        el('st-norsk-h').textContent = v.stilNavn[0];
        el('st-norsk-p').textContent = v.stilNavn[1];
        el('f-stil-norsk-tekst').textContent = v.stilNavn[0];
        let navn = tilstand.navn[tilstand.variant];
        el('f-skiltnavn').value = navn === undefined ? v.navn : navn;
    }

    function settVariant(k) {
        if (!VARIANTER[k]) return;
        tilstand.variant = k;
        document.documentElement.dataset.variant = k;
        if (!tilstand.stilValgt) tilstand.stil = k === 'utleie' ? 'moderne' : 'norsk';
        document.querySelectorAll('.faner button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.variant === k); });
        el('f-bruk-' + k).checked = true;
        el('f-stil-' + tilstand.stil).checked = true;
        tegnTekst(); tegnMobil(); tegnSkilt();
    }

    function fraAdresse() { let h = location.hash.slice(1); if (VARIANTER[h]) settVariant(h); }

    document.querySelectorAll('.faner button').forEach(function (b) {
        b.addEventListener('click', function () { settVariant(b.dataset.variant); try { history.replaceState(null, '', '#' + b.dataset.variant); } catch (e) { location.hash = b.dataset.variant; } });
    });
    document.querySelectorAll('input[name="bruk"]').forEach(function (r) { r.addEventListener('change', function () { settVariant(r.value); }); });
    document.querySelectorAll('input[name="stil"]').forEach(function (r) {
        r.addEventListener('change', function () { tilstand.stil = r.value; tilstand.stilValgt = true; tegnSkilt(); });
    });
    el('f-skiltnavn').addEventListener('input', function (e) { tilstand.navn[tilstand.variant] = e.target.value.trim(); tegnSkilt(); });
    window.addEventListener('hashchange', fraAdresse);

    el('skjema').addEventListener('submit', function (e) {
        e.preventDefault();
        let ut = el('kvittering'), epost = el('f-epost').value.trim();
        ut.classList.add('vis');
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(epost)) { ut.textContent = 'Skriv inn en gyldig e-postadresse.'; el('f-epost').focus(); return; }
        let data = { bruk: tilstand.variant, stil: tilstand.stil, skiltnavn: el('f-skiltnavn').value.trim(), navn: el('f-navn').value.trim(), epost: epost, arbok: el('f-arbok').checked };
        if (!SKJEMA_ADRESSE) { ut.textContent = 'Testmodus: bestillingen er ikke sendt. Skjemaet virker, men er ikke koblet til noe mottak ennå.'; return; }
        ut.textContent = 'Sender ...';
        fetch(SKJEMA_ADRESSE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
            .then(function (r) { if (!r.ok) throw new Error(r.status); ut.textContent = 'Takk! Du får en e-post når skiltet ditt kan bestilles.'; })
            .catch(function () { ut.textContent = 'Bestillingen kom ikke frem. Prøv igjen om litt.'; });
    });

    settVariant(VARIANTER[location.hash.slice(1)] ? location.hash.slice(1) : 'hytte');
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(tegnSkilt);
})();
