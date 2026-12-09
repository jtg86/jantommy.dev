-- Eierens valg for årboka, en rad per skilt og år. valg er JSON: design, forord, forsidebilde,
-- utelatt (hilsener som ikke skal med) og utenBilde (hilsener som skal med uten bildet).
CREATE TABLE arbok (
    skilt_id INTEGER NOT NULL REFERENCES skilt (id),
    ar INTEGER NOT NULL,
    valg TEXT NOT NULL DEFAULT '{}',
    endret TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (skilt_id, ar)
);
