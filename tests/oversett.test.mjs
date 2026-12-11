import assert from 'node:assert/strict';
import { test } from 'node:test';
import { oversett, oversettSkilt } from '../src/oversett.js';
import { lagAi, lagDb } from './hjelp.mjs';

const stille = async (t, jobb) => {
    t.mock.method(console, 'error', () => {});
    return jobb();
};

test('uten AI-binding eller uten tekst skjer det ingenting', async () => {
    assert.deepEqual(await oversett({}, ['Hei'], 'en'), {});
    const AI = lagAi();
    assert.deepEqual(await oversett({ AI }, [], 'en'), {});
    assert.equal(AI.kall.length, 0);
});

test('oversetter alle tekstene og holder dem sammen med den norske', async () => {
    const AI = lagAi();
    assert.deepEqual(await oversett({ AI }, ['Hei', 'Velkommen\ntil oss'], 'de'), { Hei: '[de] Hei', 'Velkommen\ntil oss': '[de] Velkommen\ntil oss' });
    assert.equal(AI.kall.length, 1);
});

test('leser svar som tekst med noe rundt', async () => {
    const AI = lagAi(({ tekster }) => ({ response: 'Here you go:\n```json\n' + JSON.stringify(tekster.map((tekst) => tekst.toUpperCase())) + '\n```' }));
    assert.deepEqual(await oversett({ AI }, ['hei', 'takk'], 'en'), { hei: 'HEI', takk: 'TAKK' });
});

test('lange tekster deles på flere kall', async () => {
    const AI = lagAi();
    const tekster = [1, 2, 3, 4].map((n) => String(n).repeat(1400));
    const svar = await oversett({ AI }, tekster, 'en');
    assert.equal(Object.keys(svar).length, 4);
    assert.equal(AI.kall.length, 4);
});

test('feil antall i svaret: prøver igjen med færre tekster', async () => {
    const AI = lagAi(({ tekster }) => ({ response: tekster.length > 1 ? ['bare en'] : tekster.map((tekst) => 'ok ' + tekst) }));
    assert.deepEqual(await oversett({ AI }, ['a', 'b', 'c'], 'en'), { a: 'ok a', b: 'ok b', c: 'ok c' });
});

test('svar som ikke kan brukes, gir ingen oversettelse', async () => {
    for (const response of ['ikke json', '[1, 2]', ['', ''], { tekster: ['a', 'b'] }, null]) {
        const AI = lagAi(() => ({ response }));
        assert.deepEqual(await oversett({ AI }, ['a', 'b'], 'en'), {}, JSON.stringify(response));
        assert.ok(AI.kall.length <= 3);
    }
});

test('når modellen feiler, for eksempel fordi dagskvoten er brukt, blir teksten stående uoversatt', async (t) => {
    await stille(t, async () => {
        const AI = lagAi(() => { throw new Error('kvoten er brukt opp'); });
        assert.deepEqual(await oversett({ AI }, ['a', 'b'], 'en'), {});
        assert.equal(AI.kall.length, 1);
    });
});

test('oversettSkilt lagrer det som mangler og rører ikke det som er oversatt', async () => {
    const info = { velkomst: 'Velkommen', deler: [{ type: 'regler', tekst: 'Ingen røyking.', bilder: [], lenker: [] }], oversatt: { en: { Velkommen: 'Welcome' }, de: {} } };
    const DB = lagDb([{ id: 3, type: 'utleie', info: JSON.stringify(info) }]);
    const AI = lagAi();
    await oversettSkilt({ DB, AI }, 3);
    assert.deepEqual(JSON.parse(DB.rader[0].info).oversatt, {
        en: { Velkommen: 'Welcome', 'Ingen røyking.': '[en] Ingen røyking.' },
        de: { Velkommen: '[de] Velkommen', 'Ingen røyking.': '[de] Ingen røyking.' }
    });
    assert.deepEqual(AI.kall.find((kall) => kall.sprak === 'en').tekster, ['Ingen røyking.']);

    await oversettSkilt({ DB, AI }, 3);
    assert.equal(AI.kall.length, 2, 'alt er oversatt, så modellen spørres ikke igjen');
});

test('oversettSkilt skriver ikke over en lagring som kom i mellomtiden', async () => {
    const for1 = { velkomst: 'Velkommen', deler: [{ type: 'regler', tekst: 'Ingen røyking.', bilder: [], lenker: [] }] };
    const etter = { velkomst: 'Velkommen', deler: [{ type: 'regler', tekst: 'Røyking bare ute.', bilder: [], lenker: [] }] };
    const DB = lagDb([{ id: 3, type: 'utleie', info: JSON.stringify(for1) }]);
    const AI = lagAi(({ sprak, tekster }) => {
        DB.rader[0].info = JSON.stringify(etter);
        return { response: tekster.map((tekst) => '[' + sprak + '] ' + tekst) };
    });
    await oversettSkilt({ DB, AI }, 3);
    const lagret = JSON.parse(DB.rader[0].info);
    assert.equal(lagret.deler[0].tekst, 'Røyking bare ute.');
    assert.deepEqual(lagret.oversatt, { en: { Velkommen: '[en] Velkommen' }, de: { Velkommen: '[de] Velkommen' } });
});

test('oversettSkilt tåler at skiltet er borte eller at modellen ikke svarer', async (t) => {
    await oversettSkilt({ DB: lagDb([]), AI: lagAi() }, 99);
    await stille(t, async () => {
        const start = JSON.stringify({ velkomst: 'Hei' });
        const DB = lagDb([{ id: 1, type: 'hytte', info: start }]);
        await oversettSkilt({ DB, AI: lagAi(() => { throw new Error('nede'); }) }, 1);
        assert.equal(DB.rader[0].info, start);
    });
});
