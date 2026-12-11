-- Regnskapet: ett bilag per kjøp, salg eller gebyr (npm run bilag). belop er i øre, med mva så lenge foretaket ikke er
-- mva-registrert. kategori er en nøkkel i KATEGORIER i src/regnskap.js. betaling: vipps, kort, konto (foretakets konto)
-- eller privat (eierens egne penger). fil er nøkkelen til kvitteringen i R2 (bilag/...), og ingen rute viser den.
-- Et bilag kan ikke endres eller slettes. En feil rettes med et nytt bilag med motsatt beløp, der retter er nummeret det retter.
CREATE TABLE bilag (
    nr INTEGER PRIMARY KEY,
    dato TEXT NOT NULL CHECK (dato GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    kategori TEXT NOT NULL,
    tekst TEXT NOT NULL,
    belop INTEGER NOT NULL,
    betaling TEXT NOT NULL CHECK (betaling IN ('vipps', 'kort', 'konto', 'privat')),
    motpart TEXT NOT NULL DEFAULT '',
    referanse TEXT NOT NULL DEFAULT '',
    fil TEXT,
    retter INTEGER REFERENCES bilag (nr),
    bestilling_id INTEGER REFERENCES bestilling (id),
    forhand_id INTEGER REFERENCES forhandsbestilling (id),
    fort TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX bilag_dato ON bilag (dato);

CREATE TRIGGER bilag_endres BEFORE UPDATE ON bilag
BEGIN
    SELECT RAISE(ABORT, 'Et bilag kan ikke endres. Rett det med et nytt bilag.');
END;

CREATE TRIGGER bilag_slettes BEFORE DELETE ON bilag
BEGIN
    SELECT RAISE(ABORT, 'Et bilag kan ikke slettes. Rett det med et nytt bilag.');
END;
