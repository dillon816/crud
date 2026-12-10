const API = "/api/voitures";

let page = 1;
let idEnCours = null; // null = on ajoute, sinon c'est l'id de la voiture qu'on modifie

const formulaire = document.getElementById("formulaire");
const filtres = document.getElementById("filtres");
const lignes = document.getElementById("lignes");
const message = document.getElementById("message");

function afficherMessage(texte, erreur) {
    message.textContent = texte;
    message.className = erreur ? "erreur" : "ok";
}

// READ : la liste, avec les filtres et la page
async function chargerVoitures() {
    const parametres = new URLSearchParams();
    parametres.set("page", page);

    const keyword = document.getElementById("filtre-keyword").value;
    const marque = document.getElementById("filtre-marque").value;
    const carburant = document.getElementById("filtre-carburant").value;
    const min = document.getElementById("filtre-min").value;
    const max = document.getElementById("filtre-max").value;

    if (keyword) parametres.set("keyword", keyword);
    if (marque) parametres.set("marque", marque);
    if (carburant) parametres.set("carburant", carburant);
    if (min) parametres.set("min_prix", min);
    if (max) parametres.set("max_prix", max);

    const reponse = await fetch(API + "?" + parametres.toString());
    const donnees = await reponse.json();

    // la page est vide (par exemple apres une suppression) : on recule d'une page
    if (donnees.voitures.length === 0 && page > 1) {
        page = page - 1;
        return chargerVoitures();
    }

    afficherVoitures(donnees.voitures);

    const nbPages = Math.max(1, Math.ceil(donnees.total / donnees.par_page));
    document.getElementById("total").textContent = donnees.total;
    document.getElementById("page").textContent = "Page " + page + " / " + nbPages;
    document.getElementById("precedent").disabled = page <= 1;
    document.getElementById("suivant").disabled = page >= nbPages;
}

function cellule(ligne, texte, classe) {
    const td = document.createElement("td");
    td.textContent = texte;
    if (classe) {
        td.className = classe;
    }
    ligne.appendChild(td);
    return td;
}

// 82000 -> "82 000"
function nombre(valeur) {
    return Number(valeur).toLocaleString("fr-FR");
}

function afficherVoitures(voitures) {
    lignes.innerHTML = "";

    if (voitures.length === 0) {
        const ligne = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 6;
        td.className = "vide";
        td.textContent = "Aucune voiture";
        ligne.appendChild(td);
        lignes.appendChild(ligne);
        return;
    }

    for (const voiture of voitures) {
        const ligne = document.createElement("tr");

        // marque en gras, modele en dessous
        const nom = cellule(ligne, "");
        const marque = document.createElement("div");
        marque.className = "marque";
        marque.textContent = voiture.marque;
        const modele = document.createElement("div");
        modele.className = "modele";
        modele.textContent = voiture.modele;
        nom.appendChild(marque);
        nom.appendChild(modele);

        cellule(ligne, voiture.annee);
        cellule(ligne, nombre(voiture.kilometrage) + " km");

        // pastille de couleur selon le carburant
        const carburant = cellule(ligne, "");
        const pastille = document.createElement("span");
        pastille.className = "pastille " + voiture.carburant.toLowerCase();
        pastille.textContent = voiture.carburant;
        carburant.appendChild(pastille);

        cellule(ligne, nombre(voiture.prix) + " €", "prix");

        const actions = document.createElement("td");
        actions.className = "actions";

        const modifier = document.createElement("button");
        modifier.textContent = "Modifier";
        modifier.className = "discret";
        modifier.addEventListener("click", function () {
            remplirFormulaire(voiture);
        });

        const supprimer = document.createElement("button");
        supprimer.textContent = "Supprimer";
        supprimer.className = "danger";
        supprimer.addEventListener("click", function () {
            supprimerVoiture(voiture);
        });

        actions.appendChild(modifier);
        actions.appendChild(supprimer);
        ligne.appendChild(actions);
        lignes.appendChild(ligne);
    }
}

// CREATE et UPDATE : le meme formulaire sert aux deux
async function enregistrer(evenement) {
    evenement.preventDefault();

    const voiture = {
        marque: document.getElementById("marque").value,
        modele: document.getElementById("modele").value,
        annee: document.getElementById("annee").value,
        kilometrage: document.getElementById("kilometrage").value,
        carburant: document.getElementById("carburant").value,
        prix: document.getElementById("prix").value,
        description: document.getElementById("description").value,
    };

    let url = API;
    let methode = "POST";
    if (idEnCours !== null) {
        url = API + "/" + idEnCours;
        methode = "PUT";
    }

    const reponse = await fetch(url, {
        method: methode,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(voiture),
    });

    if (!reponse.ok) {
        const donnees = await reponse.json();
        afficherMessage("Erreur : " + donnees.erreurs.join(", "), true);
        return;
    }

    afficherMessage(idEnCours === null ? "Voiture ajoutée" : "Voiture modifiée", false);
    viderFormulaire();
    chargerVoitures();
}

function remplirFormulaire(voiture) {
    idEnCours = voiture.id;
    document.getElementById("marque").value = voiture.marque;
    document.getElementById("modele").value = voiture.modele;
    document.getElementById("annee").value = voiture.annee;
    document.getElementById("kilometrage").value = voiture.kilometrage;
    document.getElementById("carburant").value = voiture.carburant;
    document.getElementById("prix").value = voiture.prix;
    document.getElementById("description").value = voiture.description;

    document.getElementById("titre-formulaire").textContent = "Modifier la voiture n°" + voiture.id;
    document.getElementById("bouton-enregistrer").textContent = "Enregistrer";
    document.getElementById("bouton-annuler").hidden = false;
    window.scrollTo(0, 0);
}

function viderFormulaire() {
    idEnCours = null;
    formulaire.reset();
    document.getElementById("titre-formulaire").textContent = "Ajouter une voiture";
    document.getElementById("bouton-enregistrer").textContent = "Ajouter";
    document.getElementById("bouton-annuler").hidden = true;
}

// DELETE
async function supprimerVoiture(voiture) {
    if (!confirm("Supprimer " + voiture.marque + " " + voiture.modele + " ?")) {
        return;
    }

    const reponse = await fetch(API + "/" + voiture.id, { method: "DELETE" });

    if (!reponse.ok) {
        afficherMessage("Suppression impossible", true);
        return;
    }

    afficherMessage("Voiture supprimée", false);
    if (idEnCours === voiture.id) {
        viderFormulaire();
    }
    chargerVoitures();
}

formulaire.addEventListener("submit", enregistrer);
document.getElementById("bouton-annuler").addEventListener("click", viderFormulaire);

filtres.addEventListener("submit", function (evenement) {
    evenement.preventDefault();
    page = 1;
    chargerVoitures();
});

document.getElementById("bouton-effacer").addEventListener("click", function () {
    filtres.reset();
    page = 1;
    chargerVoitures();
});

document.getElementById("precedent").addEventListener("click", function () {
    page = page - 1;
    chargerVoitures();
});

document.getElementById("suivant").addEventListener("click", function () {
    page = page + 1;
    chargerVoitures();
});

chargerVoitures();
