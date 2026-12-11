// Kontoret: kvitteringer, regnskap og bestillinger på telefonen. Bare for deg, innlogget med Cloudflare Access.
// Alt som kommer fra databasen, settes inn med textContent.

const $ = (id) => document.getElementById(id);
const FANER = ['kvittering', 'regnskap', 'bestillinger'];
const BRUK = { hytte: 'Hytte', bat: 'Båt', utleie: 'Utleie' };
const STATUS = { venter_betaling: 'Venter på betaling', betalt: 'Betalt', sendt_til_trykk: 'Sendt til trykk', sendt: 'Sendt', kansellert: 'Avbrutt' };
const BETALING_KJOP = ['konto', 'privat', 'kort', 'vipps'];
const BETALING_SALG = ['vipps', 'kort', 'konto'];
const BILDER = ['.jpg', '.png', '.webp'];

const idag = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Oslo' }).format(new Date());
const iAr = () => Number(idag().slice(0, 4));

const tilstand = {
    fane: 'kvittering',
    ar: iAr(),
    regnskap: null,
    iAr: null,
    bestillinger: null,
    skjema: null,
    sett: { forhand: Number(localStorage.getItem('kontor-sett-forhand') || 0), arbok: Number(localStorage.getItem('kontor-sett-arbok') || 0) }
};

function el(tag, egenskaper = {}, ...barn) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(egenskaper)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'klasse') e.className = v;
        else if (k === 'tekst') e.textContent = v;
        else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? '' : v);
    }
    for (const b of barn.flat(Infinity)) if (b !== null && b !== undefined && b !== false) e.append(b);
    return e;
}

const kr = (ore) => (ore / 100).toLocaleString('nb-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr';
const krHele = (ore) => Math.round(ore / 100).toLocaleString('nb-NO') + ' kr';
const dag = (dato) => new Date(dato + 'T12:00:00Z').toLocaleDateString('nb-NO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const tid = (iso) => new Date(iso).toLocaleString('nb-NO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo' });

// Kall til API-et. Er innloggingen i Access gått ut, svarer Access med en omdirigering, og da vises «Logg inn».
async function api(sti, valg = {}) {
    let svar;
    try {
        svar = await fetch('/api/kontor/' + sti, { ...valg, redirect: 'manual', credentials: 'same-origin' });
    } catch {
        throw new Error('Fikk ikke kontakt. Sjekk nettet og prøv igjen.');
    }
    if (svar.type === 'opaqueredirect' || svar.status === 401) {
        $('innlogging').hidden = false;
        throw new Error('Du må logge inn på nytt.');
    }
    const data = await svar.json().catch(() => ({}));
    if (!svar.ok) {
        const feil = new Error(data.feil || 'Noe gikk galt (status ' + svar.status + ').');
        feil.status = svar.status;
        feil.data = data;
        throw feil;
    }
    $('innlogging').hidden = true;
    $('feil-banner').hidden = true;
    return data;
}

function visFeil(e) {
    if ($('innlogging').hidden === false) return;
    $('feil-banner').textContent = e.message;
    $('feil-banner').hidden = false;
}

let beskjedTimer;
function beskjed(tekst) {
    $('beskjed').textContent = tekst;
    $('beskjed').hidden = false;
    clearTimeout(beskjedTimer);
    beskjedTimer = setTimeout(() => { $('beskjed').hidden = true; }, 6000);
}

function oppdatert() {
    $('oppdatert').textContent = 'Oppdatert ' + new Date().toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });
}

// Faner

function visFane(navn) {
    if (!FANER.includes(navn)) navn = 'kvittering';
    if (tilstand.fane === 'bestillinger' && navn !== 'bestillinger') merkSett();
    tilstand.fane = navn;
    for (const f of FANER) $('fane-' + f).hidden = f !== navn;
    for (const b of document.querySelectorAll('.faner button')) b.setAttribute('aria-current', b.dataset.fane === navn ? 'page' : 'false');
    history.replaceState(history.state, '', '#' + navn);
    window.scrollTo(0, 0);
    if (navn === 'regnskap') hentRegnskap();
    if (navn === 'bestillinger') hentBestillinger();
}

