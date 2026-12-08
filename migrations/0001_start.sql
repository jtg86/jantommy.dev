CREATE TABLE skilt (
    id INTEGER PRIMARY KEY,
    kode TEXT NOT NULL UNIQUE,
    eier_hash TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL CHECK (type IN ('hytte', 'bat', 'utleie')),
    navn TEXT NOT NULL,
    godkjenning INTEGER NOT NULL DEFAULT 0,
    gjestebok INTEGER NOT NULL DEFAULT 1,
    info TEXT NOT NULL DEFAULT '{}',
    opprettet TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE hilsen (
    id INTEGER PRIMARY KEY,
    skilt_id INTEGER NOT NULL REFERENCES skilt (id),
    navn TEXT NOT NULL,
    tekst TEXT NOT NULL,
    tur TEXT,
    bilde TEXT,
    status TEXT NOT NULL CHECK (status IN ('synlig', 'venter', 'skjult')),
    avsender TEXT NOT NULL,
    opprettet TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX hilsen_skilt ON hilsen (skilt_id, status, id DESC);
CREATE INDEX hilsen_avsender ON hilsen (avsender, opprettet);
CREATE UNIQUE INDEX hilsen_bilde ON hilsen (bilde) WHERE bilde IS NOT NULL;
