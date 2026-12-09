#!/usr/bin/env node
// Lager årboka som PDF til trykk hos Gelato, fra et skilt i databasen eller fra demohilsener.
// Bruk:
//   npm run arbok -- --demo [--type hytte|bat] [--bilder <mappe med egne bilder>]
//   npm run arbok -- --kode <skiltkode> [--ar 2026] [--prod]
// --kode bruker valgene eieren har lagret på eiersiden. Disse overstyrer dem:
//   --design klassisk|fotoalbum|gjestebok|alle   --navn "Fjellro"   --forord "..."   --forside <id>
//   --uten 12,15 (hilsener som ikke skal med)   --uten-bilde 9 (hilsener som skal med uten bildet)
// Trykk:
//   --sider 40   --mal <Gelatos mal.pdf>   --rygg <mm>   --hjelpelinjer   --ut utskrift
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { DESIGN, FORMAT, anslaOmslag, lagBokPdf } from '../public/arbok/arbok.js';
import { HILSEN_AR, ROT, hentHilsener, komma, lesFonter, lesMal, sky, slug, stopp } from './felles.mjs';

const SRGB = '/System/Library/ColorSync/Profiles/sRGB Profile.icc';

const { values: valg } = parseArgs({
    options: {
        demo: { type: 'boolean', default: false },
        kode: { type: 'string' },
        ar: { type: 'string' },
        prod: { type: 'boolean', default: false },
        type: { type: 'string', default: 'hytte' },
        bilder: { type: 'string' },
        design: { type: 'string' },
        navn: { type: 'string' },
        forord: { type: 'string' },
        forside: { type: 'string' },
        uten: { type: 'string' },
        'uten-bilde': { type: 'string' },
        sider: { type: 'string' },
        mal: { type: 'string' },
        rygg: { type: 'string' },
        hjelpelinjer: { type: 'boolean', default: false },
        ut: { type: 'string', default: 'utskrift' }
    }
});

const idListe = (s) => (s ? s.split(',').map((v) => Number(v.trim())).filter(Number.isInteger) : []);
const kilde = sky(valg.prod);

// Bildene fra gjestesiden er JPEG med inntil 1600 px. Egne bilder gjøres om til det samme, rettes opp og får sRGB.
function tilJpeg(inn, ut) {
    try {
        const profil = existsSync(SRGB) ? ['-profile', SRGB] : [];
        execFileSync('magick', [inn, '-auto-orient', ...profil, '-resize', '1600x1600>', '-quality', '88', ut], { stdio: 'ignore' });
    } catch {
        execFileSync('sips', ['-s', 'format', 'jpeg', '-Z', '1600', inn, '--out', ut], { stdio: 'ignore' });
    }
}

async function fraDatabasen(tmp) {
    if (!/^[a-z2-9]{8}$/.test(valg.kode || '')) stopp('Bruk --kode med skiltkoden (8 tegn), eller --demo.');
    const ar = valg.ar || String(new Date().getFullYear());
    if (!/^\d{4}$/.test(ar)) stopp('--ar må være et årstall.');
    const [skilt] = kilde.d1("SELECT id, type, navn FROM skilt WHERE kode = '" + valg.kode + "'");
    if (!skilt) stopp('Fant ikke skiltet i ' + kilde.navn + (valg.prod ? '.' : '. Bruk --prod for den ekte.'));
    // Alle hilsener eieren ser, uansett status, sortert etter datoen gjesten var der.
    const hilsener = await hentHilsener(kilde, 'SELECT id, navn, tekst, tur, bilde, opprettet, dato_fra, dato_til FROM hilsen WHERE skilt_id = '
        + skilt.id + ' AND ' + HILSEN_AR + " = '" + ar + "' ORDER BY dato_fra, opprettet, id", tmp);
    const [lagret] = kilde.d1('SELECT valg, endret FROM arbok WHERE skilt_id = ' + skilt.id + ' AND ar = ' + Number(ar));
    let eier = {};
    if (lagret) {
        eier = JSON.parse(lagret.valg);
        console.log('Bruker valgene eieren lagret ' + lagret.endret.slice(0, 16) + ' (UTC).');
    } else {
        console.log('Eieren har ikke lagret noen valg for ' + ar + '. Boka lages med standardvalgene.');
    }
    return { skilt, hilsener, ar: Number(ar), eier };
}