// Regnskap

async function hentRegnskap() {
    try {
        const data = await api('bilag?ar=' + tilstand.ar);
        tilstand.regnskap = data;
        if (data.ar === iAr()) tilstand.iAr = data;
        visRegnskap();
        visSist();
        oppdatert();
    } catch (e) {
        visFeil(e);
    }
}

async function hentIAr() {
    try {
        tilstand.iAr = await api('bilag?ar=' + iAr());
        visSist();
        oppdatert();
    } catch (e) {
        visFeil(e);
    }
}

function tallKort(navn, verdi, ekstra, viktig) {
    return el('div', { klasse: viktig ? 'viktig' : null },
        el('span', { klasse: 'navn', tekst: navn + (ekstra ? ' (' + ekstra + ')' : '') }),
        el('span', { klasse: 'verdi', tekst: krHele(verdi) }));
}

function visRegnskap() {
    const r = tilstand.regnskap;
    if (!r) return;
    $('ar').textContent = r.ar;
    $('ar-neste').disabled = r.ar >= iAr();
    $('ar-forrige').disabled = r.ar <= 2024;
    $('tall').replaceChildren(
        tallKort('Inntekter', r.sum.inntekt),
        tallKort('Kostnader', r.sum.kostnad),
        tallKort(r.sum.overskudd < 0 ? 'Underskudd' : 'Overskudd', Math.abs(r.sum.overskudd), null, true),
        tallKort('Sett av til skatt', r.skatt, 'ca. ' + Math.round(r.skattesats * 100) + ' %')
    );
    $('mva').dataset.niva = r.mva.niva;
    $('mva-tekst').textContent = r.mva.tekst;
    $('mva-maaler').style.width = Math.min(100, (r.mva.salg12 / r.mva.grense) * 100) + '%';
    $('bilagliste').replaceChildren(...r.bilag.map((b) => bilagRad(b, r)));
    $('bilag-tom').hidden = r.bilag.length > 0;
}

function visSist() {
    const r = tilstand.iAr;
    if (!r) return;
    const sist = r.bilag.slice(0, 5);
    $('sist').replaceChildren(...sist.map((b) => bilagRad(b, r)));
    $('sist-tom').hidden = sist.length > 0;
}

function bilagRad(b, r) {
    const fortegn = b.inntekt ? b.belop : -b.belop;
    const kategori = r.kategorier[b.kategori]?.navn || b.kategori;
    const under = ['#' + b.nr, dag(b.dato), kategori, b.fil ? 'kvittering' : null, b.rettet ? 'opphevet' : null].filter(Boolean).join(' · ');
    return el('li', {}, el('button', { type: 'button', klasse: 'rad' + (b.rettet ? ' rettet' : ''), onclick: () => visBilag(b, r) },
        el('span', { klasse: 'rad-hoved' }, el('span', { klasse: 'rad-tittel', tekst: b.tekst }), el('span', { klasse: 'rad-under', tekst: under })),
        el('span', { klasse: 'rad-belop' + (fortegn > 0 ? ' pluss' : ''), tekst: (fortegn > 0 ? '+' : '') + kr(fortegn) })));
}

