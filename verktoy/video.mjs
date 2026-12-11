#!/usr/bin/env node
// Lager filmene på forsiden: en kort film per variant som viser hvordan skiltet virker.
// Bruk: npm run dev (i et annet vindu), så npm run video -- [hytte] [bat] [utleie] [--adresse http://localhost:8788]
//       --bilder <sek,sek,...> skriver bare stillbilder fra de tidspunktene, til kontroll.
// Verktøyet lager et nytt skilt i den lokale databasen, legger inn hilsener og gjestemappe gjennom sidenes eget API,
// og filmer så de ekte sidene (gjest og eier) i en nettleser uten vindu mens det skriver og trykker på dem.
// Scenen rundt (verktoy/video.html) tegner teksten, mobilrammen og animasjonene. Ett bilde om gangen går til ffmpeg.
// Filmene havner i public/film/<variant>.mp4, med første bilde som public/bilder/<variant>-film.jpg.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { ROT, nyttSkilt, sky, stopp } from './felles.mjs';

const { values: valg, positionals } = parseArgs({
    allowPositionals: true,
    options: {
        adresse: { type: 'string', default: 'http://localhost:8788' },
        bilder: { type: 'string' }
    }
});

const BPS = 30;
// Siden som filmes er 350 x 594 punkter, og vises 1,6 ganger så stor i scenen (SKALA i video.html).
const MOBIL = { width: 350, height: 594, deviceScaleFactor: 2, mobile: true };
const SCENE = { width: 1080, height: 1350, deviceScaleFactor: 1, mobile: false };
const UT = [864, 1080];
// Cloudflares testnøkler for Turnstile godtar bare dette svaret (.dev.vars.example).
const TESTSVAR = 'XXXX.DUMMY.TOKEN.XXXX';

const NETTLESERE = [
    process.env.NETTLESER,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
].filter((sti) => sti && existsSync(sti));

const pause = (ms) => new Promise((ferdig) => setTimeout(ferdig, ms));
const mykt = (p) => p * p * (3 - 2 * p);

// ---------- Nettleseren, styrt over DevTools-protokollen ----------

