import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lesInfo, visEier, visSkilt } from '../src/felles.js';
import { DELER, Ugyldig, antallUoversatt, medOversatt, renInfo, ryddBilder, tekster, uoversatt } from '../src/info.js';
import { lagBilder } from './hjelp.mjs';

const BILDE = 'a1b2c3d4e5f6a1b2c3d4e5f6.jpg';

test('hytte og båt lagrer bare velkomsten', () => {
    const info = renInfo({ velkomst: '  Velkommen!  ', deler: [{ type: 'tv', tekst: 'Skal ikke med' }], oversatt: { en: { 'Velkommen!': 'Hacked' } } }, 'hytte');
    assert.deepEqual(info, { velkomst: 'Velkommen!' });
});

test('utleie tar vare på delene i fast rekkefølge, med egne punkter til slutt', () => {
    const info = renInfo({
        velkomst: 'Hei',
        deler: [
            { type: 'eget', tittel: 'Badstua', tekst: 'Skru på ovnen en time før.' },
            { type: 'tv', tekst: 'Svart fjernkontroll.', bilder: [BILDE], lenker: [{ tittel: 'NRK', adresse: 'tv.nrk.no' }] },
            { type: 'wifi', navn: 'Bryggekanten', passord: 'laks1234' },
            { type: 'ankomst', innsjekk: '15:00', utsjekk: '11:00', tekst: '' }
        ]
    }, 'utleie');
    assert.deepEqual(info.deler.map((del) => del.type), ['ankomst', 'wifi', 'tv', 'eget']);
    assert.deepEqual(info.deler[0], { type: 'ankomst', innsjekk: '15:00', utsjekk: '11:00', tekst: '', bilder: [], lenker: [] });
    assert.deepEqual(info.deler[1], { type: 'wifi', navn: 'Bryggekanten', passord: 'laks1234', tekst: '', bilder: [], lenker: [] });
    assert.deepEqual(info.deler[2].lenker, [{ tittel: 'NRK', adresse: 'https://tv.nrk.no/' }]);
    assert.deepEqual(info.deler[2].bilder, [BILDE]);
});

test('deler uten innhold blir ikke lagret', () => {
    const info = renInfo({ deler: [{ type: 'tv', tekst: '   ' }, { type: 'eget', tittel: 'Tom' }, { type: 'regler', tekst: 'Ingen røyking.' }] }, 'utleie');
    assert.deepEqual(info.deler.map((del) => del.type), ['regler']);
});

test('ugyldig innhold gir en feil eieren kan lese', () => {
    const feil = (inn, monster) => assert.throws(() => renInfo(inn, 'utleie'), (e) => e instanceof Ugyldig && monster.test(e.message));
    feil({ deler: [{ type: 'finnes-ikke', tekst: 'x' }] }, /Ukjent punkt/);
    feil({ deler: [{ type: 'tv', tekst: 'a' }, { type: 'tv', tekst: 'b' }] }, /to ganger/);
    feil({ deler: [{ type: 'eget', tekst: 'Mangler overskrift' }] }, /overskrift/);
    feil({ deler: [{ type: 'tv', tekst: 'x'.repeat(1501) }] }, /for lang/);
    feil({ deler: [{ type: 'ankomst', innsjekk: 'kl 15' }] }, /klokkeslett/);
    feil({ deler: [{ type: 'ankomst', innsjekk: '25:00' }] }, /klokkeslett/);
    feil({ deler: [{ type: 'tv', bilder: ['../hemmelig.jpg'] }] }, /bildene/);
    feil({ deler: [{ type: 'tv', bilder: ['0123456789abcdef0123456789abcdef'] }] }, /bildene/);
    feil({ deler: [{ type: 'tv', bilder: Array(5).fill(BILDE) }] }, /inntil 4 bilder/);
    feil({ deler: [{ type: 'tv', lenker: Array(6).fill({ adresse: 'nrk.no' }) }] }, /inntil 5 lenker/);
    feil({ deler: Array(9).fill({ type: 'eget', tittel: 'Punkt', tekst: 'Tekst' }) }, /inntil 8 egne/);
    feil({ deler: Array(DELER.length + 9).fill({ type: 'eget', tittel: 'Punkt', tekst: 'Tekst' }) }, /for mange punkter/);
    feil({ velkomst: 'Hei', wifiNavn: 'Nett', punkter: [] }, /utdatert/);
});