function visBilag(b, r) {
    const k = r.kategorier[b.kategori];
    $('d-tittel').textContent = 'Bilag ' + b.nr;
    const innhold = [];
    if (b.fil) {
        const url = '/api/kontor/bilag/' + b.nr + '/fil';
        if (BILDER.includes(b.fil)) {
            innhold.push(el('a', { href: url, target: '_blank', rel: 'noopener' }, el('img', { src: url, klasse: 'kvittering-bilde', alt: 'Kvitteringen til bilag ' + b.nr })));
        } else {
            innhold.push(el('p', {}, el('a', { href: url, klasse: 'knapp sekundar', tekst: 'Last ned kvitteringen (' + b.fil.slice(1).toUpperCase() + ')' })));
        }
    }
    const felt = [
        ['Dato', dag(b.dato)],
        [b.inntekt ? 'Solgt' : 'Kjøpt', b.tekst],
        ['Beløp', kr(b.belop)],
        ['Kategori', (k ? k.navn + ' (konto ' + k.konto + ')' : b.kategori)],
        ['Betalt med', r.betaling[b.betaling] || b.betaling],
        b.motpart && [b.inntekt ? 'Kunde' : 'Hvor', b.motpart],
        b.referanse && ['Referanse', b.referanse],
        b.retter && ['Retter', 'bilag ' + b.retter],
        b.rettet && ['Status', 'Opphevet av en retting']
    ].filter(Boolean);
    innhold.push(el('dl', { klasse: 'fakta' }, felt.map(([navn, verdi]) => [el('dt', { tekst: navn }), el('dd', { tekst: verdi })])));
    if (!b.retter && !b.rettet) innhold.push(rettSkjema(b));
    $('d-innhold').replaceChildren(...innhold);
    apneArk($('detalj'));
}

function rettSkjema(b) {
    const grunn = el('input', { id: 'd-grunn', maxlength: '150', autocomplete: 'off', required: true });
    const feil = el('p', { klasse: 'feilmelding', role: 'alert', hidden: true });
    const knapp = el('button', { type: 'submit', klasse: 'knapp bred sekundar', tekst: 'Opphev bilaget' });
    const skjema = el('form', { novalidate: true },
        el('h3', { tekst: 'Er bilaget feil?' }),
        el('p', { klasse: 'hjelp', tekst: 'Bilaget blir stående, men et nytt bilag med motsatt beløp opphever det. Etterpå fører du det riktige som et nytt bilag.' }),
        el('label', { klasse: 'felt' }, el('span', { tekst: 'Hvorfor er det feil?' }), grunn),
        feil, knapp);
    skjema.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!grunn.value.trim()) {
            feil.textContent = 'Skriv kort hvorfor, for eksempel «Feil beløp».';
            feil.hidden = false;
            return;
        }
        knapp.disabled = true;
        try {
            const svar = await api('bilag/' + b.nr + '/rett', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ grunn: grunn.value.trim() })
            });
            $('detalj').close();
            beskjed('Bilag ' + b.nr + ' er opphevet med bilag ' + svar.nr + '. Før det riktige som et nytt bilag.');
            oppdaterAlt();
        } catch (err) {
            feil.textContent = err.message;
            feil.hidden = false;
            knapp.disabled = false;
        }
    });
    return skjema;
}

// Skjemaet for kjøp og salg

function lesBelop(tekst) {
    const t = String(tekst || '').replace(/[\s ]/g, '').replace(',', '.');
    return /^\d{1,9}(\.\d{1,2})?$/.test(t) && Number(t) > 0 ? Math.round(Number(t) * 100) : null;
}

function betalingsvalg(valg, standard) {
    const navn = (tilstand.iAr || tilstand.regnskap)?.betaling || { vipps: 'Vipps', kort: 'kort', konto: 'foretakets konto', privat: 'egne penger' };
    $('s-betaling').replaceChildren(...valg.map((v) => el('label', {},
        el('input', { type: 'radio', name: 'betaling', value: v, checked: v === standard }),
        el('span', { tekst: navn[v].charAt(0).toUpperCase() + navn[v].slice(1) }))));
}