async function apneNettleser(mappe) {
    if (!NETTLESERE.length) stopp('Fant ingen nettleser. Installer Chrome, Edge eller Brave, eller sett NETTLESER til programmet.');
    const prosess = spawn(NETTLESERE[0], ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + join(mappe, 'profil'),
        '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-color-profile=srgb', '--disable-extensions',
        '--allow-file-access-from-files', '--lang=nb-NO', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
    const adresse = await new Promise((ferdig, avvis) => {
        let tekst = '';
        prosess.stderr.on('data', (bit) => {
            tekst += bit;
            const treff = /DevTools listening on (ws:\/\/\S+)/.exec(tekst);
            if (treff) ferdig(treff[1]);
        });
        prosess.on('exit', () => avvis(new Error('Nettleseren startet ikke:\n' + tekst.slice(-400))));
        setTimeout(() => avvis(new Error('Nettleseren svarte ikke.')), 20000);
    });
    const ws = new WebSocket(adresse);
    await new Promise((ferdig, avvis) => { ws.onopen = ferdig; ws.onerror = () => avvis(new Error('Fikk ikke kontakt med nettleseren.')); });

    let nr = 0;
    const venter = new Map(), lyttere = new Set();
    ws.onmessage = (hendelse) => {
        const melding = JSON.parse(hendelse.data);
        if (melding.id && venter.has(melding.id)) {
            const { ferdig, avvis, metode } = venter.get(melding.id);
            venter.delete(melding.id);
            if (melding.error) avvis(new Error(metode + ': ' + melding.error.message)); else ferdig(melding.result);
        } else if (melding.method) {
            lyttere.forEach((lytter) => lytter(melding));
        }
    };
    const send = (metode, params = {}, sessionId) => new Promise((ferdig, avvis) => {
        venter.set(++nr, { ferdig, avvis, metode });
        ws.send(JSON.stringify({ id: nr, method: metode, params, sessionId }));
    });

    async function fane(skjerm) {
        const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
        const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
        const kall = (metode, params) => send(metode, params, sessionId);
        await kall('Page.enable');
        await kall('Runtime.enable');
        await kall('Emulation.setDeviceMetricsOverride', skjerm);
        await kall('Emulation.setLocaleOverride', { locale: 'nb-NO' });
        const feil = [];
        lyttere.add((m) => {
            if (m.sessionId === sessionId && m.method === 'Runtime.exceptionThrown') feil.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
        });

        async function js(uttrykk) {
            const svar = await kall('Runtime.evaluate', { expression: uttrykk, awaitPromise: true, returnByValue: true });
            if (svar.exceptionDetails) throw new Error((svar.exceptionDetails.exception?.description || svar.exceptionDetails.text) + '\n  i: ' + uttrykk.slice(0, 200));
            return svar.result.value;
        }
        async function vent(uttrykk, hva, grense = 20000) {
            const slutt = Date.now() + grense;
            while (Date.now() < slutt) {
                if (await js('!!(' + uttrykk + ')').catch(() => false)) return;
                await pause(60);
            }
            throw new Error('Ventet forgjeves på ' + (hva || uttrykk) + (feil.length ? '\nFeil på siden: ' + feil.join('\n') : ''));
        }
        return {
            kall, js, vent, feil,
            async gaTil(adresse) {
                const lastet = new Promise((ferdig) => {
                    const lytter = (m) => { if (m.sessionId === sessionId && m.method === 'Page.loadEventFired') { lyttere.delete(lytter); ferdig(); } };
                    lyttere.add(lytter);
                });
                await kall('Page.navigate', { url: adresse });
                await lastet;
            },
            async bilde(format) {
                return (await kall('Page.captureScreenshot', format === 'png' ? { format: 'png' } : { format: 'jpeg', quality: 93 })).data;
            },
            async velgFil(velger, fil) {
                const { root } = await kall('DOM.getDocument');
                const { nodeId } = await kall('DOM.querySelector', { nodeId: root.nodeId, selector: velger });
                await kall('DOM.setFileInputFiles', { nodeId, files: [fil] });
            }
        };
    }

    return {
        fane,
        lukk() { try { ws.close(); } catch { /* alt lukket */ } prosess.kill(); }
    };
}

// ---------- Det som skjer på siden som filmes ----------
// Hvert steg er [fra, til, handling] i sekunder fra klippet starter. Handlingen får siden og scenen.

const q = (velger) => 'document.querySelector(' + JSON.stringify(velger) + ')';

async function midten(side, velger) {
    return side.js('(() => { const r = ' + q(velger) + '.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()');
}

// Skriver teksten tegn for tegn i feltet, jevnt fordelt over tiden steget har.
function skriv(velger, tekst) {
    let skrevet = 0;
    return {
        async start(side, vis) {
            const [x, y] = await midten(side, velger);
            vis.trykk(x, y);
            await side.js('(() => { const f = ' + q(velger) + '; f.focus({ preventScroll: true }); if (f.setSelectionRange) f.setSelectionRange(f.value.length, f.value.length); })()');
        },
        async framgang(side, p) {
            const til = Math.round(p * tekst.length);
            if (til > skrevet) await side.kall('Input.insertText', { text: tekst.slice(skrevet, til) });
            skrevet = til;
        }
    };
}

// Ruller siden så elementet havner «luft» punkter under toppen (eller til et fast tall).
function rull(mal, luft = 90) {
    let fra = 0, til = 0;
    return {
        async start(side) {
            fra = await side.js('scrollY');
            til = typeof mal === 'number' ? mal : await side.js('Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, ' + q(mal) + '.getBoundingClientRect().top + scrollY - ' + luft + '))');
        },
        async framgang(side, p) {
            await side.js('scrollTo({ top: ' + (fra + (til - fra) * mykt(p)) + ', behavior: "instant" })');
        }
    };
}

function trykk(velger) {
    return {
        async start(side, vis) {
            const [x, y] = await midten(side, velger);
            vis.trykk(x, y);
            await side.js(q(velger) + '.click()');
        }
    };
}

function velgFil(velger, fil) {
    return { async start(side) { await side.velgFil(velger, fil); } };
}

function settVerdi(velger, verdi) {
    return {
        async start(side, vis) {
            const [x, y] = await midten(side, velger);
            vis.trykk(x, y);
            await side.js('(() => { const f = ' + q(velger) + '; f.value = ' + JSON.stringify(verdi) + '; f.dispatchEvent(new Event("change", { bubbles: true })); })()');
        }
    };
}

// Filmen står stille mens siden gjør seg ferdig, så ventingen synes ikke.
function vent(uttrykk, hva, grense) {
    return { async start(side) { await side.vent(uttrykk, hva, grense); await pause(150); } };
}

const BILDER_LASTET = '[...document.images].every((b) => !b.getAttribute("src") || (b.complete && b.naturalWidth))';

// ---------- Filmene ----------

const jpeg = (mappe, navn) => {
    const fil = join(mappe, navn + '.jpg');
    if (!existsSync(fil)) {
        const svar = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', join(ROT, 'public/bilder', navn + '.webp'), '-vf', 'scale=1400:-2', '-q:v', '4', fil]);
        if (svar.status !== 0) stopp('ffmpeg klarte ikke å gjøre om ' + navn + '.webp: ' + svar.stderr);
    }
    return fil;
};

function bokfilm(v) {
    return {
        skilt: v.skilt,
        slutt: v.slutt,
        sluttBrikker: ['Ingen app', 'Norsk, engelsk og tysk', 'Les digitalt', 'Årbok'],
        hilsener: v.hilsener,
        klipp: (s, mappe) => [
            { type: 'skann', tid: 3.5, merke: 'Slik virker det', tittel: v.skann, brikker: ['Ingen app', 'Ingen innlogging'] },
            { type: 'mobil', hvem: 'Gjesten', tid: 2, merke: '1 · Skann', tittel: v.apner, brikker: ['Rett i nettleseren'],
                apne: s.gjest + '?sprak=no', klar: 'document.getElementById("bok").hidden === false && document.querySelector("#kontroll iframe, #kontroll input")' },
            { type: 'mobil', hvem: 'Gjesten', tid: 3.9, merke: '1 · Skann', tittel: 'Gjestene velger språk selv', brikker: ['Norsk', 'English', 'Deutsch'], steg: [
                [0.7, 0.7, trykk('[data-sprak="en"]')],
                [1.8, 1.8, trykk('[data-sprak="de"]')],
                [2.9, 2.9, trykk('[data-sprak="no"]')]
            ] },
            { type: 'mobil', hvem: 'Gjesten', tid: 7.4, merke: '2 · Skriv', tittel: v.skriver, steg: [
                [0.1, 0.6, skriv('#f-tur', v.ny.tur)],
                ...(v.ny.fra ? [[0.8, 0.8, settVerdi('#f-fra', v.ny.fra)]] : []),
                [1.0, 1.5, rull('#f-tekst', 150)],
                [1.5, 4.3, skriv('#f-tekst', v.ny.tekst)],
                [4.4, 4.9, rull('#velg-bilde', 330)],
                [5.0, 5.0, trykk('#velg-bilde span')],
                [5.3, 5.3, velgFil('#f-bilde', jpeg(mappe, v.ny.bilde))],
                [5.3, 5.3, vent('!document.getElementById("forhand").hidden && document.getElementById("forhand-bilde").complete', 'bildet gjesten valgte')],
                [5.5, 6.2, rull('#f-navn', 330)],
                [6.3, 7.0, skriv('#f-navn', v.ny.navn)]
            ] },
            { type: 'mobil', hvem: 'Gjesten', tid: 3.1, merke: '2 · Skriv', tittel: v.ferdig, steg: [
                [0, 0.5, rull('#send', 380)],
                [0.5, 0.5, vent('document.querySelector("[name=cf-turnstile-response]")?.value', 'sikkerhetskontrollen')],
                [0.7, 0.7, trykk('#send')],
                [0.9, 0.9, vent('!document.getElementById("takk").hidden', 'takk for hilsenen')]
            ] },
            { type: 'mobil', hvem: 'Eieren', tid: 6, merke: '3 · Les', tittel: v.leser, brikker: ['Bare du ser hilsenene'],
                apne: s.eier, klar: '!document.getElementById("innhold").hidden && document.querySelectorAll("#hilsener img").length && ' + BILDER_LASTET, steg: [
                    [1.3, 5.8, rull('#hilsener > :nth-child(3)', 120)]
                ] },
            { type: 'mobil', hvem: 'Eieren', tid: 7.5, merke: '4 · Årboka', tittel: v.arbok, brikker: ['Innbundet', 'Du velger hva som skal med'], steg: [
                [0, 0.5, rull(0)],
                [0.7, 0.7, trykk('#fane-arbok-knapp')],
                [0.8, 0.8, vent('!document.getElementById("a-innhold").hidden && document.getElementById("a-bok").children.length > 1 && ' + BILDER_LASTET, 'årboka')],
                [1.4, 2.6, rull('h2.pa-bord', 16)],
                [2.7, 4.7, rull('#a-bok > :nth-child(4)', 210)],
                [5.0, 5.0, trykk('#a-bok > :nth-child(4) button')]
            ] },
            { type: 'slutt', tid: 3.5 }
        ]
    };
}

const FILMER = {
    hytte: bokfilm({
        skilt: { form: 'norsk', stil: 'Norsk stil', ord: 'HYTTEBOK', navn: 'Fjellro', fro: 7 },
        slutt: 'Digital hyttebok på et 3D-printet skilt',
        skann: 'Gjestene skanner koden med mobilkameraet',
        apner: 'Hytteboka åpner seg med en gang',
        skriver: 'En hilsen og et bilde fra turen',
        ferdig: 'Ferdig på under et minutt',
        leser: 'Du leser hytteboka digitalt, hjemmefra',
        arbok: 'Når året er omme, blir det årbok',
        ny: { tur: 'Førjulshelg', tekst: 'Tre dager med nysnø og fyr i peisen. Vi gikk til Storenut i måneskinn og tente lys på trappa. Takk for turen!', navn: 'Kari og Sindre', bilde: 'hytte-ute' },
        hilsener: [
            { fra: '2026-02-07', navn: 'Bestefar og Jonas', tur: 'Isfiske', bilde: 'hytte-bord', tekst: 'Første tur over vannet etter at isen la seg. Tre røyer og en kald bestefar.' },
            { fra: '2026-02-21', til: '2026-02-28', navn: 'Ingrid og Tor', tur: 'Vinterferien', tekst: 'Minus 18 på trappa og 24 inne. Peisen trekker best med spjeldet halvt åpent.' },
            { fra: '2026-04-02', til: '2026-04-06', navn: 'Familien Nordli', tur: 'Påsken', bilde: 'hytte-tur', tekst: 'Fem dager med sol og skare. Ungene gikk til Storenut for første gang, og vi grillet pølser i snøhula på vei ned.' },
            { fra: '2026-10-03', navn: 'Hege', tur: 'Høstferien', bilde: 'hytte-bok', tekst: 'Stille helg med bok og strikketøy. Akkurat det jeg trengte. Takk for lånet!' }
        ]
    }),
    bat: bokfilm({
        skilt: { form: 'kuoye', stil: 'Kuøye', ord: 'LOGGBOK', navn: 'Havblikk', fro: 11 },
        slutt: 'Digital loggbok på et 3D-printet skilt',
        skann: 'Mannskapet skanner koden med mobilkameraet',
        apner: 'Loggboka åpner seg med en gang',
        skriver: 'Turen, havnen og et bilde fra dekk',
        ferdig: 'Ferdig før kaffen er klar',
        leser: 'Du blar i loggboka digitalt, når du vil',
        arbok: 'Etter sesongen blir det årbok',
        ny: { tur: 'Lyngør til Risør', fra: '2026-07-12', tekst: 'Lett sønnavind hele veien og bading fra akterdekket. Is på brygga til sola gikk ned. Takk for turen!', navn: 'Familien Aas', bilde: 'bat-tur' },
        hilsener: [
            { fra: '2026-06-13', navn: 'Morfar og Ella', tur: 'Første tur i år', tekst: 'Ella styrte hele veien ut til fyret. Tre makrell og en krabbe i teina.' },
            { fra: '2026-06-28', navn: 'Kari og Per', tur: 'Brekkestø', bilde: 'bat-bord', tekst: 'Lå langs gjestebrygga i Brekkestø. Makrellen bet rett utenfor, og vi stekte den på primusen.' },
            { fra: '2026-07-04', til: '2026-07-05', navn: 'Mannskapet på fire', tur: 'Ny-Hellesund', bilde: 'bat-ute', tekst: 'Første natt for anker i Ny-Hellesund. Blikkstille, og ikke en lyd før måkene våknet.' },
            { fra: '2026-08-15', navn: 'Guro og Even', tur: 'Kveldstur', bilde: 'bat-bok', tekst: 'Ut etter jobb, reker på dekk og hjem i solnedgangen. Sommeren kan ikke bli bedre.' }
        ]
    })
};

const del = (nr) => '#punkter details[data-del="' + nr + '"]';
const REGLER = '.del[data-type="regler"] textarea[data-felt="tekst"]';

FILMER.utleie = {
    skilt: { form: 'staende', stil: 'Stående', ord: 'VELKOMMEN', navn: 'Bryggekanten 4', fro: 15 },
    slutt: 'Digital gjestemappe på et 3D-printet skilt',
    sluttBrikker: ['Ingen app', 'Norsk, engelsk og tysk', 'Endre når du vil'],
    // Rekkefølgen her er den gjestesiden viser delene i, og klippene peker på dem med nummer.
    info: {
        velkomst: 'Velkommen til Bryggekanten! Her finner dere det dere trenger under oppholdet.',
        deler: [
            { type: 'ankomst', innsjekk: '15:00', utsjekk: '11:00', tekst: 'Nøkkelen ligger i nøkkelboksen til høyre for døra. Koden får dere på SMS dagen før.' },
            { type: 'wifi', navn: 'Bryggekanten', passord: 'sommerbris27' },
            { type: 'parkering', tekst: 'Dere kan parkere på plassen foran huset.' },
            { type: 'tv', tekst: 'Slå på med den svarte fjernkontrollen. Trykk Home og velg NRK TV eller Netflix. Lyden styres med den lille grå.' },
            { type: 'regler', tekst: 'Ro etter kl. 23. Ingen røyking inne.' },
            { type: 'avreise', tekst: 'Sett på oppvaskmaskinen, ta ut søpla og legg nøkkelen tilbake i boksen.' }
        ]
    },
    klipp: (s) => [
        { type: 'skann', tid: 3.5, merke: 'Slik virker det', tittel: 'Gjestene skanner koden med mobilkameraet', brikker: ['Ingen app', 'Ingen innlogging'] },
        { type: 'mobil', hvem: 'Gjesten', tid: 2.2, merke: '1 · Skann', tittel: 'Gjestemappa åpner seg med en gang', brikker: ['Rett i nettleseren'],
            apne: s.gjest + '?sprak=no', klar: '!document.getElementById("praktisk").hidden && document.querySelectorAll("#punkter details").length' },
        { type: 'mobil', hvem: 'Gjesten', tid: 6.4, merke: '2 · Les', tittel: 'Wifi, husregler og guider på ett sted', steg: [
            [0.3, 1.3, rull('#tider', 30)],
            [2.2, 2.2, trykk(del(3) + ' summary')],
            [2.4, 3.3, rull(del(3), 150)],
            [4.2, 4.2, trykk(del(4) + ' summary')],
            [4.4, 5.2, rull(del(3), 60)]
        ] },
        { type: 'mobil', hvem: 'Gjesten', tid: 6.6, merke: '3 · Språk', tittel: 'Gjestene velger språk selv', brikker: ['Norsk', 'English', 'Deutsch'], steg: [
            [0, 0.6, rull(0)],
            [1.0, 1.0, trykk('[data-sprak="en"]')],
            [1.9, 2.9, rull(del(3), 60)],
            [4.2, 4.2, trykk('[data-sprak="de"]')]
        ] },
        { type: 'mobil', hvem: 'Eieren', tid: 9, merke: '4 · Endre', tittel: 'Du skriver på norsk og endrer når du vil', brikker: ['Oversettes automatisk'],
            apne: s.eier, klar: '!document.getElementById("innhold").hidden', steg: [
                [0.7, 0.7, trykk('[data-fane="innstillinger"]')],
                [1.0, 2.2, rull('.del[data-type="regler"]', 70)],
                [2.5, 5.2, skriv(REGLER, ' Hund er velkommen, men ikke i sengene.')],
                [5.4, 6.2, rull('#lagre', 380)],
                [6.4, 6.4, trykk('#lagre')],
                [6.6, 6.6, vent('document.getElementById("lagret").textContent.includes("norsk, engelsk og tysk")', 'at den nye teksten ble oversatt', 45000)]
            ] },
        { type: 'mobil', hvem: 'Gjesten', tid: 4.6, merke: '4 · Endre', tittel: 'Neste gjest leser det nye med en gang', brikker: ['Skiltet bytter du aldri'],
            apne: s.gjest + '?sprak=en', klar: 'document.querySelectorAll("#punkter details").length', steg: [
                [0.5, 1.4, rull(del(4), 190)],
                [1.6, 1.6, trykk(del(4) + ' summary')]
            ] },
        { type: 'slutt', tid: 3.5 }
    ]
};

// ---------- Skiltet filmen bruker ----------

async function lagSkilt(variant, film, mappe) {
    const { kode, nokkel, sql } = nyttSkilt(variant, film.skilt.navn);
    sky(false).d1(sql + " UPDATE skilt SET oppsatt = 1 WHERE kode = '" + kode + "';");
    for (const h of film.hilsener || []) {
        const kropp = new FormData();
        for (const felt of ['navn', 'tekst', 'tur', 'fra', 'til']) if (h[felt]) kropp.set(felt, h[felt]);
        kropp.set('cf-turnstile-response', TESTSVAR);
        if (h.bilde) kropp.set('bilde', new Blob([readFileSync(jpeg(mappe, h.bilde))], { type: 'image/jpeg' }), 'bilde.jpg');
        const svar = await fetch(valg.adresse + '/api/skilt/' + kode + '/hilsen', { method: 'POST', body: kropp });
        if (!svar.ok) stopp('Fikk ikke lagt inn hilsenen fra ' + h.navn + ': ' + svar.status + ' ' + await svar.text());
    }
    if (film.info) {
        // Gjestemappa lagres som eieren ville gjort det, og oversettes til engelsk og tysk av siden selv.
        const hode = { Authorization: 'Bearer ' + nokkel, 'Content-Type': 'application/json' };
        const svar = await fetch(valg.adresse + '/api/eier', { method: 'PATCH', headers: hode, body: JSON.stringify({ info: film.info }) });
        if (!svar.ok) stopp('Fikk ikke lagret gjestemappa: ' + svar.status + ' ' + await svar.text());
        let mangler = (await svar.json()).uoversatt;
        for (let runde = 0; mangler && runde < 20; runde++) {
            await pause(3000);
            mangler = (await (await fetch(valg.adresse + '/api/eier', { headers: hode })).json()).uoversatt;
        }
        if (mangler) stopp('Gjestemappa ble ikke oversatt. Sjekk at Workers AI svarer lokalt, og prøv igjen.');
    }
    return { kode, nokkel, gjest: valg.adresse + '/s/' + kode, eier: valg.adresse + '/eier#' + nokkel };
}

// ---------- Opptaket ----------

async function film(nettleser, variant, mappe) {
    const oppskrift = FILMER[variant];
    console.log(variant + ': lager skilt og hilsener i den lokale databasen ...');
    const skilt = await lagSkilt(variant, oppskrift, mappe);
    const klipp = oppskrift.klipp(skilt, mappe);

    const scene = await nettleser.fane(SCENE);
    await scene.gaTil(pathToFileURL(join(ROT, 'verktoy/video.html')).href);
    const lengde = await scene.js('start(' + JSON.stringify({
        variant, skilt: oppskrift.skilt, slutt: oppskrift.slutt, adresse: 'takkforturen.no' + (variant === 'hytte' ? '' : '/' + variant), sprak: oppskrift.sprak, sluttBrikker: oppskrift.sluttBrikker,
        klipp: klipp.map(({ type, tid, merke, tittel, brikker, hvem }) => ({ type, tid, merke, tittel, brikker, hvem }))
    }) + ')');
    const side = await nettleser.fane(MOBIL);

    const stillbilder = valg.bilder ? valg.bilder.split(',').map(Number) : null;
    const utmappe = join(ROT, 'public/film');
    mkdirSync(utmappe, { recursive: true });
    const fil = join(utmappe, variant + '.mp4');
    let ffmpeg = null, ffmpegFeil = '';
    if (!stillbilder) {
        ffmpeg = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(BPS), '-c:v', 'png', '-i', '-',
            '-vf', 'scale=' + UT.join(':') + ':flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart', '-an', fil], { stdio: ['pipe', 'ignore', 'pipe'] });
        ffmpeg.stderr.on('data', (bit) => { ffmpegFeil += bit; });
    }

    let t = 0;
    const vis = { trykk: (x, y) => scene.js('trykk(' + t + ',' + x + ',' + y + ')') };
    const antall = Math.round(lengde * BPS);
    let fra = 0, nr = 0;
    for (const k of klipp) {
        if (k.apne) {
            await side.gaTil(k.apne);
            await side.vent(k.klar, 'at siden ble klar i klippet «' + k.tittel + '»');
            // Kontrollen fra Cloudflare viser en testmerkelapp lokalt. På den ekte siden er den et lite felt gjesten ikke trenger å røre.
            await side.js('(() => { const k = document.getElementById("kontroll"); if (k) k.style.cssText = "height:0;overflow:hidden"; })()');
            await pause(300);
        }
        const steg = (k.steg || []).map(([a, b, handling]) => ({ a, b, handling, startet: false, ferdig: false }));
        const slutt = fra + k.tid;
        for (; nr < antall && nr / BPS < slutt - 1e-9; nr++) {
            t = nr / BPS;
            const s = t - fra;
            for (const g of steg) {
                if (g.ferdig || s < g.a) continue;
                if (!g.startet) { g.startet = true; if (g.handling.start) await g.handling.start(side, vis); }
                const p = g.b > g.a ? Math.min(1, (s - g.a) / (g.b - g.a)) : 1;
                if (g.handling.framgang) await g.handling.framgang(side, p);
                if (p >= 1) g.ferdig = true;
            }
            if (stillbilder && !stillbilder.some((sek) => Math.round(sek * BPS) === nr)) continue;
            if (k.type === 'mobil') await scene.js('skjerm("data:image/jpeg;base64,' + await side.bilde() + '")');
            await scene.js('tegn(' + t + ')');
            const png = Buffer.from(await scene.bilde('png'), 'base64');
            if (stillbilder) {
                writeFileSync(join(mappe, variant + '-' + String(t.toFixed(2)).padStart(5, '0') + '.png'), png);
            } else {
                if (nr === Math.round(2.9 * BPS)) writeFileSync(join(mappe, variant + '-plakat.png'), png);
                if (!ffmpeg.stdin.write(png)) await new Promise((ferdig) => ffmpeg.stdin.once('drain', ferdig));
                if (nr % 60 === 0) process.stdout.write('\r' + variant + ': ' + Math.round((nr / antall) * 100) + ' %  ');
            }
        }
        fra = slutt;
    }
    if (side.feil.length) console.log('\nFeil på sidene underveis:\n' + side.feil.join('\n'));

    if (stillbilder) {
        console.log(variant + ': stillbilder i ' + mappe);
        return;
    }
    ffmpeg.stdin.end();
    const kode = await new Promise((ferdig) => ffmpeg.on('close', ferdig));
    if (kode !== 0) stopp('\nffmpeg feilet: ' + ffmpegFeil);
    const plakat = join(ROT, 'public/bilder', variant + '-film.jpg');
    const svar = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', join(mappe, variant + '-plakat.png'), '-vf', 'scale=' + UT.join(':') + ':flags=lanczos', '-q:v', '4', plakat]);
    if (svar.status !== 0) stopp('\nffmpeg klarte ikke å lage plakaten: ' + svar.stderr);
    console.log('\r' + variant + ': ' + lengde.toFixed(1) + ' s, skrevet til public/film/' + variant + '.mp4 og public/bilder/' + variant + '-film.jpg');
}

const onsket = positionals.length ? positionals : Object.keys(FILMER);
for (const variant of onsket) if (!FILMER[variant]) stopp('Ukjent film: ' + variant + '. Velg blant ' + Object.keys(FILMER).join(', ') + '.');
try {
    if (!(await fetch(valg.adresse + '/gjest')).ok) throw new Error();
} catch {
    stopp('Fant ikke siden på ' + valg.adresse + '. Start den med npm run dev først.');
}

const mappe = valg.bilder ? join(ROT, 'utskrift/film') : mkdtempSync(join(tmpdir(), 'film-'));
mkdirSync(mappe, { recursive: true });
const nettleser = await apneNettleser(mappe);
try {
    for (const variant of onsket) await film(nettleser, variant, mappe);
} finally {
    nettleser.lukk();
    await pause(300);
    rmSync(join(mappe, 'profil'), { recursive: true, force: true });
    if (!valg.bilder) rmSync(mappe, { recursive: true, force: true });
}
