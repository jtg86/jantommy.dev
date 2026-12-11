// Skriver en side per variant (index.html, bat.html, utleie.html) fra index.html og VARIANTER i script.js,
// så søkemotorene ser teksten til hver variant uten JavaScript. Kjør etter endringer i index.html eller VARIANTER.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const ADRESSE = 'https://takkforturen.no';

function stopp(melding) {
    console.error(melding);
    process.exit(1);
}

function hentVarianter() {
    const kilde = readFileSync(join(PUBLIC, 'script.js'), 'utf8');
    const treff = kilde.match(/const VARIANTER = (\{[\s\S]*?\n {4}\});/);
    if (!treff) stopp('Fant ikke VARIANTER i script.js.');
    return vm.runInNewContext('(' + treff[1] + ')');
}

const tekst = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const attr = (s) => tekst(s).replace(/"/g, '&quot;');

// Bytter ett sted i siden, og stopper hvis stedet ikke finnes nøyaktig en gang.
function bytt(html, monster, ny, hva) {
    const antall = (html.match(new RegExp(monster.source, 'g')) || []).length;
    if (antall !== 1) stopp(`Fant ${hva} ${antall} ganger i index.html, ventet en.`);
    return html.replace(monster, ny);
}

function settTekst(html, id, verdi) {
    return bytt(html, new RegExp(`(<[a-z0-9]+[^>]*\\sid="${id}"[^>]*>)[^<]*(</)`), (_, start, slutt) => start + tekst(verdi) + slutt, `#${id}`);
}

function settAttr(html, id, navn, verdi) {
    return bytt(html, new RegExp(`<[a-z]+[^>]*\\sid="${id}"[^>]*>`), (tagg) => {
        const ny = tagg.replace(new RegExp(`\\s${navn}="[^"]*"`), () => ` ${navn}="${attr(verdi)}"`);
        if (!ny.includes(` ${navn}="`)) stopp(`#${id} mangler ${navn}.`);
        return ny;
    }, `#${id}`);
}

function settMeta(html, nokkel, verdi) {
    return bytt(html, new RegExp(`(<meta ${nokkel} content=")[^"]*(">)`), (_, start, slutt) => start + attr(verdi) + slutt, nokkel);
}

// Krysser av den ene radioknappen i en gruppe, som skjemaet viser før skriptet har kjørt.
function settValgt(html, gruppe, verdi) {
    let funnet = 0;
    const ny = html.replace(new RegExp(`<input type="radio" name="${gruppe}"[^>]*>`, 'g'), (tagg) => {
        const uten = tagg.replace(' checked>', '>');
        if (!uten.includes(`value="${verdi}"`)) return uten;
        funnet++;
        return uten.replace(/>$/, ' checked>');
    });
    if (funnet !== 1) stopp(`Fant ikke valget ${verdi} i ${gruppe}.`);
    return ny;
}

function jsonLd(v) {
    const side = v.side;
    const pris = String(v.priser[0][1]).replace(/\D/g, '');
    if (!pris) stopp('Fant ikke prisen på skiltet i VARIANTER.');
    const data = {
        '@context': 'https://schema.org',
        '@graph': [
            { '@type': 'Organization', '@id': `${ADRESSE}/#foretak`, name: 'Takk for turen', url: `${ADRESSE}/`, logo: `${ADRESSE}/bilder/ikon-512.png` },
            { '@type': 'WebSite', '@id': `${ADRESSE}/#nettsted`, name: 'Takk for turen', url: `${ADRESSE}/`, inLanguage: 'nb-NO', publisher: { '@id': `${ADRESSE}/#foretak` } },
            {
                '@type': 'Product',
                name: side.produkt,
                description: side.produktTekst,
                image: `${ADRESSE}/bilder/${side.delBilde}`,
                brand: { '@type': 'Brand', name: 'Takk for turen' },
                offers: {
                    '@type': 'Offer',
                    price: pris,
                    priceCurrency: 'NOK',
                    availability: 'https://schema.org/PreOrder',
                    itemCondition: 'https://schema.org/NewCondition',
                    url: `${ADRESSE}${side.sti}#bestill`,
                    seller: { '@id': `${ADRESSE}/#foretak` }
                }
            }
        ]
    };
    return JSON.stringify(data, null, 4).replace(/</g, '\\u003c');
}

function lagSide(mal, k, v) {
    const side = v.side;
    const adresse = ADRESSE + side.sti;
    let html = mal;

    html = bytt(html, /<html lang="nb" data-variant="[a-z]+">/, () => `<html lang="nb" data-variant="${k}">`, 'data-variant på <html>');
    html = bytt(html, /<title>[^<]*<\/title>/, () => `<title>${tekst(side.tittel)}</title>`, '<title>');
    html = settMeta(html, 'name="description"', side.beskrivelse);
    html = bytt(html, /<link rel="canonical" href="[^"]*">/, () => `<link rel="canonical" href="${adresse}">`, 'canonical');
    html = settMeta(html, 'property="og:title"', side.delTittel);
    html = settMeta(html, 'property="og:description"', side.delTekst);
    html = settMeta(html, 'property="og:url"', adresse);
    html = settMeta(html, 'property="og:image"', `${ADRESSE}/bilder/${side.delBilde}`);
    html = settMeta(html, 'property="og:image:alt"', side.delBildeAlt);
    html = bytt(html, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => `<script type="application/ld+json">\n${jsonLd(v)}\n</script>`, 'JSON-LD');

    // Utleie har ikke bilde øverst, så der er det ingenting å laste på forhånd.
    const heltebilde = existsSync(join(PUBLIC, 'bilder', `${k}-vegg.webp`));
    html = bytt(html, /(<link rel="preload" href="bilder\/[a-z]+-vegg(?:-m)?\.webp"[^>]*>\n)+/, (linjer) =>
        heltebilde ? linjer.replace(/bilder\/[a-z]+-vegg/g, `bilder/${k}-vegg`) : '', 'forhåndslastingen av bildet øverst');

    html = bytt(html, /<nav class="faner"[\s\S]*?<\/nav>/, (nav) => {
        const ny = nav.replace(/ aria-current="page"/g, '').replace(`data-variant="${k}">`, `data-variant="${k}" aria-current="page">`);
        if (!ny.includes('aria-current="page"')) stopp(`Fant ikke fanen til ${k}.`);
        return ny;
    }, 'fanene');

    html = settTekst(html, 't-merke', v.merke);
    html = settTekst(html, 't-h1', v.h1);
    html = settTekst(html, 't-ingress', v.ingress);
    html = settTekst(html, 'm-type', v.type);
    html = settTekst(html, 'm-sted', v.navn);
    html = settTekst(html, 't-eg-h2', v.egH2);
    html = settTekst(html, 't-pris-h2', v.prisH2);
    ['norsk', 'moderne'].forEach((plass, i) => {
        html = settTekst(html, `st-${plass}-h`, v.skilt[i].navn);
        html = settTekst(html, `st-${plass}-p`, v.skilt[i].tekst);
        html = settTekst(html, `f-stil-${plass}-tekst`, v.skilt[i].navn);
    });
    html = settTekst(html, 't-maal', v.maal);
    html = settTekst(html, 't-feste', v.feste);
    html = settTekst(html, 'l-skiltnavn', v.navnLedetekst);
    if (v.film) {
        html = settAttr(html, 'film', 'src', `film/${k}.mp4`);
        html = settAttr(html, 'film', 'poster', `bilder/${k}-film.jpg`);
        html = settAttr(html, 'film', 'aria-label', v.film);
    }
    html = settAttr(html, 'f-skiltnavn', 'value', v.navn);

    if (v.historie) {
        html = settTekst(html, 'h-h2', v.historie.h2);
        html = settTekst(html, 'h-tekst', v.historie.tekst);
        html = settTekst(html, 'sitat', v.sitat);
        html = settTekst(html, 'g-h2', v.gave.h2);
        html = settTekst(html, 'g-tekst', v.gave.tekst);
        [['bok', v.bilder.bok], ['ute', v.bilder.ute], ['tur', '']].forEach(([navn, alt]) => {
            html = settAttr(html, `bilde-${navn}`, 'src', `bilder/${k}-${navn}.webp`);
            html = settAttr(html, `bilde-${navn}`, 'alt', alt);
        });
    }
    if (v.bok) {
        html = settTekst(html, 'b-h2', v.bok.h2);
        html = settTekst(html, 'b-ingress', v.bok.ingress);
        ['b-dato', 'b-tekst1', 'b-hvem1', 'b-dato2', 'b-tekst2', 'b-hvem2', 'b-tekst3', 'b-hvem3'].forEach((id, i) => {
            html = settTekst(html, id, v.bok.sider[i]);
        });
    }

    html = settValgt(html, 'bruk', k);
    // Samme regel som i settVariant() i script.js.
    html = settValgt(html, 'stil', k === 'utleie' ? 'moderne' : 'norsk');
    return html;
}

const VARIANTER = hentVarianter();
const mal = readFileSync(join(PUBLIC, 'index.html'), 'utf8');

for (const [k, v] of Object.entries(VARIANTER)) {
    if (!v.side) stopp(`${k} mangler side i VARIANTER.`);
    const fil = v.side.sti === '/' ? 'index.html' : `${v.side.sti.slice(1)}.html`;
    const html = lagSide(mal, k, v);
    const sti = join(PUBLIC, fil);
    if (existsSync(sti) && readFileSync(sti, 'utf8') === html) {
        console.log(`${fil}: uendret`);
        continue;
    }
    writeFileSync(sti, html);
    console.log(`${fil}: skrevet`);
}
