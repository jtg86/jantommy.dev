// Etterligninger av Cloudflare-bindingene, så rutene kan prøves uten nett.
import { createHash } from 'node:crypto';

// En skilt-tabell i minnet. Kan bare det spørringene i testene trenger.
export function lagDb(rader) {
    return {
        rader,
        prepare(sql) {
            return {
                bind(...verdier) {
                    return {
                        async first() {
                            if (/FROM skilt WHERE kode = \?/.test(sql)) return rader.find((rad) => rad.kode === verdier[0]) || null;
                            if (/FROM skilt WHERE id = \?/.test(sql)) return rader.find((rad) => rad.id === verdier[0]) || null;
                            if (/FROM skilt WHERE eier_hash = /.test(sql)) return rader.find((rad) => rad.eier_hash === verdier[0]) || null;
                            if (/^UPDATE skilt SET navn = /.test(sql)) {
                                const rad = rader.find((r) => r.id === verdier[7]);
                                Object.assign(rad, { navn: verdier[0], gjestebok: verdier[1], oppsatt: verdier[2], info: verdier[3], epost: verdier[4], varsle: verdier[5], tips_arbok: verdier[6] });
                                return rad;
                            }
                            throw new Error('Ukjent spørring: ' + sql);
                        },
                        async run() {
                            if (/^UPDATE skilt SET info = \? WHERE id = \? AND info = \?/.test(sql)) {
                                const rad = rader.find((r) => r.id === verdier[1] && r.info === verdier[2]);
                                if (rad) rad.info = verdier[0];
                                return { meta: { changes: rad ? 1 : 0 } };
                            }
                            throw new Error('Ukjent spørring: ' + sql);
                        }
                    };
                }
            };
        }
    };
}

export function lagBilder(start = {}) {
    const lager = new Map(Object.entries(start));
    return {
        lager,
        async list({ prefix }) {
            return { objects: [...lager.keys()].filter((nokkel) => nokkel.startsWith(prefix)).map((key) => ({ key })) };
        },
        async put(nokkel, data) {
            lager.set(nokkel, data);
        },
        async get(nokkel) {
            return lager.has(nokkel) ? { body: lager.get(nokkel) } : null;
        },
        async delete(nokler) {
            for (const nokkel of [].concat(nokler)) lager.delete(nokkel);
        }
    };
}

// Svarer som modellen: en liste med like mange tekster, merket med språket.
export function lagAi(svar) {
    const kall = [];
    return {
        kall,
        async run(modell, { messages }) {
            const sprak = messages[0].content.includes('German') ? 'de' : 'en';
            const tekster = JSON.parse(messages[1].content);
            kall.push({ sprak, tekster });
            if (svar) return svar({ sprak, tekster, nr: kall.length });
            return { response: tekster.map((tekst) => '[' + sprak + '] ' + tekst) };
        }
    };
}

export const NOKKEL = 'a'.repeat(43);
export const NOKKEL_HASH = createHash('sha256').update(NOKKEL).digest('hex');

export function eierKall(sti, valg = {}) {
    return new Request('https://takkforturen.no' + sti, { ...valg, headers: { Authorization: 'Bearer ' + NOKKEL, ...(valg.headers || {}) } });
}