function kategorivalg() {
    const kategorier = (tilstand.iAr || tilstand.regnskap)?.kategorier || {};
    const forrige = localStorage.getItem('kontor-kategori');
    $('s-kategori').replaceChildren(el('option', { value: '', tekst: 'Velg kategori' }),
        ...Object.entries(kategorier).filter(([, k]) => !k.inntekt).map(([nokkel, k]) => el('option', {
            value: nokkel, selected: nokkel === forrige, tekst: k.navn + (k.eksempel ? ' (' + k.eksempel + ')' : '')
        })));
}

function apneSkjema(modus, forvalg = {}) {
    const salg = modus === 'salg';
    tilstand.skjema = { modus, fil: forvalg.fil || null, forhand: forvalg.forhand || null, bestilling: forvalg.bestilling || null, likevel: false };
    $('s-tittel').textContent = salg ? 'Nytt salg' : 'Nytt kjøp';
    $('s-tekst-navn').textContent = salg ? 'Hva er solgt' : 'Hva er kjøpt';
    $('s-motpart-navn').replaceChildren(salg ? 'Kunde ' : 'Butikk eller nettside ', el('small', { tekst: '(valgfritt)' }));
    $('s-kategori-felt').hidden = salg;
    $('s-salg').hidden = !salg;
    if (!salg) kategorivalg();
    betalingsvalg(salg ? BETALING_SALG : BETALING_KJOP, salg ? null : localStorage.getItem('kontor-betalt'));
    $('s-belop').value = forvalg.belop || '';
    $('s-tekst').value = forvalg.tekst || '';
    $('s-motpart').value = forvalg.motpart || '';
    $('s-dato').value = idag();
    $('s-dato').max = idag();
    $('s-ref').value = '';
    $('s-gebyr').value = '';
    $('s-feil').hidden = true;

    const fil = tilstand.skjema.fil;
    if ($('s-img').src) URL.revokeObjectURL($('s-img').src);
    $('s-img').removeAttribute('src');
    $('s-bilde').hidden = !fil;
    if (fil) {
        const bilde = fil.type.startsWith('image/') && fil.type !== 'image/heic';
        $('s-img').hidden = !bilde;
        if (bilde) $('s-img').src = URL.createObjectURL(fil);
        $('s-filnavn').textContent = bilde ? '' : (fil.name || 'Kvittering') + ' (' + Math.ceil(fil.size / 1024) + ' kB)';
    }
    visSteg(1);
    apneArk($('skjema'));
    if (!forvalg.belop) setTimeout(() => $('s-belop').focus(), 50);
}

function visSteg(nr) {
    $('s-steg1').hidden = nr !== 1;
    $('s-steg2').hidden = nr !== 2;
    $('skjema').scrollTop = 0;
}

// Det som skal lagres, eller en feilmelding.
function lesSkjema() {
    const s = tilstand.skjema;
    const salg = s.modus === 'salg';
    const belop = lesBelop($('s-belop').value);
    if (!belop) return { feil: 'Skriv beløpet, for eksempel 349,50.' };
    const tekst = $('s-tekst').value.trim();
    if (!tekst) return { feil: salg ? 'Skriv hva som er solgt.' : 'Skriv hva som er kjøpt.' };
    const kategori = salg ? 'salg' : $('s-kategori').value;
    if (!kategori) return { feil: 'Velg en kategori.' };
    const betaling = document.querySelector('#s-betaling input:checked')?.value;
    if (!betaling) return { feil: 'Velg hvordan det ble betalt.' };
    const dato = $('s-dato').value;
    if (!dato || dato > idag()) return { feil: 'Velg en dato som ikke er fram i tid.' };
    const gebyr = salg && $('s-gebyr').value.trim() ? lesBelop($('s-gebyr').value) : null;
    if (salg && $('s-gebyr').value.trim() && !gebyr) return { feil: 'Skriv gebyret som et beløp, for eksempel 10,99.' };
    if (!salg && !s.fil) return { feil: 'Et kjøp trenger et bilde av kvitteringen.' };
    return { kategori, belop, tekst, betaling, dato, gebyr, motpart: $('s-motpart').value.trim(), referanse: salg ? $('s-ref').value.trim() : '' };
}

