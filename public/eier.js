(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const nokkel = location.hash.slice(1);
    const dato = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' });
    const TOMT = {
        alle: 'Ingen hilsener ennå. De dukker opp her når gjestene skanner skiltet.',
        venter: 'Ingen hilsener venter på godkjenning.',
        skjult: 'Ingen skjulte hilsener.'
    };

    const TYPER = {
        hytte: { tittel: 'Hytteboka', navn: 'Navn på hytta', eksempel: 'Fjellro', tekst: 'Gjestene skanner skiltet og skriver i hytteboka. Denne siden er bare din: her leser du hilsenene og bestemmer hvordan boka skal virke.' },
        bat: { tittel: 'Loggboka', navn: 'Navn på båten', eksempel: 'Havblikk', tekst: 'Mannskap og gjester skanner skiltet og skriver i loggboka. Denne siden er bare din: her leser du hilsenene og bestemmer hvordan boka skal virke.' },
        utleie: { tittel: 'Utleieskiltet', navn: 'Navn på stedet', eksempel: 'Bryggekanten 4', tekst: 'Gjestene skanner skiltet og finner det de trenger under oppholdet. Denne siden er bare din: etter dette steget legger du inn innsjekk, wifi og guider.' }
    };

    let skilt = null;
    let hilsener = [];
    let filter = 'alle';
    let iAr = 0;
    let sistHentet = Date.now();
    let grense = 0;

    function el(tag, klasse, tekst) {
        const e = document.createElement(tag);
        if (klasse) e.className = klasse;
        if (tekst != null) e.textContent = tekst;
        return e;
    }

    async function api(sti, metode, kropp) {
        const valg = { method: metode || 'GET', headers: { Authorization: 'Bearer ' + nokkel } };
        if (kropp) {
            valg.headers['Content-Type'] = 'application/json';
            valg.body = JSON.stringify(kropp);
        }
        let svar;
        try {
            svar = await fetch(sti, valg);
        } catch (e) {
            throw new Error('Fikk ikke kontakt. Sjekk dekningen og prøv igjen.');
        }
        const data = await svar.json().catch(() => ({}));
        if (!svar.ok) throw new Error(data.feil || 'Noe gikk galt. Prøv igjen.');
        return data;
    }

    // Bilder hentes med eiernøkkelen, slik at også skjulte og ventende bilder vises her.
    const bildevakt = new IntersectionObserver((treff) => {
        treff.filter((t) => t.isIntersecting).forEach(async (t) => {
            bildevakt.unobserve(t.target);
            try {
                const svar = await fetch(t.target.dataset.kilde, { headers: { Authorization: 'Bearer ' + nokkel } });
                if (!svar.ok) return;
                const img = el('img');
                img.alt = t.target.dataset.alt;
                img.src = URL.createObjectURL(await svar.blob());
                t.target.replaceWith(img);
            } catch (e) {
                t.target.remove();
            }
        });
    }, { rootMargin: '400px' });

    function knapp(tekst, klasse, handling) {
        const k = el('button', 'knapp lys liten' + (klasse ? ' ' + klasse : ''), tekst);
        k.type = 'button';
        k.addEventListener('click', async () => {
            k.disabled = true;
            $('liste-feil').hidden = true;
            try {
                await handling();
            } catch (e) {
                $('liste-feil').textContent = e.message;
                $('liste-feil').hidden = false;
                k.disabled = false;
            }
        });
        return k;
    }

    async function settStatus(h, status) {
        const data = await api('/api/eier/hilsen/' + h.id, 'PATCH', { status });
        hilsener = hilsener.map((x) => (x.id === h.id ? data.hilsen : x));
        tegnListe();
    }

    async function slett(h) {
        if (!confirm('Slette hilsenen fra ' + h.navn + ' for godt? Dette kan ikke angres.')) return tegnListe();
        await api('/api/eier/hilsen/' + h.id, 'DELETE');
        hilsener = hilsener.filter((x) => x.id !== h.id);
        iAr = Math.max(0, iAr - (new Date(h.opprettet).getUTCFullYear() === new Date().getUTCFullYear() ? 1 : 0));
        tegnListe();
    }

    function hilsenKort(h) {
        const kort = el('article', 'kort hilsen');
        if (h.bilde) {
            const plass = el('div', 'bildeplass');
            plass.dataset.kilde = h.bilde;
            plass.dataset.alt = 'Bilde fra ' + h.navn;
            kort.append(plass);
            bildevakt.observe(plass);
        }
        const inni = el('div', 'inni');
        if (h.status === 'venter') inni.append(el('span', 'lapp', 'Venter på godkjenning'));
        if (h.status === 'skjult') inni.append(el('span', 'lapp skjult', 'Skjult for gjester'));
        inni.append(el('p', 'tekst', h.tekst));
        const fra = el('p', 'fra');
        fra.append(el('b', null, h.navn), ' · ' + (h.tur ? h.tur + ' · ' : '') + dato.format(new Date(h.opprettet)));
        inni.append(fra);

        const handling = el('div', 'handling');
        if (h.status === 'venter') handling.append(knapp('Godkjenn', null, () => settStatus(h, 'synlig')));
        if (h.status === 'skjult') handling.append(knapp('Vis igjen', null, () => settStatus(h, 'synlig')));
        if (h.status !== 'skjult') handling.append(knapp('Skjul', null, () => settStatus(h, 'skjult')));
        handling.append(knapp('Slett', 'fare', () => slett(h)));
        inni.append(handling);
        kort.append(inni);
        return kort;
    }

    function tegnListe() {
        const venter = hilsener.filter((h) => h.status === 'venter').length;
        const skjult = hilsener.filter((h) => h.status === 'skjult').length;
        $('filter').querySelector('[data-filter="venter"]').textContent = 'Venter' + (venter ? ' (' + venter + ')' : '');
        $('filter').querySelector('[data-filter="skjult"]').textContent = 'Skjult' + (skjult ? ' (' + skjult + ')' : '');
        $('teller').textContent = iAr + ' av ' + grense + ' hilsener i år';
        $('teller').hidden = false;

        const utvalg = hilsener.filter((h) => filter === 'alle' || h.status === filter);
        bildevakt.disconnect();
        $('hilsener').replaceChildren(...utvalg.map(hilsenKort));
        $('tom').textContent = TOMT[filter];
        $('tom').hidden = utvalg.length > 0;
    }

    function punktRad(punkt) {
        const rad = el('div', 'punkt');
        const tittel = el('label', 'felt');
        const tittelFelt = el('input');
        tittelFelt.type = 'text';
        tittelFelt.maxLength = 60;
        tittelFelt.placeholder = 'Slik bruker du TV-en';
        tittelFelt.value = punkt.tittel || '';
        tittel.append(el('span', null, 'Overskrift'), tittelFelt);
        const tekst = el('label', 'felt');
        const tekstFelt = el('textarea');
        tekstFelt.maxLength = 1500;
        tekstFelt.value = punkt.tekst || '';
        tekst.append(el('span', null, 'Tekst'), tekstFelt);
        const fjern = el('button', 'knapp lys liten fare', 'Fjern punktet');
        fjern.type = 'button';
        fjern.addEventListener('click', () => rad.remove());
        rad.append(tittel, tekst, fjern);
        return rad;
    }

    function fyllInnstillinger() {
        const info = skilt.info;
        $('i-navn').value = skilt.navn;
        $('i-velkomst').value = info.velkomst || '';
        $('i-gjestebok').checked = skilt.gjestebok;
        $('i-godkjenning').checked = skilt.godkjenning;
        $('i-utleie').hidden = skilt.type !== 'utleie';
        if (skilt.type !== 'utleie') return;
        $('i-innsjekk').value = info.innsjekk || '';
        $('i-utsjekk').value = info.utsjekk || '';
        $('i-wifi-navn').value = info.wifiNavn || '';
        $('i-wifi-passord').value = info.wifiPassord || '';
        $('i-punkter').replaceChildren(...(info.punkter || []).map(punktRad));
    }

    function lesInnstillinger() {
        const info = { velkomst: $('i-velkomst').value };
        if (skilt.type === 'utleie') {
            info.innsjekk = $('i-innsjekk').value;
            info.utsjekk = $('i-utsjekk').value;
            info.wifiNavn = $('i-wifi-navn').value;
            info.wifiPassord = $('i-wifi-passord').value;
            info.punkter = [...$('i-punkter').children].map((rad) => ({
                tittel: rad.querySelector('input').value,
                tekst: rad.querySelector('textarea').value
            }));
        }
        return {
            navn: $('i-navn').value,
            gjestebok: $('i-gjestebok').checked,
            godkjenning: $('i-godkjenning').checked,
            info
        };
    }

    function tegnQr(adresse) {
        if (typeof qrcode !== 'function') return;
        const qr = qrcode(0, 'M');
        qr.addData(adresse);
        qr.make();
        const n = qr.getModuleCount();
        let sti = '';
        for (let y = 0; y < n; y++) {
            for (let x = 0; x < n; x++) {
                if (qr.isDark(y, x)) sti += 'M' + x + ' ' + y + 'h1v1h-1z';
            }
        }
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 ' + n + ' ' + n);
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', 'QR-kode til gjestesiden');
        svg.setAttribute('shape-rendering', 'crispEdges');
        const form = document.createElementNS(ns, 'path');
        form.setAttribute('d', sti);
        svg.append(form);
        $('qr').replaceChildren(svg);
    }

    function tegnSkilt() {
        document.documentElement.dataset.type = skilt.type;
        const navn = skilt.navn || TYPER[skilt.type].tittel;
        document.title = navn + ' · Eierside';
        $('navn').textContent = navn;
        const adresse = location.origin + '/s/' + skilt.kode;
        $('lenke').textContent = adresse;
        $('apne').href = adresse;
        $('kopier').hidden = !navigator.clipboard;
        tegnQr(adresse);
    }

    async function start() {
        if (!/^[A-Za-z0-9_-]{40,64}$/.test(nokkel)) {
            $('melding').textContent = 'Åpne eiersiden ved å skanne QR-koden på eierkortet.';
            return;
        }
        let data;
        try {
            data = await api('/api/eier');
        } catch (e) {
            $('melding').textContent = e.message;
            return;
        }
        skilt = data.skilt;
        hilsener = data.hilsener;
        iAr = data.iAr;
        grense = data.grense;
        if (hilsener.some((h) => h.status === 'venter')) {
            filter = 'venter';
            $('filter').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
        }
        tegnSkilt();
        tegnListe();
        fyllInnstillinger();
        $('melding').hidden = true;
        if (skilt.oppsatt) {
            $('innhold').hidden = false;
        } else {
            visOppsett();
        }
    }

    // Henter listen på nytt når eieren kommer tilbake til siden, så nye hilsener vises uten omlasting.
    async function oppdater() {
        if (!skilt || !skilt.oppsatt || document.hidden || Date.now() - sistHentet < 5000) return;
        sistHentet = Date.now();
        let data;
        try {
            data = await api('/api/eier');
        } catch {
            return;
        }
        const merke = (liste) => liste.map((h) => h.id + h.status).join();
        const endret = merke(data.hilsener) !== merke(hilsener) || data.iAr !== iAr;
        hilsener = data.hilsener;
        iAr = data.iAr;
        if (endret) tegnListe();
    }

    function visOppsett() {
        const type = TYPER[skilt.type];
        $('o-tekst').textContent = type.tekst;
        $('o-navn-tekst').textContent = type.navn;
        $('o-navn').placeholder = type.eksempel;
        $('o-navn').value = skilt.navn;
        $('o-velkomst').value = skilt.info.velkomst || '';
        $('o-godkjenning').checked = skilt.godkjenning;
        $('o-godkjenning-rad').hidden = !skilt.gjestebok;
        $('teller').hidden = true;
        $('oppsett').hidden = false;
    }

    function visFane(navn) {
        document.querySelectorAll('.faner button').forEach((b) => {
            b.setAttribute('aria-pressed', String(b.dataset.fane === navn));
            $('fane-' + b.dataset.fane).hidden = b.dataset.fane !== navn;
        });
    }

    $('oppsett').addEventListener('submit', async (hendelse) => {
        hendelse.preventDefault();
        $('o-ferdig').disabled = true;
        $('o-feil').hidden = true;
        try {
            skilt = (await api('/api/eier', 'PATCH', {
                navn: $('o-navn').value,
                godkjenning: $('o-godkjenning').checked,
                oppsatt: true,
                info: Object.assign({}, skilt.info, { velkomst: $('o-velkomst').value })
            })).skilt;
        } catch (e) {
            $('o-feil').textContent = e.message;
            $('o-feil').hidden = false;
            $('o-ferdig').disabled = false;
            return;
        }
        tegnSkilt();
        tegnListe();
        fyllInnstillinger();
        $('oppsett').hidden = true;
        $('innhold').hidden = false;
        visFane(skilt.type === 'utleie' ? 'innstillinger' : 'hilsener');
        window.scrollTo(0, 0);
    });

    document.querySelectorAll('.faner button').forEach((fane) => {
        fane.addEventListener('click', () => {
            visFane(fane.dataset.fane);
            if (fane.dataset.fane === 'hilsener') oppdater();
        });
    });
    document.addEventListener('visibilitychange', oppdater);
    window.addEventListener('focus', oppdater);
    setInterval(oppdater, 60000);

    $('filter').addEventListener('click', (hendelse) => {
        const valgt = hendelse.target.closest('button');
        if (!valgt) return;
        filter = valgt.dataset.filter;
        $('filter').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === valgt)));
        tegnListe();
    });

    $('nytt-punkt').addEventListener('click', () => {
        if ($('i-punkter').children.length >= 12) return;
        const rad = punktRad({});
        $('i-punkter').append(rad);
        rad.querySelector('input').focus();
    });

    $('innstillinger').addEventListener('submit', async (hendelse) => {
        hendelse.preventDefault();
        $('lagre').disabled = true;
        $('lagret').className = 'varsel';
        try {
            skilt = (await api('/api/eier', 'PATCH', lesInnstillinger())).skilt;
            tegnSkilt();
            fyllInnstillinger();
            $('lagret').textContent = 'Lagret.';
        } catch (e) {
            $('lagret').className = 'varsel feil';
            $('lagret').textContent = e.message;
        }
        $('lagret').hidden = false;
        $('lagre').disabled = false;
    });

    $('kopier').addEventListener('click', () => {
        navigator.clipboard.writeText($('lenke').textContent).then(() => { $('kopier').textContent = 'Kopiert'; });
    });

    start();
})();
