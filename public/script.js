(function () {
    // Forhåndsbestillingen lagres i databasen, og eieren av siden får en e-post. Tom verdi gir testmodus.
    const SKJEMA_ADRESSE = '/api/forhandsbestilling';

    const VARIANTER = {
        hytte: {
            type: 'Hyttebok', maal: '15 × 15 cm', feste: 'Oppheng',
            skilt: [{ form: 'norsk', navn: 'Norsk stil', tekst: 'Furu med karveskurd i kanten og seksbladrose i hjørnene.' }, { form: 'moderne', navn: 'Moderne', tekst: 'Lys bjørkefiner, avrundede hjørner og en tynn linje.' }],
            ord: 'HYTTEBOK', navn: 'Fjellro', navnLedetekst: 'Navn på skiltet (hyttenavnet)',
            merke: 'Digital hyttebok på et skilt i tre',
            h1: 'Hytteboka som gjestene faktisk skriver i',
            ingress: 'Heng skiltet ved døra. Gjestene skanner koden, skriver noen ord og legger ved et bilde fra turen. Ingen app og ingen innlogging. Du sitter igjen med hele hytteåret, samlet på ett sted.',
            fordeler: ['Lasergravert i tre', 'Virker på alle mobiler', 'Sendes før påske 2027'],
            historie: {
                h2: 'Den gamle hytteboka ligger i skuffen',
                tekst: 'Alle mener å skrive i den. Så skal bilen pakkes, ungene skal ha på votter, og boka blir liggende til neste gang. Mobilen har alle i lomma. Skiltet henger der gjestene går forbi, og en hilsen tar under et minutt.',
                punkter: [['Under et minutt', 'Skann, skriv og send. Ferdig før bilen er varm.'], ['Bilder rett fra turen', 'Toppturen, fangsten og påskesola havner sammen med hilsenen.'], ['Les hjemmefra', 'Du ser hvem som har vært der, også når du selv er i byen.']]
            },
            sitat: 'Det siste gjestene sier før de drar, er «takk for turen». Nå blir det stående.',
            gave: { h2: 'Gaven til den som har alt, og en hytte', tekst: 'Har du fått låne en hytte i påsken, eller skal du på hyttebesøk? Skiltet er gaven til vertskapet som faktisk blir brukt. Du velger stil, og mottakeren setter opp resten selv ved å skanne koden. Navnet på hytta kan graveres inn, eller stå tomt hvis du ikke vet det.' },
            bilder: { bok: 'En gammel hyttebok med blanke sider på et bord med kaffe og vafler', ute: 'En tømmerhytte i snøen i blåtimen, med lys i vinduene og ski ved døra' },
            egH2: 'Årets gjester og turer, samlet på ett sted',
            egenskaper: [
                ['Årets gjester', 'Hver hilsen får dato, navn og bilde. Bare du leser dem, så gjestene kan skrive rett fra hjertet.', 'hjerte'],
                ['Turene', 'Gjestene legger inn turen de gikk: toppen, føret og fiskevannet. Du ser hvor de har vært, og får tipsene med til neste tur.', 'fjell'],
                ['Årboka', 'Hilsenene og bildene blir satt sammen til en innbundet bok når året er omme. Den får plass i hylla ved siden av de gamle hyttebøkene.', 'bok']
            ],
            steg: [
                ['Skiltet kommer i posten', 'Gravert og klart til bruk. Heng det ved døra eller peisen.'],
                ['Gjestene skanner og skriver', 'Kameraet på mobilen åpner hytteboka. En hilsen, et bilde og turen de gikk.'],
                ['Du samler hytteåret', 'Les hilsenene hjemmefra, og bestill årboka når året er omme.']
            ],
            hilsener: [
                ['Påsken 2026 · Familien Nordli', 'Fem dager med sol og skare. Takk for turen!', 'Tur: Storenut, 9 km'],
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
            type: 'Loggbok', maal: '15 cm rundt eller 15 × 15 cm', feste: 'Tau eller skruer',
            skilt: [{ form: 'kuoye', navn: 'Kuøye', tekst: 'Rundt skilt i teak med tauverk i kanten, anker og kompassrose.' }, { form: 'dekk', navn: 'Dekk', tekst: 'Lys bjørkefiner med bølgelinjer, skrudd fast i fire hjørner.' }],
            ord: 'LOGGBOK', navn: 'Havblikk', navnLedetekst: 'Navn på skiltet (båtnavnet)',
            merke: 'Digital loggbok på et skilt i tre',
            h1: 'Loggboka som mannskapet fyller ut selv',
            ingress: 'Fest skiltet i kahytten. Alle om bord skanner koden og legger inn dagens tur, havnen og et bilde. Ingen app og ingen innlogging. Etter sesongen har du hele sommeren samlet på ett sted.',
            fordeler: ['Lasergravert i tre', 'Virker på alle mobiler', 'Sendes før påske 2027'],
            historie: {
                h2: 'Loggboka blir sjelden skrevet etter fortøyning',
                tekst: 'Når båten ligger trygt og grillen er tent, er det ingen som leter fram penn og loggbok. Mobilen ligger allerede i hånda. Skiltet sitter i kahytten, og dagens tur er loggført før kaffen er klar.',
                punkter: [['Under et minutt', 'Fra og til, vær og havn. Ferdig før kaffen er klar.'], ['Bilder rett fra dekk', 'Solnedgangen, fangsten og badingen havner sammen med turen.'], ['Bla i sommeren i vinter', 'Alt ligger samlet når båten står under presenning.']]
            },
            sitat: 'Etter en god dag på sjøen sier alle «takk for turen». Nå blir det stående.',
            gave: { h2: 'Gaven til den som har alt, og en båt', tekst: 'Er du invitert med på tur i sommer? Skiltet er gaven til skipperen som faktisk blir brukt. Du velger stil, og mottakeren setter opp resten selv ved å skanne koden. Båtnavnet kan graveres inn, eller stå tomt hvis du ikke vet det.' },
            bilder: { bok: 'En gammel loggbok med blanke sider på kartbordet i en trebåt', ute: 'En trebåt fortøyd ved en brygge på Sørlandet i kveldssol' },
            egH2: 'Årets mannskap og turer, samlet på ett sted',
            egenskaper: [
                ['Årets mannskap og gjester', 'Alle som er med om bord kan skrive en hilsen med navn, dato og bilde. Ingen trenger app eller innlogging.', 'hjerte'],
                ['Turene og havnene', 'Fra og til, distanse, vær og hvor dere lå for natten. Neste sommer ser du hvilken uthavn som var best.', 'anker'],
                ['Årboka', 'Sesongens turer og hilsener blir satt sammen til en innbundet bok etter opptak. Fin å bla i når båten ligger under presenning.', 'bok']
            ],
            steg: [
                ['Skiltet kommer i posten', 'Gravert og klart til bruk. Fest det i kahytten eller ved styreplassen.'],
                ['Mannskapet skanner og loggfører', 'Fra og til, vær, havn og et bilde. Det tar under et minutt.'],
                ['Du samler sesongen', 'Bla i turene i vinter, og bestill årboka etter opptak.']
            ],
            hilsener: [
                ['12. juli 2026 · Familien Aas', 'Lett sønnavind hele veien og bading fra akterdekket. Takk for turen!', 'Tur: Lyngør til Risør, 14 nm'],
                ['28. juni 2026 · Kari og Per', 'Lå langs gjestebrygga i Brekkestø. Makrellen bet rett utenfor.', '']
            ],
            bok: { h2: 'Hele sesongen, innbundet',
                ingress: 'Etter opptak blir turene, hilsenene og bildene satt sammen til en bok. Du blar gjennom, retter det du vil og bestiller bare hvis du vil ha den.',
                sider: ['12. juli 2026', 'Lyngør til Risør, 14 nautiske mil i lett sønnavind. Is på brygga og bading fra akterdekket til sola gikk ned.', 'Familien Aas',
                    '28. juni 2026', 'Lå langs gjestebrygga i Brekkestø. Makrellen bet rett utenfor, og vi stekte den på primusen.', 'Kari og Per',
                    'Første natt for anker i Ny-Hellesund. Blikkstille, og ikke en lyd før måkene våknet.', 'Mannskapet på fire'] },
            prisH2: 'Skiltet kjøper du en gang',
            priser: [
                ['Skiltet', '549 kr', 'engangskjøp', ['Lasergravert i tre', 'Valgfri stil og båtnavn', 'Loggbok i to år', 'Rom for 300 innlegg i året']],
                ['Årboka', '749 kr', 'per bok, bare hvis du vil', ['Innbundet, inntil 40 sider', 'Rundt 80 turer og hilsener med bilde', '99 kr per 10 ekstra sider', 'Du retter og godkjenner før trykk']],
                ['Etter to år', '149 kr', 'per år', ['Loggboka fortsetter som før', 'Alt som er skrevet blir liggende', 'Last ned alt hvis du sier opp']]
            ]
        },
        utleie: {
            type: 'Gjestemappe', maal: '15 × 17 cm eller 15 × 20 cm', feste: 'Fot eller oppheng',
            skilt: [{ form: 'hus', navn: 'Hus', tekst: 'Formet som et lite hus i lys eik, med hjerte i gavlen.' }, { form: 'staende', navn: 'Stående', tekst: 'Bordskilt i bjørk med fot. Ikonene viser hva gjestene finner.' }],
            ord: 'VELKOMMEN', navn: 'Bryggekanten 4', navnLedetekst: 'Navn på skiltet (stedet eller adressen)',
            merke: 'Digital gjestemappe på et skilt i tre',
            h1: 'Svar på det gjestene spør om, før de spør',
            ingress: 'Sett skiltet i gangen. Gjestene skanner koden og finner wifi, husregler, utsjekk og hvordan TV-en virker, på sitt eget språk. Du slipper meldingene sent på kvelden.',
            fordeler: ['Lasergravert i tre', 'Virker på alle mobiler', 'Fire språk'],
            egH2: 'Praktisk info, regler og guider på ett sted',
            egenskaper: [
                ['Praktisk info', 'Wifi, parkering, nøkler og søppel. Alt det gjestene ellers sender melding om klokka ti på kvelden.', 'info'],
                ['Husregler og utsjekk', 'Ro etter 23, røyking og dyr. Utsjekklista krysser gjesten av på mobilen før avreise.', 'liste'],
                ['Guider til det som er vrient', 'TV-en, varmepumpa, oppvaskmaskinen og badstua. Korte steg med bilde av riktig knapp.', 'verktoy'],
                ['Gjestens eget språk', 'Du skriver på norsk. Gjesten leser på norsk, engelsk, tysk eller nederlandsk.', 'sprak']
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
                ['Skiltet', '549 kr', 'engangskjøp', ['Lasergravert i tre', 'Valgfri stil og navn', 'Gjestemappe i ett år', 'Ubegrenset antall gjester']],
                ['Videre', '349 kr', 'per bolig per år', ['Alle maler og guider', 'Norsk, engelsk, tysk og nederlandsk', 'Endre innholdet når du vil']],
                ['Ekstra skilt', '349 kr', 'til samme bolig', ['Til soverom, anneks eller badstue', 'Peker til samme gjestemappe', 'Samme stil og navn']]
            ]
        }
    };

    const IKONER = {
        hjerte: '<path d="M12 20c-5-3.8-7.5-6.6-7.5-9.5A4 4 0 0112 8a4 4 0 017.5 2.5c0 2.9-2.5 5.7-7.5 9.5z"/>',
        fjell: '<path d="M2.5 19l6-10 3.5 5.5 2.5-3.5 7 8z"/><circle cx="17.5" cy="6" r="1.8"/>',
        anker: '<circle cx="12" cy="5" r="2"/><path d="M12 7v13M8 11h8M4.5 14c1 4 4 6 7.5 6s6.5-2 7.5-6"/>',
        bok: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5V19.5"/>',
        info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
        liste: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
        verktoy: '<rect x="5" y="3" width="14" height="18" rx="3"/><circle cx="12" cy="9" r="2.5"/><path d="M9 15h6M9 18h3"/>',
        sprak: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'
    };

    function ikon(navn) {
        return IKONER[navn] ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IKONER[navn] + '</svg>' : '';
    }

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

    const SVIDD = '#3b2416';

    function stjerne(cx, cy, ytre, indre, vri) {
        let p = '';
        for (let k = 0; k < 8; k++) {
            const a = vri + k * Math.PI / 4, r = k % 2 ? indre : ytre;
            p += (cx + r * Math.sin(a)).toFixed(2) + ',' + (cy - r * Math.cos(a)).toFixed(2) + ' ';
        }
        return '<polygon points="' + p.trim() + '" fill="' + SVIDD + '"/>';
    }

    function kompass(cx, cy) {
        return stjerne(cx, cy, 5.2, 1.6, Math.PI / 4) + stjerne(cx, cy, 8.6, 2, 0) +
            '<circle cx="' + cx + '" cy="' + cy + '" r="9.7" fill="none" stroke="' + SVIDD + '" stroke-width="1"/>';
    }

    function anker(x, y) {
        return '<g fill="none" stroke="' + SVIDD + '" stroke-width="1.4" stroke-linecap="round"><circle cx="' + x + '" cy="' + (y - 7.5) + '" r="2.2"/>' +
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

    function treflate(id, form, farge, aarer, hoyde) {
        return '<defs><clipPath id="' + id + '">' + form + '</clipPath></defs><g clip-path="url(#' + id + ')">' +
            '<rect width="300" height="' + hoyde + '" fill="' + farge + '"/><rect width="300" height="' + hoyde + '" filter="url(#' + aarer + ')"/></g>';
    }

    function skrift(x, y, tekst, valg) {
        const familie = valg.serif ? "'Young Serif',Georgia,serif" : "'Instrument Sans',Arial,sans-serif";
        return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-family="' + familie + '"' + (valg.vekt ? ' font-weight="' + valg.vekt + '"' : '') +
            ' font-size="' + valg.str + '" letter-spacing="' + valg.sperr + '" fill="' + SVIDD + '"' + (valg.dempet ? ' opacity="' + valg.dempet + '"' : '') + '>' + trygg(tekst) + '</text>';
    }

    function qrFlate(m, x, y, str) {
        return '<path d="' + qrSti(m, x, y, str) + '" fill="' + SVIDD + '" shape-rendering="crispEdges"/>';
    }

    // Hver form returnerer [høyde i viewBox, innhold].
    const TEGN = {
        norsk(m, v, navn, id) {
            let s = treflate(id, '<rect width="300" height="300" rx="9"/>', '#d6ab6e', 'aarer-furu', 300);
            s += '<ellipse cx="243" cy="214" rx="13" ry="7.5" fill="none" stroke="#8a5a2b" stroke-width="1.4" opacity=".4"/><ellipse cx="243" cy="214" rx="7" ry="3.8" fill="#7a4b22" opacity=".55"/>';
            s += '<ellipse cx="58" cy="92" rx="5" ry="2.6" fill="#7a4b22" opacity=".4"/>';
            s += '<g fill="none" stroke="' + SVIDD + '"><rect x="10" y="10" width="280" height="280" rx="3" stroke-width="2.2"/><rect x="32" y="32" width="236" height="236" stroke-width="1.4"/></g>';
            let t = '';
            for (let i = 0; i < 20; i++) {
                const p = 40 + i * 11;
                t += 'M' + p + ' 13.5h11l-5.5 15zM' + p + ' 286.5h11l-5.5 -15zM13.5 ' + p + 'v11l15 -5.5zM286.5 ' + p + 'v11l-15 -5.5z';
            }
            s += '<path d="' + t + '" fill="' + SVIDD + '" opacity=".88"/>';
            s += rose(21, 21, 7.4) + rose(279, 21, 7.4) + rose(21, 279, 7.4) + rose(279, 279, 7.4);
            s += qrFlate(m, 81, 46, 138);
            s += '<path d="M104 200h36M160 200h36M150 195l5 5-5 5-5-5z" stroke="' + SVIDD + '" stroke-width="1.2" fill="' + SVIDD + '"/>';
            s += skrift(151.5, 232, v.ord, { serif: true, str: 24, sperr: 3 });
            if (navn) s += skrift(150, 254, '· ' + navn + ' ·', { serif: true, str: 12.5, sperr: 1, dempet: .85 });
            return [300, s];
        },
        moderne(m, v, navn, id) {
            let s = treflate(id, '<rect width="300" height="300" rx="36"/>', '#ead9ba', 'aarer-bjork', 300);
            s += '<rect x="14" y="14" width="272" height="272" rx="24" fill="none" stroke="' + SVIDD + '" stroke-width="1"/>';
            s += '<circle cx="150" cy="31" r="4.6" fill="#15120f"/>';
            s += qrFlate(m, 81, 56, 138);
            s += skrift(153.5, 234, v.ord, { str: 14, sperr: 7, vekt: 600 });
            if (navn) s += skrift(151.7, 256, navn.toUpperCase(), { str: 9.5, sperr: 3.4, vekt: 500, dempet: .75 });
            return [300, s];
        },
        kuoye(m, v, navn, id) {
            let s = '<defs><path id="' + id + 'o" d="M50 150A100 100 0 0 1 250 150"/><path id="' + id + 'u" d="M38 150A112 112 0 0 0 262 150"/></defs>';
            s += treflate(id, '<circle cx="150" cy="150" r="150"/>', '#c58d55', 'aarer-furu', 300);
            s += '<g fill="none" stroke="' + SVIDD + '"><circle cx="150" cy="150" r="143.5" stroke-width="2.2"/><circle cx="150" cy="150" r="122" stroke-width="1.4"/></g>';
            let tau = '';
            for (let k = 0; k < 52; k++) {
                const a = k * Math.PI / 26;
                tau += 'M' + (150 + 127 * Math.cos(a)).toFixed(1) + ' ' + (150 + 127 * Math.sin(a)).toFixed(1) +
                    'L' + (150 + 138.5 * Math.cos(a + 0.085)).toFixed(1) + ' ' + (150 + 138.5 * Math.sin(a + 0.085)).toFixed(1);
            }
            s += '<path d="' + tau + '" stroke="' + SVIDD + '" stroke-width="3.2" stroke-linecap="round" fill="none" opacity=".88"/>';
            s += qrFlate(m, 90, 92, 120) + anker(59, 152) + kompass(241, 152);
            s += '<text text-anchor="middle" font-family="\'Young Serif\',Georgia,serif" font-size="20" letter-spacing="4" fill="' + SVIDD + '"><textPath href="#' + id + 'o" startOffset="50%">' + trygg(v.ord) + '</textPath></text>';
            if (navn) s += '<text text-anchor="middle" font-family="\'Young Serif\',Georgia,serif" font-size="12.5" letter-spacing="1.2" fill="' + SVIDD + '" opacity=".85"><textPath href="#' + id + 'u" startOffset="50%">' + trygg(navn) + '</textPath></text>';
            return [300, s];
        },
        dekk(m, v, navn, id) {
            let s = treflate(id, '<rect width="300" height="300" rx="30"/>', '#ead9ba', 'aarer-bjork', 300);
            s += '<rect x="14" y="14" width="272" height="272" rx="20" fill="none" stroke="' + SVIDD + '" stroke-width="1"/>';
            [[32, 32], [268, 32], [32, 268], [268, 268]].forEach((p) => {
                s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.4" fill="#2a2420" stroke="#b8923f" stroke-width="1.6"/>';
            });
            s += qrFlate(m, 81, 44, 138);
            s += skrift(153.5, 216, v.ord, { str: 14, sperr: 7, vekt: 600 });
            if (navn) s += skrift(151.7, 236, navn.toUpperCase(), { str: 9.5, sperr: 3.4, vekt: 500, dempet: .75 });
            s += '<path d="M96 256q9-7 18 0t18 0 18 0 18 0 18 0 18 0M96 266q9-7 18 0t18 0 18 0 18 0 18 0 18 0" fill="none" stroke="' + SVIDD + '" stroke-width="1.3" stroke-linecap="round"/>';
            return [300, s];
        },
        hus(m, v, navn, id) {
            const ytre = rundPolygon([[150, 6], [294, 112], [294, 334], [6, 334], [6, 112]], 14);
            const indre = rundPolygon([[150, 25], [280, 120], [280, 320], [20, 320], [20, 120]], 8);
            let s = treflate(id, '<path d="' + ytre + '"/>', '#e6d2a8', 'aarer-bjork', 340);
            s += '<path d="' + indre + '" fill="none" stroke="' + SVIDD + '" stroke-width="1"/>';
            s += '<path d="M150 84C136 73 131 62 140 57.5C146 55 150 59.5 150 63C150 59.5 154 55 160 57.5C169 62 164 73 150 84Z" fill="' + SVIDD + '"/>';
            s += qrFlate(m, 81, 122, 138);
            s += skrift(153.5, 287, v.ord, { str: 14, sperr: 7, vekt: 600 });
            if (navn) s += skrift(151.7, 306, navn.toUpperCase(), { str: 9.5, sperr: 3.4, vekt: 500, dempet: .75 });
            return [340, s];
        },
        staende(m, v, navn, id) {
            let s = '<rect x="46" y="366" width="208" height="30" rx="6" fill="#7d6040"/>';
            s += treflate(id, '<rect width="300" height="374" rx="22"/>', '#ead9ba', 'aarer-bjork', 374);
            s += '<rect x="12" y="12" width="276" height="350" rx="13" fill="none" stroke="' + SVIDD + '" stroke-width="1"/>';
            s += skrift(153.5, 56, v.ord, { str: 17, sperr: 7, vekt: 600 });
            s += skrift(150.5, 76, 'Skann med mobilkameraet', { str: 10, sperr: 1, vekt: 500, dempet: .75 });
            s += qrFlate(m, 75, 94, 150);
            s += '<g fill="none" stroke="' + SVIDD + '" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M67 281q11-9 22 0M71 286q7-6 14 0"/><circle cx="78" cy="291" r="1.4" fill="' + SVIDD + '"/>' +
                '<rect x="115" y="275" width="22" height="14" rx="2"/><path d="M121 293.5h10"/>' +
                '<rect x="166" y="273" width="16" height="21" rx="2"/><path d="M170 279.5h8M170 284h8M170 288.5h5"/>' +
                '<circle cx="222" cy="284" r="10"/><path d="M222 278v6l4 2.5"/></g>';
            [['WIFI', 78], ['TV', 126], ['REGLER', 174], ['UTSJEKK', 222]].forEach((p) => {
                s += skrift(p[1] + 0.6, 312, p[0], { str: 7.5, sperr: 1.2, vekt: 600, dempet: .8 });
            });
            if (navn) s += skrift(151.7, 342, navn.toUpperCase(), { str: 9.5, sperr: 3.4, vekt: 500, dempet: .75 });
            return [400, s];
        }
    };

    function skiltSVG(stil, v, navn, adresse) {
        const design = v.skilt[stil === 'norsk' ? 0 : 1];
        const del = TEGN[design.form](qrMatrise(adresse), v, navn, 'klipp' + (++teller));
        return '<svg viewBox="0 0 300 ' + del[0] + '" role="img" aria-label="' + trygg('Treskilt, ' + design.navn + ', med QR-kode og teksten ' + v.ord) + '">' + del[1] + '</svg>';
    }

    function tegnSkilt() {
        let v = VARIANTER[tilstand.variant], navn = tilstand.navn[tilstand.variant];
        if (navn === undefined) navn = v.navn;
        let adresse = 'https://takkforturen.no/#' + tilstand.variant;
        document.documentElement.dataset.stil = tilstand.stil;
        document.querySelectorAll('[data-skilt]').forEach(function (n) {
            let stil = n.dataset.skilt === 'valgt' ? tilstand.stil : n.dataset.skilt;
            n.innerHTML = skiltSVG(stil, v, navn, adresse);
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
            let forste = v.hilsener[0], hvem = forste[0].split(' · ');
            boks.innerHTML = '<div class="m-ark"><small id="m-dato">' + trygg(hvem[0]) + '</small><p id="m-vist">' + trygg(forste[1]) + '</p><b id="m-fra">Hilsen ' + trygg(hvem[1]) + '</b></div>' +
                '<form class="skriv" id="m-skriv"><label for="m-tekst" style="font-weight:600;font-size:12px">Prøv selv</label>' +
                '<input id="m-tekst" type="text" maxlength="90" placeholder="Skriv en hilsen"><button type="submit">' + (tilstand.variant === 'bat' ? 'Skriv i loggboka' : 'Skriv i hytteboka') + '</button></form>' +
                '<p class="m-note">Hilsenen går bare til eieren, som kan ta den med i årboka.</p>';
            el('m-skriv').addEventListener('submit', function (e) {
                e.preventDefault();
                let felt = el('m-tekst'), tekst = felt.value.trim(); if (!tekst) { felt.focus(); return; }
                el('m-dato').textContent = 'I dag';
                el('m-vist').textContent = tekst;
                el('m-fra').textContent = 'Hilsen deg';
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
            return '<div class="egenskap">' + ikon(e[2]) + '<h3>' + trygg(e[0]) + '</h3><p>' + trygg(e[1]) + '</p></div>';
        }).join('');
        el('steg').innerHTML = v.steg.map(function (s) {
            return '<li><h3>' + trygg(s[0]) + '</h3><p>' + trygg(s[1]) + '</p></li>';
        }).join('');
        el('priser').innerHTML = v.priser.map(function (p) {
            return '<div class="pris"><h3>' + trygg(p[0]) + '</h3><p class="pris__sum">' + trygg(p[1]) + '</p><p class="pris__enhet">' + trygg(p[2]) + '</p><ul>' +
                p[3].map(function (x) { return '<li>' + trygg(x) + '</li>'; }).join('') + '</ul></div>';
        }).join('');
        el('fordeler').innerHTML = v.fordeler.map(function (f) { return '<li>' + trygg(f) + '</li>'; }).join('');
        if (v.historie) {
            el('h-h2').textContent = v.historie.h2; el('h-tekst').textContent = v.historie.tekst;
            el('h-punkter').innerHTML = v.historie.punkter.map(function (p) { return '<div><dt>' + trygg(p[0]) + '</dt><dd>' + trygg(p[1]) + '</dd></div>'; }).join('');
            el('historie-hilsen').innerHTML = hilsenHTML(v.hilsener[0]).replace(/^<div class="hilsen">|<\/div>$/g, '');
            el('sitat').textContent = v.sitat;
            el('g-h2').textContent = v.gave.h2; el('g-tekst').textContent = v.gave.tekst;
            [['bok', v.bilder.bok], ['ute', v.bilder.ute], ['tur', '']].forEach(function (b) {
                const bilde = el('bilde-' + b[0]), kilde = 'bilder/' + tilstand.variant + '-' + b[0] + '.webp';
                if (bilde.getAttribute('src') !== kilde) bilde.setAttribute('src', kilde);
                bilde.alt = b[1];
            });
        }
        if (v.bok) {
            el('b-h2').textContent = v.bok.h2; el('b-ingress').textContent = v.bok.ingress;
            ['b-dato', 'b-tekst1', 'b-hvem1', 'b-dato2', 'b-tekst2', 'b-hvem2', 'b-tekst3', 'b-hvem3'].forEach(function (id, i) { el(id).textContent = v.bok.sider[i]; });
        }
        el('l-skiltnavn').textContent = v.navnLedetekst;
        ['norsk', 'moderne'].forEach((plass, i) => {
            el('st-' + plass + '-h').textContent = v.skilt[i].navn;
            el('st-' + plass + '-p').textContent = v.skilt[i].tekst;
            el('f-stil-' + plass + '-tekst').textContent = v.skilt[i].navn;
        });
        el('t-maal').textContent = v.maal;
        el('t-feste').textContent = v.feste;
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
    window.addEventListener('hashchange', function () { fraAdresse(); if (VARIANTER[location.hash.slice(1)]) window.scrollTo(0, 0); });

    el('skjema').addEventListener('submit', function (e) {
        e.preventDefault();
        let ut = el('kvittering'), epost = el('f-epost').value.trim();
        ut.classList.add('vis');
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(epost)) { ut.textContent = 'Skriv inn en gyldig e-postadresse.'; el('f-epost').focus(); return; }
        let data = { bruk: tilstand.variant, stil: tilstand.stil, skiltnavn: el('f-skiltnavn').value.trim(), navn: el('f-navn').value.trim(), epost: epost, gave: el('f-gave').checked, arbok: el('f-arbok').checked, nettside: el('f-nettside').value };
        if (!SKJEMA_ADRESSE) { ut.textContent = 'Testmodus: bestillingen er ikke sendt. Skjemaet virker, men er ikke koblet til noe mottak ennå.'; return; }
        ut.textContent = 'Sender ...';
        fetch(SKJEMA_ADRESSE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
            .then(function (r) {
                return r.json().catch(function () { return {}; }).then(function (svar) {
                    if (!r.ok) throw new Error(svar.feil || 'Bestillingen kom ikke frem. Prøv igjen om litt.');
                    ut.textContent = 'Takk! Du får en e-post når skiltet ditt kan bestilles.';
                    el('skjema').querySelector('button[type="submit"]').disabled = true;
                });
            })
            .catch(function (feil) { ut.textContent = feil.message === 'Failed to fetch' || feil.message === 'Load failed' ? 'Bestillingen kom ikke frem. Prøv igjen om litt.' : feil.message; });
    });

    settVariant(VARIANTER[location.hash.slice(1)] ? location.hash.slice(1) : 'hytte');

    // Rolig innfasing når innholdet kommer til syne.
    if ('IntersectionObserver' in window) {
        document.documentElement.classList.add('vis-klar');
        const vakt = new IntersectionObserver(function (treff) {
            treff.forEach(function (t) { if (t.isIntersecting || t.boundingClientRect.top < 0) { t.target.classList.add('synlig'); vakt.unobserve(t.target); } });
        }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
        document.querySelectorAll('[data-vis], .stemning').forEach(function (n) { vakt.observe(n); });
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(tegnSkilt);
})();