function oppsummer(v) {
    const r = tilstand.iAr || tilstand.regnskap;
    const salg = v.kategori === 'salg';
    const felt = [
        ['Dato', dag(v.dato)],
        [salg ? 'Solgt' : 'Kjøpt', v.tekst],
        ['Beløp', kr(v.belop)],
        !salg && ['Kategori', r?.kategorier[v.kategori]?.navn || v.kategori],
        ['Betalt med', r?.betaling[v.betaling] || v.betaling],
        v.motpart && [salg ? 'Kunde' : 'Hvor', v.motpart],
        v.referanse && ['Referanse', v.referanse],
        v.gebyr && ['Gebyr', kr(v.gebyr) + ' (eget bilag)'],
        tilstand.skjema.fil && ['Kvittering', 'Ja']
    ].filter(Boolean);
    $('s-oppsummering').replaceChildren(...felt.map(([navn, verdi]) => [el('dt', { tekst: navn }), el('dd', { tekst: verdi })]).flat());
}

async function lagre() {
    const s = tilstand.skjema;
    const v = lesSkjema();
    if (v.feil) return visSteg(1);
    const data = new FormData();
    data.set('kategori', v.kategori);
    data.set('belop', (v.belop / 100).toFixed(2));
    data.set('tekst', v.tekst);
    data.set('betaling', v.betaling);
    data.set('dato', v.dato);
    data.set('motpart', v.motpart);
    data.set('referanse', v.referanse);
    if (v.gebyr) data.set('gebyr', (v.gebyr / 100).toFixed(2));
    if (s.forhand) data.set('forhand', s.forhand);
    if (s.bestilling) data.set('bestilling', s.bestilling);
    if (s.likevel) data.set('likevel', 'ja');
    if (s.fil) data.set('fil', s.fil, s.fil.name || 'kvittering');

    $('s-lagre').disabled = true;
    $('s-lagre').textContent = 'Lagrer ...';
    $('s-feil2').hidden = true;
    try {
        const svar = await api('bilag', { method: 'POST', body: data });
        if (v.kategori !== 'salg') {
            localStorage.setItem('kontor-kategori', v.kategori);
            localStorage.setItem('kontor-betalt', v.betaling);
        }
        $('skjema').close();
        beskjed('Lagret som bilag ' + svar.nr + (svar.gebyr ? ', gebyret som bilag ' + svar.gebyr : '') + '.'
            + (svar.mva.niva !== 'ok' ? ' ' + svar.mva.tekst : ''));
        oppdaterAlt();
    } catch (e) {
        $('s-feil2').textContent = e.message;
        $('s-feil2').hidden = false;
        $('s-likevel').hidden = !(e.status === 409 && e.data?.likevel);
    } finally {
        $('s-lagre').disabled = false;
        $('s-lagre').textContent = 'Lagre bilaget';
    }
}

// Bilder fra kameraet blir gjort mindre før de sendes, så det går fort også på mobilnett. Teksten er fortsatt lett å lese.
async function forminsk(fil) {
    if (!/^image\/(jpeg|png|webp)$/.test(fil.type)) return fil;
    try {
        const bilde = await createImageBitmap(fil);
        const skala = Math.min(1, 2000 / Math.max(bilde.width, bilde.height));
        if (skala === 1 && fil.size < 1500000) return fil;
        const lerret = document.createElement('canvas');
        lerret.width = Math.round(bilde.width * skala);
        lerret.height = Math.round(bilde.height * skala);
        lerret.getContext('2d').drawImage(bilde, 0, 0, lerret.width, lerret.height);
        const blob = await new Promise((ok) => lerret.toBlob(ok, 'image/jpeg', 0.85));
        return blob ? new File([blob], 'kvittering.jpg', { type: 'image/jpeg' }) : fil;
    } catch {
        return fil;
    }
}

// Bestillinger

