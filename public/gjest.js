(function () {
    'use strict';

    const TYPER = {
        hytte: { merke: 'Hyttebok', tittel: 'Skriv i hytteboka', tur: 'Tur eller anledning', eksempel: 'Påsketur til toppen', hint: 'Hva gjorde dere, og hvordan var turen?', leser: 'Hilsenen og bildet går bare til hytteeieren, som kan ta dem med i årboka på papir.', takk: 'Den ligger nå i hytteboka hos hytteeieren.' },
        bat: { merke: 'Loggbok', tittel: 'Skriv i loggboka', tur: 'Tur eller havn', eksempel: 'Kveldstur ut i skjærgården', hint: 'Hvor gikk turen, og hvordan var været?', leser: 'Hilsenen og bildet går bare til båteieren, som kan ta dem med i årboka på papir.', takk: 'Den ligger nå i loggboka hos båteieren.' },
        utleie: { merke: 'Velkommen', tittel: 'Legg igjen en hilsen', tur: 'Anledning', eksempel: 'Langhelg i mai', hint: 'Hvordan var oppholdet?', leser: 'Bare verten leser det du skriver.', takk: 'Den er sendt til verten. Ingen andre leser den.' }
    };
    const LANGSIDE = 1600;
    const MAKS_BYTES = 1400000;

    const $ = (id) => document.getElementById(id);
    const treff = /^\/s\/([a-z2-9]{8})\/?$/.exec(location.pathname);
    const kode = treff ? treff[1] : null;
    const dato = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' });

    let bilde = null;
    let turnstileNokkel = null;
    let turnstileId = null;

    function el(tag, klasse, tekst) {
        const e = document.createElement(tag);
        if (klasse) e.className = klasse;
        if (tekst != null) e.textContent = tekst;
        return e;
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

    async function start() {
        if (!kode) {
            $('melding').textContent = 'Fant ikke skiltet. Skann QR-koden på nytt.';
            return;
        }
        let data;
        try {
            const svar = await fetch('/api/skilt/' + kode);
            data = await svar.json().catch(() => ({}));
            if (!svar.ok) throw new Error(data.feil || 'Noe gikk galt. Prøv igjen.');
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
            $('send').textContent = type.tittel;
            $('f-tur-tekst').textContent = type.tur;
            $('f-tur').placeholder = type.eksempel;
            $('f-tekst').placeholder = type.hint;
            $('bare-eier').textContent = type.leser;
            $('takk-tekst').textContent = type.takk;
            $('dato').textContent = dato.format(new Date());
            settDatogrenser();
            $('bok').hidden = false;
            lastTurnstile();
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

    // Arket vokser med teksten, slik at linjene følger skriften.
    $('f-tekst').addEventListener('input', () => {
        $('f-tekst').style.height = 'auto';
        $('f-tekst').style.height = $('f-tekst').scrollHeight + 'px';
    });

    $('en-til').addEventListener('click', () => {
        $('takk').hidden = true;
        $('skjema').hidden = false;
        $('f-tekst').focus();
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

    // Datoene er valgfrie: uten dato blir hilsenen datert dagen den skrives. Inntil ett år tilbake.
    const isoDato = (tid) => tid.getFullYear() + '-' + String(tid.getMonth() + 1).padStart(2, '0') + '-' + String(tid.getDate()).padStart(2, '0');
    const dag = (iso) => new Date(iso + 'T12:00:00');

    function settDatogrenser() {
        const idag = new Date();
        const ettAr = new Date(idag);
        ettAr.setFullYear(idag.getFullYear() - 1);
        for (const felt of [$('f-fra'), $('f-til')]) {
            felt.max = isoDato(idag);
            felt.min = isoDato(ettAr);
        }
    }

    function visDatoer() {
        let fra = $('f-fra').value;
        let til = $('f-til').value;
        if (!fra && til) [fra, til] = [til, ''];
        $('f-til').min = $('f-fra').value || $('f-fra').min;
        if (!fra) $('dato').textContent = dato.format(new Date());
        else if (!til || til <= fra) $('dato').textContent = dato.format(dag(fra));
        else $('dato').textContent = dato.formatRange(dag(fra), dag(til));
    }

    $('f-fra').addEventListener('change', () => {
        if ($('f-til').value && $('f-til').value < $('f-fra').value) $('f-til').value = '';
        visDatoer();
    });
    $('f-til').addEventListener('change', visDatoer);

    $('skjema').addEventListener('submit', async (hendelse) => {
        hendelse.preventDefault();
        visFeil('');
        if (!$('f-tekst').value.trim()) { visFeil('Skriv en hilsen.'); $('f-tekst').focus(); return; }
        if (!$('f-navn').value.trim()) { visFeil('Skriv navnet ditt nederst.'); $('f-navn').focus(); return; }

        const kropp = new FormData($('skjema'));
        if (turnstileNokkel && !kropp.get('cf-turnstile-response')) {
            visFeil('Sikkerhetskontrollen er ikke ferdig. Vent et par sekunder og prøv igjen.');
            return;
        }
        if (bilde) kropp.set('bilde', bilde, 'bilde.jpg');

        $('send').disabled = true;
        const knappetekst = $('send').textContent;
        $('send').textContent = 'Sender ...';
        try {
            const svar = await fetch('/api/skilt/' + kode + '/hilsen', { method: 'POST', body: kropp });
            const data = await svar.json().catch(() => ({}));
            if (!svar.ok) throw new Error(data.feil || 'Noe gikk galt. Prøv igjen.');

            $('skjema').reset();
            visDatoer();
            $('f-tekst').style.height = '';
            nullstillBilde();
            $('skjema').hidden = true;
            $('takk').hidden = false;
            $('takk').focus({ preventScroll: true });
            $('takk').scrollIntoView({ block: 'center' });
        } catch (e) {
            visFeil(e.message === 'Failed to fetch' || e.message === 'Load failed' ? 'Fikk ikke kontakt. Sjekk dekningen og prøv igjen.' : e.message);
        } finally {
            $('send').disabled = false;
            $('send').textContent = knappetekst;
            if (turnstileId) window.turnstile.reset(turnstileId);
        }
    });

    start();
})();
