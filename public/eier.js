(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const nokkel = location.hash.slice(1);
    const dato = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' });
    const LESER = ' Denne siden er bare din. Gjestene ser ikke hva andre har skrevet, så det er bare du som leser boka.';
    const TYPER = {
        hytte: { tittel: 'Hytteboka', navn: 'Navn på hytta', eksempel: 'Fjellro', tom: 'Hytteboka er tom ennå. Hilsenene dukker opp her når gjestene skanner skiltet og skriver.', tekst: 'Gjestene skanner skiltet og skriver i hytteboka.' + LESER },
        bat: { tittel: 'Loggboka', navn: 'Navn på båten', eksempel: 'Havblikk', tom: 'Loggboka er tom ennå. Hilsenene dukker opp her når mannskap og gjester skanner skiltet og skriver.', tekst: 'Mannskap og gjester skanner skiltet og skriver i loggboka.' + LESER },
        utleie: { tittel: 'Hilsener', navn: 'Navn på stedet', eksempel: 'Bryggekanten 4', tom: 'Ingen hilsener ennå.', tekst: 'Gjestene skanner skiltet og finner det de trenger under oppholdet. Denne siden er bare din: etter dette steget legger du inn innsjekk, wifi og guider.' }
    };

    let skilt = null;
    let hilsener = [];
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
        const valg = { method: metode || 'GET', headers: { Authorization: 'Bearer ' + nokkel }, keepalive: metode === 'PUT' };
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

    // Bildene er låst til eieren, så de hentes med eiernøkkelen. Hvert bilde hentes bare en gang,
    // og brukes både i listen og i årboka.
    const bildelager = new Map();
    const ferdigeBilder = new Map();

    function hentBilde(kilde) {
        if (!bildelager.has(kilde)) {
            const lofte = fetch(kilde, { headers: { Authorization: 'Bearer ' + nokkel } })
                .then((svar) => {
                    if (!svar.ok) throw new Error('Fant ikke bildet.');
                    return svar.blob();
                })
                .then((blob) => {
                    const url = URL.createObjectURL(blob);
                    ferdigeBilder.set(kilde, url);
                    return url;
                });
            lofte.catch(() => bildelager.delete(kilde));
            bildelager.set(kilde, lofte);
        }
        return bildelager.get(kilde);
    }

    const bildevakt = new IntersectionObserver((treff) => {
        treff.filter((t) => t.isIntersecting).forEach(async (t) => {
            bildevakt.unobserve(t.target);
            try {
                const img = el('img');
                img.alt = t.target.dataset.alt;
                img.src = await hentBilde(t.target.dataset.kilde);
                t.target.replaceChildren(img);
            } catch (e) {
                t.target.parentNode.remove();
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

    async function slett(h) {
        if (!confirm('Slette hilsenen fra ' + h.navn + ' for godt? Dette kan ikke angres.')) return tegnListe();
        await api('/api/eier/hilsen/' + h.id, 'DELETE');
        hilsener = hilsener.filter((x) => x.id !== h.id);
        iAr = Math.max(0, iAr - (new Date(h.opprettet).getUTCFullYear() === new Date().getUTCFullYear() ? 1 : 0));
        tegnListe();
    }

    function hilsenKort(h, nummer) {
        const ark = el('article', 'ark hilsen');
        ark.append(el('p', 'ark__dato', dato.format(new Date(h.opprettet))));
        if (h.tur) ark.append(el('h3', null, h.tur));
        if (h.bilde) {
            const foto = el('figure', 'foto');
            const plass = el('div', 'bildeplass');
            plass.dataset.kilde = h.bilde;
            plass.dataset.alt = 'Bilde fra ' + h.navn;
            foto.append(plass);
            ark.append(foto);
            bildevakt.observe(plass);
        }
        ark.append(el('p', 'tekst', h.tekst), el('p', 'fra', 'Hilsen ' + h.navn));

        const bunn = el('div', 'ark__bunn');
        bunn.append(el('span', null, 'Side ' + nummer), knapp('Slett', 'fare', () => slett(h)));
        ark.append(bunn);
        return ark;
    }

    function tegnListe() {
        $('teller').textContent = iAr + ' av ' + grense + ' hilsener i år';
        $('teller').hidden = false;
        bildevakt.disconnect();
        $('hilsener').replaceChildren(...hilsener.map((h, i) => hilsenKort(h, hilsener.length - i)));
        $('tom').textContent = TYPER[skilt.type].tom;
        $('tom').hidden = hilsener.length > 0;
    }

    // ---------- Årboka ----------

    const PRIS = { grunn: 749, sider: 40, tillegg: 99 };
    const arFormat = new Intl.DateTimeFormat('nb-NO', { year: 'numeric', timeZone: 'Europe/Oslo' });
    const kortDato = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'long', timeZone: 'Europe/Oslo' });
    const arbok = {
        visning: null, fonter: null, laster: null,
        ar: null, valg: null, mal: {},
        ventende: null, lagreTid: null, lagring: Promise.resolve(), tegneTid: null, statusTid: null
    };

    const arAv = (h) => Number(arFormat.format(new Date(h.opprettet)));
    const pris = (sider) => PRIS.grunn + Math.max(0, Math.ceil((sider - PRIS.sider) / 10)) * PRIS.tillegg;
    const flertall = (n, en, flere) => n + ' ' + (n === 1 ? en : flere);

    function malFor(id) {
        const m = arbok.mal[id];
        return m ? { bredde: m[0], hoyde: m[1] } : null;
    }

    function settBilde(e, kilde) {
        if (!kilde) return;
        const ferdig = ferdigeBilder.get(kilde);
        if (ferdig) {
            if (e instanceof HTMLImageElement) e.src = ferdig;
            else e.setAttribute('href', ferdig);
        } else {
            e.setAttribute('data-kilde', kilde);
        }
    }

    function bildeTil(e, id) {
        const h = hilsener.find((x) => x.id === id);
        settBilde(e, h && h.bilde);
    }

    function lastBilder(rot) {
        const alle = rot.matches('[data-kilde]') ? [rot] : [...rot.querySelectorAll('[data-kilde]')];
        for (const e of alle) {
            hentBilde(e.getAttribute('data-kilde')).then((url) => {
                if (e instanceof HTMLImageElement) e.src = url;
                else e.setAttribute('href', url);
            }).catch(() => {});
        }
    }

    const arbokvakt = new IntersectionObserver((treff) => {
        treff.filter((t) => t.isIntersecting).forEach((t) => {
            arbokvakt.unobserve(t.target);
            lastBilder(t.target);
        });
    }, { rootMargin: '600px' });

    function aretsHilsener() {
        return hilsener
            .filter((h) => arAv(h) === arbok.ar)
            .map((h) => ({
                id: h.id, navn: h.navn, tekst: h.tekst, tur: h.tur, opprettet: h.opprettet,
                bilde: h.bilde ? malFor(h.id) : null, kilde: h.bilde
            }))
            .sort((a, b) => new Date(a.opprettet) - new Date(b.opprettet) || a.id - b.id);
    }

    function planleggArbok(valg) {
        return arbok.visning.planlegg({
            skilt: { type: skilt.type, navn: skilt.navn },
            hilsener: aretsHilsener(),
            valg: Object.assign({}, valg, { ar: arbok.ar }),
            fonter: arbok.fonter
        });
    }

    function visStatus(tekst, feil) {
        clearTimeout(arbok.statusTid);
        $('a-status').textContent = tekst;
        $('a-status').classList.toggle('feil', !!feil);
        $('a-status').hidden = false;
        if (!feil) arbok.statusTid = setTimeout(() => { $('a-status').hidden = true; }, 1800);
    }

    function lagreNa() {
        clearTimeout(arbok.lagreTid);
        if (!arbok.ventende) return arbok.lagring;
        const { ar } = arbok.ventende;
        const valg = JSON.parse(JSON.stringify(arbok.valg));
        arbok.ventende = null;
        arbok.lagring = arbok.lagring.then(async () => {
            try {
                await api('/api/eier/arbok/' + ar, 'PUT', valg);
                if (!arbok.ventende) visStatus('Lagret');
            } catch (e) {
                visStatus(e.message, true);
                if (!arbok.ventende) arbok.ventende = { ar };
            }
        });
        return arbok.lagring;
    }

    function endret() {
        arbok.ventende = { ar: arbok.ar };
        clearTimeout(arbok.lagreTid);
        arbok.lagreTid = setTimeout(lagreNa, 700);
        clearTimeout(arbok.tegneTid);
        arbok.tegneTid = setTimeout(tegnBok, 150);
    }

    function radio(navn, verdi, valgt, endring) {
        const input = el('input');
        input.type = 'radio';
        input.name = navn;
        input.value = String(verdi);
        input.checked = valgt;
        input.addEventListener('change', endring);
        return input;
    }

    function tegnDesignvalg() {
        const v = arbok.visning;
        $('a-design').replaceChildren(...Object.entries(v.DESIGN).map(([navn, d]) => {
            const kort = el('label', 'design');
            const side = el('span', 'design__side');
            try {
                const { plan } = planleggArbok(Object.assign({}, arbok.valg, { design: navn, forord: '' }));
                const eksempel = plan.sider.find((s) => s.elementer.some((e) => e.t === 'bilde' || e.t === 'polaroid'))
                    || plan.sider.find((s) => s.type === 'hilsen') || plan.sider[0];
                side.append(v.tegnSide(eksempel, { bilde: bildeTil, mal: malFor, etikett: 'Eksempel på designet ' + d.navn }));
            } catch (e) {
                side.append(el('span', null, d.navn));
            }
            kort.append(
                radio('a-design', navn, arbok.valg.design === navn, () => {
                    arbok.valg.design = navn;
                    endret();
                }),
                side, el('span', 'design__navn', d.navn), el('span', 'design__tekst', d.beskrivelse)
            );
            return kort;
        }));
        lastBilder($('a-design'));
    }

    function tegnForsidevalg(liste) {
        const valg = arbok.valg;
        const kandidater = liste.filter((h) => h.kilde && !valg.utelatt.includes(h.id) && !valg.utenBilde.includes(h.id));
        if (valg.forsidebilde && !kandidater.some((h) => h.id === valg.forsidebilde)) valg.forsidebilde = null;
        const velg = (id) => () => {
            valg.forsidebilde = id;
            endret();
        };
        const uten = el('label', 'forside forside--uten');
        uten.append(radio('a-forside', '', !valg.forsidebilde, velg(null)), el('span', null, 'Uten bilde'));
        $('a-forside').replaceChildren(uten, ...kandidater.map((h) => {
            const kort = el('label', 'forside');
            const img = el('img');
            img.alt = 'Bilde fra ' + h.navn;
            settBilde(img, h.kilde);
            kort.append(radio('a-forside', h.id, valg.forsidebilde === h.id, velg(h.id)), img);
            arbokvakt.observe(kort);
            return kort;
        }));
    }

    function bryter(tekst, pa, endring) {
        const kryss = el('label', 'bryter');
        const input = el('input');
        input.type = 'checkbox';
        input.checked = pa;
        input.addEventListener('change', () => endring(input.checked));
        kryss.append(input, el('span', null, tekst));
        return { kryss, input };
    }

    function veksle(liste, id, pa) {
        const i = liste.indexOf(id);
        if (pa && i >= 0) liste.splice(i, 1);
        if (!pa && i < 0) liste.push(id);
    }

    function tegnUtvalg(liste) {
        const valg = arbok.valg;
        $('a-hilsener').replaceChildren(...liste.map((h) => {
            const rad = el('li', 'valgrad');
            const bilde = el(h.kilde ? 'img' : 'span', 'valgrad__bilde');
            if (h.kilde) {
                bilde.alt = '';
                settBilde(bilde, h.kilde);
                arbokvakt.observe(bilde);
            }
            const tekst = el('div', 'valgrad__tekst');
            const hele = (h.tur ? h.tur + ': ' : '') + h.tekst;
            tekst.append(
                el('p', 'valgrad__hvem', h.navn + ' · ' + kortDato.format(new Date(h.opprettet))),
                el('p', 'valgrad__utdrag', hele.length > 110 ? hele.slice(0, 108).trimEnd() + ' ...' : hele)
            );
            const knapper = el('div', 'valgrad__valg');
            const med = bryter('Med i boka', !valg.utelatt.includes(h.id), (pa) => {
                veksle(valg.utelatt, h.id, pa);
                rad.classList.toggle('ute', !pa);
                if (medBilde) medBilde.input.disabled = !pa;
                tegnForsidevalg(aretsHilsener());
                endret();
            });
            knapper.append(med.kryss);
            let medBilde = null;
            if (h.kilde) {
                medBilde = bryter('Med bildet', !valg.utenBilde.includes(h.id), (pa) => {
                    veksle(valg.utenBilde, h.id, pa);
                    rad.classList.toggle('uten-bilde', !pa);
                    tegnForsidevalg(aretsHilsener());
                    endret();
                });
                medBilde.input.disabled = valg.utelatt.includes(h.id);
                knapper.append(medBilde.kryss);
            }
            rad.classList.toggle('ute', valg.utelatt.includes(h.id));
            rad.classList.toggle('uten-bilde', valg.utenBilde.includes(h.id));
            rad.append(bilde, tekst, knapper);
            return rad;
        }));
    }

    function sideknapp(svg, side) {
        const knapp = el('button', side ? 'side' : 'side omslag');
        knapp.type = 'button';
        knapp.append(svg);
        knapp.addEventListener('click', () => visStor(knapp));
        arbokvakt.observe(knapp);
        return knapp;
    }

    function tegnBok() {
        clearTimeout(arbok.tegneTid);
        const v = arbok.visning;
        $('a-feil').hidden = true;
        let resultat;
        try {
            resultat = planleggArbok(arbok.valg);
        } catch (e) {
            $('a-feil').textContent = e.message;
            $('a-feil').hidden = false;
            $('a-oppsummering').textContent = '';
            $('a-advarsler').hidden = true;
            $('a-bok').replaceChildren();
            return;
        }
        const { plan, omslag, omslagsplan } = resultat;
        $('a-oppsummering').textContent = [
            plan.innsider + ' sider', flertall(plan.hilsener, 'hilsen', 'hilsener'), flertall(plan.bilder, 'bilde', 'bilder'),
            pris(plan.innsider) + ' kr'
        ].join(' · ');
        const advarsler = [...new Set(plan.advarsler)];
        $('a-advarsler').replaceChildren(...advarsler.map((a) => el('li', null, a)));
        $('a-advarsler').hidden = !advarsler.length;

        const hjelp = { bilde: bildeTil, mal: malFor };
        const deler = [sideknapp(v.tegnOmslag(omslagsplan, omslag, Object.assign({ etikett: 'Omslaget' }, hjelp)), null)];
        const sider = [null, ...plan.sider, null];
        for (let i = 0; i < sider.length; i += 2) {
            const oppslag = el('div', 'oppslag');
            for (const side of [sider[i], sider[i + 1]]) {
                oppslag.append(side
                    ? sideknapp(v.tegnSide(side, Object.assign({ etikett: 'Side ' + side.nummer }, hjelp)), side)
                    : el('div', 'side forsats'));
            }
            deler.push(oppslag);
        }
        $('a-bok').replaceChildren(...deler);
    }

    function tegnArbok() {
        const liste = aretsHilsener();
        $('a-tittel').textContent = 'Årboka ' + arbok.ar;
        $('a-forord').value = arbok.valg.forord;
        tegnDesignvalg();
        tegnForsidevalg(liste);
        tegnUtvalg(liste);
        tegnBok();
    }

    function visStor(knapp) {
        const kopi = knapp.firstElementChild.cloneNode(true);
        $('a-stor-side').replaceChildren(kopi);
        lastBilder(kopi);
        $('a-stor').classList.toggle('bred', knapp.classList.contains('omslag'));
        $('a-stor').showModal();
    }

    async function byttAr(ar) {
        await lagreNa();
        let data;
        try {
            data = await api('/api/eier/arbok/' + ar);
        } catch (e) {
            $('a-melding').textContent = e.message;
            $('a-melding').hidden = false;
            $('a-innhold').hidden = true;
            return;
        }
        arbok.ar = ar;
        arbok.mal = data.bilder || {};
        arbok.valg = Object.assign({ design: 'klassisk', forord: '', forsidebilde: null, utelatt: [], utenBilde: [] }, data.valg || {});
        $('a-ar').value = String(ar);
        tegnArbok();
        $('a-melding').hidden = true;
        $('a-innhold').hidden = false;
    }

    async function visArbok() {
        const ar = [...new Set(hilsener.map(arAv))].sort((a, b) => b - a);
        if (!ar.length) {
            $('a-melding').textContent = 'Årboka lages av hilsenene. Den fylles opp når gjestene begynner å skrive.';
            $('a-melding').hidden = false;
            $('a-innhold').hidden = true;
            return;
        }
        if (!arbok.laster) {
            arbok.laster = import('/arbok/visning.js?v=1').then(async (modul) => {
                arbok.fonter = await modul.lastFonter();
                arbok.visning = modul;
            });
        }
        try {
            await arbok.laster;
        } catch (e) {
            arbok.laster = null;
            $('a-melding').textContent = 'Fikk ikke lastet årboka. Sjekk dekningen og prøv igjen.';
            $('a-melding').hidden = false;
            return;
        }
        $('a-ar').replaceChildren(...ar.map((a) => {
            const valg = el('option', null, String(a));
            valg.value = String(a);
            return valg;
        }));
        $('a-ar-felt').hidden = ar.length < 2;
        const iAr = Number(arFormat.format(new Date()));
        // Nye bilder siden sist mangler mål, så da hentes året på nytt.
        const mangler = arbok.ar && hilsener.some((h) => h.bilde && arAv(h) === arbok.ar && !arbok.mal[h.id]);
        if (!arbok.ar || !ar.includes(arbok.ar) || mangler) {
            await byttAr(arbok.ar && ar.includes(arbok.ar) ? arbok.ar : (ar.includes(iAr) ? iAr : ar[0]));
        } else {
            $('a-ar').value = String(arbok.ar);
            tegnArbok();
        }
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
        $('fane-navn').textContent = TYPER[skilt.type].tittel;
        $('fane-arbok-knapp').hidden = skilt.type === 'utleie';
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
        const merke = (liste) => liste.map((h) => h.id).join();
        const endret = merke(data.hilsener) !== merke(hilsener) || data.iAr !== iAr;
        hilsener = data.hilsener;
        iAr = data.iAr;
        if (endret) {
            tegnListe();
            if (!$('fane-arbok').hidden) visArbok();
        }
    }

    function visOppsett() {
        const type = TYPER[skilt.type];
        $('o-tekst').textContent = type.tekst;
        $('o-navn-tekst').textContent = type.navn;
        $('o-navn').placeholder = type.eksempel;
        $('o-navn').value = skilt.navn;
        $('o-velkomst').value = skilt.info.velkomst || '';
        $('teller').hidden = true;
        $('oppsett').hidden = false;
    }

    function visFane(navn) {
        document.querySelectorAll('.faner button').forEach((b) => {
            b.setAttribute('aria-pressed', String(b.dataset.fane === navn));
            $('fane-' + b.dataset.fane).hidden = b.dataset.fane !== navn;
        });
        if (navn === 'arbok') visArbok();
        else lagreNa();
    }

    $('oppsett').addEventListener('submit', async (hendelse) => {
        hendelse.preventDefault();
        $('o-ferdig').disabled = true;
        $('o-feil').hidden = true;
        try {
            skilt = (await api('/api/eier', 'PATCH', {
                navn: $('o-navn').value,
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

    $('a-ar').addEventListener('change', () => byttAr(Number($('a-ar').value)));
    $('a-forord').addEventListener('input', () => {
        arbok.valg.forord = $('a-forord').value;
        endret();
    });
    $('a-lukk').addEventListener('click', () => $('a-stor').close());
    $('a-stor').addEventListener('click', (hendelse) => {
        if (hendelse.target === $('a-stor')) $('a-stor').close();
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) lagreNa();
    });

    $('kopier').addEventListener('click', () => {
        navigator.clipboard.writeText($('lenke').textContent).then(() => { $('kopier').textContent = 'Kopiert'; });
    });

    start();
})();
