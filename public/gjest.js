(function () {
    'use strict';

    const TYPER = {
        hytte: { merke: 'Hyttebok', tittel: 'Hytteboka', skriv: 'Skriv i hytteboka', tur: 'Tur eller anledning', eksempel: 'Påsketur til toppen', tom: 'Ingen har skrevet i hytteboka ennå. Bli den første.' },
        bat: { merke: 'Loggbok', tittel: 'Loggboka', skriv: 'Skriv i loggboka', tur: 'Tur eller havn', eksempel: 'Kveldstur ut i skjærgården', tom: 'Ingen har skrevet i loggboka ennå. Bli den første.' },
        utleie: { merke: 'Velkommen', tittel: 'Hilsener fra gjester', skriv: 'Legg igjen en hilsen', tur: 'Anledning', eksempel: 'Langhelg i mai', tom: 'Ingen hilsener ennå. Bli den første.' }
    };
    const LANGSIDE = 1600;
    const MAKS_BYTES = 1400000;

    const $ = (id) => document.getElementById(id);
    const treff = /^\/s\/([a-z2-9]{8})\/?$/.exec(location.pathname);
    const kode = treff ? treff[1] : null;
    const dato = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' });

    let bilde = null;
    let eldste = null;
    let turnstileNokkel = null;
    let turnstileId = null;

    function el(tag, klasse, tekst) {
        const e = document.createElement(tag);
        if (klasse) e.className = klasse;
        if (tekst != null) e.textContent = tekst;
        return e;
    }

    function hilsenKort(h) {
        const kort = el('article', 'kort hilsen');
        if (h.bilde) {
            const img = el('img');
            img.src = h.bilde;
            img.alt = 'Bilde fra ' + h.navn;
            img.loading = 'lazy';
            kort.append(img);
        }
        const inni = el('div', 'inni');
        inni.append(el('p', 'tekst', h.tekst));
        const fra = el('p', 'fra');
        fra.append(el('b', null, h.navn), ' · ' + (h.tur ? h.tur + ' · ' : '') + dato.format(new Date(h.opprettet)));
        inni.append(fra);
        kort.append(inni);
        return kort;
    }

    function visHilsener(liste, forst) {
        const beholder = $('hilsener');
        liste.forEach((h) => {
            const kort = hilsenKort(h);
            if (forst) beholder.prepend(kort); else beholder.append(kort);
        });
        $('tom').hidden = beholder.children.length > 0;
    }

    function visPraktisk(info) {
        let noe = false;
        if (info.innsjekk || info.utsjekk) {
            $('innsjekk').textContent = info.innsjekk || '–';
            $('utsjekk').textContent = info.utsjekk || '–';
            $('tider').hidden = false;
            noe = true;
        }
        if (info.wifiNavn || info.wifiPassord) {
            $('wifi-navn').textContent = info.wifiNavn || '–';
            $('wifi-passord').textContent = info.wifiPassord || '–';
            $('kopier').hidden = !info.wifiPassord || !navigator.clipboard;
            $('kopier').addEventListener('click', () => {
                navigator.clipboard.writeText(info.wifiPassord).then(() => { $('kopier').textContent = 'Kopiert'; });
            });
            $('wifi').hidden = false;
            noe = true;
        }
        (info.punkter || []).forEach((p) => {
            const d = el('details', 'kort');
            d.append(el('summary', null, p.tittel), el('p', null, p.tekst));
            $('punkter').append(d);
            noe = true;
        });
        $('praktisk').hidden = !noe;
    }

    async function hent(forId) {
        const svar = await fetch('/api/skilt/' + kode + (forId ? '?for=' + forId : ''));
        const data = await svar.json().catch(() => ({}));
        if (!svar.ok) throw new Error(data.feil || 'Noe gikk galt. Prøv igjen.');
        return data;
    }

    function visFlere(data) {
        visHilsener(data.hilsener, false);
        if (data.hilsener.length) eldste = data.hilsener[data.hilsener.length - 1].id;
        $('flere').hidden = !data.flere;
    }

    async function start() {
        if (!kode) {
            $('melding').textContent = 'Fant ikke skiltet. Skann QR-koden på nytt.';
            return;
        }
        let data;
        try {
            data = await hent();
        } catch (e) {
            $('melding').textContent = e.message;
            return;
        }

        const skilt = data.skilt;
        const type = TYPER[skilt.type];
        document.documentElement.dataset.type = skilt.type;
        document.title = skilt.navn ? skilt.navn + ' · ' + type.merke : type.merke;
        $('merke').textContent = type.merke;
        $('merke').hidden = !skilt.navn;
        $('navn').textContent = skilt.navn || type.merke;
        if (skilt.info.velkomst) {
            $('velkomst').textContent = skilt.info.velkomst;
            $('velkomst').hidden = false;
        }
        $('melding').hidden = true;

        if (skilt.type === 'utleie') visPraktisk(skilt.info);

        if (skilt.gjestebok) {
            turnstileNokkel = data.turnstile;
            $('bok-tittel').textContent = type.tittel;
            $('skriv').textContent = type.skriv;
            $('f-tur-tekst').textContent = type.tur;
            $('f-tur').placeholder = type.eksempel;
            $('tom').textContent = type.tom;
            $('bok').hidden = false;
            visFlere(data);
            $('tom').hidden = data.hilsener.length > 0;
        } else if ($('praktisk').hidden) {
            $('melding').textContent = 'Her kommer det mer informasjon snart.';
            $('melding').hidden = false;
        }
    }

    function tegn(img, kvalitet) {
        const skala = Math.min(1, LANGSIDE / Math.max(img.naturalWidth, img.naturalHeight));
        const lerret = document.createElement('canvas');
        lerret.width = Math.max(1, Math.round(img.naturalWidth * skala));
        lerret.height = Math.max(1, Math.round(img.naturalHeight * skala));
        lerret.getContext('2d').drawImage(img, 0, 0, lerret.width, lerret.height);
        return new Promise((ferdig) => lerret.toBlob(ferdig, 'image/jpeg', kvalitet));
    }

    // Krymper bildet på telefonen. Det gir raskere opplasting, og fjerner sted og kamerainfo fra filen.
    function krymp(fil) {
        return new Promise((ferdig, avvis) => {
            const adresse = URL.createObjectURL(fil);
            const img = new Image();
            img.onload = async () => {
                let blob = await tegn(img, 0.82);
                if (blob && blob.size > MAKS_BYTES) blob = await tegn(img, 0.6);
                URL.revokeObjectURL(adresse);
                if (blob && blob.size <= MAKS_BYTES) ferdig(blob); else avvis(new Error('Bildet ble for stort. Prøv et annet.'));
            };
            img.onerror = () => {
                URL.revokeObjectURL(adresse);
                avvis(new Error('Kunne ikke lese bildet. Prøv et annet.'));
            };
            img.src = adresse;
        });
    }

    function nullstillBilde() {
        if ($('forhand-bilde').src) URL.revokeObjectURL($('forhand-bilde').src);
        bilde = null;
        $('f-bilde').value = '';
        $('forhand-bilde').removeAttribute('src');
        $('forhand').hidden = true;
        $('velg-bilde').hidden = false;
    }

    function visFeil(tekst) {
        $('skjema-feil').textContent = tekst;
        $('skjema-feil').hidden = !tekst;
    }

    function lastTurnstile() {
        if (!turnstileNokkel || turnstileId !== null) return;
        turnstileId = '';
        const skript = document.createElement('script');
        skript.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        skript.onload = () => { turnstileId = window.turnstile.render('#kontroll', { sitekey: turnstileNokkel }); };
        document.head.append(skript);
    }

    $('skriv').addEventListener('click', () => {
        $('skriv').hidden = true;
        $('takk').hidden = true;
        $('skjema').hidden = false;
        lastTurnstile();
        $('f-navn').focus();
    });

    $('avbryt').addEventListener('click', () => {
        $('skjema').hidden = true;
        $('skriv').hidden = false;
        visFeil('');
    });

    $('f-bilde').addEventListener('change', async () => {
        const fil = $('f-bilde').files[0];
        if (!fil) return;
        visFeil('');
        try {
            bilde = await krymp(fil);
        } catch (e) {
            nullstillBilde();
            visFeil(e.message);
            return;
        }
        $('forhand-bilde').src = URL.createObjectURL(bilde);
        $('forhand').hidden = false;
        $('velg-bilde').hidden = true;
    });

    $('fjern-bilde').addEventListener('click', nullstillBilde);

    $('skjema').addEventListener('submit', async (hendelse) => {
        hendelse.preventDefault();
        visFeil('');
        if (!$('f-navn').value.trim()) { visFeil('Skriv navnet ditt.'); $('f-navn').focus(); return; }
        if (!$('f-tekst').value.trim()) { visFeil('Skriv en hilsen.'); $('f-tekst').focus(); return; }

        const kropp = new FormData($('skjema'));
        if (turnstileNokkel && !kropp.get('cf-turnstile-response')) {
            visFeil('Sikkerhetskontrollen er ikke ferdig. Vent et par sekunder og prøv igjen.');
            return;
        }
        if (bilde) kropp.set('bilde', bilde, 'bilde.jpg');

        $('send').disabled = true;
        $('send').textContent = 'Sender ...';
        try {
            const svar = await fetch('/api/skilt/' + kode + '/hilsen', { method: 'POST', body: kropp });
            const data = await svar.json().catch(() => ({}));
            if (!svar.ok) throw new Error(data.feil || 'Noe gikk galt. Prøv igjen.');

            if (data.hilsen) visHilsener([data.hilsen], true);
            $('takk').textContent = data.hilsen
                ? 'Takk for hilsenen!'
                : 'Takk for hilsenen! Den vises her når eieren har godkjent den.';
            $('takk').hidden = false;
            $('skjema').reset();
            nullstillBilde();
            $('skjema').hidden = true;
            $('skriv').hidden = false;
            $('takk').scrollIntoView({ behavior: 'smooth', block: 'center' });
        } catch (e) {
            visFeil(e.message === 'Failed to fetch' || e.message === 'Load failed' ? 'Fikk ikke kontakt. Sjekk dekningen og prøv igjen.' : e.message);
        } finally {
            $('send').disabled = false;
            $('send').textContent = 'Send hilsen';
            if (turnstileId) window.turnstile.reset(turnstileId);
        }
    });

    $('flere').addEventListener('click', async () => {
        $('flere').disabled = true;
        try {
            visFlere(await hent(eldste));
        } catch (e) {
            $('flere').hidden = true;
        }
        $('flere').disabled = false;
    });

    start();
})();
