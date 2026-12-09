# Trykk av årboka

Undersøkt 9. desember 2026. Priser og vilkår endrer seg, så sjekk kildene før du regner på marginer.

## Valg: Gelato

Gelato er valgt foreløpig. Neste steg er å bestille en prøvebok.

Hvorfor Gelato:

- Innbundet fotobok produseres i Norge (Norge er ett av 17 produksjonsland), så det blir ingen importmoms eller fortollingsgebyr for kunden.
- Sendes i nøytral pakke uten Gelato-merke. Egne innlegg og etiketter fra 0,49 dollar per stykk (krever Gelato+).
- API tar ordre med egen PDF, og sidetallet settes per ordre (`pageCount`). Det finnes kladdeordre (`orderType: "draft"`) som ikke går i produksjon før de godkjennes.
- Ingen minimum og ingen oppstartskostnad.

Kilder: [produktside med priser](https://www.gelato.com/no/tilpasset/bestsellers/hardcover-photo-book?region=EU), [white label](https://www.gelato.com/no/white-label-products), [Create order v4](https://dashboard.gelato.com/docs/orders/v4/create/), [Supplying artwork](https://dashboard.gelato.com/docs/guides/order-artwork/).

## Gelato: produkt og pris

Innbundet fotobok med matt laminert omslag, 170 g bestrøket silkepapir og limt rygg. Formater 20x20, 21x28 og 28x28 cm. 30 til 200 innsider i steg på 2.

Priser til Norge, eks. mva:

| | Uten abonnement | Med Gelato+ |
|---|---|---|
| 20x20, 30 sider | 132,57 kr | 99,43 kr |
| 20x20, 40 sider | 149,53 kr | 112,15 kr |
| Hver ekstra side | ca. 1,70 kr | |
| Frakt til Norge, første bok | 90,58 kr | |

Gelato+ koster fra 207,48 kr i måneden og lønner seg fra omtrent 6 bøker i måneden.

Regnestykke for årboka på 749 kr inkl. mva: 599 kr eks. mva, minus rundt 240 kr for bok og frakt, gir cirka 360 kr per bok før betalingsgebyr. De 10 ekstra sidene (99 kr) koster oss omtrent 17 kr.

Product-UID for 20x20, til API-et:

```
photobooks-hardcover_pf_200x200-mm-8x8-inch_pt_170-gsm-65lb-coated-silk_cl_4-4_ccl_4-4_bt_glued-left_ct_matt-lamination_prt_1-0_cpt_130-gsm-65-lb-cover-coated-silk_ver
```

## Gelato: merker på boka

- Gelato trykker en strekkode bak på omslaget, og kan sette en liten QR-kode på siste trykte innside. Kodene brukes til å sette sammen omslag og innmat. Det er produksjonskoder, ikke logo, men det må sjekkes på prøveboka hvor store de er og hvor de havner.
- Produktsiden sier at bakre omslag ikke kan trykkes, mens hjelpesenteret sier at rygg og bakside kan designes. Malen og prøveboka avgjør hva som stemmer.
- Vår egen logo: på forsiden, på en egen side bakerst inne i boka og på innlegg eller etikett i pakken.

Kilde: [How do I design a photo book?](https://support.gelato.com/en/articles/8996282-how-do-i-design-a-photo-book)

## Filkrav

Alt leveres som en enkelt PDF med omslag og innsider. Malen lastes ned i Gelatos editor: velg format og sidetall, klikk menyen ved siden av «Start designing» og velg «Download template».

Rekkefølgen i PDF-en (40 innsider gir 43 sider):

1. Omslaget som ett oppslag: bakside, rygg og forside. På innbundet bok kommer omslag som brettes rundt pappen og fuger i tillegg. Mål og ryggbredde avhenger av sidetallet, og står i malen eller i API-et ([cover dimensions](https://dashboard.gelato.com/docs/products/product/cover-dimensions/)).
2. Blank side (innsiden av fremre perm).
3. Innsidene som enkeltsider, ikke oppslag. 20x20 cm pluss 3 mm utfall på alle kanter, altså 206x206 mm.
4. Blank side (innsiden av bakre perm).

Teknisk:

- PDF/X-4 med output intent GRACoL 2006. sRGB-bilder er greit.
- Fonter innebygd, minst 7 pt.
- Bilder 150 til 300 dpi i faktisk størrelse.
- 3 mm utfall på fotobøker. Viktig innhold minst 4 mm innenfor kanten. Mot ryggen bør tekst holdes godt lenger inn (forslag: 12 mm), fordi limt rygg spiser litt av innermargen.
- Ingen skjæremerker, fargefelt eller passmerker.
- Flat ut gjennomsiktighet og lag. Grå tekst i bare en kanal (for eksempel K70), stor sort flate som 60/60/60/100.

Kilde: [What are the design requirements for PDF uploads?](https://support.gelato.com/en/articles/8996349-what-are-the-design-requirements-for-pdf-uploads)

## Lage PDF-en

`npm run arbok` lager PDF-en etter rekkefølgen over (`verktoy/arbok.mjs`, motoren ligger i `public/arbok/arbok.js`). Med `--kode` brukes valgene eieren har lagret i fanen «Årboka» på eiersiden, og `--prod` henter fra den ekte databasen. Filene havner i `utskrift/`.

```bash
npm run arbok -- --demo --design alle --bilder ~/Bilder/hytta
npm run arbok -- --kode <skiltkode> --design gjestebok
```

Tre design eieren velger mellom:

| Design | Sider | Bilder | Omslag |
|---|---|---|---|
| Klassisk | Kremhvite, titler med seriffer | Over hilsenen, hele bildet vises | Perm i skiltets farge, bildet i ramme |
| Fotoalbum | Hvite | Helt ut til kanten øverst på siden | Hvitt, bildet går ut over kanten |
| Gjestebok | Linjerte, hilsenen i håndskrift | Som innlimte fotografier med tape | Lerret med påklistret etikett |

Valgene eieren tar selv på eiersiden: design, forord, forsidebilde, hilsener som ikke skal med og hilsener som skal med uten bildet. Onkels upassende hilsen og bildet han tok, kan altså velges bort fra boka uten å slette noe. I skriptet overstyrer `--design`, `--forord`, `--forside`, `--uten` og `--uten-bilde` det eieren har lagret.

Slik legger motoren ut sidene:

- Side 1 er tittelsiden. Side 2 er forordet, eller «året i tall» hvis det ikke finnes noe forord.
- Hilsenene kommer i tidsrekkefølge. En hilsen med bilde starter en ny side. Korte hilsener uten bilde fyller plassen som er igjen, og bildet krymper litt hvis det gir plass til dem.
- Lange tekster får mindre skrift. Hvis det fortsatt ikke er plass, får bildet en egen side.
- Ledige sider blir notatsider. Siste side er kolofonen med logoen. Den nederste delen av siden står tom, i tilfelle Gelato setter en QR-kode der.
- Boka er 40 sider, eller neste tiside opp til 120. Blir det flere sider, må eieren velge bort noe.
- Emoji og tegn skriftene mangler blir fjernet, og skriptet sier fra om hvilke hilsener det gjelder. Bilder under 150 dpi gir også en advarsel.

Kjente hull:

- Ryggbredden er et anslag (6,4 mm for 40 sider) til vi har Gelatos mal. Last ned malen for samme sidetall og kjør med `--mal <fil>`, så regnes ryggen ut fra malen. `--hjelpelinjer` tegner skjærekant, trygg sone og omslagets paneler, så du kan legge PDF-en over malen og sjekke.
- PDF-en er ikke formelt PDF/X-4 (den mangler output intent med GRACoL-profil). Skjærekant og utfall er satt riktig, og skriftene er innebygd. Prøveboka viser om Gelato godtar den.
- Bildene fra nettsiden som demoen bruker er bare cirka 800 px. Bruk egne mobilbilder med `--bilder` til prøveboka.

## Eiersiden

Fanen «Årboka» viser boka slik den blir, med omslag og alle oppslag. Eieren velger design, forsidebilde og forord, og kan ta ut hilsener eller bare bildet. Valgene lagres med en gang i tabellen `arbok`, en rad per skilt og år, og ingenting slettes fra gjesteboka. Forhåndsvisningen bruker den samme motoren og de samme skriftene som PDF-en. Eieren kan ikke laste ned PDF-en.

## Bestilling

Under forhåndsvisningen bestiller eieren boka: antall, adresse og et kryss for å godkjenne boka for trykk. Bestillingen fryser valgene og hvilke hilsener som er med, så senere endringer ikke påvirker boka som er bestilt. Prisen regnes ut på serveren.

Betaling er ikke koblet på ennå. Inntil videre kan bare skilt med `testbestilling` bestille, og de betaler med en testknapp som ikke trekker penger. Flyten for meg:

1. `npm run bestilling -- --testskilt <kode>` slår på testbestilling for et skilt.
2. Eieren bestiller og testbetaler på eiersiden. Er `VARSEL_URL` satt, får jeg et varsel uten personopplysninger.
3. `npm run bestilling` viser bestillingene, og `--lag <nr>` lager `utskrift/bestilling-<nr>/` med trykkfilen, `bestilling.txt` og `gelato.json`.
4. Jeg lager bestillingen hos Gelato for hånd fra `bestilling.txt`, og setter status med `--status <nr> --til sendt_til_trykk` og senere `sendt`.

Kunden får e-post når bestillingen er betalt, og når boka er sendt (`--status <nr> --til sendt --sporing <lenke>`). Det krever Workers Paid. På gratisplanen får bare jeg e-post om hver betalte bestilling.

Neste steg:

- Ekte betaling (Vipps eller kort) i stedet for testknappen.
- Workers Paid, så kundene får e-post og serveren kan regne ut sidetallet selv. Nå kommer sidetallet fra eierens nettleser, og `--lag` advarer hvis boka blir et annet sidetall enn det som er betalt.
- Avklare om frakt skal være med i prisen (`PRIS_ARBOK.frakt` er 0 nå).
- Sende `gelato.json` til Gelatos API som kladdeordre (`orderType: "draft"`), når PDF-en ligger på en adresse Gelato kan hente den fra.

## Prøveboka: hva den skal svare på

- Farger og skarphet på mobilbilder fra gjestene.
- Om teksten er lett å lese, og hvor mye som forsvinner inn mot ryggen.
- Hvor strekkoden og eventuell QR-kode havner, og hvor synlige de er.
- Om baksiden av omslaget blir trykt.
- Om vår egen PDF blir godtatt uten feil.
- Emballasje og leveringstid til Norge.
- Om kunden må betale importmoms eller et gebyr til Posten eller Bring ved levering. Det må være avklart før salget åpner.

## Andre leverandører som ble vurdert

| Leverandør | Hvorfor ikke |
|---|---|
| Elite Foto | Selger bare til privatpersoner. Ingen forhandleravtale, egen logo, API eller PDF-opplasting er nevnt. Fra 499 kr for 20x20. Trykkes i Larvik. |
| Prodigi | White label og egen pakkseddel, men sender fra UK eller EU, så kunden betaler moms og gebyr. |
| Cloudprinter | White label, men ukjent hvor bøker til Norge produseres. Pris vises bare med konto. |
| Saal Digital | Ingen logo, liten strekkode kan fjernes, 35 % rabatt med Professional Account. Men ingen PDF eller API, og sender fra Tyskland. |
| Lulu | Sender til Norge, men mottakeren betaler toll og avgifter. Fant ikke 20x20 eller pris. |
| Blurb | API-et sender bare til USA og Canada. Logoside bak i boka koster ekstra å fjerne. |
| CEWE | Selger til privatpersoner. Sidetall går i steg på 4 fra 26, så 40 sider går ikke. |

## Moms og import

Tolletaten skriver at fotobøker ikke regnes som bøker i momsfritaket. En fotobok fra utlandet får derfor 25 % importmoms, og kunden får som regel et gebyr fra Posten eller Bring. Vårt eget salg av årboka har trolig også 25 % mva. Dette bør bekreftes med regnskapsfører.

Kilde: [Tolletaten om bøker](https://www.toll.no/no/varer/boker).
