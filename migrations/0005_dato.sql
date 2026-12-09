-- Når gjesten var der, i norsk tid (YYYY-MM-DD). dato_fra er dagen hilsenen ble skrevet når gjesten
-- ikke velger selv, og dato_til er bare satt når gjesten har valgt en periode. dato_fra avgjør
-- hvilken årbok hilsenen havner i, og rekkefølgen i boka.
ALTER TABLE hilsen ADD COLUMN dato_fra TEXT;
ALTER TABLE hilsen ADD COLUMN dato_til TEXT;

-- Eldre hilsener får dagen de ble skrevet. Sommertid regnes grovt etter måned.
UPDATE hilsen SET dato_fra = date(opprettet, CASE WHEN strftime('%m', opprettet) BETWEEN '04' AND '10' THEN '+2 hours' ELSE '+1 hour' END);

CREATE INDEX hilsen_dato ON hilsen (skilt_id, dato_fra);
