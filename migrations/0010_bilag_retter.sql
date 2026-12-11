-- Et bilag kan bare rettes én gang, også om rettingen sendes to ganger samtidig.
CREATE UNIQUE INDEX bilag_retter ON bilag (retter);
