const express = require("express");
const db = require("./db");

const app = express();
const PORT = 3000;
const PAR_PAGE = 4;
const CARBURANTS = ["Essence", "Diesel", "Hybride", "Electrique"];
const CHAMPS = ["marque", "modele", "description", "annee", "kilometrage", "carburant", "prix"];
const OBLIGATOIRES = ["marque", "modele", "annee", "carburant", "prix"];

app.use(express.json());
app.use(express.static("public")); // le frontend

// verifie les champs recus, renvoie la liste des erreurs
// complet = true : tous les champs obligatoires doivent etre la (POST et PUT)
function verifier(voiture, complet) {
    const erreurs = [];

    if (complet) {
        for (const champ of OBLIGATOIRES) {
            if (voiture[champ] === undefined || voiture[champ] === "") {
                erreurs.push("Le champ " + champ + " est obligatoire");
            }
        }
    }

    if (voiture.carburant !== undefined && voiture.carburant !== "" && !CARBURANTS.includes(voiture.carburant)) {
        erreurs.push("Le carburant doit etre : " + CARBURANTS.join(", "));
    }

    for (const champ of ["annee", "kilometrage", "prix"]) {
        if (voiture[champ] !== undefined && voiture[champ] !== "") {
            const nombre = Number(voiture[champ]);
            if (Number.isNaN(nombre) || nombre < 0) {
                erreurs.push("Le champ " + champ + " doit etre un nombre positif");
            }
        }
    }

    return erreurs;
}

function trouver(id) {
    return db.prepare("SELECT * FROM voiture WHERE id = ?").get(id);
}

// READ : toutes les voitures, avec filtres et pagination
app.get("/api/voitures", (req, res) => {
    const conditions = [];
    const valeurs = [];

    if (req.query.keyword) {
        conditions.push("modele LIKE ?");
        valeurs.push("%" + req.query.keyword + "%");
    }
    if (req.query.marque) {
        conditions.push("LOWER(marque) = LOWER(?)");
        valeurs.push(req.query.marque);
    }
    if (req.query.carburant) {
        conditions.push("LOWER(carburant) = LOWER(?)");
        valeurs.push(req.query.carburant);
    }
    if (req.query.min_prix) {
        conditions.push("prix >= ?");
        valeurs.push(Number(req.query.min_prix));
    }
    if (req.query.max_prix) {
        conditions.push("prix <= ?");
        valeurs.push(Number(req.query.max_prix));
    }

    let where = "";
    if (conditions.length > 0) {
        where = " WHERE " + conditions.join(" AND ");
    }

    let page = parseInt(req.query.page);
    if (Number.isNaN(page) || page < 1) {
        page = 1;
    }
    const debut = (page - 1) * PAR_PAGE;

    const total = db.prepare("SELECT COUNT(*) AS total FROM voiture" + where).get(...valeurs).total;
    const voitures = db
        .prepare("SELECT * FROM voiture" + where + " ORDER BY id LIMIT ? OFFSET ?")
        .all(...valeurs, PAR_PAGE, debut);

    res.json({ total: total, par_page: PAR_PAGE, page: page, voitures: voitures });
});

// READ : une seule voiture
app.get("/api/voitures/:id", (req, res) => {
    const voiture = trouver(req.params.id);

    if (!voiture) {
        return res.status(404).json({ erreur: "Voiture introuvable" });
    }

    res.json({ voiture: voiture });
});

// CREATE
app.post("/api/voitures", (req, res) => {
    const voiture = req.body || {};
    const erreurs = verifier(voiture, true);

    if (erreurs.length > 0) {
        return res.status(400).json({ erreurs: erreurs });
    }

    const resultat = db
        .prepare(
            "INSERT INTO voiture (marque, modele, description, annee, kilometrage, carburant, prix) " +
            "VALUES (?, ?, ?, ?, ?, ?, ?)"
        )
        .run(
            voiture.marque,
            voiture.modele,
            voiture.description || "",
            Number(voiture.annee),
            Number(voiture.kilometrage || 0),
            voiture.carburant,
            Number(voiture.prix)
        );

    res.status(201).json({ voiture: trouver(resultat.lastInsertRowid) });
});

// UPDATE : PUT remplace toute la voiture, il faut envoyer tous les champs
app.put("/api/voitures/:id", (req, res) => {
    if (!trouver(req.params.id)) {
        return res.status(404).json({ erreur: "Voiture introuvable" });
    }

    const voiture = req.body || {};
    const erreurs = verifier(voiture, true);

    if (erreurs.length > 0) {
        return res.status(400).json({ erreurs: erreurs });
    }

    db.prepare(
        "UPDATE voiture SET marque = ?, modele = ?, description = ?, annee = ?, " +
        "kilometrage = ?, carburant = ?, prix = ? WHERE id = ?"
    ).run(
        voiture.marque,
        voiture.modele,
        voiture.description || "",
        Number(voiture.annee),
        Number(voiture.kilometrage || 0),
        voiture.carburant,
        Number(voiture.prix),
        req.params.id
    );

    res.json({ voiture: trouver(req.params.id) });
});

// UPDATE : PATCH change seulement les champs envoyes
app.patch("/api/voitures/:id", (req, res) => {
    if (!trouver(req.params.id)) {
        return res.status(404).json({ erreur: "Voiture introuvable" });
    }

    const voiture = req.body || {};
    const erreurs = verifier(voiture, false);

    if (erreurs.length > 0) {
        return res.status(400).json({ erreurs: erreurs });
    }

    const modifications = [];
    const valeurs = [];
    for (const champ of CHAMPS) {
        if (voiture[champ] !== undefined) {
            modifications.push(champ + " = ?");
            valeurs.push(voiture[champ]);
        }
    }

    if (modifications.length === 0) {
        return res.status(400).json({ erreurs: ["Aucun champ a modifier"] });
    }

    db.prepare("UPDATE voiture SET " + modifications.join(", ") + " WHERE id = ?").run(...valeurs, req.params.id);

    res.json({ voiture: trouver(req.params.id) });
});

// DELETE
app.delete("/api/voitures/:id", (req, res) => {
    if (!trouver(req.params.id)) {
        return res.status(404).json({ erreur: "Voiture introuvable" });
    }

    db.prepare("DELETE FROM voiture WHERE id = ?").run(req.params.id);

    res.json({ message: "Voiture supprimee" });
});

app.listen(PORT, () => {
    console.log("Serveur lance sur http://localhost:" + PORT);
});
