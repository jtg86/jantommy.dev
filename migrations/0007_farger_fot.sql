-- Fargene kunden har valgt på skiltet (nøkler fra SKILTFARGER), og om de vil ha fot.
-- Tomme farger betyr at stilens egne farger brukes.
ALTER TABLE forhandsbestilling ADD COLUMN lys TEXT NOT NULL DEFAULT '';
ALTER TABLE forhandsbestilling ADD COLUMN mork TEXT NOT NULL DEFAULT '';
ALTER TABLE forhandsbestilling ADD COLUMN fot INTEGER NOT NULL DEFAULT 0;
