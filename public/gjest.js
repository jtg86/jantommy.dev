(function () {
    'use strict';

    // Alt gjestene leser som ikke eieren har skrevet, på norsk, engelsk og tysk.
    // Nøklene i deler er de samme som DELER i src/info.js.
    const TEKST = {
        no: {
            lokale: 'nb-NO',
            henter: 'Henter siden ...',
            fantIkke: 'Fant ikke skiltet. Skann QR-koden på nytt.',
            feil: 'Noe gikk galt. Prøv igjen.',
            mange: 'Det ble mange hilsener på kort tid. Prøv igjen senere.',
            snart: 'Her kommer det mer informasjon snart.',
            innsjekk: 'Innsjekk',
            utsjekk: 'Utsjekk',
            fra: (tid) => 'fra ' + tid,
            innen: (tid) => 'innen ' + tid,
            nettverk: 'Nettverk',
            passord: 'Passord',
            kopier: 'Kopier passordet',
            kopiert: 'Kopiert',
            bildeTil: (tittel) => 'Bilde til ' + tittel,
            valgfritt: '(valgfritt)',
            nar: 'Når var dere her?',
            datoFra: 'Fra',
            datoTil: 'Til',
            utenDato: 'Uten dato blir hilsenen datert i dag.',
            hilsen: 'Hilsen',
            bilde: 'Lim inn et bilde',
            valgtBilde: 'Bildet du har valgt',
            fjern: 'Fjern',
            hilsenFra: 'Hilsen fra',
            takk: 'Takk for hilsenen!',
            enTil: 'Skriv en til',
            sender: 'Sender ...',
            skrivHilsen: 'Skriv en hilsen.',
            skrivNavn: 'Skriv navnet ditt nederst.',
            kontroll: 'Sikkerhetskontrollen er ikke ferdig. Vent et par sekunder og prøv igjen.',
            kontakt: 'Fikk ikke kontakt. Sjekk dekningen og prøv igjen.',
            stort: 'Bildet ble for stort. Prøv et annet.',
            ulesbart: 'Kunne ikke lese bildet. Prøv et annet.',
            laget: 'Laget med Takk for turen',
            typer: {
                hytte: { merke: 'Hyttebok', tittel: 'Skriv i hytteboka', tur: 'Tur eller anledning', eksempel: 'Påsketur til toppen', hint: 'Hva gjorde dere, og hvordan var turen?', leser: 'Hilsenen og bildet går bare til hytteeieren, som kan ta dem med i årboka på papir.', takk: 'Den ligger nå i hytteboka hos hytteeieren.' },
                bat: { merke: 'Loggbok', tittel: 'Skriv i loggboka', tur: 'Tur eller havn', eksempel: 'Kveldstur ut i skjærgården', hint: 'Hvor gikk turen, og hvordan var været?', leser: 'Hilsenen og bildet går bare til båteieren, som kan ta dem med i årboka på papir.', takk: 'Den ligger nå i loggboka hos båteieren.' },
                utleie: { merke: 'Velkommen', tittel: 'Legg igjen en hilsen', tur: 'Anledning', eksempel: 'Langhelg i mai', hint: 'Hvordan var oppholdet?', leser: 'Bare verten leser det du skriver.', takk: 'Den er sendt til verten. Ingen andre leser den.' }
            },
            deler: {
                ankomst: 'Innsjekk og utsjekk', wifi: 'Wifi', parkering: 'Parkering', tv: 'TV og strømming', vask: 'Vaskemaskin',
                torke: 'Tørketrommel', varme: 'Varme og peis', avfall: 'Søppel og kildesortering', regler: 'Husregler',
                avreise: 'Før dere drar', turer: 'Turer i nærheten', transport: 'Buss og transport',
                butikker: 'Butikker og spisesteder', kontakt: 'Kontakt og nødhjelp'
            }
        },
        en: {
            lokale: 'en-GB',
            henter: 'Loading ...',
            fantIkke: 'Could not find the sign. Scan the QR code again.',
            feil: 'Something went wrong. Try again.',
            mange: 'Too many messages in a short time. Try again later.',
            snart: 'More information is coming soon.',
            innsjekk: 'Check-in',
            utsjekk: 'Check-out',
            fra: (tid) => 'from ' + tid,
            innen: (tid) => 'by ' + tid,
            nettverk: 'Network',
            passord: 'Password',
            kopier: 'Copy the password',
            kopiert: 'Copied',
            bildeTil: (tittel) => 'Photo for ' + tittel,
            valgfritt: '(optional)',
            nar: 'When were you here?',
            datoFra: 'From',
            datoTil: 'To',
            utenDato: 'Without a date, the message is dated today.',
            hilsen: 'Message',
            bilde: 'Add a photo',
            valgtBilde: 'The photo you chose',
            fjern: 'Remove',
            hilsenFra: 'Greetings from',
            takk: 'Thank you for your message!',
            enTil: 'Write another',
            sender: 'Sending ...',
            skrivHilsen: 'Write a message.',
            skrivNavn: 'Write your name at the bottom.',
            kontroll: 'The security check is not finished. Wait a few seconds and try again.',
            kontakt: 'Could not connect. Check your signal and try again.',
            stort: 'The photo is too large. Try another one.',
            ulesbart: 'Could not read the photo. Try another one.',
            laget: 'Made with Takk for turen',
            typer: {
                hytte: { merke: 'Cabin guestbook', tittel: 'Write in the guestbook', tur: 'Trip or occasion', eksempel: 'Easter trip to the summit', hint: 'What did you do, and how was the trip?', leser: 'Your message and photo go only to the cabin owner, who can include them in the printed yearbook.', takk: 'It is now in the cabin owner\'s guestbook.' },
                bat: { merke: 'Logbook', tittel: 'Write in the logbook', tur: 'Trip or harbour', eksempel: 'Evening trip among the skerries', hint: 'Where did you go, and how was the weather?', leser: 'Your message and photo go only to the boat owner, who can include them in the printed yearbook.', takk: 'It is now in the boat owner\'s logbook.' },
                utleie: { merke: 'Welcome', tittel: 'Leave a message', tur: 'Occasion', eksempel: 'Long weekend in May', hint: 'How was your stay?', leser: 'Only the host reads what you write.', takk: 'It has been sent to the host. Nobody else reads it.' }
            },
            deler: {
                ankomst: 'Check-in and check-out', wifi: 'Wi-Fi', parkering: 'Parking', tv: 'TV and streaming', vask: 'Washing machine',
                torke: 'Tumble dryer', varme: 'Heating and fireplace', avfall: 'Rubbish and recycling', regler: 'House rules',
                avreise: 'Before you leave', turer: 'Walks and hikes nearby', transport: 'Buses and transport',
                butikker: 'Shops and places to eat', kontakt: 'Contact and emergencies'
            }
        },
        de: {
            lokale: 'de-DE',
            henter: 'Seite wird geladen ...',
            fantIkke: 'Das Schild wurde nicht gefunden. Bitte scannen Sie den QR-Code erneut.',
            feil: 'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.',
            mange: 'Zu viele Grüße in kurzer Zeit. Bitte versuchen Sie es später erneut.',
            snart: 'Weitere Informationen folgen in Kürze.',
            innsjekk: 'Check-in',
            utsjekk: 'Check-out',
            fra: (tid) => 'ab ' + tid + ' Uhr',
            innen: (tid) => 'bis ' + tid + ' Uhr',
            nettverk: 'Netzwerk',
            passord: 'Passwort',
            kopier: 'Passwort kopieren',
            kopiert: 'Kopiert',
            bildeTil: (tittel) => 'Foto zu ' + tittel,
            valgfritt: '(optional)',
            nar: 'Wann waren Sie hier?',
            datoFra: 'Von',
            datoTil: 'Bis',
            utenDato: 'Ohne Datum wird der Gruß auf heute datiert.',
            hilsen: 'Gruß',
            bilde: 'Foto hinzufügen',
            valgtBilde: 'Das gewählte Foto',
            fjern: 'Entfernen',
            hilsenFra: 'Gruß von',
            takk: 'Vielen Dank für Ihren Gruß!',
            enTil: 'Noch einen schreiben',
            sender: 'Wird gesendet ...',
            skrivHilsen: 'Bitte schreiben Sie einen Gruß.',
            skrivNavn: 'Bitte schreiben Sie unten Ihren Namen.',
            kontroll: 'Die Sicherheitsprüfung ist noch nicht abgeschlossen. Bitte warten Sie einige Sekunden und versuchen Sie es erneut.',
            kontakt: 'Keine Verbindung. Prüfen Sie den Empfang und versuchen Sie es erneut.',
            stort: 'Das Foto ist zu groß. Bitte wählen Sie ein anderes.',
            ulesbart: 'Das Foto konnte nicht gelesen werden. Bitte wählen Sie ein anderes.',
            laget: 'Erstellt mit Takk for turen',
            typer: {
                hytte: { merke: 'Hüttenbuch', tittel: 'Ins Hüttenbuch schreiben', tur: 'Tour oder Anlass', eksempel: 'Ostertour zum Gipfel', hint: 'Was haben Sie unternommen, und wie war die Tour?', leser: 'Gruß und Foto gehen nur an den Hüttenbesitzer, der sie in das gedruckte Jahrbuch aufnehmen kann.', takk: 'Er steht jetzt im Hüttenbuch des Besitzers.' },
                bat: { merke: 'Logbuch', tittel: 'Ins Logbuch schreiben', tur: 'Törn oder Hafen', eksempel: 'Abendtörn durch die Schären', hint: 'Wohin ging die Fahrt, und wie war das Wetter?', leser: 'Gruß und Foto gehen nur an den Bootseigner, der sie in das gedruckte Jahrbuch aufnehmen kann.', takk: 'Er steht jetzt im Logbuch des Eigners.' },
                utleie: { merke: 'Willkommen', tittel: 'Einen Gruß hinterlassen', tur: 'Anlass', eksempel: 'Langes Wochenende im Mai', hint: 'Wie war Ihr Aufenthalt?', leser: 'Nur der Gastgeber liest, was Sie schreiben.', takk: 'Er wurde an den Gastgeber gesendet. Niemand sonst liest ihn.' }
            },
            deler: {
                ankomst: 'Check-in und Check-out', wifi: 'WLAN', parkering: 'Parken', tv: 'Fernsehen und Streaming', vask: 'Waschmaschine',
                torke: 'Wäschetrockner', varme: 'Heizung und Kamin', avfall: 'Müll und Mülltrennung', regler: 'Hausregeln',
                avreise: 'Vor der Abreise', turer: 'Wanderungen in der Nähe', transport: 'Busse und Verkehr',
                butikker: 'Einkaufen und Essen gehen', kontakt: 'Kontakt und Notfälle'
            }
        }
    };

    const $ = (id) => document.getElementById(id);
    const treff = /^\/s\/([a-z2-9]{8})\/?$/.exec(location.pathname);
    const kode = treff ? treff[1] : null;

    let skilt = null;
    let sprak = startSprak();
    let t = TEKST[sprak];
    let dato = null;
    let bilde = null;
    let turnstileNokkel = null;
    let turnstileId = null;

    // Språket gjesten valgte sist, ellers det mobilen er satt til. Svensker og dansker får norsk.
    function startSprak() {
        const onsket = new URLSearchParams(location.search).get('sprak');
        if (Object.hasOwn(TEKST, onsket || '')) return onsket;
        try {
            const lagret = localStorage.getItem('sprak');
            if (Object.hasOwn(TEKST, lagret || '')) return lagret;
        } catch {
            // Uten lagring i nettleseren velges språket fra mobilen hver gang.
        }
        const onsker = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'nb'];
        for (const sprakkode of onsker) {
            const kort = sprakkode.toLowerCase().slice(0, 2);
            if (['nb', 'nn', 'no', 'da', 'sv'].includes(kort)) return 'no';
            if (kort === 'de' || kort === 'en') return kort;
        }
        return 'en';
    }

    function el(tag, klasse, tekst) {
        const e = document.createElement(tag);
        if (klasse) e.className = klasse;
        if (tekst != null) e.textContent = tekst;
        return e;
    }

    // Eierens tekst på språket gjesten har valgt. Mangler oversettelsen, vises den norske.
    function oversatt(tekst) {
        const liste = sprak !== 'no' && skilt.info.oversatt && skilt.info.oversatt[sprak];
        return (liste && Object.hasOwn(liste, tekst) && liste[tekst]) || tekst;
    }

    // Meldingen midt på siden. Nøkkelen følger med, så den bytter språk sammen med resten.
    function visMelding(nokkel) {
        $('melding').dataset.t = nokkel;
        $('melding').textContent = t[nokkel];
        $('melding').hidden = false;
    }

    function delKort(del, apen) {
        if (!del.tekst && !(del.bilder || []).length && !(del.lenker || []).length) return null;
        const tittel = del.type === 'eget' ? oversatt(del.tittel) : t.deler[del.type];
        if (!tittel) return null;
        const kort = el('details', 'kort');
        kort.open = apen;
        kort.append(el('summary', null, tittel));
        if (del.tekst) kort.append(el('p', null, oversatt(del.tekst)));
        if ((del.bilder || []).length) {
            const bilder = el('div', 'del-bilder');
            del.bilder.forEach((navn) => {
                const img = el('img');
                img.loading = 'lazy';
                img.alt = t.bildeTil(tittel);
                img.src = '/api/skilt/' + kode + '/bilde/' + encodeURIComponent(navn);
                bilder.append(img);
            });
            kort.append(bilder);
        }
        const lenker = (del.lenker || []).filter((lenke) => /^https?:\/\//.test(lenke.adresse));
        if (lenker.length) {
            const liste = el('ul', 'del-lenker');
            lenker.forEach((lenke) => {
                const a = el('a', null, lenke.tittel ? oversatt(lenke.tittel) : new URL(lenke.adresse).hostname.replace(/^www\./, ''));
                a.href = lenke.adresse;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                const punkt = el('li');
                punkt.append(a);
                liste.append(punkt);
            });
            kort.append(liste);
        }
        return kort;
    }

    function visPraktisk() {
        const deler = skilt.info.deler || [];
        const ankomst = deler.find((del) => del.type === 'ankomst') || {};
        const wifi = deler.find((del) => del.type === 'wifi') || {};

        $('innsjekk').textContent = ankomst.innsjekk ? t.fra(ankomst.innsjekk) : '–';
        $('utsjekk').textContent = ankomst.utsjekk ? t.innen(ankomst.utsjekk) : '–';
        $('tider').hidden = !ankomst.innsjekk && !ankomst.utsjekk;

        $('wifi-tittel').textContent = t.deler.wifi;
        $('wifi-navn').textContent = wifi.navn || '–';
        $('wifi-passord').textContent = wifi.passord || '–';
        $('kopier').textContent = t.kopier;
        $('kopier').hidden = !wifi.passord || !navigator.clipboard;
        $('wifi').hidden = !wifi.navn && !wifi.passord;

        const apne = [...$('punkter').children].filter((kort) => kort.open).map((kort) => kort.dataset.del);
        const kort = deler.map((del, i) => {
            const k = delKort(del, apne.includes(String(i)));
            if (k) k.dataset.del = i;
            return k;
        }).filter(Boolean);
        $('punkter').replaceChildren(...kort);
        $('praktisk').hidden = $('tider').hidden && $('wifi').hidden && !kort.length;
    }

    // Skriver siden på språket som er valgt. Det gjesten har skrevet i skjemaet, blir stående.
    function tegn() {
        t = TEKST[sprak];
        dato = new Intl.DateTimeFormat(t.lokale, { day: 'numeric', month: 'long', year: 'numeric' });
        document.documentElement.lang = sprak === 'no' ? 'nb' : sprak;
        document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = t[e.dataset.t]; });
        document.querySelectorAll('#sprak button').forEach((knapp) => {
            knapp.setAttribute('aria-pressed', String(knapp.dataset.sprak === sprak));
        });
        $('forhand-bilde').alt = t.valgtBilde;
        if (!skilt) return;

        const type = t.typer[skilt.type];
        document.title = skilt.navn ? skilt.navn + ' · ' + type.merke : type.merke;
        $('merke').textContent = type.merke;
        $('merke').hidden = !skilt.navn;
        $('navn').textContent = skilt.navn || type.merke;
        $('velkomst').textContent = skilt.info.velkomst ? oversatt(skilt.info.velkomst) : '';
        $('velkomst').hidden = !skilt.info.velkomst;

        if (skilt.type === 'utleie') visPraktisk();

        if (skilt.gjestebok) {
            $('bok-tittel').textContent = type.tittel;
            if (!$('send').disabled) $('send').textContent = type.tittel;
            $('f-tur-tekst').textContent = type.tur;
            $('f-tur').placeholder = type.eksempel;
            $('f-tekst').placeholder = type.hint;
            $('bare-eier').textContent = type.leser;
            $('takk-tekst').textContent = type.takk;
            visDatoer();
        } else if ($('praktisk').hidden) {
            visMelding('snart');
        }
    }

    async function start() {
        tegn();
        if (!kode) {
            visMelding('fantIkke');
            return;
        }
        let svar;
        try {
            svar = await fetch('/api/skilt/' + kode);
        } catch {
            visMelding('kontakt');
            return;
        }
        const data = await svar.json().catch(() => ({}));
        if (!svar.ok || !data.skilt) {
            visMelding(svar.status === 404 ? 'fantIkke' : 'feil');
            return;
        }

        skilt = data.skilt;
        document.documentElement.dataset.type = skilt.type;
        $('melding').hidden = true;
        if (skilt.gjestebok) {
            turnstileNokkel = data.turnstile;
            settDatogrenser();
            $('bok').hidden = false;
            lastTurnstile();
        }
        tegn();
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

    document.querySelectorAll('#sprak button').forEach((knapp) => {
        knapp.addEventListener('click', () => {
            sprak = knapp.dataset.sprak;
            try {
                localStorage.setItem('sprak', sprak);
            } catch {
                // Valget gjelder da bare til siden lukkes.
            }
            visFeil('');
            tegn();
        });
    });

    $('kopier').addEventListener('click', () => {
        const wifi = (skilt.info.deler || []).find((del) => del.type === 'wifi');
        if (!wifi || !wifi.passord) return;
        navigator.clipboard.writeText(wifi.passord).then(() => { $('kopier').textContent = t.kopiert; });
    });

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
            bilde = await window.krympBilde(fil);
        } catch (e) {
            nullstillBilde();
            visFeil(e.message === 'stort' ? t.stort : t.ulesbart);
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

    // Serveren svarer på norsk. På engelsk og tysk får gjesten en melding ut fra hva slags feil det var.
    function feilmelding(status, tekst) {
        if (sprak === 'no' && tekst) return tekst;
        if (status === 429) return t.mange;
        if (status === 413) return t.stort;
        return t.feil;
    }

    $('skjema').addEventListener('submit', async (hendelse) => {
        hendelse.preventDefault();
        visFeil('');
        if (!$('f-tekst').value.trim()) { visFeil(t.skrivHilsen); $('f-tekst').focus(); return; }
        if (!$('f-navn').value.trim()) { visFeil(t.skrivNavn); $('f-navn').focus(); return; }

        const kropp = new FormData($('skjema'));
        if (turnstileNokkel && !kropp.get('cf-turnstile-response')) {
            visFeil(t.kontroll);
            return;
        }
        if (bilde) kropp.set('bilde', bilde, 'bilde.jpg');

        $('send').disabled = true;
        $('send').textContent = t.sender;
        try {
            let svar;
            try {
                svar = await fetch('/api/skilt/' + kode + '/hilsen', { method: 'POST', body: kropp });
            } catch {
                throw new Error(t.kontakt);
            }
            const data = await svar.json().catch(() => ({}));
            if (!svar.ok) throw new Error(feilmelding(svar.status, data.feil));

            $('skjema').reset();
            visDatoer();
            $('f-tekst').style.height = '';
            nullstillBilde();
            $('skjema').hidden = true;
            $('takk').hidden = false;
            $('takk').focus({ preventScroll: true });
            $('takk').scrollIntoView({ block: 'center' });
        } catch (e) {
            visFeil(e.message);
        } finally {
            $('send').disabled = false;
            $('send').textContent = t.typer[skilt.type].tittel;
            if (turnstileId) window.turnstile.reset(turnstileId);
        }
    });

    start();
})();