async function demo(tmp) {
    const type = valg.type;
    if (!['hytte', 'bat'].includes(type)) stopp('--type må være hytte eller bat.');
    const tekster = JSON.parse(await readFile(join(ROT, 'verktoy/arbok-demo.json'), 'utf8'));
    const filer = valg.bilder
        ? (await readdir(valg.bilder)).filter((f) => /\.(jpe?g|png|heic|webp|tiff?)$/i.test(f)).sort().map((f) => join(valg.bilder, f))
        : ['tur', 'ute', 'bord', 'bok', 'vegg'].map((n) => join(ROT, 'public/bilder', type + '-' + n + '.webp'));
    if (!filer.length) stopp('Fant ingen bilder i ' + valg.bilder + '.');
    const bilder = [];
    for (const [i, fil] of filer.entries()) {
        const ut = join(tmp, 'demo-' + i + '.jpg');
        tilJpeg(fil, ut);
        bilder.push(await readFile(ut));
    }
    let n = 0;
    const hilsener = tekster.map((t, i) => ({
        id: i + 1,
        navn: t.navn,
        tekst: t.tekst,
        tur: t.tur || null,
        opprettet: t.dato + ' 11:00:00',
        datoFra: t.dato,
        datoTil: t.til || null,
        bilde: t.bilde ? bilder[n++ % bilder.length] : null
    }));
    return { skilt: { type, navn: type === 'bat' ? 'Havblikk' : 'Fjellro' }, hilsener, ar: 2026, eier: { forsidebilde: 3 } };
}

if (valg.design && valg.design !== 'alle' && !DESIGN[valg.design]) {
    stopp('Ukjent design: ' + valg.design + '. Velg ' + Object.keys(DESIGN).join(', ') + ' eller alle.');
}

const fonter = await lesFonter();
const tmp = await mkdtemp(join(tmpdir(), 'arbok-'));
try {
    const bok = valg.demo ? await demo(tmp) : await fraDatabasen(tmp);
    const eier = bok.eier;
    const designer = valg.design === 'alle' ? Object.keys(DESIGN) : [valg.design || eier.design || 'klassisk'];
    const mal = valg.mal ? await lesMal(valg.mal) : null;
    const rygg = valg.rygg ? Number(valg.rygg.replace(',', '.')) : undefined;
    await mkdir(join(ROT, valg.ut), { recursive: true });
    const navn = slug(bok.skilt.navn || valg.kode || 'skilt');

    let siste = null;
    for (const d of designer) {
        const resultat = await lagBokPdf({
            skilt: bok.skilt,
            hilsener: bok.hilsener,
            fonter,
            valg: {
                design: d,
                ar: bok.ar,
                navn: valg.navn,
                forord: valg.forord ?? eier.forord,
                forsidebilde: valg.forside ? Number(valg.forside) : eier.forsidebilde,
                utelatt: valg.uten ? idListe(valg.uten) : eier.utelatt,
                utenBilde: valg['uten-bilde'] ? idListe(valg['uten-bilde']) : eier.utenBilde,
                sider: valg.sider,
                hjelpelinjer: valg.hjelpelinjer
            },
            omslag: (innsider) => anslaOmslag(innsider, mal || { rygg })
        });
        const fil = join(ROT, valg.ut, 'arbok-' + navn + '-' + d + (valg.hjelpelinjer ? '-hjelpelinjer' : '') + '.pdf');
        await writeFile(fil, resultat.pdf);
        const { plan, omslag } = resultat;
        console.log('\nLagret ' + relative(process.cwd(), fil));
        console.log('  ' + DESIGN[d].navn + ': ' + plan.innsider + ' innsider, ' + plan.hilsener + ' hilsener, ' + plan.bilder + ' bilder');
        console.log('  Omslag ' + komma(omslag.bredde) + ' x ' + komma(omslag.hoyde) + ' mm, rygg ' + komma(omslag.rygg.w) + ' mm'
            + { anslag: ' (anslag)', manuell: ' (fra --rygg)', mal: ' (fra malen)' }[omslag.kilde]);
        for (const a of plan.advarsler) console.log('  ! ' + a);
        siste = resultat;
    }

    console.log('\nHos Gelato: velg innbundet fotobok ' + FORMAT.navn + ' med ' + siste.plan.innsider
        + ' sider, og last opp PDF-en med «Upload print file».');
    if (siste.omslag.kilde === 'anslag') {
        console.log('Ryggbredden er et anslag. Last ned Gelatos mal for ' + siste.plan.innsider
            + ' sider og kjør på nytt med --mal <fil>, eller sett --rygg.');
    }
    if (siste.omslag.kilde === 'mal') console.log('Malen må være lastet ned for ' + siste.plan.innsider + ' sider.');
} catch (feil) {
    stopp(feil.message);
} finally {
    await rm(tmp, { recursive: true, force: true });
}
