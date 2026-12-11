// Det verktøyene har felles: databasen og bildene via wrangler, nye skilt og eierkort, skriftene og Gelatos mal.
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONTFILER } from '../public/arbok/arbok.js';
import { PDFDocument } from '../public/arbok/pdf.js';

export const ROT = fileURLToPath(new URL('..', import.meta.url));
const MM = 25.4 / 72;

// Samme regel som HILSEN_AR i src/felles.js.
export const HILSEN_AR = 'substr(dato_fra, 1, 4)';

export function stopp(melding) {
    console.error(melding);
    process.exit(1);
}

function wrangler(args) {
    try {
        return execFileSync('npx', ['wrangler', ...args], { cwd: ROT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (feil) {
        throw new Error(wranglerFeil(feil));
    }
}

// Med --json legger wrangler feilen i stdout, ikke i stderr.
function wranglerFeil(feil) {
    let tekst;
    try {
        const svar = JSON.parse(feil.stdout).error;
        const notater = (svar.notes || []).map((n) => n.text);
        tekst = notater.length ? notater.join('\n') : svar.text;
    } catch {
        const ut = String(feil.stderr || '').trim();
        tekst = ut ? ut.split('\n').slice(-3).join('\n') : feil.message;
    }
    if (/no such (table|column)/.test(tekst)) {
        tekst += '\nDatabasen mangler en migrering. Kjør npm run db:prod (eller db:lokal) først.';
    }
    return tekst;
}

// Et nytt skilt: koden til QR-koden, den hemmelige nøkkelen til eierkortet og SQL-en som lagrer skiltet.
export function nyttSkilt(type, navn) {
    // Uten tegn som er lette å forveksle (0/o, 1/l/i).
    const TEGN = 'abcdefghjkmnpqrstuvwxyz23456789';
    const kode = Array.from({ length: 8 }, () => TEGN[randomInt(TEGN.length)]).join('');
    const nokkel = randomBytes(32).toString('base64url');
    const tekst = (s) => "'" + s.replace(/'/g, "''") + "'";
    const sql = 'INSERT INTO skilt (kode, eier_hash, type, navn, gjestebok) VALUES ('
        + [tekst(kode), tekst(eierHash(nokkel)), tekst(type), tekst(navn), type === 'utleie' ? 0 : 1].join(', ') + ');';
    return { kode, nokkel, sql };
}

export const eierHash = (nokkel) => createHash('sha256').update(nokkel).digest('hex');

// Eierkortene lagres også her på maskinen: databasen har bare et avtrykk av nøkkelen, så lenken kan ikke lages på nytt.
// Fila er hemmelig og ikke i git. Den som har en lenke, styrer det skiltet. Gir false om lenken sto der fra før.
export function lagreEierkort({ kode, type, navn, lenke, hvor, forhand }) {
    const fil = join(ROT, 'eierkort.lokal.txt');
    if (!existsSync(fil)) writeFileSync(fil, 'Eierkort til skiltene. Hemmelig: den som har en lenke, styrer det skiltet. Fila er ikke i git.\n\n', { mode: 0o600 });
    if (readFileSync(fil, 'utf8').includes(lenke)) return false;
    const tid = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Oslo' }).slice(0, 16);
    appendFileSync(fil, [tid, hvor, 'skilt ' + kode, type + (navn ? ' «' + navn + '»' : ' uten navn'), forhand ? 'forhåndsbestilling ' + forhand : null, lenke].filter(Boolean).join(' | ') + '\n');
    return true;
}

// prod = true bruker den ekte databasen og bøtta, ellers de lokale.
export function sky(prod) {
    const sted = prod ? ['--remote', '--jurisdiction', 'eu'] : ['--local'];
    const objekt = (handling, nokkel, ...mer) => wrangler(['r2', 'object', handling, 'kvist-bilder/' + nokkel, ...sted, ...mer]);
    return {
        navn: prod ? 'databasen' : 'den lokale databasen',
        d1: (sql) => JSON.parse(wrangler(['d1', 'execute', 'kvist', ...(prod ? ['--remote'] : ['--local']), '--json', '--command', sql]))[0].results,
        hentBilde: (nokkel, fil) => objekt('get', nokkel, '--file', fil),
        lastOpp: (nokkel, fil, type) => objekt('put', nokkel, '--file', fil, '--content-type', type),
        slett: (nokkel) => objekt('delete', nokkel)
    };
}

export const sqlTekst = (s) => "'" + String(s).replace(/'/g, "''") + "'";

export async function lesFonter() {
    const fonter = {};
    for (const [navn, fil] of Object.entries(FONTFILER)) fonter[navn] = await readFile(join(ROT, 'public/arbok/fonter', fil));
    return fonter;
}

export async function lesMal(fil) {
    const mal = await PDFDocument.load(await readFile(fil), { ignoreEncryption: true });
    const { width, height } = mal.getPage(0).getSize();
    return { bredde: width * MM, hoyde: height * MM };
}

export const komma = (v) => v.toFixed(1).replace('.', ',');

// Innstillingene for e-post: fra miljøet, ellers fra .dev.vars (som ikke er i git).
export function miljo() {
    const env = {};
    try {
        for (const linje of readFileSync(join(ROT, '.dev.vars'), 'utf8').split('\n')) {
            const treff = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/.exec(linje);
            if (treff) env[treff[1]] = treff[2].replace(/^"(.*)"$/, '$1');
        }
    } catch {
        // Uten .dev.vars brukes bare miljøet.
    }
    return { ...env, ...process.env };
}

export const slug = (tekst) => String(tekst).toLocaleLowerCase('nb-NO')
    .replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Hilsenene med bildene som bytes. sql må velge id, navn, tekst, tur, bilde, opprettet, dato_fra og dato_til.
export async function hentHilsener(kilde, sql, tmp) {
    const hilsener = [];
    for (const r of kilde.d1(sql)) {
        let bilde = null;
        if (r.bilde && /^[a-f0-9]{32}$/.test(r.bilde)) {
            const fil = join(tmp, r.bilde + '.jpg');
            try {
                kilde.hentBilde(r.bilde, fil);
                bilde = await readFile(fil);
            } catch {
                console.warn('Fant ikke bildet til hilsenen fra ' + r.navn + '. Den kommer med uten bilde.');
            }
        }
        hilsener.push({ ...r, datoFra: r.dato_fra, datoTil: r.dato_til, bilde });
    }
    return hilsener;
}
