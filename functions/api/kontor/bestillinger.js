import { json, lesObjekt } from '../../../src/felles.js';
import { skiltfarger } from '../../../src/epost.js';

const iso = (tid) => (tid ? tid.replace(' ', 'T') + 'Z' : null);
const SALG = (kolonne, id) => '(SELECT MIN(nr) FROM bilag WHERE ' + kolonne + ' = ' + id + " AND kategori = 'salg' AND retter IS NULL"
    + ' AND nr NOT IN (SELECT retter FROM bilag WHERE retter IS NOT NULL))';

// Forhåndsbestillingene av skiltet og bestillingene av årboka, nyeste først, med bilaget til salget hvis det er ført.
export async function onRequestGet({ env }) {
    const forhand = await env.DB.prepare('SELECT f.*, f.skilt_id IS NOT NULL AS laget, ' + SALG('forhand_id', 'f.id') + ' AS salg '
        + 'FROM forhandsbestilling f ORDER BY f.id DESC LIMIT 200').all();
    const arbok = await env.DB.prepare('SELECT b.*, s.navn AS skiltnavn, ' + SALG('bestilling_id', 'b.id') + ' AS salg '
        + 'FROM bestilling b JOIN skilt s ON s.id = b.skilt_id ORDER BY b.id DESC LIMIT 200').all();
    return json({
        forhand: forhand.results.map((f) => ({
            nr: f.id, opprettet: iso(f.opprettet), bruk: f.bruk, stil: f.stil, skiltnavn: f.skiltnavn, navn: f.navn, epost: f.epost,
            farger: skiltfarger(f), fot: !!f.fot, gave: !!f.gave, arbok: !!f.arbok, laget: !!f.laget, salg: f.salg
        })),
        arbok: arbok.results.map((b) => {
            const a = lesObjekt(b.adresse);
            return {
                nr: b.id, opprettet: iso(b.opprettet), betalt: iso(b.betalt), ar: b.ar, status: b.status, test: b.betaling === 'test',
                sider: b.sider, antall: b.antall, belop: b.belop, skiltnavn: b.skiltnavn, navn: [a.fornavn, a.etternavn].filter(Boolean).join(' '),
                poststed: a.poststed || '', epost: a.epost || '', salg: b.salg
            };
        })
    });
}
