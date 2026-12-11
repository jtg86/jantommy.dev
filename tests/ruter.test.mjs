import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onRequestGet as eierGet, onRequestPatch as eierPatch } from '../functions/api/eier/index.js';
import { onRequestPost as lastOpp } from '../functions/api/eier/bilde.js';
import { onRequestGet as gjestBilde } from '../functions/api/skilt/[kode]/bilde/[navn].js';
import { onRequestGet as gjestSkilt } from '../functions/api/skilt/[kode]/index.js';
import { NOKKEL_HASH, eierKall, lagAi, lagBilder, lagDb } from './hjelp.mjs';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const BILDE = 'a1b2c3d4e5f6a1b2c3d4e5f6.jpg';

function miljo(skilt, bilder = {}, AI) {
    const rad = { id: 7, kode: 'abcdefgh', type: 'utleie', navn: 'Bryggekanten 4', gjestebok: 1, oppsatt: 1, info: '{}', epost: 'eier@eksempel.no', varsle: 0, tips_arbok: 0, eier_hash: NOKKEL_HASH, ...skilt };
    const env = { DB: lagDb([rad]), BILDER: lagBilder(bilder) };
    if (AI) env.AI = AI;
    return env;
}

const lagre = (env, kropp, venter = []) => eierPatch({
    request: eierKall('/api/eier', { method: 'PATCH', body: JSON.stringify(kropp) }),
    env,
    waitUntil: (jobb) => venter.push(jobb)
});

test('opplasting krever eiernøkkel, utleieskilt og et JPEG-bilde', async () => {
    const env = miljo();
    const utenNokkel = await lastOpp({ request: new Request('https://takkforturen.no/api/eier/bilde', { method: 'POST', body: JPEG }), env });
    assert.equal(utenNokkel.status, 401);
    const ikkeJpeg = await lastOpp({ request: eierKall('/api/eier/bilde', { method: 'POST', body: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) }), env });
    assert.equal(ikkeJpeg.status, 400);
    const forStort = await lastOpp({ request: eierKall('/api/eier/bilde', { method: 'POST', body: new Uint8Array(1500001) }), env });
    assert.equal(forStort.status, 413);
    const hytte = await lastOpp({ request: eierKall('/api/eier/bilde', { method: 'POST', body: JPEG }), env: miljo({ type: 'hytte' }) });
    assert.equal(hytte.status, 403);
    assert.equal(env.BILDER.lager.size, 0);

    const ok = await lastOpp({ request: eierKall('/api/eier/bilde', { method: 'POST', body: JPEG }), env });
    assert.equal(ok.status, 201);
    const { navn } = await ok.json();
    assert.match(navn, /^[a-f0-9]{24}\.jpg$/);
    assert.deepEqual([...env.BILDER.lager.keys()], ['info/7/' + navn]);
});

test('opplasting stopper når skiltet har for mange bilder', async () => {
    const mange = Object.fromEntries(Array.from({ length: 60 }, (_, i) => ['info/7/' + String(i).padStart(24, '0') + '.jpg', 1]));
    const svar = await lastOpp({ request: eierKall('/api/eier/bilde', { method: 'POST', body: JPEG }), env: miljo({}, mange) });
    assert.equal(svar.status, 400);
});

test('gjester får bare bilder som står i gjestemappa', async () => {
    const info = JSON.stringify({ velkomst: '', deler: [{ type: 'tv', tekst: 'TV', bilder: [BILDE], lenker: [] }] });
    const hilsenbilde = '0123456789abcdef0123456789abcdef';
    const env = miljo({ info }, { ['info/7/' + BILDE]: 'tv-bilde', 'info/7/ffffffffffffffffffffffff.jpg': 'ikke lagret ennå', [hilsenbilde]: 'gjestens bilde', ['info/8/' + BILDE]: 'et annet skilt' });
    const hent = (kode, navn) => gjestBilde({ env, params: { kode, navn } });

    const ok = await hent('abcdefgh', BILDE);
    assert.equal(ok.status, 200);
    assert.equal(await ok.text(), 'tv-bilde');
    assert.equal(ok.headers.get('Content-Type'), 'image/jpeg');
    assert.equal(ok.headers.get('X-Content-Type-Options'), 'nosniff');

    assert.equal((await hent('abcdefgh', 'ffffffffffffffffffffffff.jpg')).status, 404, 'opplastet, men ikke i gjestemappa');
    assert.equal((await hent('abcdefgh', hilsenbilde)).status, 404, 'bildet til en hilsen');
    assert.equal((await hent('abcdefgh', '../' + hilsenbilde)).status, 404);
    assert.equal((await hent('zzzzzzzz', BILDE)).status, 404, 'ukjent skilt');
    assert.equal((await gjestBilde({ env: miljo({ type: 'hytte', info }, { ['info/7/' + BILDE]: 'x' }), params: { kode: 'abcdefgh', navn: BILDE } })).status, 404);
});

