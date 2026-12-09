-- Forhåndsbestillinger av skiltet fra forsiden. avsender er en hash av IP og dato, til grensen per time.
CREATE TABLE forhandsbestilling (
    id INTEGER PRIMARY KEY,
    bruk TEXT NOT NULL CHECK (bruk IN ('hytte', 'bat', 'utleie')),
    stil TEXT NOT NULL,
    skiltnavn TEXT NOT NULL DEFAULT '',
    navn TEXT NOT NULL DEFAULT '',
    epost TEXT NOT NULL,
    gave INTEGER NOT NULL DEFAULT 0,
    arbok INTEGER NOT NULL DEFAULT 0,
    avsender TEXT NOT NULL,
    opprettet TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Eierens e-post er valgfri. varsle: e-post om nye hilsener, høyst en i døgnet (varslet er sist).
-- tips_arbok: eieren har sagt ja til e-post når årboka kan bestilles.
ALTER TABLE skilt ADD COLUMN epost TEXT;
ALTER TABLE skilt ADD COLUMN varsle INTEGER NOT NULL DEFAULT 1;
ALTER TABLE skilt ADD COLUMN tips_arbok INTEGER NOT NULL DEFAULT 0;
ALTER TABLE skilt ADD COLUMN varslet TEXT;
CREATE INDEX skilt_epost ON skilt (epost);

-- Eiernøkler i tillegg til den på eierkortet. En ny lages hver gang eieren logger inn med en lenke på e-post.
CREATE TABLE eiernokkel (
    hash TEXT PRIMARY KEY,
    skilt_id INTEGER NOT NULL REFERENCES skilt (id),
    opprettet TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX eiernokkel_skilt ON eiernokkel (skilt_id);

-- Engangslenker for innlogging. type er glemt (eieren ba om den) eller varsel (lenken i et varsel).
CREATE TABLE innlogging (
    hash TEXT PRIMARY KEY,
    skilt_id INTEGER NOT NULL REFERENCES skilt (id),
    type TEXT NOT NULL CHECK (type IN ('glemt', 'varsel')),
    utloper TEXT NOT NULL,
    opprettet TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX innlogging_skilt ON innlogging (skilt_id, opprettet);
