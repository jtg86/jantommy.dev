-- Skiltet som er laget til forhåndsbestillingen (npm run skilt3d -- --forhand <nummer>). Tomt til det er opprettet.
ALTER TABLE forhandsbestilling ADD COLUMN skilt_id INTEGER REFERENCES skilt(id);