test('lagring renser gjestemappa, rydder bilder og starter oversettelsen', async () => {
    const AI = lagAi();
    const env = miljo({}, { ['info/7/' + BILDE]: 1, 'info/7/ffffffffffffffffffffffff.jpg': 1 }, AI);
    const venter = [];
    const svar = await lagre(env, {
        info: {
            velkomst: 'Velkommen',
            oversatt: { en: { Velkommen: 'Innsmuglet' } },
            deler: [{ type: 'tv', tekst: 'Svart fjernkontroll.', bilder: [BILDE, 'bbbbbbbbbbbbbbbbbbbbbbbb.jpg'], lenker: [{ tittel: 'NRK', adresse: 'tv.nrk.no' }] }]
        }
    }, venter);
    assert.equal(svar.status, 200);
    const data = await svar.json();
    assert.equal(data.uoversatt, 3);
    assert.equal(data.oversetter, true);
    assert.deepEqual(data.skilt.info.deler[0].bilder, [BILDE]);
    assert.deepEqual(data.skilt.info.oversatt, { en: {}, de: {} }, 'oversettelser fra eieren blir ikke lagret');
    assert.deepEqual([...env.BILDER.lager.keys()], ['info/7/' + BILDE]);

    await Promise.all(venter);
    const lagret = JSON.parse(env.DB.rader[0].info);
    assert.equal(lagret.oversatt.en.Velkommen, '[en] Velkommen');
    assert.equal(lagret.oversatt.de['Svart fjernkontroll.'], '[de] Svart fjernkontroll.');
    assert.equal(lagret.oversatt.de.NRK, '[de] NRK');

    const eier = await (await eierGet({ request: eierKall('/api/eier'), env: { ...env, DB: Object.assign(env.DB, { prepare: medHilsener(env.DB) }) } })).json();
    assert.equal(eier.uoversatt, 0);

    const gjest = await (await gjestSkilt({ env, params: { kode: 'abcdefgh' } })).json();
    assert.equal(gjest.skilt.info.oversatt.en['Svart fjernkontroll.'], '[en] Svart fjernkontroll.');
    assert.equal('epost' in gjest.skilt, false);
});

// Eiersiden henter også hilsenene. Testene har ingen, så de to spørringene svarer tomt.
function medHilsener(db) {
    const vanlig = db.prepare.bind(db);
    return (sql) => (/FROM hilsen/.test(sql) ? { bind: () => ({ all: async () => ({ results: [] }), first: async () => 0 }) } : vanlig(sql));
}

test('uendret tekst oversettes ikke på nytt, og uten AI lagres teksten likevel', async () => {
    const AI = lagAi();
    const env = miljo({}, {}, AI);
    const venter = [];
    await lagre(env, { info: { velkomst: 'Velkommen', deler: [{ type: 'regler', tekst: 'Ingen røyking.' }] } }, venter);
    await Promise.all(venter);
    assert.equal(AI.kall.length, 2);

    const igjen = await (await lagre(env, { info: { velkomst: 'Velkommen', deler: [{ type: 'regler', tekst: 'Ingen røyking.' }, { type: 'tv', tekst: 'Ny tekst.' }] } }, venter)).json();
    assert.equal(igjen.uoversatt, 1);
    await Promise.all(venter);
    assert.deepEqual(AI.kall.slice(2).map((kall) => kall.tekster), [['Ny tekst.'], ['Ny tekst.']]);

    const utenAi = miljo();
    const jobber = [];
    const svar = await (await lagre(utenAi, { info: { velkomst: 'Velkommen', deler: [] } }, jobber)).json();
    assert.equal(svar.oversetter, false);
    assert.equal(svar.uoversatt, 1);
    assert.equal(jobber.length, 0);
    assert.equal(JSON.parse(utenAi.DB.rader[0].info).velkomst, 'Velkommen');
});

test('feil i gjestemappa stopper lagringen med en melding', async () => {
    const env = miljo();
    const svar = await lagre(env, { info: { deler: [{ type: 'transport', tekst: 'Buss', lenker: [{ adresse: 'javascript:alert(1)' }] }] } });
    assert.equal(svar.status, 400);
    assert.match((await svar.json()).feil, /Sjekk lenken/);
    assert.equal(env.DB.rader[0].info, '{}');

    const gammelSide = await lagre(miljo({ info: JSON.stringify({ velkomst: 'Hei', deler: [{ type: 'regler', tekst: 'Ro etter 23.', bilder: [], lenker: [] }] }) }), { info: { velkomst: 'Hei', wifiNavn: 'Nett' } });
    assert.equal(gammelSide.status, 400, 'en eierside fra før delene kom tømmer ikke gjestemappa');

    const utenNokkel = await eierPatch({ request: new Request('https://takkforturen.no/api/eier', { method: 'PATCH', body: '{}' }), env, waitUntil() {} });
    assert.equal(utenNokkel.status, 401);
});