async function hentBestillinger() {
    try {
        tilstand.bestillinger = await api('bestillinger');
        visBestillinger();
        oppdatert();
    } catch (e) {
        visFeil(e);
    }
}

function merkSett() {
    const d = tilstand.bestillinger;
    if (!d) return;
    tilstand.sett.forhand = Math.max(tilstand.sett.forhand, ...d.forhand.map((f) => f.nr));
    tilstand.sett.arbok = Math.max(tilstand.sett.arbok, ...d.arbok.map((b) => b.nr));
    localStorage.setItem('kontor-sett-forhand', tilstand.sett.forhand);
    localStorage.setItem('kontor-sett-arbok', tilstand.sett.arbok);
    visBestillinger();
}

function merker(liste) {
    const synlige = liste.filter(Boolean);
    return synlige.length ? el('p', { klasse: 'merker' }, synlige.map(([tekst, klasse]) => el('span', { klasse: 'merke' + (klasse ? ' ' + klasse : ''), tekst }))) : null;
}

function forhandKort(f) {
    const ny = f.nr > tilstand.sett.forhand;
    const skilt = BRUK[f.bruk] + ', ' + f.stil + (f.skiltnavn ? ' «' + f.skiltnavn + '»' : '');
    return el('li', { klasse: 'bestilling' + (ny ? ' ny' : '') },
        el('div', { klasse: 'rad-mellom' }, el('h4', { tekst: skilt }), el('span', { klasse: 'liten', tekst: '#' + f.nr + ' · ' + tid(f.opprettet) })),
        el('p', { tekst: f.navn || 'Uten navn' }),
        el('p', {}, el('a', { href: 'mailto:' + f.epost, tekst: f.epost })),
        el('p', { klasse: 'liten', tekst: 'Farger: ' + f.farger + (f.fot ? ', med fot' : '') }),
        merker([ny && ['Ny', 'ny'], f.gave && ['Gave'], f.arbok && ['Vil ha årbok'], f.laget && ['Skilt laget'], f.salg && ['Betalt, bilag ' + f.salg, 'ok']]),
        f.salg ? null : el('button', {
            type: 'button', klasse: 'knapp sekundar', tekst: 'Før betalingen',
            onclick: () => apneSkjema('salg', {
                forhand: f.nr, motpart: f.navn,
                tekst: 'Skilt, ' + BRUK[f.bruk].toLowerCase() + (f.skiltnavn ? ' «' + f.skiltnavn + '»' : '') + (f.fot ? ', med fot' : '')
            })
        }));
}

function arbokKort(b) {
    const ny = b.nr > tilstand.sett.arbok;
    const kanFores = !b.salg && !b.test && ['betalt', 'sendt_til_trykk', 'sendt'].includes(b.status);
    return el('li', { klasse: 'bestilling' + (ny ? ' ny' : '') },
        el('div', { klasse: 'rad-mellom' }, el('h4', { tekst: 'Årboka ' + b.ar + (b.skiltnavn ? ' · ' + b.skiltnavn : '') }), el('span', { klasse: 'liten', tekst: '#' + b.nr + ' · ' + tid(b.opprettet) })),
        el('p', { tekst: [b.navn, b.poststed].filter(Boolean).join(', ') || 'Uten navn' }),
        b.epost ? el('p', {}, el('a', { href: 'mailto:' + b.epost, tekst: b.epost })) : null,
        el('p', { klasse: 'liten', tekst: b.sider + ' sider, ' + b.antall + ' stk, ' + b.belop.toLocaleString('nb-NO') + ' kr' }),
        merker([ny && ['Ny', 'ny'], [STATUS[b.status] || b.status, b.status === 'sendt' ? 'ok' : null], b.test && ['Testbetaling'], b.salg && ['Ført, bilag ' + b.salg, 'ok']]),
        kanFores ? el('button', {
            type: 'button', klasse: 'knapp sekundar', tekst: 'Før salget',
            onclick: () => apneSkjema('salg', { bestilling: b.nr, motpart: b.navn, belop: String(b.belop), tekst: 'Årboka ' + b.ar + ', ' + b.antall + ' stk' })
        }) : null);
}

