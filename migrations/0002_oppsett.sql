-- oppsatt = 0 til eieren har gått gjennom oppsettet første gang. Navnet kan være tomt.
ALTER TABLE skilt ADD COLUMN oppsatt INTEGER NOT NULL DEFAULT 0;
UPDATE skilt SET oppsatt = 1;
