const { DatabaseSync } = require("node:sqlite");

// la base est un simple fichier, il est cree tout seul s'il n'existe pas
const db = new DatabaseSync("garage.db");

db.exec(`
    CREATE TABLE IF NOT EXISTS voiture (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        marque TEXT NOT NULL,
        modele TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        annee INTEGER NOT NULL,
        kilometrage INTEGER NOT NULL DEFAULT 0,
        carburant TEXT NOT NULL,
        prix REAL NOT NULL,
        date_ajout TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
`);

module.exports = db;