test('lenker må være vanlige nettadresser', () => {
    const lenke = (adresse) => renInfo({ deler: [{ type: 'transport', lenker: [{ tittel: 'Buss', adresse }] }] }, 'utleie').deler[0].lenker[0].adresse;
    assert.equal(lenke('akt.no/reise'), 'https://akt.no/reise');
    assert.equal(lenke('http://ut.no/tur/1'), 'http://ut.no/tur/1');
    assert.equal(lenke('HTTPS://UT.no'), 'https://ut.no/');
    for (const farlig of ['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'mailto:jeg@eksempel.no', 'tel:90000000', 'bruker:passord@ut.no', 'localhost', 'ikke en adresse']) {
        assert.throws(() => lenke(farlig), Ugyldig, farlig);
    }
    assert.deepEqual(renInfo({ deler: [{ type: 'transport', tekst: 'Buss', lenker: [{ tittel: 'Tom', adresse: '  ' }] }] }, 'utleie').deler[0].lenker, []);
});

test('felt som ikke er tekst, blir tomme i stedet for å lagres', () => {
    const info = renInfo({ velkomst: { a: 1 }, deler: [{ type: 'wifi', navn: ['x'], passord: 12345678, tekst: 'Ruteren står i gangen.' }] }, 'utleie');
    assert.equal(info.velkomst, '');
    assert.deepEqual(info.deler[0], { type: 'wifi', navn: '', passord: '', tekst: 'Ruteren står i gangen.', bilder: [], lenker: [] });
});

test('tekster() samler alt som skal oversettes, en gang hver', () => {
    const info = renInfo({
        velkomst: 'Velkommen',
        deler: [
            { type: 'wifi', navn: 'Nett', passord: 'hemmelig', tekst: 'Ruteren står i gangen.' },
            { type: 'transport', tekst: 'Velkommen', lenker: [{ tittel: 'Busstider', adresse: 'akt.no' }, { tittel: '', adresse: 'ut.no' }] },
            { type: 'eget', tittel: 'Badstua', tekst: 'Skru på ovnen.' }
        ]
    }, 'utleie');
    assert.deepEqual(tekster(info), ['Velkommen', 'Ruteren står i gangen.', 'Busstider', 'Badstua', 'Skru på ovnen.']);
});

test('oversettelser følger teksten og forsvinner når teksten gjør det', () => {
    const kilde = { en: { Velkommen: 'Welcome', 'Gammel tekst': 'Old text', constructor: 'x' }, de: { Velkommen: 'Willkommen' } };
    const info = medOversatt({ velkomst: 'Velkommen', deler: [{ type: 'regler', tekst: 'Ingen røyking.', bilder: [], lenker: [] }] }, kilde);
    assert.deepEqual(info.oversatt, { en: { Velkommen: 'Welcome' }, de: { Velkommen: 'Willkommen' } });
    assert.deepEqual(uoversatt(info), { en: ['Ingen røyking.'], de: ['Ingen røyking.'] });
    assert.equal(antallUoversatt(info), 1);
    assert.equal(antallUoversatt(medOversatt({ velkomst: '' }, null)), 0);
});

test('tekst som heter det samme som noe innebygd, regnes ikke som oversatt', () => {
    const info = medOversatt({ velkomst: 'constructor' }, { en: {}, de: {} });
    assert.deepEqual(uoversatt(info), { en: ['constructor'], de: ['constructor'] });
});

test('gamle gjestemapper gjøres om til deler når de leses', () => {
    const gammel = { velkomst: 'Hei', innsjekk: 'Fra kl. 15', utsjekk: 'Etter avtale', wifiNavn: 'Nett', wifiPassord: 'abc', punkter: [{ tittel: 'TV', tekst: 'Svart fjernkontroll' }] };
    const info = lesInfo({ type: 'utleie', info: JSON.stringify(gammel) });
    assert.deepEqual(info, {
        velkomst: 'Hei',
        deler: [
            { type: 'ankomst', innsjekk: '15:00', utsjekk: '', tekst: 'Utsjekk: Etter avtale', bilder: [], lenker: [] },
            { type: 'wifi', navn: 'Nett', passord: 'abc', tekst: '', bilder: [], lenker: [] },
            { type: 'eget', tittel: 'TV', tekst: 'Svart fjernkontroll', bilder: [], lenker: [] }
        ]
    });
    assert.deepEqual(renInfo(info, 'utleie'), info);
    assert.deepEqual(lesInfo({ type: 'utleie', info: '{}' }), { velkomst: '', deler: [] });
    assert.deepEqual(lesInfo({ type: 'hytte', info: JSON.stringify({ velkomst: 'Hei', punkter: [] }) }), { velkomst: 'Hei', punkter: [] });
    assert.deepEqual(lesInfo({ type: 'hytte', info: 'ikke json' }), {});
});

test('gjestene får aldri eierens e-post', () => {
    const rad = { kode: 'abcdefgh', type: 'utleie', navn: 'Bryggekanten 4', gjestebok: 1, oppsatt: 1, info: '{}', epost: 'eier@eksempel.no', varsle: 1, tips_arbok: 0, eier_hash: 'hemmelig' };
    assert.deepEqual(Object.keys(visSkilt(rad)).sort(), ['gjestebok', 'info', 'kode', 'navn', 'oppsatt', 'type']);
    assert.equal(visEier(rad).epost, 'eier@eksempel.no');
});

test('ryddBilder fjerner bilder som ikke finnes, og sletter bare skiltets egne ubrukte bilder', async () => {
    const env = { BILDER: lagBilder({ ['info/7/' + BILDE]: 1, 'info/7/ffffffffffffffffffffffff.jpg': 1, 'info/70/eeeeeeeeeeeeeeeeeeeeeeee.jpg': 1, ['a'.repeat(32)]: 1, 'bilag/kvittering.jpg': 1 }) };
    const info = await ryddBilder(env, 7, { velkomst: '', deler: [{ type: 'tv', tekst: '', bilder: [BILDE, 'bbbbbbbbbbbbbbbbbbbbbbbb.jpg'], lenker: [] }] });
    assert.deepEqual(info.deler[0].bilder, [BILDE]);
    assert.deepEqual([...env.BILDER.lager.keys()].sort(), ['a'.repeat(32), 'bilag/kvittering.jpg', 'info/7/' + BILDE, 'info/70/eeeeeeeeeeeeeeeeeeeeeeee.jpg'].sort());
});
