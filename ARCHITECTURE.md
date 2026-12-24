# Architecture du projet "Rayon Permanent" — Application web locale

## Structure modulaire

```
/rayon/
  ├── index.html          # Page d'accueil avec 3 onglets
  ├── style.css           # Design moderne en français
  └── app.js              # Logique JavaScript (import CSV, charger données, sauvegarde localStorage)
```

### Fichiers par fonctionnalité

- **Base Produits** (`index.html > onglet 1`) :
  - Bouton « Import CSV/Excel » (SheetJS CDN).
  - Bouton « Charger des données d'exemple » → affiche un tableau de 10 produits supermarché (EAN, Libellé, Famille, Prix Vente TTC, Marge %, PCB/Colis, Ventes Hebdo Moyennes, Ventes Catalogue Précédent, Largeur cm, Facings actuels).
  - Sauvegarde automatique dans `localStorage` + barre de recherche.

- **Préparation Catalogue** (`index.html > onglet 2`) :
  - Affiché « En construction ».

- **Rayon Permanent** (`index.html > onglet 3`) :
  - Affiché « En construction ».

### Données d'exemple (10 produits)

| EAN | Libellé | Famille | Prix Vente TTC | Marge % | PCB/Colis | Ventes Hebdo Moyennes | Ventes Catalogue Précédent | Largeur cm | Facings |
|-----|----------|----------|----------------|--------|-----------|----------------------|----------------------------|------------|---------|---------|

Le fichier `app.js` gère les événements : `importCSV()`, `chargerDonnees()`, `sauvegarder()`, `rechercher()`.

---

## Dépendances
- HTML5, CSS3, ES6 (globales)
- SheetJS CDN pour Excel/CSV (`spreadsheetjsondata`)
- LocalStorage natif

## Lancement
Ouvrir `index.html` dans le navigateur (sans serveur externe).