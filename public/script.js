(function () {
    // Forhåndsbestillingen lagres i databasen, og eieren av siden får en e-post. Tom verdi gir testmodus.
    const SKJEMA_ADRESSE = '/api/forhandsbestilling';

    // side: adressen, og teksten til søk og deling som npm run sider skriver inn i hver side.
    const VARIANTER = {
        hytte: {
            side: {
                sti: '/', tittel: 'Digital hyttebok og loggbok med QR-skilt | Takk for turen',
                beskrivelse: 'Et 3D-printet skilt med QR-kode til hytta eller båten. Gjestene skanner koden og skriver i den digitale hytteboka, med bilde fra turen. Ingen app.',
                delTittel: 'Takk for turen: digital hyttebok på et 3D-printet skilt',
                delTekst: 'Hytteboka som gjestene faktisk skriver i. Et 3D-printet skilt i fargene du velger, med digital hyttebok eller loggbok bak koden.',
                delBilde: 'deling.jpg', delBildeAlt: 'Tømmerhytte i snøen i blåtimen, med lys i vinduene',
                produkt: 'Takk for turen-skilt med digital hyttebok',
                produktTekst: 'Et 3D-printet skilt i to farger, 15 x 15 cm, med QR-kode til en digital hyttebok eller loggbok. Gjestene skanner koden og skriver en hilsen med bilde, uten app og uten innlogging.'
            },
            type: 'Hyttebok', maal: '15 × 15 cm', feste: 'Oppheng',
            skilt: [{ form: 'norsk', navn: 'Norsk stil', tekst: 'Kremhvit plate med karveskurd i kanten og seksbladrose i hjørnene, i låverødt.' }, { form: 'moderne', navn: 'Moderne', tekst: 'Hvit plate med avrundede hjørner, en tynn linje og kode i kullsvart.' }],
            film: 'Film som viser hvordan hytteboka virker',
            ord: 'HYTTEBOK', navn: 'Fjellro', navnLedetekst: 'Navn på skiltet (hyttenavnet)',
            merke: 'Digital hyttebok på et 3D-printet skilt',
            h1: 'Hytteboka som gjestene faktisk skriver i',
            ingress: 'Heng skiltet ved døra. Gjestene skanner koden, skriver noen ord og legger ved et bilde fra turen. Ingen app og ingen innlogging. Du sitter igjen med hele hytteåret, samlet på ett sted.',
            fordeler: ['3D-printet i to farger', 'Virker på alle mobiler', 'Sendes før påske 2027'],
            historie: {
                h2: 'Den gamle hytteboka ligger i skuffen',
                tekst: 'Alle mener å skrive i den. Så skal bilen pakkes, ungene skal ha på votter, og boka blir liggende til neste gang. Mobilen har alle i lomma. Skiltet henger der gjestene går forbi, og en hilsen tar under et minutt.',
                punkter: [['Under et minutt', 'Skann, skriv og send. Ferdig før bilen er varm.'], ['Bilder rett fra turen', 'Toppturen, fangsten og påskesola havner sammen med hilsenen.'], ['Les hjemmefra', 'Du ser hvem som har vært der, også når du selv er i byen.']]
            },
            sitat: 'Det siste gjestene sier før de drar, er «takk for turen». Nå blir det stående.',
            gave: { h2: 'Gaven til den som har alt, og en hytte', tekst: 'Har du fått låne en hytte i påsken, eller skal du på hyttebesøk? Skiltet er gaven til vertskapet som faktisk blir brukt. Du velger stil, og mottakeren setter opp resten selv ved å skanne koden. Skiltet kan ha navnet på hytta, eller stå uten navn hvis du ikke vet det.' },
            bilder: { bok: 'En gammel hyttebok med blanke sider på et bord med kaffe og vafler', ute: 'En tømmerhytte i snøen i blåtimen, med lys i vinduene og ski ved døra' },
            egH2: 'Årets gjester og turer, samlet på ett sted',
            egenskaper: [
                ['Årets gjester', 'Hver hilsen får dato, navn og bilde. Bare du leser dem, så gjestene kan skrive rett fra hjertet.', 'hjerte'],
                ['Turene', 'Gjestene legger inn turen de gikk: toppen, føret og fiskevannet. Du ser hvor de har vært, og får tipsene med til neste tur.', 'fjell'],
                ['Årboka', 'Hilsenene og bildene blir satt sammen til en innbundet bok når året er omme. Den får plass i hylla ved siden av de gamle hyttebøkene.', 'bok']
            ],
            steg: [
                ['Skiltet kommer i posten', 'Printet i fargene du har valgt og klart til bruk. Heng det ved døra, eller sett det på hylla i en fot.'],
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
                ['Skiltet', '549 kr', 'engangskjøp', ['3D-printet i to farger, 15 × 15 cm', 'Valgfri stil, farger og navn', 'Hyttebok i to år', 'Rom for 300 hilsener i året', 'Fot til hylla: 79 kr ekstra']],
                ['Årboka', '749 kr', 'per bok, bare hvis du vil', ['Innbundet, inntil 40 sider', 'Rundt 80 hilsener med bilde', '99 kr per 10 ekstra sider', 'Du retter og godkjenner før trykk']],
                ['Etter to år', '149 kr', 'per år', ['Hytteboka fortsetter som før', 'Alt som er skrevet blir liggende', 'Last ned alt hvis du sier opp']]
            ]
        },
        bat: {
            side: {
                sti: '/bat', tittel: 'Digital loggbok til båten med QR-skilt | Takk for turen',
                beskrivelse: 'Et 3D-printet skilt med QR-kode til båten. Mannskapet skanner koden og fører den digitale loggboka med tur, havn og bilde. Ingen app.',
                delTittel: 'Takk for turen: digital loggbok på et 3D-printet skilt',
                delTekst: 'Loggboka som mannskapet fyller ut selv. Et 3D-printet skilt i fargene du velger, med digital loggbok bak koden.',
                delBilde: 'deling-bat.jpg', delBildeAlt: 'Trebåt fortøyd ved en brygge på Sørlandet i kveldssol',
                produkt: 'Takk for turen-skilt med digital loggbok',
                produktTekst: 'Et 3D-printet skilt i to farger, 15 cm rundt eller 15 x 15 cm, med QR-kode til en digital loggbok for båten. Mannskapet skanner koden og legger inn turen, havnen og et bilde, uten app og uten innlogging.'
            },
            type: 'Loggbok', maal: '15 cm rundt eller 15 × 15 cm', feste: 'Tau eller skruer',
            skilt: [{ form: 'kuoye', navn: 'Kuøye', tekst: 'Rundt, kremhvitt skilt med tauverk i kanten, anker og kompassrose i marineblått.' }, { form: 'dekk', navn: 'Dekk', tekst: 'Marineblå plate med bølgelinjer og koden i et lyst felt, skrudd fast i fire hjørner.' }],
            film: 'Film som viser hvordan loggboka virker',
            ord: 'LOGGBOK', navn: 'Havblikk', navnLedetekst: 'Navn på skiltet (båtnavnet)',
            merke: 'Digital loggbok på et 3D-printet skilt',
            h1: 'Loggboka som mannskapet fyller ut selv',
            ingress: 'Fest skiltet i kahytten. Alle om bord skanner koden og legger inn dagens tur, havnen og et bilde. Ingen app og ingen innlogging. Etter sesongen har du hele sommeren samlet på ett sted.',
            fordeler: ['3D-printet i to farger', 'Virker på alle mobiler', 'Sendes før påske 2027'],
            historie: {
                h2: 'Loggboka blir sjelden skrevet etter fortøyning',
                tekst: 'Når båten ligger trygt og grillen er tent, er det ingen som leter fram penn og loggbok. Mobilen ligger allerede i hånda. Skiltet sitter i kahytten, og dagens tur er loggført før kaffen er klar.',
                punkter: [['Under et minutt', 'Fra og til, vær og havn. Ferdig før kaffen er klar.'], ['Bilder rett fra dekk', 'Solnedgangen, fangsten og badingen havner sammen med turen.'], ['Bla i sommeren i vinter', 'Alt ligger samlet når båten står under presenning.']]
            },
            sitat: 'Etter en god dag på sjøen sier alle «takk for turen». Nå blir det stående.',
            gave: { h2: 'Gaven til den som har alt, og en båt', tekst: 'Er du invitert med på tur i sommer? Skiltet er gaven til skipperen som faktisk blir brukt. Du velger stil, og mottakeren setter opp resten selv ved å skanne koden. Skiltet kan ha båtnavnet, eller stå uten navn hvis du ikke vet det.' },
            bilder: { bok: 'En gammel loggbok med blanke sider på kartbordet i en trebåt', ute: 'En trebåt fortøyd ved en brygge på Sørlandet i kveldssol' },
            egH2: 'Årets mannskap og turer, samlet på ett sted',
            egenskaper: [
                ['Årets mannskap og gjester', 'Alle som er med om bord kan skrive en hilsen med navn, dato og bilde. Ingen trenger app eller innlogging.', 'hjerte'],
                ['Turene og havnene', 'Fra og til, distanse, vær og hvor dere lå for natten. Neste sommer ser du hvilken uthavn som var best.', 'anker'],
                ['Årboka', 'Sesongens turer og hilsener blir satt sammen til en innbundet bok etter opptak. Fin å bla i når båten ligger under presenning.', 'bok']
            ],
            steg: [
                ['Skiltet kommer i posten', 'Printet i fargene du har valgt og klart til bruk. Fest det i kahytten, eller sett det i en fot ved kartbordet.'],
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
                ['Skiltet', '549 kr', 'engangskjøp', ['3D-printet i to farger', 'Valgfri stil, farger og båtnavn', 'Loggbok i to år', 'Rom for 300 innlegg i året', 'Fot til hylla: 79 kr ekstra']],
                ['Årboka', '749 kr', 'per bok, bare hvis du vil', ['Innbundet, inntil 40 sider', 'Rundt 80 turer og hilsener med bilde', '99 kr per 10 ekstra sider', 'Du retter og godkjenner før trykk']],
                ['Etter to år', '149 kr', 'per år', ['Loggboka fortsetter som før', 'Alt som er skrevet blir liggende', 'Last ned alt hvis du sier opp']]
            ]
        },
        utleie: {
            side: {
                sti: '/utleie', tittel: 'Digital gjestemappe til utleieboligen | Takk for turen',
                beskrivelse: 'Et 3D-printet skilt med QR-kode til utleieboligen. Gjestene skanner koden og finner wifi, husregler, utsjekk og guider på norsk, engelsk eller tysk. Ingen app.',
                delTittel: 'Takk for turen: digital gjestemappe på et 3D-printet skilt',
                delTekst: 'Svar på det gjestene spør om, før de spør. Wifi, husregler og guider på norsk, engelsk og tysk, bak koden på et 3D-printet skilt.',
                delBilde: 'deling-utleie.jpg', delBildeAlt: 'Lys stue i en utleiebolig ved sjøen, med sofa, kaffe og utsikt mot fjorden',
                produkt: 'Takk for turen-skilt med digital gjestemappe',
                produktTekst: 'Et 3D-printet skilt i to farger med QR-kode til en digital gjestemappe for utleieboligen. Gjestene finner wifi, husregler, utsjekk og guider på norsk, engelsk eller tysk, uten app og uten innlogging.'
            },
            type: 'Gjestemappe', maal: '15 × 17 cm eller 15 × 20 cm', feste: 'Fot eller oppheng',
            skilt: [{ form: 'hus', navn: 'Hus', tekst: 'Formet som et lite, kremhvitt hus, med hjerte i gavlen og kode i skogsgrønt.' }, { form: 'staende', navn: 'Stående', tekst: 'Hvitt bordskilt med fot. Ikonene viser hva gjestene finner.' }],
            film: 'Film som viser hvordan gjestemappa virker',
            ord: 'VELKOMMEN', navn: 'Bryggekanten 4', navnLedetekst: 'Navn på skiltet (stedet eller adressen)',
            merke: 'Digital gjestemappe på et 3D-printet skilt',
            h1: 'Svar på det gjestene spør om, før de spør',
            ingress: 'Sett skiltet i gangen. Gjestene skanner koden og finner wifi, husregler, utsjekk og hvordan TV-en virker, på norsk, engelsk eller tysk. Du slipper meldingene sent på kvelden.',
            fordeler: ['3D-printet i to farger', 'Virker på alle mobiler', 'Norsk, engelsk og tysk'],
            egH2: 'Praktisk info, regler og guider på ett sted',
            egenskaper: [
                ['Praktisk info', 'Wifi, parkering, nøkler og søppel. Alt det gjestene ellers sender melding om klokka ti på kvelden.', 'info'],
                ['Husregler og utsjekk', 'Ro etter 23, røyking og dyr, og det gjestene skal gjøre før de drar.', 'liste'],
                ['Guider til det som er vrient', 'TV-en, varmepumpa, oppvaskmaskinen og badstua. Korte steg med bilde av riktig knapp.', 'verktoy'],
                ['Norsk, engelsk og tysk', 'Du skriver på norsk. Teksten oversettes automatisk, og gjesten velger språk selv.', 'sprak']
            ],
            steg: [
                ['Skiltet kommer i posten', 'Printet med navnet på stedet. Sett det i gangen eller på kjøkkenbenken.'],
                ['Du legger inn det gjestene trenger', 'Wifi, husregler, utsjekk og guider med bilder. Kryss av for det som passer hos deg.'],
                ['Gjestene finner svaret selv', 'De skanner og leser på norsk, engelsk eller tysk. Du endrer teksten fra mobilen når noe forandrer seg.']
            ],
            punkter: [
                ['Wifi', '<b>Nett:</b> Bryggekanten<br><b>Passord:</b> sommerbris27'],
                ['TV-en i stua', '<ol><li>Slå på med den svarte fjernkontrollen.</li><li>Trykk Home og velg NRK TV eller Netflix.</li><li>Lyden styres med den lille grå.</li></ol>'],
                ['Husregler', 'Ro etter kl. 23. Ingen røyking inne. Hund er velkommen, men ikke i sengene.'],
                ['Utsjekk', 'Senest kl. 11. Sett på oppvaskmaskinen, ta ut søpla og legg nøkkelen i boksen.']
            ],
            prisH2: 'Skiltet kjøper du en gang',
            priser: [
                ['Skiltet', '549 kr', 'engangskjøp', ['3D-printet i to farger', 'Valgfri stil, farger og navn', 'Gjestemappe i ett år', 'Ubegrenset antall gjester']],
                ['Videre', '349 kr', 'per bolig per år', ['Alle punkter og guider', 'Norsk, engelsk og tysk', 'Endre innholdet når du vil']],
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
    const FARGER = Skilt.FARGER, PLAST = Skilt.PLAST;

    function el(id) { return document.getElementById(id); }
    function trygg(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    function tegnSkilt() {
        let v = VARIANTER[tilstand.variant], navn = tilstand.navn[tilstand.variant];
        if (navn === undefined) navn = v.navn;
        const fro = 7 + Object.keys(VARIANTER).indexOf(tilstand.variant) * 4;
        const form = v.skilt[tilstand.stil === 'norsk' ? 0 : 1].form;
        const medFot = !!tilstand.fot && tilstand.variant !== 'utleie';
        document.documentElement.dataset.stil = tilstand.stil;
        document.documentElement.dataset.fot = medFot ? 'ja' : 'nei';
        document.querySelectorAll('[data-skilt]').forEach(function (n) {
            const valgt = n.dataset.skilt === 'valgt', stil = valgt ? tilstand.stil : n.dataset.skilt;
            // Koden her er bare et mønster som ligner en QR-kode. Den kan ikke skannes.
            n.innerHTML = Skilt.svg(v.skilt[stil === 'norsk' ? 0 : 1], v.ord, navn, Skilt.monster(fro),
                valgt ? { lys: tilstand.lys, mork: tilstand.mork, fot: medFot && !!n.closest('.bestill') } : {});
        });
        el('m-sted').textContent = navn || v.navn;
        // Fargevalget viser fargene skiltet har nå, også før kunden har valgt selv.
        el('f-lys-' + (tilstand.lys || PLAST[form][0])).checked = true;
        el('f-mork-' + (tilstand.mork || PLAST[form][1])).checked = true;
        el('l-lys').textContent = form === 'dekk' ? 'Farge på felt og tekst' : 'Farge på platen';
        el('l-mork').textContent = form === 'dekk' ? 'Farge på platen' : 'Farge på kode og tekst';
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
            boks.innerHTML = '<div class="tider"><div><small>Innsjekk</small><b>fra 15:00</b></div><div><small>Utsjekk</small><b>før 11:00</b></div></div><div class="sprak"><span>NO</span><span>EN</span><span>DE</span></div>' +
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
        const film = el('film'), filmKilde = 'film/' + tilstand.variant + '.mp4';
        if (v.film && film.getAttribute('src') !== filmKilde) {
            film.pause();
            film.setAttribute('poster', 'bilder/' + tilstand.variant + '-film.jpg');
            film.setAttribute('aria-label', v.film);
            film.setAttribute('src', filmKilde);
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
        document.title = VARIANTER[k].side.tittel;
        // Samme regel står i verktoy/sider.mjs.
        if (!tilstand.stilValgt) tilstand.stil = k === 'utleie' ? 'moderne' : 'norsk';
        document.querySelectorAll('.faner a').forEach(function (a) {
            if (a.dataset.variant === k) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
        });
        el('f-bruk-' + k).checked = true;
        el('f-stil-' + tilstand.stil).checked = true;
        tegnTekst(); tegnMobil(); tegnSkilt();
    }

    // Hver variant har sin egen adresse (/, /bat, /utleie). Gamle lenker med #bat og #utleie flyttes dit.
    function variantFraSti() {
        const sti = location.pathname.replace(/\/+$/, '') || '/';
        return Object.keys(VARIANTER).find(function (k) { return VARIANTER[k].side.sti === sti; }) || 'hytte';
    }

    function flyttGammelLenke() {
        const h = location.hash.slice(1);
        if (!VARIANTER[h]) return false;
        history.replaceState(null, '', VARIANTER[h].side.sti);
        return true;
    }

    function fraAdresse() {
        if (flyttGammelLenke()) window.scrollTo(0, 0);
        const k = variantFraSti();
        if (k !== tilstand.variant) settVariant(k);
    }

    // Lenkene bytter variant på stedet, så det kunden har valgt i skjemaet blir stående.
    document.querySelectorAll('a[data-variant]').forEach(function (a) {
        a.addEventListener('click', function (e) {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const k = a.dataset.variant;
            e.preventDefault();
            if (location.pathname !== VARIANTER[k].side.sti || location.hash) history.pushState(null, '', VARIANTER[k].side.sti);
            settVariant(k);
            if (!a.closest('.faner')) window.scrollTo(0, 0);
        });
    });
    document.querySelectorAll('input[name="bruk"]').forEach(function (r) {
        r.addEventListener('change', function () { settVariant(r.value); history.replaceState(null, '', VARIANTER[r.value].side.sti + location.hash); });
    });
    document.querySelectorAll('input[name="stil"]').forEach(function (r) {
        r.addEventListener('change', function () { tilstand.stil = r.value; tilstand.stilValgt = true; tegnSkilt(); });
    });
    ['lys', 'mork'].forEach(function (gruppe) {
        el('f-' + gruppe).innerHTML = Object.keys(FARGER[gruppe]).map(function (k) {
            return '<label><input type="radio" name="' + gruppe + '" id="f-' + gruppe + '-' + k + '" value="' + k + '"><span><i style="background:' + FARGER[gruppe][k][1] + '"></i>' + trygg(FARGER[gruppe][k][0]) + '</span></label>';
        }).join('');
        el('f-' + gruppe).addEventListener('change', function (e) { tilstand[gruppe] = e.target.value; tegnSkilt(); });
    });
    el('f-fot').addEventListener('change', function (e) { tilstand.fot = e.target.checked; tegnSkilt(); });
    el('f-skiltnavn').addEventListener('input', function (e) { tilstand.navn[tilstand.variant] = e.target.value.trim(); tegnSkilt(); });
    window.addEventListener('popstate', fraAdresse);
    window.addEventListener('hashchange', fraAdresse);

    el('skjema').addEventListener('submit', function (e) {
        e.preventDefault();
        let ut = el('kvittering'), epost = el('f-epost').value.trim();
        ut.classList.add('vis');
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(epost)) { ut.textContent = 'Skriv inn en gyldig e-postadresse.'; el('f-epost').focus(); return; }
        let data = { bruk: tilstand.variant, stil: tilstand.stil, skiltnavn: el('f-skiltnavn').value.trim(), navn: el('f-navn').value.trim(), epost: epost, gave: el('f-gave').checked, arbok: el('f-arbok').checked,
            lys: document.querySelector('input[name="lys"]:checked').value, mork: document.querySelector('input[name="mork"]:checked').value,
            fot: tilstand.variant !== 'utleie' && el('f-fot').checked, nettside: el('f-nettside').value };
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

    flyttGammelLenke();
    settVariant(variantFraSti());

    // Rolig innfasing når innholdet kommer til syne.
    if ('IntersectionObserver' in window) {
        document.documentElement.classList.add('vis-klar');
        const vakt = new IntersectionObserver(function (treff) {
            treff.forEach(function (t) { if (t.isIntersecting || t.boundingClientRect.top < 0) { t.target.classList.add('synlig'); vakt.unobserve(t.target); } });
        }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
        document.querySelectorAll('[data-vis], .stemning').forEach(function (n) { vakt.observe(n); });
    }
    // Filmen spiller uten lyd mens den er på skjermen, men ikke for dem som har bedt om mindre bevegelse eller sparer data.
    if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !(navigator.connection && navigator.connection.saveData)) {
        new IntersectionObserver(function (treff) {
            treff.forEach(function (t) { if (t.isIntersecting) el('film').play().catch(function () {}); else el('film').pause(); });
        }, { threshold: 0.6 }).observe(el('film'));
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(tegnSkilt);
})();
