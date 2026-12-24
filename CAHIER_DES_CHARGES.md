# Cahier des Charges — Logiciel « Chef de Rayon »

## 1. Contexte et objectif
Application de gestion assortiment et préparation catalogue pour responsables de rayon en grande surface. L'objectif est de fournir des outils de planification, de calcul de rentabilité et de visualisation spatiale (schéma TG) directement dans le navigateur, avec stockage local des données.

## 2. Périmètre / Modules

### 2.1 Base Produits + EAN
- **Import** CSV / Excel (via SheetJS) : colonnes attendues — EAN, libellé, famille, prix vente TTC, marge %, PCB/colis, ventes hebdo moyennes, ventes catalogue précédent, largeur cm, facings.
- **Recherche** en temps réel sur tous les champs.
- **Données d'exemple** chargables via bouton dédié.
- Stockage des produits dans `localStorage` sous la clé `produits`.
- Identification unique par EAN.

### 2.2 Catalogue avec Îlots / Allée Centrale / TG variables par semaine
- **Paramètres hebdomadaires** :
  - Tendance % (ajustement du besoin estimé) — curseur 0‑100 %.
  - Nombre éléments TG.
  - Largeur élément (cm).
  - Nombre étagères / élément.
  - Profondeur étagère (cm).
- **Calcul du besoin estimé** :
  - Si `ventesCatalogue > 0` → `ventesCatalogue × (1 + tendance/100)`.
  - Sinon → `ventesHebdo × 2`.
- **Calcul des colis** : `⌈besoin ÷ PCB⌉` minimum 1.
- **Calcul des unités** : `colis × PCB`.
- **CA prévisionnel** : `unités × prix`.
- **Marge prévisionnelle** : `CA × marge% / 100`.
- **Affichage KPI** (en haut de l'onglet) :
  - CA prévisionnel total, marge brute €, marge brute %.
  - Volume colis et unités totaux.
  - Taux d'occupation TG ( % de la largeur totale occupée par les produits sélectionnés).
- **Graphique Chart.js** : répartition CA et Marge par produit sélectionné (barres empilées).
- **Schéma TG** : représentation visuelle des facings occupés sur l'allée centrale ; chaque bloc coloré par famille, alerte rouge si le bloc dépasse la largeur de l'élément.
- **Sélection produits** : cases à cocher par ligne ; modification du nombre de colis en entrée directe ; recalcul automatique de tous les KPIs, graphique et schéma.

### 2.3 Rayon Permanent — ratio CA/Élément + Rentabilité Équipe ELS par famille
*(En projet — à venir)*
- Calcul du CA par élément (largeur × prix moyen × facings).
- Classement des familles par rentabilité Équipe ELS (Équipe de Librairie/Surface).
- Visualisation graphique des écarts de rentabilité.

### 2.4 Négociation Fournisseurs
*(En projet — à venir)*
- Interface de suivi des prix fournisseurs par EAN.
- Tableau de comparaison prix d'achat / prix de vente.
- Simulateur de marge en fonction des conditions négociées.

### 2.5 Audit Photo IA
*(En projet — à venir)*
- Upload photo d'étalage / gondole.
- Détection automatique de facings disparants ou mal alignés (via modèle de vision par ordinateur).
- Signalement des produits en rupture visuelle.

## 3. Données
- **Modèle produit** (clés obligatoires) : `ean`, `libelle`, `famille`, `prix`, `marge`, `pcb`, `ventesHebdo`, `ventesCatalogue`, `largeur`, `facings`.
- **Stockage** : `localStorage` (persiste across sessions dans le même navigateur).
- **Import** : fichiers CSV (délimité par point-virgule, virgule ou tabulation) ou Excel `.xlsx` ; première ligne = en-têtes, mappage via la liste KEYS `['ean','libelle','famille','prix','marge','pcb','ventesHebdo','ventesCatalogue','largeur','facings']`.

## 4. Architecture technique
- **Fichiers statiques** : `index.html`, `catalogue.js`, `app.js`, `style.css`.
- **Bibliothèques tierces** (CDN) :
  - SheetJS (lecture Excel/CSV).
  - Chart.js 4 (graphiques).
- **Aucune dépendance serveur** — tout tourne en local (fichier `file://`). Aucun backend, aucune base de données externe.
- **Navigateur** : Chrome recommandé (testé) ; compatibilité Edge/Firefox plausible.

## 5. État d'avancement (au 24/12/2026)
| Module | Statut | Notes |
|--------|--------|-------|
| Base Produits + EAN | ✅ Implémenté | Import CSV/Excel, données exemple, recherche, stockage local. |
| Préparation Catalogue | ⚠️ Partiellement implémenté | Interface UI ajoutée (onglet 2), calculs KPI, graphique, schéma TG. Tests finaux en cours. |
| Rayon Permanent | ❌ Non commencé | Spécifications à définir. |
| Négociation Fournisseurs | ❌ Non commencé | Spécifications à définir. |
| Audit Photo IA | ❌ Non commencé | Spécifications à définir. |

## 6. Critères d'acceptation pour la version 1.0
1. Import et affichage corrects des produits depuis CSV/Excel.
2. Onglet « 2. Préparation Catalogue » affiche KPIs justes sans erreur JavaScript.
3. Sélection de produits modifie les colis, CA et marge en temps réel.
4. Graphique Chart.js se met à jour à chaque modification.
5. Schéma TG affiche les blocs colorés respectant (ou dépassant) la largeur TG.
6. Tendance %, Nb éléments TG et autres paramètres influencent les calculs.
7. Aucun `ReferenceError` ni `TypeError` à l'ouverture de l'onglet catalogue.
8. Tous les coefficients (PCB, marge, prix) respectent le modèle de calcul défini.