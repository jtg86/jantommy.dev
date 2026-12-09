-- testbestilling = 1 lar skiltet bestille årboka med testbetaling, så flyten kan prøves før betalingen er på plass.
ALTER TABLE skilt ADD COLUMN testbestilling INTEGER NOT NULL DEFAULT 0;

-- En bestilling er et øyeblikksbilde av boka slik eieren godkjente den: valgene, hvilke hilsener
-- som er med, navnet på skiltet og sidetallet. Hilsener som kommer senere, blir ikke med.
-- adresse er JSON med fornavn, etternavn, adresse1, adresse2, postnummer, poststed, epost og telefon.
CREATE TABLE bestilling (
    id INTEGER PRIMARY KEY,
    skilt_id INTEGER NOT NULL REFERENCES skilt (id),
    ar INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('venter_betaling', 'betalt', 'sendt_til_trykk', 'sendt', 'kansellert')),
    betaling TEXT,
    valg TEXT NOT NULL,
    hilsener TEXT NOT NULL,
    navn TEXT NOT NULL,
    sider INTEGER NOT NULL,
    antall INTEGER NOT NULL,
    belop INTEGER NOT NULL,
    adresse TEXT NOT NULL,
    opprettet TEXT NOT NULL DEFAULT (datetime('now')),
    betalt TEXT,
    endret TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX bestilling_skilt ON bestilling (skilt_id, ar);
