(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    let nokkel = location.hash.slice(1);
    const dato = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' });
    // Når gjesten var der: en dag, eller fra og til.
    const dag = (iso) => new Date(iso + 'T12:00:00Z');
    const opphold = (h, format) => (h.datoTil && h.datoTil > h.datoFra
        ? format.formatRange(dag(h.datoFra), dag(h.datoTil))
        : format.format(dag(h.datoFra)));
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
    let epostAktiv = false;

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
        } catch {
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
            } catch {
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
        ark.append(el('p', 'ark__dato', opphold(h, dato)));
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

    const arAv = (h) => Number(h.datoFra.slice(0, 4));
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
                id: h.id, navn: h.navn, tekst: h.tekst, tur: h.tur, opprettet: h.opprettet, datoFra: h.datoFra, datoTil: h.datoTil,
                bilde: h.bilde ? malFor(h.id) : null, kilde: h.bilde
            }));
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
            } catch {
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
                el('p', 'valgrad__hvem', h.navn + ' · ' + opphold(h, kortDato)),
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
            arbok.sider = null;
            tegnSum();
            $('a-oppsummering').textContent = '';
            $('a-advarsler').hidden = true;
            $('a-bok').replaceChildren();
            return;
        }
        const { plan, omslag, omslagsplan } = resultat;
        arbok.sider = plan.innsider;
        tegnSum();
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
        $('b-takk').hidden = true;
        bestilling.visSkjema = false;
        tegnArbok();
        tegnBestilling();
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
            arbok.laster = import('/arbok/visning.js?v=3').then(async (modul) => {
                arbok.fonter = await modul.lastFonter();
                arbok.visning = modul;
            });
        }
        try {
            await arbok.laster;
        } catch {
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
        hentBestillinger();
    }

    // ---------- Bestilling ----------

    const STATUS = {
        venter_betaling: 'Venter på betaling',
        betalt: 'Betalt. Boka blir sendt til trykk.',
        sendt_til_trykk: 'Boka er sendt til trykk.',
        sendt: 'Boka er sendt i posten.'
    };
    const ADRESSEFELT = ['fornavn', 'etternavn', 'adresse1', 'adresse2', 'postnummer', 'poststed', 'epost', 'telefon'];
    const bestilling = { data: null, visSkjema: false };
    const kr = (n) => n.toLocaleString('nb-NO') + ' kr';

    async function hentBestillinger() {
        try {
            bestilling.data = await api('/api/eier/bestilling');
        } catch (e) {
            bestilling.data = null;
            $('b-lukket').textContent = e.message;
            $('b-lukket').hidden = false;
            $('b-skjema').hidden = true;
            $('b-betaling').hidden = true;
            return;
        }
        Object.assign(PRIS, bestilling.data.pris);
        tegnBestilling();
    }

    function tegnBestilling() {
        const d = bestilling.data;
        if (!d) return;
        const aret = d.bestillinger.filter((b) => b.ar === arbok.ar && b.status !== 'kansellert');
        const linjer = aret.map((b) => {
            const li = el('li');
            const test = b.betaling === 'test' && b.status !== 'venter_betaling' ? ' (testbetaling)' : '';
            li.append(
                el('b', null, 'Bestilling ' + b.nr),
                el('span', null, ' · ' + dato.format(new Date(b.opprettet)) + ' · ' + flertall(b.antall, 'bok', 'bøker') + ' · ' + kr(b.belop)),
                el('span', 'bestillinger__status', STATUS[b.status] + test)
            );
            return li;
        });
        const bestilt = aret.some((b) => b.status !== 'venter_betaling');
        if (bestilt) {
            linjer.push(el('li', 'bestillinger__merk', 'Endringer du gjør nå, gjelder ikke boka du har bestilt.'));
        }
        $('b-liste').replaceChildren(...linjer);
        $('b-liste').hidden = !linjer.length;

        const venter = aret.find((b) => b.status === 'venter_betaling');
        $('b-lukket').textContent = 'Bestilling er ikke åpnet ennå. Valgene dine er lagret og brukes når boka trykkes.';
        $('b-lukket').hidden = d.apen;
        $('b-skjema').hidden = !d.apen || !!venter || (bestilt && !bestilling.visSkjema);
        $('b-mer-rad').hidden = !d.apen || !!venter || !bestilt || bestilling.visSkjema;
        $('b-betaling').hidden = !d.apen || !venter;
        if (venter) {
            const a = venter.adresse;
            $('b-betaling-tekst').textContent = 'Bestilling ' + venter.nr + ': ' + flertall(venter.antall, 'bok', 'bøker') + ' med '
                + venter.sider + ' sider, sendes til ' + a.fornavn + ' ' + a.etternavn + ', ' + a.postnummer + ' ' + a.poststed + '.';
            $('b-betal').textContent = 'Betal ' + kr(venter.belop) + ' (test)';
            $('b-betal').dataset.nr = String(venter.nr);
        }
        // Adressen fra forrige bestilling fylles inn, så eieren slipper å skrive den på nytt.
        const forrige = d.bestillinger.find((b) => b.adresse && b.adresse.fornavn);
        if (forrige && ADRESSEFELT.every((f) => !$('b-' + f).value)) {
            ADRESSEFELT.forEach((f) => { $('b-' + f).value = forrige.adresse[f] || ''; });
        }
        if (!$('b-antall').options.length) {
            for (let n = 1; n <= d.pris.maksAntall; n++) {
                const valg = el('option', null, String(n));
                valg.value = String(n);
                $('b-antall').append(valg);
            }
        }
        tegnSum();
    }

    function tegnSum() {
        if (!bestilling.data) return;
        const antall = Number($('b-antall').value) || 1;
        $('b-videre').disabled = !arbok.sider;
        $('b-sum').textContent = arbok.sider
            ? flertall(antall, 'bok', 'bøker') + ' med ' + arbok.sider + ' sider: ' + kr(pris(arbok.sider) * antall + (PRIS.frakt || 0))
                + (PRIS.frakt ? ' med frakt' : ', frakt er med')
            : 'Boka kan ikke bestilles før feilen over er rettet.';
    }

    // Delene i gjestemappa: overskrift, hjelpetekst og et eksempel. Nøklene er de samme som DELER i src/info.js.
    const GRUPPER = [
        ['Ankomst og avreise', ['ankomst', 'parkering', 'avreise']],
        ['I boligen', ['wifi', 'tv', 'vask', 'torke', 'varme', 'avfall', 'regler']],
        ['I nærområdet', ['turer', 'transport', 'butikker']],
        ['Kontakt', ['kontakt']]
    ];
    const DELER = {
        ankomst: ['Innsjekk og utsjekk', 'Tider, nøkkel og hvordan gjestene kommer inn.', 'Nøkkelen ligger i nøkkelboksen til høyre for døra. Koden får dere på SMS dagen før.'],
        parkering: ['Parkering', 'Hvor gjestene kan stå, og hva det koster.', 'Dere kan parkere på plassen foran huset. Ikke stå foran garasjen til naboen.'],
        avreise: ['Før dere drar', 'Det gjestene skal gjøre ved utsjekk.', 'Ta med søppelet, start oppvaskmaskinen og legg nøkkelen tilbake i nøkkelboksen.'],
        wifi: ['Wifi', 'Nettverk og passord. Gjestene kan kopiere passordet.', 'Ruteren står i gangen. Skru den av og på hvis nettet faller ut.'],
        tv: ['TV og strømming', 'Fjernkontroller, kanaler og strømmetjenester.', 'Slå på med den svarte fjernkontrollen. Trykk Home og velg NRK TV eller Netflix. Logg ut av egne kontoer før dere drar.'],
        vask: ['Vaskemaskin', 'Programmer og hvor vaskemiddelet står.', 'Vaskemiddel står i skapet over maskinen. Vanlig vask er program Bomull på 40 grader.'],
        torke: ['Tørketrommel', 'Programmer, lofilter og vannbeholder.', 'Tøm lofilteret etter hver tørk. Vannbeholderen øverst til venstre tømmes i vasken.'],
        varme: ['Varme og peis', 'Varmepumpe, ovner, ved og fyring.', 'Varmepumpa styres med fjernkontrollen på veggen. Ved ligger i boden, og spjeldet skal stå åpent når dere fyrer.'],
        avfall: ['Søppel og kildesortering', 'Hva som skal hvor, og når det hentes.', 'Restavfall og matavfall i den grønne dunken ved porten. Plast skylles og legges i egen pose.'],
        regler: ['Husregler', 'Røyking, husdyr, ro og antall gjester.', 'Ingen røyking inne. Ro i huset etter kl. 23. Husdyr etter avtale.'],
        turer: ['Turer i nærheten', 'Turer, badeplasser og utsiktspunkter.', 'Fin tur til toppen, to timer tur-retur. Stien starter ved parkeringsplassen.'],
        transport: ['Buss og transport', 'Holdeplasser, rutetider og taxi.', 'Bussen til sentrum går fra holdeplassen 300 meter nedi veien, omtrent en gang i timen.'],
        butikker: ['Butikker og spisesteder', 'Nærmeste butikk, bakeri og steder å spise.', 'Nærmeste butikk ligger fem minutter unna med bil. Bakeriet på brygga åpner kl. 8.'],
        kontakt: ['Kontakt og nødhjelp', 'Hvem gjestene ringer. Vises til alle som skanner skiltet.', 'Ring meg på 900 00 000 hvis noe er galt. Brann 110, politi 112, ambulanse 113.']
    };
    const MAKS = { egne: 8, bilder: 4, lenker: 5 };

    function innfelt(tekst, felt, type, maks) {
        const ramme = el('label', 'felt');
        const inn = el('input');
        inn.type = type;
        if (maks) inn.maxLength = maks;
        inn.dataset.felt = felt;
        inn.autocomplete = 'off';
        ramme.append(el('span', null, tekst), inn);
        return ramme;
    }

    function minibilde(navn, adresse, oppdater) {
        const figur = el('figure', 'minibilde');
        figur.dataset.navn = navn;
        const img = el('img');
        img.src = adresse;
        img.alt = '';
        const fjern = el('button', null, 'Fjern');
        fjern.type = 'button';
        fjern.setAttribute('aria-label', 'Fjern bildet');
        fjern.addEventListener('click', () => {
            figur.remove();
            oppdater();
        });
        figur.append(img, fjern);
        return figur;
    }

    function lenkerad(lenke, oppdater) {
        const rad = el('div', 'lenkerad');
        const tittel = el('input');
        tittel.type = 'text';
        tittel.maxLength = 60;
        tittel.placeholder = 'Navn, for eksempel Busstider';
        tittel.setAttribute('aria-label', 'Navn på lenken');
        tittel.value = lenke.tittel || '';
        const adresse = el('input');
        adresse.type = 'text';
        adresse.inputMode = 'url';
        adresse.maxLength = 500;
        adresse.placeholder = 'Nettadresse, for eksempel akt.no/reise';
        adresse.autocapitalize = 'off';
        adresse.spellcheck = false;
        adresse.setAttribute('aria-label', 'Nettadresse');
        adresse.value = lenke.adresse || '';
        const fjern = el('button', 'knapp lys liten fare', 'Fjern');
        fjern.type = 'button';
        fjern.setAttribute('aria-label', 'Fjern lenken');
        fjern.addEventListener('click', () => {
            rad.remove();
            oppdater();
        });
        rad.append(tittel, adresse, fjern);
        return rad;
    }

    async function lastOppBilde(fil) {
        let blob;
        try {
            blob = await window.krympBilde(fil);
        } catch (e) {
            throw new Error(e.message === 'stort' ? 'Bildet ble for stort. Prøv et annet.' : 'Kunne ikke lese bildet. Prøv et annet.');
        }
        let svar;
        try {
            svar = await fetch('/api/eier/bilde', { method: 'POST', headers: { Authorization: 'Bearer ' + nokkel, 'Content-Type': 'image/jpeg' }, body: blob });
        } catch {
            throw new Error('Fikk ikke kontakt. Sjekk dekningen og prøv igjen.');
        }
        const data = await svar.json().catch(() => ({}));
        if (!svar.ok) throw new Error(data.feil || 'Noe gikk galt. Prøv igjen.');
        return { navn: data.navn, adresse: URL.createObjectURL(blob) };
    }

    // Feltene til en del: det som er særegent for typen, så forklaring, bilder og lenker.
    function delInnhold(type, del, eksempel) {
        const boks = el('div', 'del__innhold');
        if (type === 'eget') {
            const tittel = innfelt('Overskrift', 'tittel', 'text', 60);
            tittel.querySelector('input').placeholder = 'Badstua';
            boks.append(tittel);
        }
        if (type === 'ankomst') {
            const tider = el('div', 'rad');
            tider.append(innfelt('Innsjekk fra', 'innsjekk', 'time'), innfelt('Utsjekk innen', 'utsjekk', 'time'));
            boks.append(tider);
        }
        if (type === 'wifi') {
            const passord = innfelt('Passord', 'passord', 'text', 80);
            passord.querySelector('span').append(' ', el('small', null, '(vises til alle som skanner skiltet)'));
            passord.querySelector('input').autocapitalize = 'off';
            passord.querySelector('input').spellcheck = false;
            boks.append(innfelt('Navn på nettverket', 'navn', 'text', 80), passord);
        }

        const tekst = el('label', 'felt');
        const tekstfelt = el('textarea');
        tekstfelt.maxLength = 1500;
        tekstfelt.dataset.felt = 'tekst';
        tekstfelt.placeholder = eksempel;
        const merkelapp = el('span', null, type === 'wifi' ? 'Mer om nettet ' : 'Forklaring');
        if (type === 'wifi') merkelapp.append(el('small', null, '(valgfritt)'));
        tekst.append(merkelapp, tekstfelt);

        const bilder = el('div', 'del__bilder');
        const lenker = el('div', 'del__lenker');
        const feil = el('p', 'del__feil');
        feil.setAttribute('role', 'alert');
        const knapper = el('div', 'del__knapper');
        const nyttBilde = el('label', 'knapp lys liten', 'Legg til bilde');
        const fil = el('input');
        fil.type = 'file';
        fil.accept = 'image/*';
        nyttBilde.append(fil);
        const nyLenke = el('button', 'knapp lys liten', 'Legg til lenke');
        nyLenke.type = 'button';
        knapper.append(nyttBilde, nyLenke);

        const oppdater = () => {
            bilder.hidden = !bilder.children.length;
            nyttBilde.hidden = bilder.children.length >= MAKS.bilder;
            nyLenke.hidden = lenker.children.length >= MAKS.lenker;
        };
        fil.addEventListener('change', async () => {
            const valgt = fil.files[0];
            fil.value = '';
            if (!valgt) return;
            feil.textContent = '';
            nyttBilde.firstChild.textContent = 'Laster opp ...';
            try {
                const bilde = await lastOppBilde(valgt);
                bilder.append(minibilde(bilde.navn, bilde.adresse, oppdater));
            } catch (e) {
                feil.textContent = e.message;
            }
            nyttBilde.firstChild.textContent = 'Legg til bilde';
            oppdater();
        });
        nyLenke.addEventListener('click', () => {
            const rad = lenkerad({}, oppdater);
            lenker.append(rad);
            oppdater();
            rad.querySelector('input').focus();
        });

        boks.append(tekst, bilder, lenker, feil, knapper);
        boks.querySelectorAll('[data-felt]').forEach((felt) => { felt.value = del[felt.dataset.felt] || ''; });
        (del.bilder || []).forEach((navn) => bilder.append(minibilde(navn, '/api/skilt/' + skilt.kode + '/bilde/' + navn, oppdater)));
        (del.lenker || []).forEach((lenke) => lenker.append(lenkerad(lenke, oppdater)));
        oppdater();
        return boks;
    }

    // En fast del med avkrysning. Innholdet vises når den er krysset av.
    function fastDel(type, del) {
        const [tittel, hjelp, eksempel] = DELER[type];
        const rad = el('div', 'del');
        rad.dataset.type = type;
        const kryss = el('label', 'kryss');
        const boks = el('input');
        boks.type = 'checkbox';
        boks.checked = !!del;
        const tekst = el('span', null, tittel);
        tekst.append(el('small', null, hjelp));
        kryss.append(boks, tekst);
        const innhold = delInnhold(type, del || {}, eksempel);
        innhold.hidden = !del;
        boks.addEventListener('change', () => { innhold.hidden = !boks.checked; });
        rad.append(kryss, innhold);
        return rad;
    }

    function egenDel(del) {
        const rad = el('div', 'del');
        rad.dataset.type = 'eget';
        const innhold = delInnhold('eget', del, 'Badstua står klar til bruk. Skru på ovnen en time før.');
        const fjern = el('button', 'knapp lys liten fare', 'Fjern punktet');
        fjern.type = 'button';
        fjern.addEventListener('click', () => {
            rad.remove();
            visNyttPunkt();
        });
        innhold.querySelector('.del__knapper').append(fjern);
        rad.append(innhold);
        return rad;
    }

    function visNyttPunkt() {
        $('nytt-punkt').hidden = $('i-egne').children.length >= MAKS.egne;
    }

    function lesDel(rad) {
        const del = {
            type: rad.dataset.type,
            bilder: [...rad.querySelectorAll('.minibilde')].map((bilde) => bilde.dataset.navn),
            lenker: [...rad.querySelectorAll('.lenkerad')].map((lenke) => ({ tittel: lenke.children[0].value, adresse: lenke.children[1].value }))
        };
        rad.querySelectorAll('[data-felt]').forEach((felt) => { del[felt.dataset.felt] = felt.value; });
        return del;
    }

    function fyllInnstillinger() {
        const info = skilt.info;
        $('i-navn').value = skilt.navn;
        $('i-velkomst').value = info.velkomst || '';
        $('i-gjestebok').checked = skilt.gjestebok;
        $('i-epost').value = skilt.epost;
        $('i-varsle').checked = skilt.varsle;
        $('i-tips').checked = skilt.tipsArbok;
        $('i-tips-rad').hidden = skilt.type === 'utleie';
        $('i-epost-snart').hidden = epostAktiv;
        $('i-utleie').hidden = skilt.type !== 'utleie';
        if (skilt.type !== 'utleie') return;
        const deler = info.deler || [];
        $('i-deler').replaceChildren(...GRUPPER.flatMap(([navn, typer]) => [
            el('h3', 'gruppe', navn),
            ...typer.map((type) => fastDel(type, deler.find((del) => del.type === type)))
        ]));
        $('i-egne').replaceChildren(...deler.filter((del) => del.type === 'eget').map(egenDel));
        visNyttPunkt();
    }

    function lesInnstillinger() {
        const info = { velkomst: $('i-velkomst').value };
        if (skilt.type === 'utleie') {
            const valgte = [...$('i-deler').querySelectorAll('.del')].filter((rad) => rad.querySelector('.kryss input').checked);
            info.deler = [...valgte, ...$('i-egne').children].map(lesDel);
        }
        return {
            navn: $('i-navn').value,
            gjestebok: $('i-gjestebok').checked,
            epost: $('i-epost').value,
            varsle: $('i-varsle').checked,
            tipsArbok: $('i-tips').checked,
            info
        };
    }

    // Oversettelsen gjøres etter at det er lagret. Spør til den er ferdig, og si fra hvis den ikke blir det.
    let oversettelse = 0;
    async function ventPaOversettelse() {
        const denne = ++oversettelse;
        for (let runde = 0; runde < 12; runde++) {
            await new Promise((ferdig) => setTimeout(ferdig, 3000));
            if (denne !== oversettelse) return;
            let data;
            try {
                data = await api('/api/eier');
            } catch {
                continue;
            }
            if (denne !== oversettelse) return;
            if (!data.uoversatt) {
                skilt.info = data.skilt.info;
                $('lagret').textContent = 'Lagret. Gjestene kan lese teksten på norsk, engelsk og tysk.';
                return;
            }
        }
        $('lagret').textContent = 'Lagret. Noe av teksten er ikke oversatt til engelsk og tysk ennå, så gjestene ser den på norsk. Trykk Lagre igjen om litt.';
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

    // En lenke fra e-post (#inn=...) byttes mot en ny eiernøkkel, som så står i adressen.
    async function loggInn(token) {
        const svar = await fetch('/api/eier/inn', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) })
            .catch(() => { throw new Error('Fikk ikke kontakt. Sjekk dekningen og prøv igjen.'); });
        const data = await svar.json().catch(() => ({}));
        if (!svar.ok) throw new Error(data.feil || 'Noe gikk galt. Prøv igjen.');
        nokkel = data.nokkel;
        history.replaceState(null, '', '#' + nokkel);
        $('innlogget').hidden = false;
    }

    function visGlemt(melding) {
        $('melding').textContent = melding;
        $('glemt').hidden = false;
    }

    async function start() {
        if (nokkel.startsWith('inn=')) {
            try {
                await loggInn(nokkel.slice(4));
            } catch (e) {
                history.replaceState(null, '', location.pathname);
                visGlemt(e.message);
                return;
            }
        }
        if (!/^[A-Za-z0-9_-]{40,64}$/.test(nokkel)) {
            visGlemt('Åpne eiersiden ved å skanne QR-koden på eierkortet.');
            return;
        }
        let data;
        try {
            data = await api('/api/eier');
        } catch (e) {
            if (e.message === 'Ugyldig eiernøkkel.') visGlemt('Denne eierlenken virker ikke. Bruk QR-koden på eierkortet.');
            else $('melding').textContent = e.message;
            return;
        }
        skilt = data.skilt;
        hilsener = data.hilsener;
        iAr = data.iAr;
        grense = data.grense;
        epostAktiv = data.epostAktiv;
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
        $('o-epost').value = skilt.epost;
        $('o-tips').checked = skilt.tipsArbok;
        $('o-tips-rad').hidden = skilt.type === 'utleie';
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
                epost: $('o-epost').value,
                tipsArbok: $('o-tips').checked,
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

    $('glemt').addEventListener('submit', async (hendelse) => {
        hendelse.preventDefault();
        if (!$('glemt').reportValidity()) return;
        $('g-send').disabled = true;
        $('g-svar').className = 'varsel';
        try {
            const svar = await fetch('/api/eier/glemt', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ epost: $('g-epost').value })
            }).catch(() => { throw new Error('Fikk ikke kontakt. Sjekk dekningen og prøv igjen.'); });
            const data = await svar.json().catch(() => ({}));
            if (!svar.ok) throw new Error(data.feil || 'Noe gikk galt. Prøv igjen.');
            $('g-svar').textContent = 'Hvis e-posten hører til et skilt, får du en lenke i løpet av et par minutter. Sjekk søppelposten hvis den ikke kommer.';
        } catch (e) {
            $('g-svar').className = 'varsel feil';
            $('g-svar').textContent = e.message;
            $('g-send').disabled = false;
        }
        $('g-svar').hidden = false;
    });

    document.querySelectorAll('.faner button').forEach((fane) => {
        fane.addEventListener('click', () => {
            visFane(fane.dataset.fane);
            if (fane.dataset.fane === 'hilsener') oppdater();
        });
    });
    // Ny nøkkel eller innloggingslenke i adressen mens siden er åpen: start på nytt med den.
    window.addEventListener('hashchange', () => location.reload());
    document.addEventListener('visibilitychange', oppdater);
    window.addEventListener('focus', oppdater);
    setInterval(oppdater, 60000);

    $('nytt-punkt').addEventListener('click', () => {
        if ($('i-egne').children.length >= MAKS.egne) return;
        const rad = egenDel({});
        $('i-egne').append(rad);
        visNyttPunkt();
        rad.querySelector('input').focus();
    });

    $('innstillinger').addEventListener('submit', async (hendelse) => {
        hendelse.preventDefault();
        $('lagre').disabled = true;
        $('lagret').className = 'varsel';
        oversettelse++;
        try {
            const svar = await api('/api/eier', 'PATCH', lesInnstillinger());
            skilt = svar.skilt;
            tegnSkilt();
            fyllInnstillinger();
            if (svar.oversetter) {
                $('lagret').textContent = 'Lagret. Oversetter til engelsk og tysk ...';
                ventPaOversettelse();
            } else {
                $('lagret').textContent = svar.uoversatt
                    ? 'Lagret. Teksten er ikke oversatt til engelsk og tysk ennå, så gjestene ser den på norsk. Trykk Lagre igjen om litt.'
                    : 'Lagret.';
            }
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
    $('b-antall').addEventListener('change', tegnSum);
    $('b-mer').addEventListener('click', () => {
        bestilling.visSkjema = true;
        $('b-takk').hidden = true;
        tegnBestilling();
        $('b-antall').focus();
    });
    $('b-skjema').addEventListener('submit', async (hendelse) => {
        hendelse.preventDefault();
        $('b-feil').hidden = true;
        if (!$('b-skjema').reportValidity() || !arbok.sider) return;
        $('b-videre').disabled = true;
        try {
            await lagreNa();
            if (arbok.ventende) throw new Error('Valgene dine for boka er ikke lagret. Prøv igjen.');
            const adresse = {};
            ADRESSEFELT.forEach((f) => { adresse[f] = $('b-' + f).value; });
            await api('/api/eier/bestilling', 'POST', {
                ar: arbok.ar, antall: Number($('b-antall').value), sider: arbok.sider, godkjent: $('b-godkjent').checked, adresse
            });
            $('b-godkjent').checked = false;
            bestilling.visSkjema = false;
            await hentBestillinger();
            $('b-kort').scrollIntoView({ block: 'start' });
        } catch (e) {
            $('b-feil').textContent = e.message;
            $('b-feil').hidden = false;
        }
        $('b-videre').disabled = !arbok.sider;
    });
    $('b-betal').addEventListener('click', async () => {
        $('b-betal').disabled = true;
        $('b-betaling-feil').hidden = true;
        try {
            const svar = await api('/api/eier/bestilling/' + $('b-betal').dataset.nr + '/betal', 'POST');
            await hentBestillinger();
            $('b-takk').textContent = 'Takk! Bestilling ' + svar.bestilling.nr + ' er betalt med testbetaling. Du ser statusen her på eiersiden.';
            $('b-takk').hidden = false;
        } catch (e) {
            $('b-betaling-feil').textContent = e.message;
            $('b-betaling-feil').hidden = false;
        }
        $('b-betal').disabled = false;
    });
    $('b-avbryt').addEventListener('click', async () => {
        if (!confirm('Avbryte bestillingen?')) return;
        $('b-betaling-feil').hidden = true;
        try {
            await api('/api/eier/bestilling/' + $('b-betal').dataset.nr, 'DELETE');
            await hentBestillinger();
        } catch (e) {
            $('b-betaling-feil').textContent = e.message;
            $('b-betaling-feil').hidden = false;
        }
    });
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