function visBestillinger() {
    const d = tilstand.bestillinger;
    if (!d) return;
    $('forhandliste').replaceChildren(...d.forhand.map(forhandKort));
    $('forhand-tom').hidden = d.forhand.length > 0;
    $('arbokliste').replaceChildren(...d.arbok.map(arbokKort));
    $('arbok-tom').hidden = d.arbok.length > 0;
    const nye = d.forhand.filter((f) => f.nr > tilstand.sett.forhand).length + d.arbok.filter((b) => b.nr > tilstand.sett.arbok).length;
    $('nye').textContent = nye;
    $('nye').hidden = nye === 0;
    document.title = (nye ? '(' + nye + ') ' : '') + 'Kontoret · Takk for turen';
}

function oppdaterAlt() {
    hentIAr();
    hentBestillinger();
    if (tilstand.fane === 'regnskap') hentRegnskap();
}

// Arkene (dialogene) lukkes med tilbakeknappen på telefonen, ikke appen.

function apneArk(dialog) {
    if (dialog.open) return;
    dialog.showModal();
    history.pushState({ ark: dialog.id }, '', location.hash);
}

for (const dialog of document.querySelectorAll('dialog.ark')) {
    dialog.addEventListener('close', () => {
        if (history.state?.ark === dialog.id) history.back();
    });
}

window.addEventListener('popstate', () => {
    for (const dialog of document.querySelectorAll('dialog.ark[open]')) dialog.close();
});

// Hendelser

for (const knapp of document.querySelectorAll('.faner button')) knapp.addEventListener('click', () => visFane(knapp.dataset.fane));

for (const id of ['kamera', 'velg-fil']) {
    $(id).addEventListener('change', async (e) => {
        const fil = e.target.files[0];
        e.target.value = '';
        if (!fil) return;
        apneSkjema('kjop', { fil: await forminsk(fil) });
    });
}

$('salg-fra-kvittering').addEventListener('click', () => apneSkjema('salg'));
$('s-lukk').addEventListener('click', () => $('skjema').close());
$('d-lukk').addEventListener('click', () => $('detalj').close());
$('skjema').addEventListener('close', () => {
    if ($('s-img').src) URL.revokeObjectURL($('s-img').src);
});

$('s-steg1').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = lesSkjema();
    if (v.feil) {
        $('s-feil').textContent = v.feil;
        $('s-feil').hidden = false;
        return;
    }
    $('s-feil').hidden = true;
    $('s-feil2').hidden = true;
    $('s-likevel').hidden = true;
    tilstand.skjema.likevel = false;
    oppsummer(v);
    visSteg(2);
});

$('s-tilbake').addEventListener('click', () => visSteg(1));
$('s-lagre').addEventListener('click', lagre);
$('s-likevel').addEventListener('click', () => {
    tilstand.skjema.likevel = true;
    $('s-likevel').hidden = true;
    lagre();
});

$('ar-forrige').addEventListener('click', () => {
    tilstand.ar -= 1;
    hentRegnskap();
});
$('ar-neste').addEventListener('click', () => {
    tilstand.ar = Math.min(iAr(), tilstand.ar + 1);
    hentRegnskap();
});

$('logg-inn').addEventListener('click', () => location.reload());

// Nye bestillinger hentes hvert halve minutt mens appen er åpen på skjermen, og med en gang du kommer tilbake til den.
setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    hentBestillinger();
    if (tilstand.fane === 'regnskap') hentRegnskap();
}, 30000);

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') oppdaterAlt();
    else if (tilstand.fane === 'bestillinger') merkSett();
});

visFane(location.hash.slice(1));
hentIAr();
hentBestillinger();
