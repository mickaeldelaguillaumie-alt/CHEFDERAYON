// Catalogue Preparation Module
const DEFAULT_PARAMS = { tendancePourcentage: 15, seuilBasculePalette: 80 };
const PALETTES_PAR_ILOT = 4;
const SUPPORTS_STORAGE_KEY = 'catalogue_supports_configuration';
const TG_POLES = {
  epicerie: ['epicerie_sucree', 'epicerie_salee'],
  liquides: ['liquides_softs_eaux', 'liquides_alcools'],
  dph: ['dph'],
  season_epicerie: ['epicerie_sucree', 'epicerie_salee'],
  season_liquides: ['liquides_softs_eaux', 'liquides_alcools'],
  season_dph: ['dph']
};
const EPICERIE_SUBFAMILIES = [
  { key: 'aperitif_chips', label: 'Apéritif & Chips', pattern: /\b(aperitifs?|chips?|tuc|cacahuetes?|olives?|biscuits?\s+sales?)\b/ },
  { key: 'petit_dejeuner_cafe', label: 'Petit-Déjeuner & Café', pattern: /\b(cafes?|thes?|pates?\s+a\s+tartiner|nutella|confitures?|cereales?|miels?|biscottes?)\b/ },
  { key: 'biscuits_chocolats', label: 'Biscuits & Chocolats', pattern: /\b(biscuits?|prince|chocolats?|lindt|tablettes?|gouters?|gateaux?|confiseries?)\b/ },
  { key: 'pates_riz_sauces', label: 'Pâtes, Riz & Sauces', pattern: /\b(pates?|riz|sauces?|tomates?|pestos?|huiles?|condiments?|moutardes?|mayonnaises?)\b/ },
  { key: 'conserves_provence', label: 'Conserves & Spécialités Provence', pattern: /\b(conserves?|mais|thons?|sardines?|plats?|soupes?|tapenades?|provence)\b/ },
  { key: 'autres_epicerie', label: 'Autres Épicerie', pattern: null }
];

function tgPoolForUniverse(universe) {
  return Object.keys(TG_POLES).find(pool =>
    Array.isArray(TG_POLES[pool]) && TG_POLES[pool].includes(universe)
  ) || null;
}

function tgSeasonalPoolForUniverse(universe) {
  if (universe === 'epicerie_sucree' || universe === 'epicerie_salee') return 'season_epicerie';
  if (universe === 'liquides_softs_eaux' || universe === 'liquides_alcools') return 'season_liquides';
  return universe === 'dph' ? 'season_dph' : null;
}

function isSeasonalTgPool(pool) {
  return typeof pool === 'string' && pool.indexOf('season_') === 0;
}

function tgSupportAcceptsUniverse(support, universe) {
  const allowedPoles = TG_POLES[support.tgPool];
  return !Array.isArray(allowedPoles) || allowedPoles.includes(universe);
}

function detecterSousFamilleEpicerie(product) {
  const text = `${product && product.famille || ''} ${product && (product.libelle || product.nom) || ''}`
    .toLocaleLowerCase('fr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return EPICERIE_SUBFAMILIES.find(subfamily => subfamily.pattern && subfamily.pattern.test(text))
    || EPICERIE_SUBFAMILIES[EPICERIE_SUBFAMILIES.length - 1];
}

function produitEligibleTGSAisonniere(product) {
  if (typeof window.isPlanTgProduitEligibleSaisonnier === 'function') {
    return window.isPlanTgProduitEligibleSaisonnier(product);
  }
  const margin = Number(product && product.marge);
  const configuredThreshold = typeof window.getPlanTgMargeSaisonniere === 'function'
    ? Number(window.getPlanTgMargeSaisonniere())
    : 25;
  const threshold = Number.isFinite(configuredThreshold) ? configuredThreshold : 25;
  if (!Number.isFinite(margin) || margin < threshold) return false;
  const promoValue = [
    product && product.prixPromo,
    product && product.prix_promo,
    product && product.prixPromotion
  ].find(value => value != null && String(value).trim() !== '');
  if (promoValue == null) return true;
  const promoPrice = Number(promoValue);
  const regularPrice = Number(product && product.prix);
  return Number.isFinite(promoPrice) && Number.isFinite(regularPrice)
    && regularPrice > 0 && promoPrice >= regularPrice;
}

function tgSupportAcceptsProduct(support, product) {
  const universe = detecterUniversStrict(product);
  if (!tgSupportAcceptsUniverse(support, universe)) return false;
  if (isSeasonalTgPool(support.tgPool) && !produitEligibleTGSAisonniere(product)) return false;
  if (Array.isArray(support.tgFamilyChoices)) {
    return support.tgFamilyChoices.some(choice =>
      choice.pole === universe
      && (choice.subfamilyKey
        ? choice.subfamilyKey === detecterSousFamilleEpicerie(product).key
        : String(product.famille || '').trim() === choice.name)
    );
  }
  return support.tgPool !== 'epicerie'
    || !support.tgSubfamilyKey
    || (support.tgSubfamilyKey === detecterSousFamilleEpicerie(product).key
      && (!support.tgSubfamilyPole || support.tgSubfamilyPole === universe));
}

function loadSavedSupports() {
  try {
    const saved = JSON.parse(localStorage.getItem(SUPPORTS_STORAGE_KEY) || 'null');
    return Array.isArray(saved) && saved.every(support =>
      support && typeof support.id === 'string' && typeof support.type === 'string'
    ) ? saved : null;
  } catch (error) {
    console.error('Configuration des supports illisible.', error);
    return null;
  }
}

function saveSupports() {
  try {
    localStorage.setItem(SUPPORTS_STORAGE_KEY, JSON.stringify(supports));
    return true;
  } catch (error) {
    console.error('Impossible d’enregistrer la configuration des supports.', error);
    return false;
  }
}

let catalogueParams = { ...DEFAULT_PARAMS };
let supports = loadSavedSupports() || [
  { id: 's2', nom: 'Îlot Palette Centrale', type: 'Ilot', nbElements: 2, palettesParIlot: PALETTES_PAR_ILOT, largeurElementCm: 80, paletteFormat: '80x120', hauteurMaxCm: 150, colisParPalette: 24, nbEtagere: 1 },
  { id: 's3', nom: 'Mural Allée Centrale', type: 'Allees', nbElements: 4, largeurElementCm: 133, nbEtagere: 4, profondeurCm: 50, muralUniverses: ['all'] }
];
let selectedProducts = [];
let colisParProduit = {};
let supportParProduit = {};
const supportAssignmentsManuelles = new Set();
const supportsMuralAutomatiques = new Set();
const islandPaletteTargetsByProduct = new Map();
let modeForceParProduit = {}; // 'CARTON' | 'PALETTE' | null
let produits = [];
let planImplantationCompletActif = false;
let catalogueState = {
  kpis: { caPrevisionnel: 0, margeBrutPrevisionnelle: 0, margeBrutPourcentage: 0, volumeColis: 0, volumeUnites: 0, palettesEstimees: 0 }
};
let catalogueParamsInitialized = false;

function supportKeyForProduct(product, index) {
  const ean = String(product && product.ean != null ? product.ean : '').trim();
  return ean || `__catalogue_product_${index}`;
}

function normaliserCommandesPalette(products) {
  (products || produits).forEach(product => {
    if (determinerModeEtSupport(product).mode !== 'PALETTE'
      || colisParProduit[product.ean] == null) return;
    const quantity = Number(colisParProduit[product.ean]);
    if (!Number.isFinite(quantity)) return;
    const colis = Math.max(0, quantity);
    const colisPal = getColisPaletteCap(product);
    colisParProduit[product.ean] = colis > 0 ? Math.ceil(colis / colisPal) * colisPal : 0;
  });
}

function repartirSelectionVersMural() {
  normaliserCommandesPalette();
  const placements = calculerRepartitionParCapacite(selectedProducts);
  selectedProducts.forEach(index => {
    const product = produits[index];
    if (!product) return;
    const key = supportKeyForProduct(product, index);
    const supportId = placements.get(index);
    if (supportId) {
      supportParProduit[key] = supportId;
      supportAssignmentsManuelles.delete(key);
      if (supports.some(support => support.id === supportId && support.type === 'Allees')) {
        supportsMuralAutomatiques.add(key);
      } else {
        supportsMuralAutomatiques.delete(key);
      }
    } else {
      delete supportParProduit[key];
      supportAssignmentsManuelles.delete(key);
      supportsMuralAutomatiques.delete(key);
    }
  });
}

function loadProductsFromBase() {
  const stored = localStorage.getItem('produits');
  const prods = stored ? JSON.parse(stored) : [];
  // Appliquer l'analyse et détection automatique "Carton vs Palette" dès le chargement
  return prods.map(p => enrichirProduitPalette(p));
}

function enrichirProduitPalette(p) {
  const colisPalette = Number(p.colisPalette);
  if (p.colisPalette == null || p.colisPalette === '' || !Number.isFinite(colisPalette) || colisPalette <= 0) {
    p.colisPalette = determinerPoleFamille(p.famille) === 'liquides' ? 40 : 60;
  } else {
    p.colisPalette = colisPalette;
  }
  return p;
}

function calculerBesoinEstime(p) {
  if (p.ventesCatalogue && p.ventesCatalogue > 0) {
    return p.ventesCatalogue * (1 + catalogueParams.tendancePourcentage / 100);
  }
  return (p.ventesHebdo || 0) * 2;
}

function getColisPaletteCap(p) {
  const colisPalette = Number(p && p.colisPalette);
  if (Number.isFinite(colisPalette) && colisPalette > 0) return colisPalette;
  return determinerPoleFamille(p && p.famille) === 'liquides' ? 40 : 60;
}

function determinerModeEtSupport(p) {
  const rawBesoin = Number(calculerBesoinEstime(p));
  const besoin = Number.isFinite(rawBesoin) && rawBesoin > 0 ? rawBesoin : 0;
  const rawPcb = Number(p.pcb);
  const pcb = Number.isFinite(rawPcb) && rawPcb > 0 ? rawPcb : 1;
  const cartonsNecessaires = Math.ceil(besoin / pcb);
  const colisPal = getColisPaletteCap(p);
  const rawSeuil = Number(catalogueParams.seuilBasculePalette);
  const seuil = Number.isFinite(rawSeuil) ? Math.min(100, Math.max(0, rawSeuil)) : 80;

  let mode = modeForceParProduit[p.ean];
  if (!mode) {
    const seuilColis = colisPal * (seuil / 100);
    mode = cartonsNecessaires >= seuilColis ? 'PALETTE' : 'CARTON';
  }

  return { mode, cartonsNecessaires, colisPal };
}

function calculerColis(p) {
  const { mode, cartonsNecessaires, colisPal } = determinerModeEtSupport(p);
  if (mode === 'PALETTE') {
    return colisPal;
  }
  return cartonsNecessaires;
}

function calculerUnites(p) {
  const colis = colisParProduit[p.ean] != null ? colisParProduit[p.ean] : calculerColis(p);
  return colis * (p.pcb || 1);
}

function renderSupportsInputs() {
  const container = document.getElementById('supports-container');
  if (!container) return;
  container.innerHTML = '';
  let normalizedTgSettings = false;
  supports.forEach((s) => {
    if (s.type === 'TG' && Number(s.nbElements) === 0) return;
    if (s.type === 'TG'
      && (Number(s.nbElements) !== 1 || Number(s.largeurElementCm) !== 133)) {
      s.nbElements = 1;
      s.largeurElementCm = 133;
      normalizedTgSettings = true;
    }
    const isIlot = s.type === 'Ilot';
    const isTg = s.type === 'TG';
    const isSyncedMural = s.id === 's3' && s.type === 'Allees';
    const card = document.createElement('div');
    card.style.cssText = 'background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:12px; display:flex; flex-direction:column; gap:8px;';
    
    let specificFieldsHtml = '';
    if (isIlot) {
      specificFieldsHtml = `
        <label>Format: 
          <select class="support-palette-format" data-id="${s.id}" style="width:100%; padding:2px;">
            <option value="80x120" ${s.paletteFormat==='80x120'||!s.paletteFormat?'selected':''}>Europe (80x120)</option>
            <option value="80x60" ${s.paletteFormat==='80x60'?'selected':''}>Demi-pal (80x60)</option>
          </select>
        </label>
        <label>Haut. max (cm): <input type="number" class="support-height-input" data-id="${s.id}" value="${s.hauteurMaxCm || 150}" min="50" max="250" style="width:100%;"></label>
        <label>Colis/palette: <input type="number" class="support-colis-palette-input" data-id="${s.id}" value="${s.colisParPalette || 24}" min="1" style="width:100%;"></label>
        <label>Îlots (4 palettes chacun): <input type="number" class="support-nb-elements-input" data-id="${s.id}" value="${s.nbElements}" min="1" style="width:100%;"></label>
        <div style="padding:5px 0; color:#475569;">Capacité fixe : ${PALETTES_PAR_ILOT} palettes par îlot</div>
      `;
    } else if (isTg) {
      specificFieldsHtml = `
        <div style="grid-column:1/-1; padding:7px 9px; border:1px solid #86efac; border-radius:6px; color:#166534; background:#dcfce7; font-weight:700;">1 élément (1,33 m) — nombre verrouillé</div>
        <label>Étagères: <input type="number" class="support-shelf-input" data-id="${s.id}" value="${s.nbEtagere}" min="1" style="width:100%;"></label>
        <label>Profondeur étagère (cm): <input type="number" class="support-depth-input" data-id="${s.id}" value="${s.profondeurCm || 50}" min="1" style="width:100%;"></label>
      `;
    } else {
      specificFieldsHtml = `
        <label>Éléments: <input type="number" class="support-nb-elements-input" data-id="${s.id}" value="${s.nbElements}" min="1" ${isSyncedMural ? 'max="40"' : ''} style="width:100%;"></label>
        <label>Larg/élém(cm): <input type="number" class="support-width-input" data-id="${s.id}" value="${s.largeurElementCm}" min="10" style="width:100%;"></label>
        <label>Étagères: <input type="number" class="support-shelf-input" data-id="${s.id}" value="${s.nbEtagere}" min="1" style="width:100%;"></label>
        <label>Profondeur étagère (cm): <input type="number" class="support-depth-input" data-id="${s.id}" value="${s.profondeurCm || 50}" min="1" style="width:100%;"></label>
      `;
    }

    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <input type="text" value="${s.nom}" class="support-name-input" data-id="${s.id}" style="font-weight:600; font-size:0.95rem; width:70%; border:1px solid #ccc; padding:3px 6px; border-radius:4px;">
        <button type="button" class="btn-del-support" data-id="${s.id}" style="background:#fee2e2; color:#b91c1c; border:none; padding:4px 8px; border-radius:4px; font-weight:bold; cursor:pointer;" title="Supprimer">✕</button>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:0.85rem;">
        <label>Type: 
          <select class="support-type-select" data-id="${s.id}" style="width:100%; padding:2px;">
            <option value="TG" ${s.type==='TG'?'selected':''}>TG</option>
            <option value="Allees" ${s.type==='Allees'?'selected':''}>Allée</option>
            <option value="Ilot" ${s.type==='Ilot'?'selected':''}>Îlot (Palette)</option>
          </select>
        </label>
        ${specificFieldsHtml}
      </div>
    `;
    if (s.type === 'Allees') container.appendChild(creerSelecteurUniversMuraux(s));
    container.appendChild(card);
  });
  if (normalizedTgSettings) saveSupports();
  attachSupportListeners();
}

function synchroniserSupportsCatalogue(options) {
  const tgInputs = {
    epicerie: document.getElementById('ptg-epicerie'),
    liquides: document.getElementById('ptg-liquides'),
    dph: document.getElementById('ptg-dph'),
    season_epicerie: document.getElementById('ptg-season-epicerie'),
    season_liquides: document.getElementById('ptg-season-liquides'),
    season_dph: document.getElementById('ptg-season-dph')
  };
  const muralInput = document.getElementById('ptg-mural');
  const islandInput = document.getElementById('ptg-island');
  if (Object.values(tgInputs).some(input => !input) || !muralInput || !islandInput) {
    return { ok: false, error: 'Les compteurs du pilotage TG ne sont pas disponibles.' };
  }

  const parseCount = input => Math.max(0, Math.min(40, parseInt(input.value, 10) || 0));
  const tgCounts = Object.fromEntries(Object.entries(tgInputs)
    .map(([key, input]) => [key, parseCount(input)]));
  const expectedNbTGTotal = tgCounts.epicerie
    + tgCounts.liquides
    + tgCounts.dph
    + tgCounts.season_epicerie
    + tgCounts.season_liquides
    + tgCounts.season_dph;
  const toutesLesTGProgrammees = typeof window.getPlanTgTGProgrammees === 'function'
    ? window.getPlanTgTGProgrammees()
    : null;
  if (!Array.isArray(toutesLesTGProgrammees)) {
    return { ok: false, error: 'La liste exacte des TG programmées n’est pas disponible.' };
  }
  const programmedCounts = Object.fromEntries(Object.keys(tgInputs).map(pool => [pool, 0]));
  const placementIds = new Set();
  const invalidProgrammedTg = toutesLesTGProgrammees.some(tg => {
    if (!tg || !Object.prototype.hasOwnProperty.call(tgInputs, tg.pool)
      || typeof tg.placementId !== 'string'
      || typeof tg.title !== 'string'
      || !Array.isArray(tg.familyChoices)) return true;
    programmedCounts[tg.pool]++;
    const expectedPlacementId = `${tg.pool}-${programmedCounts[tg.pool]}`;
    if (tg.placementId !== expectedPlacementId || placementIds.has(tg.placementId)) return true;
    placementIds.add(tg.placementId);
    return false;
  });
  if (invalidProgrammedTg || toutesLesTGProgrammees.length !== expectedNbTGTotal
    || Object.keys(tgCounts).some(pool => programmedCounts[pool] !== tgCounts[pool])) {
    return { ok: false, error: 'La liste des TG programmées ne correspond pas exactement aux six compteurs.' };
  }
  const nbTGTotal = toutesLesTGProgrammees.length;
  const nbElementsMural = parseCount(muralInput);
  const nbIlotsPalette = parseCount(islandInput);
  const islandPlacements = typeof window.getPlanTgIlotsProgrammees === 'function'
    ? window.getPlanTgIlotsProgrammees()
    : Array.from({ length: nbIlotsPalette }, (_, islandIndex) => ({
      islandIndex,
      rayon: 'all',
      hasFamilySelection: false,
      familyChoices: []
    }));
  if (!Array.isArray(islandPlacements) || islandPlacements.length !== nbIlotsPalette) {
    return { ok: false, error: 'La configuration Rayon/Famille des îlots ne correspond pas au nombre programmé.' };
  }
  const existingTGs = supports.filter(support => support.type === 'TG');
  const mural = supports.find(support => support.type === 'Allees') || {
    id: 's3', nom: 'Mural Allée Centrale', type: 'Allees', largeurElementCm: 133, nbEtagere: 4, profondeurCm: 50
  };
  const island = supports.find(support => support.type === 'Ilot') || {
    id: 's2', nom: 'Îlot Palette Centrale', type: 'Ilot', palettesParIlot: PALETTES_PAR_ILOT, largeurElementCm: 80,
    paletteFormat: '80x120', hauteurMaxCm: 150, colisParPalette: 24, nbEtagere: 1
  };
  const existingByPlacement = new Map(existingTGs
    .filter(support => support.tgPlacementId)
    .map(support => [support.tgPlacementId, support]));
  const nextTGs = toutesLesTGProgrammees.map(plannedTg => {
      const { placementId, pool, title, familyChoices } = plannedTg;
      const previous = existingByPlacement.get(placementId) || null;
      return {
        ...(previous || { largeurElementCm: 133, nbEtagere: 4, profondeurCm: 50 }),
        id: `tg-${placementId}`,
        tgPlacementId: placementId,
        tgPool: pool,
        tgSeasonal: isSeasonalTgPool(pool),
        tgFamilyChoices: familyChoices,
        tgSubfamilyKeys: familyChoices
          ? familyChoices.map(choice => choice.subfamilyKey).filter(Boolean)
          : null,
        tgSubfamilyKey: familyChoices && familyChoices.length === 1
          ? familyChoices[0].subfamilyKey || null
          : null,
        tgSubfamilyLabel: familyChoices.map(choice => choice.name).filter(Boolean).join(' + ') || null,
        tgSubfamilyPole: familyChoices && familyChoices.length === 1
          ? familyChoices[0].pole
          : null,
        nom: title,
        type: 'TG',
        nbElements: 1,
        largeurElementCm: 133,
        profondeurCm: Number(previous && previous.profondeurCm) > 0
          ? Number(previous.profondeurCm)
          : 50
      };
    });
  const activeNextTG = nextTGs.find(support => Number(support.nbElements) > 0) || null;
  const nextMural = {
    ...mural,
    nbElements: nbElementsMural,
    muralUniverses: typeof window.getPlanTgUniversMural === 'function'
      ? window.getPlanTgUniversMural()
      : normaliserUniversMuraux(mural.muralUniverses),
    profondeurCm: Number(mural.profondeurCm) > 0 ? Number(mural.profondeurCm) : 50
  };
  const nextIsland = {
    ...island,
    nbElements: nbIlotsPalette,
    palettesParIlot: PALETTES_PAR_ILOT,
    largeurElementCm: 80,
    nbEtagere: 1,
    islandPlacements
  };
  const nextTGIds = new Set(nextTGs.map(support => support.id));
  const unavailableSupportIds = new Set(existingTGs
    .map(support => support.id)
    .filter(id => !nextTGIds.has(id)));
  if (!nbElementsMural) unavailableSupportIds.add(nextMural.id);
  if (!nbIlotsPalette) unavailableSupportIds.add(nextIsland.id);
  supports = [...nextTGs, nextIsland, nextMural];
  saveSupports();

  if (unavailableSupportIds.size) {
    if (!produits.length) produits = loadProductsFromBase();
    Object.keys(supportParProduit).forEach(key => {
      if (!unavailableSupportIds.has(supportParProduit[key])) return;
      const index = produits.findIndex((product, productIndex) => supportKeyForProduct(product, productIndex) === key);
      const product = index >= 0 ? produits[index] : null;
      const mode = product
        ? (modeForceParProduit[product.ean] || determinerModeEtSupport(product).mode)
        : 'CARTON';
      const muralFallback = nbElementsMural > 0 && mode !== 'PALETTE'
        && produitAutoriseSurMural(product, nextMural)
        ? nextMural
        : null;
      const fallback = mode === 'PALETTE'
        ? (nbIlotsPalette > 0 ? nextIsland : null)
        : (muralFallback || activeNextTG);
      if (fallback) {
        supportParProduit[key] = fallback.id;
        supportAssignmentsManuelles.delete(key);
        if (fallback.id === nextMural.id && mode !== 'PALETTE') supportsMuralAutomatiques.add(key);
        else supportsMuralAutomatiques.delete(key);
      } else {
        delete supportParProduit[key];
      }
    });
  }

  if (nbTGTotal === 0) {
    if (!produits.length) produits = loadProductsFromBase();
    selectedProducts = produits.map((product, index) => index);
    const promoFamilies = typeof window.getPlanTgFamillesPromo === 'function'
      ? window.getPlanTgFamillesPromo()
      : [];
    const placementByProduct = calculerRepartitionParCapacite(selectedProducts, { promoFamilies });
    produits.forEach((product, index) => {
      const key = supportKeyForProduct(product, index);
      const supportId = placementByProduct.get(index);
      if (supportId) {
        supportParProduit[key] = supportId;
        supportAssignmentsManuelles.add(key);
      } else {
        delete supportParProduit[key];
      }
    });
    planImplantationCompletActif = true;
  }

  repartirSelectionVersMural();
  renderSupportsInputs();
  renderProductSelectionTable(produits);
  calculerKPIsEtPropositions();
  mettreAJourGraphique();
  mettreAJourSchemaEtRemplissage();

  if (planImplantationCompletActif && !(options && options.skipPlanRegeneration)) {
    const promoFamilies = typeof window.getPlanTgFamillesPromo === 'function'
      ? window.getPlanTgFamillesPromo()
      : [];
    window.genererPlanImplantationComplet({ promoFamilies });
  }
  return { ok: true, nbTGTotal, tgCounts, nbElementsMural, nbIlotsPalette };
}

window.synchroniserSupportsCatalogue = synchroniserSupportsCatalogue;

function attachSupportListeners() {
  const container = document.getElementById('supports-container');
  if (!container || container.dataset.reactiveListenersAttached) return;
  const handleSupportSetting = event => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement)) return;
    const support = supports.find(item => item.id === input.dataset.id);
    if (!support) return;

    let changed = false;
    let rerouteProducts = false;
    let rerenderInputs = false;
    if (input.classList.contains('support-name-input')) {
      changed = support.nom !== input.value;
      support.nom = input.value;
    } else if (input.classList.contains('support-type-select')) {
      changed = support.type !== input.value;
      if (!changed) return;
      support.type = input.value;
      if (support.type === 'Ilot') support.palettesParIlot = PALETTES_PAR_ILOT;
      if (support.type === 'TG') {
        support.nbElements = 1;
        support.largeurElementCm = 133;
      }
      if (support.type === 'TG' || support.type === 'Allees') {
        support.profondeurCm = Number(support.profondeurCm) > 0 ? Number(support.profondeurCm) : 50;
      }
      rerenderInputs = true;
      rerouteProducts = true;
    } else if (input.classList.contains('support-nb-elements-input')) {
      const count = Number.parseInt(input.value, 10);
      if (!Number.isFinite(count)) return;
      const nextCount = support.type === 'TG'
        ? 1
        : Math.max(0, support.id === 's3' && support.type === 'Allees'
          ? Math.min(40, count)
          : count);
      changed = support.nbElements !== nextCount;
      support.nbElements = nextCount;
      input.value = String(nextCount);
      if (support.id === 's3' && support.type === 'Allees'
        && typeof window.mettreAJourElementsMuralPlanTg === 'function') {
        window.mettreAJourElementsMuralPlanTg(nextCount);
      }
    } else if (input.classList.contains('support-width-input')) {
      const nextWidth = support.type === 'TG'
        ? 133
        : Math.max(10, Number.parseInt(input.value, 10) || 100);
      changed = support.largeurElementCm !== nextWidth;
      support.largeurElementCm = nextWidth;
      input.value = String(nextWidth);
    } else if (input.classList.contains('support-shelf-input')) {
      const nextShelfCount = Math.max(1, Number.parseInt(input.value, 10) || 1);
      changed = support.nbEtagere !== nextShelfCount;
      support.nbEtagere = nextShelfCount;
      input.value = String(nextShelfCount);
    } else if (input.classList.contains('support-depth-input')) {
      const depth = Number(input.value);
      if (!Number.isFinite(depth) || depth <= 0) return;
      changed = support.profondeurCm !== depth;
      support.profondeurCm = depth;
    } else if (input.classList.contains('support-palette-format')) {
      changed = support.paletteFormat !== input.value;
      support.paletteFormat = input.value;
    } else if (input.classList.contains('support-height-input')) {
      const height = Number.parseInt(input.value, 10);
      if (!Number.isFinite(height)) return;
      changed = support.hauteurMaxCm !== height;
      support.hauteurMaxCm = height;
    } else if (input.classList.contains('support-colis-palette-input')) {
      const cartons = Number.parseInt(input.value, 10);
      if (!Number.isFinite(cartons) || cartons < 1) return;
      changed = support.colisParPalette !== cartons;
      support.colisParPalette = cartons;
    } else if (input.classList.contains('support-mural-universe-input')) {
      const selector = input.closest('.support-mural-universe-selector');
      const selected = Array.from(selector.querySelectorAll('.support-mural-universe-input:checked'))
        .map(checkbox => checkbox.value);
      const nextUniverses = normaliserUniversMuraux(
        input.value === 'all' && input.checked ? ['all'] : selected.filter(value => value !== 'all')
      );
      changed = JSON.stringify(universMurauxPourSupport(support)) !== JSON.stringify(nextUniverses);
      support.muralUniverses = nextUniverses;
    } else {
      return;
    }

    if (!changed) return;
    if (input.classList.contains('support-mural-universe-input')) {
      appliquerUniversMurauxCatalogue(support.muralUniverses);
    }
    saveSupports();
    if (rerenderInputs) renderSupportsInputs();
    if (rerouteProducts) {
      repartirSelectionVersMural();
      renderProductSelectionTable(produits);
      calculerKPIsEtPropositions();
      mettreAJourGraphique();
    }
    const generate = window.genererPlanTG;
    if (typeof generate === 'function') generate({ skipSupportSync: true });
    else mettreAJourSchemaEtRemplissage();
  };
  container.addEventListener('input', handleSupportSetting);
  container.addEventListener('change', handleSupportSetting);
  container.addEventListener('click', event => {
    const button = event.target.closest('.btn-del-support');
    if (!button) return;
    if (supports.length <= 1) {
      alert('Conservez au moins un support.');
      return;
    }
    supports = supports.filter(item => item.id !== button.dataset.id);
    saveSupports();
    renderSupportsInputs();
    repartirSelectionVersMural();
    renderProductSelectionTable(produits);
    calculerKPIsEtPropositions();
    mettreAJourGraphique();
    mettreAJourSchemaEtRemplissage();
  });
  container.dataset.reactiveListenersAttached = 'true';
}

const btnAddSupport = document.getElementById('btn-add-support');
if (btnAddSupport) {
  btnAddSupport.addEventListener('click', () => {
    supports.push({
      id: 's_' + Date.now(),
      nom: `Support ${supports.length + 1}`,
      type: 'TG',
      nbElements: 1,
      largeurElementCm: 133,
      nbEtagere: 4,
      profondeurCm: 50
    });
    saveSupports();
    renderSupportsInputs();
    renderProductSelectionTable(produits);
    calculerKPIsEtPropositions();
    mettreAJourGraphique();
    mettreAJourSchemaEtRemplissage();
  });
}


const UNIVERS_STRICTS = [
  { key: 'epicerie_sucree', label: '🟨 Épicerie Sucrée' },
  { key: 'epicerie_salee', label: '🟧 Épicerie Salée' },
  { key: 'liquides_softs_eaux', label: '🟦 Liquides Softs & Eaux' },
  { key: 'liquides_alcools', label: '🍷 Liquides Alcools' },
  { key: 'dph', label: '🟩 DPH' }
];

function normaliserUniversMuraux(universes) {
  const selected = Array.isArray(universes)
    ? universes.filter(value => value === 'all' || UNIVERS_STRICTS.some(universe => universe.key === value))
    : [];
  if (!selected.length || selected.includes('all')) return ['all'];
  return UNIVERS_STRICTS.map(universe => universe.key).filter(key => selected.includes(key));
}

function universMurauxPourSupport(support) {
  return normaliserUniversMuraux(support && support.muralUniverses);
}

function produitAutoriseSurMural(product, support) {
  const selected = universMurauxPourSupport(support);
  return selected.includes('all') || selected.includes(detecterUniversStrict(product));
}

function creerSelecteurUniversMuraux(support) {
  const selector = document.createElement('fieldset');
  selector.className = 'support-mural-universe-selector';
  selector.style.cssText = 'grid-column:1 / -1; width:100%; box-sizing:border-box; margin:0 0 8px; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; background:#fff;';
  const legend = document.createElement('legend');
  legend.textContent = 'Rayon(s) autorisé(s) dans le Mural Allée Centrale';
  legend.style.cssText = 'padding:0 4px; color:#0f3d66; font-weight:700;';
  selector.appendChild(legend);

  const options = [{ key: 'all', label: '🌐 Tous les rayons (Auto)' }, ...UNIVERS_STRICTS];
  options.forEach(option => {
    const label = document.createElement('label');
    label.style.cssText = 'display:inline-flex; align-items:center; gap:5px; margin:4px 12px 4px 0; color:#334155;';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'support-mural-universe-input';
    checkbox.value = option.key;
    checkbox.checked = universMurauxPourSupport(support).includes(option.key);
    label.append(checkbox, document.createTextNode(option.label));
    selector.appendChild(label);
  });
  return selector;
}

function appliquerUniversMurauxCatalogue(universes, options) {
  const selected = normaliserUniversMuraux(universes);
  supports.filter(support => support.type === 'Allees').forEach(support => {
    support.muralUniverses = selected;
  });
  document.querySelectorAll('.support-mural-universe-input').forEach(input => {
    input.checked = selected.includes(input.value);
  });
  if (!(options && options.source === 'plan_tg')
    && typeof window.mettreAJourRayonsMuralPlanTg === 'function') {
    window.mettreAJourRayonsMuralPlanTg(selected);
  }
  repartirSelectionVersMural();
  renderProductSelectionTable(produits);
  calculerKPIsEtPropositions();
  mettreAJourGraphique();
  mettreAJourSchemaEtRemplissage();
}

window.mettreAJourRayonsMuralCatalogue = appliquerUniversMurauxCatalogue;

function detecterUniversStrict(p) {
  const family = typeof p === 'string' ? p : String(p && p.famille || '');
  const label = typeof p === 'object' && p
    ? String(p.libelle || p.nom || '')
    : '';
  const rawText = `${family} ${label}`;
  const text = rawText.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const has = pattern => pattern.test(text);

  if (has(/\b(dph|droguerie|parfumerie|beaute|soin|parfum|shampooing|papier|essuie|lessives?|entretien|solaires?|hygiene|gel|dentifrices?|deodorants?|nettoyants?)\b/)) {
    return 'dph';
  }
  if (has(/\b(bieres?|vins?|roses?|champagnes?|spiritueux|whiskys?|rhums?|vodkas?|aperitif alcool|cidres?)\b/)) {
    return 'liquides_alcools';
  }
  if (has(/\b(eaux?|sodas?|colas?|softs?|jus|sirops?|limonades?|boissons?|the glace)\b/)) {
    return 'liquides_softs_eaux';
  }
  if (has(/\b(aperitifs?|tuc|chips?|biscuits?\s+sales?|pates?|riz|conserves?|sauces?|condiments?|huiles?|provence|tapenades?|soupes?|plats?)\b/)) {
    return 'epicerie_salee';
  }
  if (has(/\b(sucres?|biscuits?|chocolats?|cafes?|thes?|confitures?|pate a tartiner|nutella|petit dejeuner|gouters?|gateaux?|miels?|cereales?|biscottes?|confiseries?|prince|lindt|tablettes?)\b/)) {
    return 'epicerie_sucree';
  }
  if (has(/\b(liquide|liquides)\b/)) return 'liquides_softs_eaux';
  return 'epicerie_salee';
}

function creerVignetteProduit(product, size) {
  const dimension = Math.max(1, Number(size) || 38);
  const universe = detecterUniversStrict(product);
  const icon = universe === 'dph'
    ? '🟩'
    : universe === 'liquides_softs_eaux' || universe === 'liquides_alcools'
      ? '🟦'
      : '🟨';
  const source = String(product && product.photo || '').trim();
  const makeFallback = () => {
    const fallback = document.createElement('span');
    fallback.textContent = icon;
    fallback.title = 'Visuel produit indisponible';
    fallback.setAttribute('aria-label', 'Visuel produit indisponible');
    fallback.style.cssText = `display:inline-flex; flex:0 0 ${dimension}px; align-items:center; justify-content:center; width:${dimension}px; height:${dimension}px; box-sizing:border-box; border:1px solid #cbd5e1; border-radius:6px; background:#fff; font-size:${Math.max(14, dimension * 0.48)}px;`;
    return fallback;
  };
  if (!source) return makeFallback();

  const image = document.createElement('img');
  image.src = source;
  image.alt = product && (product.libelle || product.ean) || 'Photo du produit';
  image.title = image.alt;
  image.style.cssText = `display:block; flex:0 0 ${dimension}px; width:${dimension}px; height:${dimension}px; box-sizing:border-box; object-fit:contain; padding:2px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;`;
  image.addEventListener('error', () => image.replaceWith(makeFallback()), { once: true });
  return image;
}

function determinerPoleFamille(famille) {
  const univers = detecterUniversStrict(famille);
  if (univers === 'dph') return 'dph';
  if (univers === 'liquides_softs_eaux' || univers === 'liquides_alcools') return 'liquides';
  return 'epicerie';
}

function actualiserSelectionRapide(cocher) {
  const select = document.getElementById('cat-select-famille');
  if (!select) return;
  const filter = select.value;
  selectedProducts = produits.reduce((indices, produit, index) => {
    const famille = String(produit.famille || '').trim();
    const matches = filter === 'tous'
      || (filter.startsWith('univers:') && detecterUniversStrict(produit) === filter.slice(8))
      || (filter.startsWith('famille:') && famille === decodeURIComponent(filter.slice(8)));
    if (matches && cocher) indices.push(index);
    return indices;
  }, []);
  repartirSelectionVersMural();
  renderProductSelectionTable(produits);
  calculerKPIsEtPropositions();
  mettreAJourGraphique();
  mettreAJourSchemaEtRemplissage();
}

function assurerBarreSelectionRapide() {
  const table = document.getElementById('catalogue-product-table');
  if (!table || !table.parentNode) return;
  let toolbar = document.getElementById('cat-family-toolbar');
  if (!toolbar) {
    toolbar = document.createElement('div');
    toolbar.id = 'cat-family-toolbar';
    toolbar.style.cssText = 'display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin:0 0 12px;';
    const select = document.createElement('select');
    select.id = 'cat-select-famille';
    select.setAttribute('aria-label', 'Filtrer par univers ou famille');
    select.style.cssText = 'min-width:220px; padding:8px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;';
    const check = document.createElement('button');
    check.type = 'button';
    check.textContent = '✅ Tout cocher pour ce rayon';
    check.style.cssText = 'padding:8px 12px; border:0; border-radius:6px; color:#fff; background:#059669; font-weight:600; cursor:pointer;';
    check.addEventListener('click', () => actualiserSelectionRapide(true));
    const uncheck = document.createElement('button');
    uncheck.type = 'button';
    uncheck.textContent = '❌ Tout décocher pour ce rayon';
    uncheck.style.cssText = 'padding:8px 12px; border:0; border-radius:6px; color:#fff; background:#b91c1c; font-weight:600; cursor:pointer;';
    uncheck.addEventListener('click', () => actualiserSelectionRapide(false));
    toolbar.append(select, check, uncheck);
    table.parentNode.insertBefore(toolbar, table);
  }

  const select = toolbar.querySelector('#cat-select-famille');
  const previous = select.value;
  select.replaceChildren();
  const allOption = document.createElement('option');
  allOption.value = 'tous';
  allOption.textContent = 'Tous les produits';
  select.appendChild(allOption);
  UNIVERS_STRICTS.forEach(({ key, label }) => {
    const option = document.createElement('option');
    option.value = `univers:${key}`;
    option.textContent = label;
    select.appendChild(option);
  });
  const familles = Array.from(new Set(produits
    .map(produit => String(produit.famille || '').trim())
    .filter(Boolean))).sort((left, right) => left.localeCompare(right, 'fr'));
  familles.forEach(famille => {
    const option = document.createElement('option');
    option.value = `famille:${encodeURIComponent(famille)}`;
    option.textContent = famille;
    select.appendChild(option);
  });
  if (Array.from(select.options).some(option => option.value === previous)) select.value = previous;
  else select.value = 'tous';
}

function renderProductSelectionTable(products) {
  produits = products.map(p => enrichirProduitPalette(p));
  normaliserCommandesPalette(produits);
  const tbody = document.querySelector('#catalogue-product-table tbody');
  if (!tbody) return;
  assurerBarreSelectionRapide();
  tbody.innerHTML = '';
  products.forEach((p, idx) => {
    const besoin = calculerBesoinEstime(p);
    const { mode, cartonsNecessaires, colisPal } = determinerModeEtSupport(p);
    const supportKey = supportKeyForProduct(p, idx);

    const colisDefault = calculerColis(p);
    const colis = colisParProduit[p.ean] != null ? Number(colisParProduit[p.ean]) : colisDefault;
    const unites = calculerUnites(p);
    const nbPalettes = colis > 0 ? Math.ceil(colis / colisPal) : 0;
    const ca = unites * (p.prix || 0);
    const marge = ca * ((p.marge || 0) / 100);
    const selected = selectedProducts.includes(idx);

    const preferredTypes = mode === 'PALETTE' ? ['Ilot'] : ['Allees', 'TG'];
    const eligibleSupports = preferredTypes
      .map(type => supports.filter(support => support.type === type && Number(support.nbElements) > 0))
      .flat();
    const compatibleSupports = eligibleSupports.filter(support =>
      (support.type !== 'Allees' || produitAutoriseSurMural(p, support))
      && (support.type !== 'Ilot' || islandSupportAcceptsProduct(support, p))
      && (support.type !== 'TG' || tgSupportAcceptsProduct(support, p))
    );
    let assignedSupport = supports.find(support => support.id === supportParProduit[supportKey]);
    if (!assignedSupport || !compatibleSupports.includes(assignedSupport)
      || Number(assignedSupport.nbElements) <= 0) {
      assignedSupport = compatibleSupports[0];
      if (assignedSupport) supportParProduit[supportKey] = assignedSupport.id;
      else delete supportParProduit[supportKey];
    }
    const currentSupportId = supportParProduit[supportKey] || '';
    const supportOptionsHtml = compatibleSupports.length
      ? compatibleSupports.map(support =>
        `<option value="${support.id}" ${currentSupportId === support.id ? 'selected' : ''}>${support.nom}</option>`
      ).join('')
      : '<option value="">Aucun support compatible disponible</option>';

    const badgeHtml = mode === 'PALETTE'
      ? `<span style="background:#ede9fe; color:#312e81; padding:5px 8px; border-radius:6px; font-size:.78rem; font-weight:800; border:1px solid #7c3aed;">📦 PALETTE : ${nbPalettes} pal. (= ${colis.toLocaleString('fr-FR')} colis / ${unites.toLocaleString('fr-FR')} u.)</span>`
      : `<span style="background:#e0f2fe; color:#0f3d66; padding:5px 8px; border-radius:6px; font-size:.78rem; font-weight:800; border:1px solid #38bdf8;">🧺 CARTON : ${colis.toLocaleString('fr-FR')} colis (= ${unites.toLocaleString('fr-FR')} u.)</span>`;

    const manualSelectHtml = `
      <select class="mode-force-select" data-ean="${p.ean}" aria-label="Forcer le mode de commande" style="font-size:.75rem; padding:4px; border-radius:5px; border:1px solid #94a3b8; margin-left:4px;">
        <option value="AUTO" ${!modeForceParProduit[p.ean] ? 'selected' : ''}>Auto</option>
        <option value="CARTON" ${modeForceParProduit[p.ean] === 'CARTON' ? 'selected' : ''}>Forcer Carton</option>
        <option value="PALETTE" ${modeForceParProduit[p.ean] === 'PALETTE' ? 'selected' : ''}>Forcer Palette</option>
      </select>
    `;

    const commandeDisplay = `
      <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
        <input type="number" class="colis-input" data-index="${idx}" value="${colis}" min="0" step="1" aria-label="Colis à commander" style="width:70px; padding:4px; border:1px solid #94a3b8; border-radius:5px;">
        ${badgeHtml}
        ${manualSelectHtml}
      </div>
    `;

    const tr = document.createElement('tr');
    tr.dataset.index = idx;
    tr.innerHTML = `
      <td><input type="checkbox" class="product-checkbox" data-index="${idx}" ${selected ? 'checked' : ''}></td>
      <td>${p.ean || ''}</td>
      <td><div style="display:flex; align-items:center; gap:7px; min-width:0;"><span class="catalogue-product-photo"></span><span>${p.libelle || ''}</span></div></td>
      <td>${p.famille || ''}</td>
      <td>${p.pcb || ''}</td>
      <td>${besoin.toFixed(0)}</td>
      <td>${commandeDisplay}</td>
      <td class="td-unites">${unites}</td>
      <td>
        <select class="product-support-select" data-index="${idx}" style="width:140px; padding:3px; border-radius:4px; border:1px solid #ccc;" disabled title="Affectation automatique selon le mode et la capacité des supports">
          ${supportOptionsHtml}
        </select>
      </td>
      <td class="td-ca">${ca.toFixed(0)} €</td>
      <td class="td-marge">${marge.toFixed(0)} €</td>
      <td><button type="button" class="btn-row-affiche" data-index="${idx}" style="background:#dc2626; color:#fff; border:none; padding:5px 8px; border-radius:6px; font-weight:700; cursor:pointer; font-size:0.8rem;" title="Créer Affiche A4 pour ce produit">🎨 Affiche</button></td>
    `;
    const photoSlot = tr.querySelector('.catalogue-product-photo');
    if (photoSlot) photoSlot.replaceWith(creerVignetteProduit(p, 44));
    tbody.appendChild(tr);
  });
  document.querySelectorAll('.product-checkbox').forEach(cb => {
    cb.addEventListener('change', () => {
      const idx = parseInt(cb.dataset.index);
      if (cb.checked) { if (!selectedProducts.includes(idx)) selectedProducts.push(idx); }
      else { selectedProducts = selectedProducts.filter(i => i !== idx); }
      repartirSelectionVersMural();
      renderProductSelectionTable(produits);
      calculerKPIsEtPropositions();
      mettreAJourGraphique();
      mettreAJourSchemaEtRemplissage();
    });
  });
  document.querySelectorAll('.colis-input').forEach(inp => {
    inp.addEventListener('change', () => {
      const p = produits[parseInt(inp.dataset.index)];
      if (!p) return;
      const val = parseInt(inp.value);
      if (!isNaN(val)) {
        const { mode, colisPal } = determinerModeEtSupport(p);
        const quantite = Math.max(0, val);
        colisParProduit[p.ean] = mode === 'PALETTE' && quantite > 0
          ? Math.ceil(quantite / colisPal) * colisPal
          : quantite;
        repartirSelectionVersMural();
        renderProductSelectionTable(produits);
        calculerKPIsEtPropositions();
        mettreAJourGraphique();
        mettreAJourSchemaEtRemplissage();
      }
    });
  });
  document.querySelectorAll('.mode-force-select').forEach(sel => {
    sel.addEventListener('change', e => {
      const ean = e.target.dataset.ean;
      const val = e.target.value;
      if (val === 'AUTO') {
        delete modeForceParProduit[ean];
      } else {
        modeForceParProduit[ean] = val;
      }
      repartirSelectionVersMural();
      renderProductSelectionTable(produits);
      calculerKPIsEtPropositions();
      mettreAJourGraphique();
      mettreAJourSchemaEtRemplissage();
    });
  });
  document.querySelectorAll('.btn-row-affiche').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.index, 10);
      const prod = produits[idx];
      if (prod) ouvrirModalAfficheA4(prod);
    });
  });
}


function calculerKPIsEtPropositions() {
  let caPrevisionnel = 0, margeBrutPrevisionnelle = 0, volumeColis = 0, volumeUnites = 0, palettesCompletes = 0, colisVrac = 0;
  selectedProducts.forEach(idx => {
    const p = produits[idx];
    if (!p) return;
    const detectedMode = determinerModeEtSupport(p).mode;
    const mode = modeForceParProduit[p.ean] || detectedMode;
    const { colisPal } = determinerModeEtSupport(p);
    const colis = colisParProduit[p.ean] != null ? colisParProduit[p.ean] : calculerColis(p);
    const unites = calculerUnites(p);
    const ca = unites * (p.prix || 0);
    const marge = ca * ((p.marge || 0) / 100);
    caPrevisionnel += ca;
    margeBrutPrevisionnelle += marge;
    volumeColis += colis;
    volumeUnites += unites;

    if (mode === 'PALETTE') {
      palettesCompletes += colis > 0 ? Math.ceil(colis / colisPal) : 0;
    } else {
      colisVrac += colis;
    }
  });
  const margeBrutPourcentage = caPrevisionnel > 0 ? (margeBrutPrevisionnelle / caPrevisionnel) * 100 : 0;
  catalogueState.kpis = {
    caPrevisionnel: Math.round(caPrevisionnel * 100) / 100,
    margeBrutPrevisionnelle: Math.round(margeBrutPrevisionnelle * 100) / 100,
    margeBrutPourcentage: Math.round(margeBrutPourcentage * 100) / 100,
    volumeColis,
    volumeUnites,
    palettesCompletes,
    colisVrac
  };
  const kpiCa = document.getElementById('kpi-ca');
  const kpiMargeEur = document.getElementById('kpi-marge-eur');
  const kpiMargePct = document.getElementById('kpi-marge-pct');
  const kpiVolumeColis = document.getElementById('kpi-volume-colis');
  const kpiVolumeUnites = document.getElementById('kpi-volume-unites');
  const kpiPalettesCompletes = document.getElementById('kpi-palettes-completes');
  const kpiColisVrac = document.getElementById('kpi-colis-vrac');

  if (kpiCa) kpiCa.textContent = `${catalogueState.kpis.caPrevisionnel.toLocaleString()} €`;
  if (kpiMargeEur) kpiMargeEur.textContent = `${catalogueState.kpis.margeBrutPrevisionnelle.toLocaleString()} €`;
  if (kpiMargePct) kpiMargePct.textContent = `${catalogueState.kpis.margeBrutPourcentage.toFixed(1)} %`;
  if (kpiVolumeColis) kpiVolumeColis.textContent = `${catalogueState.kpis.volumeColis} colis`;
  if (kpiVolumeUnites) kpiVolumeUnites.textContent = `${catalogueState.kpis.volumeUnites} unités`;
  if (kpiPalettesCompletes) kpiPalettesCompletes.textContent = `Total Palettes à commander : ${catalogueState.kpis.palettesCompletes} pal.`;
  if (kpiColisVrac) kpiColisVrac.textContent = `Total Colis vrac à commander : ${catalogueState.kpis.colisVrac} colis`;
}

function setupParamsInputs() {
  const tendanceInput = document.getElementById('tendance-pourcentage');
  const tendanceValeur = document.getElementById('tendance-value');
  if (tendanceInput && tendanceValeur) {
    tendanceInput.value = catalogueParams.tendancePourcentage;
    tendanceValeur.textContent = `+${catalogueParams.tendancePourcentage} %`;
    tendanceInput.addEventListener('input', (e) => {
      catalogueParams.tendancePourcentage = parseInt(e.target.value);
      tendanceValeur.textContent = `+${catalogueParams.tendancePourcentage} %`;
      repartirSelectionVersMural();
      renderProductSelectionTable(produits);
      calculerKPIsEtPropositions();
      mettreAJourGraphique();
      mettreAJourSchemaEtRemplissage();
    });
  }

  // 1. Réglage en haut du Catalogue: "Seuil de bascule Palette (%)" (par défaut 80%)
  const headerDiv = document.querySelector('#tab-catalogue .catalogue-header, #tab-catalogue > div');
  let seuilContainer = document.getElementById('seuil-bascule-container');
  if (!seuilContainer && headerDiv) {
    seuilContainer = document.createElement('div');
    seuilContainer.id = 'seuil-bascule-container';
    seuilContainer.style.cssText = 'display:flex; align-items:center; gap:10px; margin-top:10px; background:#f1f5f9; padding:8px 12px; border-radius:6px; border:1px solid #cbd5e1; font-size:0.9rem;';
    seuilContainer.innerHTML = `
      <label for="seuil-palette-input" style="font-weight:600; color:#0f3d66;">Seuil de bascule Palette (%) :</label>
      <input type="number" id="seuil-palette-input" value="${catalogueParams.seuilBasculePalette}" min="1" max="100" style="width:60px; padding:3px; border:1px solid #ccc; border-radius:4px;">
      <span style="color:#64748b; font-size:0.8rem;">(Défaut 80 %)</span>
    `;
    headerDiv.insertBefore(seuilContainer, headerDiv.firstChild);

    const seuilInput = document.getElementById('seuil-palette-input');
    if (seuilInput) {
      seuilInput.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        if (!isNaN(val) && val >= 1 && val <= 100) {
          catalogueParams.seuilBasculePalette = val;
          repartirSelectionVersMural();
          renderProductSelectionTable(produits);
          calculerKPIsEtPropositions();
          mettreAJourGraphique();
          mettreAJourSchemaEtRemplissage();
        }
      });
    }
  }
}



function mettreAJourGraphique() {
  const labels = selectedProducts.map(idx => (produits[idx]?.libelle || 'Produit').substring(0, 15));
  const caData = selectedProducts.map(idx => calculerUnites(produits[idx]) * (produits[idx]?.prix || 0));
  const margeData = selectedProducts.map(idx => {
    const p = produits[idx];
    const ca = calculerUnites(p) * (p?.prix || 0);
    return ca * ((p?.marge || 0) / 100);
  });
  const ctx = document.getElementById('cagrChart');
  if (!ctx) return;
  if (window.myChart) window.myChart.destroy();
  window.myChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        { label: 'CA Prévisionnel (€)', data: caData, backgroundColor: 'rgba(15, 61, 102, 0.6)' },
        { label: 'Marge Prévisionnelle (€)', data: margeData, backgroundColor: 'rgba(47, 200, 173, 0.6)' }
      ]
    },
    options: { responsive: true, scales: { y: { beginAtZero: true } }, plugins: { legend: { position: 'bottom' } } }
  });
}

function calculerFacingsNecessaires(p, support, unitesReelles) {
  const rawUnits = unitesReelles == null ? Number(calculerUnites(p)) : Number(unitesReelles);
  const unites = Number.isFinite(rawUnits) && rawUnits > 0 ? rawUnits : 0;
  const maxProf = calculerUnitesEnProfondeur(p, support);
  return Math.max(2, Math.ceil(unites / maxProf));
}

function calculerUnitesEnProfondeur(product, support) {
  const shelfDepth = Number(support && support.profondeurCm);
  const profondeurEtagere = Number.isFinite(shelfDepth) && shelfDepth > 0 ? shelfDepth : 50;
  const productDepth = Number(product && product.profondeur);
  const productWidth = Number(product && product.largeur);
  const profondeurProduit = Number.isFinite(productDepth) && productDepth > 0
    ? productDepth
    : Number.isFinite(productWidth) && productWidth > 0
      ? productWidth
      : 8;
  return Math.max(1, Math.floor(profondeurEtagere / profondeurProduit));
}

function calculerProfondeurMinimum(product, support) {
  return Math.max(1, Math.ceil(calculerUnitesEnProfondeur(product, support) * 0.5));
}

function largeurProduitSecurisee(product) {
  const width = Number(product && product.largeur);
  return Number.isFinite(width) && width > 0 ? width : 10;
}

function detailsCommandeSupport(product, support) {
  const cartonsValue = colisParProduit[product.ean] != null
    ? Number(colisParProduit[product.ean])
    : Number(calculerColis(product));
  const cartons = Number.isFinite(cartonsValue) && cartonsValue > 0 ? cartonsValue : 0;
  const rawUnitsPerCarton = Number(product.pcb);
  const unitsPerCarton = Number.isFinite(rawUnitsPerCarton) && rawUnitsPerCarton > 0
    ? rawUnitsPerCarton
    : 1;
  const calculatedUnits = cartons * unitsPerCarton;
  const units = Number.isFinite(calculatedUnits) ? calculatedUnits : 0;
  const unitesEnProfondeur = calculerUnitesEnProfondeur(product, support);
  const minProf = calculerProfondeurMinimum(product, support);
  const facings = calculerFacingsNecessaires(product, support, units);
  const paletteCapacity = Math.max(1, Number(getColisPaletteCap(product)) || 1);
  const paletteCount = cartons > 0 ? Math.max(1, Math.round(cartons / paletteCapacity)) : 0;
  const rawPrice = [
    product.prixPromo,
    product.prix_promo,
    product.prixPromotion,
    product.prix
  ].find(value => value != null && value !== '');
  const priceValue = Number(rawPrice);
  const price = Number.isFinite(priceValue) && priceValue >= 0 ? priceValue : 0;
  const calculatedCa = units * price;
  const ca = Number.isFinite(calculatedCa) ? calculatedCa : 0;
  return {
    cartons,
    units,
    unitsPerCarton,
    facings,
    unitesEnProfondeur,
    minProf,
    paletteCount,
    price,
    ca
  };
}

function getIslandRayonPoles(rayon) {
  if (rayon === 'liquides') return ['liquides_softs_eaux', 'liquides_alcools'];
  if (rayon === 'epicerie') return ['epicerie_sucree', 'epicerie_salee'];
  if (rayon === 'dph') return ['dph'];
  return UNIVERS_STRICTS.map(universe => universe.key);
}

function islandPlacementAcceptsProduct(placement, product) {
  const universe = detecterUniversStrict(product);
  if (!getIslandRayonPoles(placement.rayon).includes(universe)) return false;
  if (!placement.hasFamilySelection) return true;
  return Array.isArray(placement.familyChoices) && placement.familyChoices.some(family =>
    family.pole === universe
    && String(family.name || '').trim() === String(product.famille || '').trim()
  );
}

function islandSupportAcceptsProduct(support, product) {
  if (!Array.isArray(support.islandPlacements)) return true;
  return support.islandPlacements.some(placement =>
    islandPlacementAcceptsProduct(placement, product)
  );
}

function calculerRepartitionParCapacite(indexes, options) {
  const island = supports.find(support => support.type === 'Ilot');
  const mural = supports.find(support => support.type === 'Allees');
  const tgSupports = supports.filter(support => support.type === 'TG' && Number(support.nbElements) > 0);
  const activeIsland = island || null;
  const activeMural = mural || null;
  const muralElementWidth = activeMural && Number(activeMural.largeurElementCm) > 0
    ? Number(activeMural.largeurElementCm)
    : 133;
  let muralCapacity = activeMural
    ? Number(activeMural.nbElements) * muralElementWidth * Math.max(1, Number(activeMural.nbEtagere) || 4)
    : 0;
  const muralUniverses = activeMural ? universMurauxPourSupport(activeMural) : ['all'];
  const preferredFamilies = new Set(
    Array.isArray(options && options.promoFamilies)
      ? options.promoFamilies.map(family => String(family || '').trim()).filter(Boolean)
      : []
  );
  const assignments = new Map();
  const paletteItems = [];
  const otherItems = [];
  const facingsSupport = activeMural || { largeurElementCm: muralElementWidth, nbEtagere: 4, profondeurCm: 50 };

  indexes.forEach(index => {
    const product = produits[index];
    if (!product) return;
    const ean = String(product.ean == null ? '' : product.ean);
    const mode = modeForceParProduit[ean] || determinerModeEtSupport(product).mode;
    const productWidth = largeurProduitSecurisee(product);
    const facings = calculerFacingsNecessaires(product, facingsSupport);
    const cartonsValue = colisParProduit[product.ean] != null
      ? Number(colisParProduit[product.ean])
      : Number(calculerColis(product));
    const cartons = Number.isFinite(cartonsValue) && cartonsValue > 0 ? cartonsValue : 0;
    const paletteCapacity = Math.max(1, Number(getColisPaletteCap(product)) || 1);
    const paletteCount = cartons > 0 ? Math.max(1, Math.round(cartons / paletteCapacity)) : 0;
    const family = String(product.famille || 'Sans famille').trim() || 'Sans famille';
    const weeklyUnits = Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0;
    const productPrice = Number(product.prix) || 0;
    const calculatedValue = weeklyUnits * productPrice;
    const weeklyValue = Number.isFinite(calculatedValue) && calculatedValue > 0 ? calculatedValue : 0;
    const item = {
      index,
      family,
      mode,
      facings,
      productWidth,
      width: productWidth * facings,
      paletteCount,
      weeklyValue
    };
    (mode === 'PALETTE' ? paletteItems : otherItems).push(item);
  });

  paletteItems.sort((left, right) => {
    const prodLeft = produits[left.index];
    const prodRight = produits[right.index];
    const univLeft = detecterUniversStrict(prodLeft);
    const univRight = detecterUniversStrict(prodRight);
    if (univLeft !== univRight) return univLeft.localeCompare(univRight);
    const famLeft = String(prodLeft && prodLeft.famille || '');
    const famRight = String(prodRight && prodRight.famille || '');
    if (famLeft !== famRight) return famLeft.localeCompare(famRight, 'fr', { numeric: true });
    return right.weeklyValue - left.weeklyValue;
  });

  if (activeIsland) {
    const configuredIslandCount = Math.max(0, Number(activeIsland.nbElements) || 0);
    const requiredPaletteSlots = paletteItems.reduce((total, item) =>
      total + Math.max(1, item.paletteCount), 0);
    const islandCount = Math.max(
      configuredIslandCount,
      Math.ceil(requiredPaletteSlots / PALETTES_PAR_ILOT)
    );
    const islandPaletteCounts = Array(islandCount).fill(0);
    paletteItems.forEach(item => {
      const product = produits[item.index];
      const placements = Array.isArray(activeIsland.islandPlacements)
        ? activeIsland.islandPlacements
        : Array.from({ length: configuredIslandCount }, (_, islandIndex) => ({
          islandIndex,
          rayon: 'all',
          hasFamilySelection: false,
          familyChoices: []
        }));
      const compatiblePlacements = placements.filter(placement =>
        Number.isInteger(placement.islandIndex)
        && placement.islandIndex >= 0
        && placement.islandIndex < configuredIslandCount
        && islandPlacementAcceptsProduct(placement, product)
      );
      if (!compatiblePlacements.length) {
        islandPaletteTargetsByProduct.delete(product);
        return;
      }
      const targets = [];
      const slotsNeeded = Math.max(1, item.paletteCount);
      for (let paletteIndex = 0; paletteIndex < slotsNeeded; paletteIndex++) {
        let chosenIsland = -1;
        for (let i = 0; i < islandCount; i++) {
          if (islandPaletteCounts[i] < PALETTES_PAR_ILOT) {
            chosenIsland = i;
            break;
          }
        }
        if (chosenIsland === -1) {
          let minCount = Infinity;
          for (let i = 0; i < islandCount; i++) {
            if (islandPaletteCounts[i] < minCount) {
              minCount = islandPaletteCounts[i];
              chosenIsland = i;
            }
          }
          if (chosenIsland === -1) chosenIsland = 0;
        }
        targets.push(chosenIsland);
        islandPaletteCounts[chosenIsland]++;
      }
      islandPaletteTargetsByProduct.set(product, targets);
      assignments.set(item.index, activeIsland.id);
    });
  }

  const familyValues = new Map();
  otherItems.forEach(item => {
    familyValues.set(item.family, (familyValues.get(item.family) || 0) + item.weeklyValue);
  });
  const sortByPriority = (left, right) => {
    const promoDifference = Number(preferredFamilies.has(right.family)) - Number(preferredFamilies.has(left.family));
    return promoDifference
      || (familyValues.get(right.family) || 0) - (familyValues.get(left.family) || 0)
      || right.weeklyValue - left.weeklyValue;
  };
  const priorityOrder = (left, right) => sortByPriority(left, right) || right.width - left.width;
  const packMural = orderedItems => {
    let used = 0;
    const selected = [];
    const overflow = [];
    orderedItems.forEach(item => {
      if (activeMural
        && (muralUniverses.includes('all') || muralUniverses.includes(detecterUniversStrict(produits[item.index])))
        && item.width <= muralCapacity - used) {
        selected.push(item);
        used += item.width;
      } else {
        overflow.push(item);
      }
    });
    return {
      used,
      selected,
      overflow,
      preferredCount: selected.filter(item => preferredFamilies.has(item.family)).length,
      weeklyValue: selected.reduce((sum, item) => sum + item.weeklyValue, 0)
    };
  };
  const familyGroups = new Map();
  otherItems.forEach(item => {
    const universe = detecterUniversStrict(produits[item.index]);
    const pool = tgPoolForUniverse(universe);
    const subfamily = pool === 'epicerie'
      ? detecterSousFamilleEpicerie(produits[item.index])
      : null;
    const family = subfamily ? subfamily.label : item.family;
    const seasonalEligible = produitEligibleTGSAisonniere(produits[item.index]);
    const groupKey = `${universe}\u001f${subfamily ? subfamily.key : family}\u001f${seasonalEligible}`;
    if (!familyGroups.has(groupKey)) {
      familyGroups.set(groupKey, {
        universe,
        family,
        subfamilyKey: subfamily ? subfamily.key : null,
        seasonalEligible,
        items: [],
        weeklyValue: 0
      });
    }
    const group = familyGroups.get(groupKey);
    group.items.push(item);
    group.weeklyValue += item.weeklyValue;
  });
  const orderedFamilyGroups = Array.from(familyGroups.values())
    .sort((left, right) => {
      const seasonalDifference = Number(right.seasonalEligible) - Number(left.seasonalEligible);
      const promoDifference = Number(preferredFamilies.has(right.family)) - Number(preferredFamilies.has(left.family));
      return seasonalDifference
        || promoDifference
        || right.weeklyValue - left.weeklyValue
        || left.family.localeCompare(right.family, 'fr');
    });
  const tgWidthUsed = new Map();
  const muralOverflowItems = [];
  const preferredTgByProduct = options && options.tgPlacementByProduct;

  if (!(options && options.disableTGFallback)) {
    orderedFamilyGroups.forEach(group => {
      const explicitSupportIds = Array.from(new Set(group.items
        .map(item => preferredTgByProduct && preferredTgByProduct.get(item.index))
        .filter(Boolean)));
      const explicitSupport = tgSupports.find(support => explicitSupportIds.includes(support.id));
      const regularPool = tgPoolForUniverse(group.universe);
      const seasonalPool = tgSeasonalPoolForUniverse(group.universe);
      const poolsToTry = explicitSupport
        ? [explicitSupport.tgPool]
        : group.seasonalEligible
          ? [seasonalPool, regularPool].filter(Boolean)
          : [regularPool];
      const candidates = poolsToTry
        .flatMap(pool => tgSupports.filter(support =>
          (support.tgPool === pool || (!support.tgPool && pool === regularPool))
          && tgSupportAcceptsProduct(support, produits[group.items[0].index])
        ))
        .sort((left, right) =>
          Number(explicitSupportIds.includes(right.id)) - Number(explicitSupportIds.includes(left.id)));
      let assignedToTg = false;
      for (const support of candidates) {
        const elementWidth = support.type === 'TG'
          ? 133
          : Math.max(1, Number(support.largeurElementCm) || 133);
        const elementCount = support.type === 'TG'
          ? 1
          : Math.max(1, Number(support.nbElements) || 1);
        const shelfCount = Math.max(1, Number(support.nbEtagere) || 4);
        const capacity = elementCount * elementWidth;
        const groupWidth = group.items.reduce((sum, item) =>
          sum + item.productWidth * Math.ceil(Math.max(1, item.facings) / shelfCount), 0);
        const used = tgWidthUsed.get(support.id) || 0;
        if (groupWidth > capacity - used) continue;
        group.items.forEach(item => assignments.set(item.index, support.id));
        tgWidthUsed.set(support.id, used + groupWidth);
        assignedToTg = true;
        break;
      }
      if (!assignedToTg) muralOverflowItems.push(...group.items);
    });
  } else {
    muralOverflowItems.push(...otherItems);
  }

  if (activeMural) {
    const muralEligibleWidth = muralOverflowItems
      .filter(item => muralUniverses.includes('all')
        || muralUniverses.includes(detecterUniversStrict(produits[item.index])))
      .reduce((sum, item) => sum + item.width, 0);
    const elementCapacity = muralElementWidth * Math.max(1, Number(activeMural.nbEtagere) || 4);
    const requiredMuralElements = elementCapacity > 0
      ? Math.ceil(muralEligibleWidth / elementCapacity)
      : 0;
    if (requiredMuralElements > Number(activeMural.nbElements || 0)) {
      muralCapacity = requiredMuralElements * elementCapacity;
    }
  }

  const packingPlans = [
    packMural(muralOverflowItems.slice().sort(priorityOrder)),
    packMural(muralOverflowItems.slice().sort((left, right) => left.width - right.width || priorityOrder(left, right))),
    packMural(muralOverflowItems.slice().sort((left, right) => right.width - left.width || priorityOrder(left, right)))
  ];
  const bestPacking = packingPlans.reduce((best, candidate) => {
    if (!best || candidate.used > best.used) return candidate;
    if (candidate.used === best.used && candidate.preferredCount > best.preferredCount) return candidate;
    if (candidate.used === best.used && candidate.preferredCount === best.preferredCount
      && candidate.weeklyValue > best.weeklyValue) return candidate;
    return best;
  }, null);
  bestPacking.selected.forEach(item => assignments.set(item.index, activeMural.id));
  let muralOverflowWidth = bestPacking.used;
  bestPacking.overflow.forEach(item => {
    if (activeMural
      && (muralUniverses.includes('all') || muralUniverses.includes(detecterUniversStrict(produits[item.index])))) {
      assignments.set(item.index, activeMural.id);
      muralOverflowWidth += item.width;
      const elementCapacity = muralElementWidth * Math.max(1, Number(activeMural.nbEtagere) || 4);
      const requiredElements = elementCapacity > 0 ? Math.ceil(muralOverflowWidth / elementCapacity) : 0;
      muralCapacity = Math.max(muralCapacity, requiredElements * elementCapacity);
      return;
    }
    if (options && options.disableTGFallback) return;
    const product = produits[item.index];
    const fallbackTg = tgSupports.find(support =>
      tgSupportAcceptsProduct(support, product)
    );
    if (!fallbackTg) return;
    const nextWidth = (tgWidthUsed.get(fallbackTg.id) || 0) + item.width;
    tgWidthUsed.set(fallbackTg.id, nextWidth);
    assignments.set(item.index, fallbackTg.id);
  });

  return assignments;
}

function assurerCommandesPlanComplet(container) {
  let controls = document.getElementById('plan-implantation-controls');
  if (!controls) {
    controls = document.createElement('div');
    controls.id = 'plan-implantation-controls';
    controls.style.cssText = 'display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin:0 0 12px;';

    const generateButton = document.createElement('button');
    generateButton.type = 'button';
    generateButton.textContent = '📐 Générer le Plan d’Implantation Complet (Toutes les Promos)';
    generateButton.style.cssText = 'padding:11px 16px; border:0; border-radius:8px; color:#fff; background:#0f3d66; font-weight:700; cursor:pointer; box-shadow:0 2px 5px #0002;';
    generateButton.addEventListener('click', () => {
      const syncResult = synchroniserSupportsCatalogue({ skipPlanRegeneration: true });
      if (!syncResult.ok) {
        const status = document.getElementById('plan-implantation-status');
        if (status) status.textContent = syncResult.error;
        return;
      }
      const promoFamilies = typeof window.getPlanTgFamillesPromo === 'function'
        ? window.getPlanTgFamillesPromo()
        : [];
      const result = window.genererPlanImplantationComplet({ promoFamilies });
      const status = document.getElementById('plan-implantation-status');
      if (status) status.textContent = result.ok
        ? `Plan complet généré : ${result.selectedCount} produit(s), répartis sur les supports.`
        : result.error;
    });

    const printButton = document.createElement('button');
    printButton.type = 'button';
    printButton.textContent = '🖨 Imprimer le Plan d’Implantation';
    printButton.style.cssText = 'padding:11px 16px; border:1px solid #0f3d66; border-radius:8px; color:#0f3d66; background:#fff; font-weight:700; cursor:pointer;';
    printButton.addEventListener('click', () => window.print());

    const status = document.createElement('span');
    status.id = 'plan-implantation-status';
    status.setAttribute('role', 'status');
    status.style.cssText = 'flex-basis:100%; color:#475569; font-size:.9rem;';
    controls.append(generateButton, printButton, status);
  }
  if (controls.parentNode !== container.parentNode || controls.nextElementSibling !== container) {
    container.parentNode.insertBefore(controls, container);
  }

  if (!document.getElementById('plan-implantation-print-style')) {
    const printStyle = document.createElement('style');
    printStyle.id = 'plan-implantation-print-style';
    printStyle.textContent = '@media print { body * { visibility:hidden !important; } #planogrammes-container, #planogrammes-container * { visibility:visible !important; } #planogrammes-container { position:absolute !important; left:0 !important; top:0 !important; width:100% !important; overflow:visible !important; } #planogrammes-container * { overflow:visible !important; } #planogrammes-container .planogram-support-card:not(.planogram-island-card) { margin:0 !important; padding:0 !important; border:0 !important; box-shadow:none !important; break-inside:auto !important; page-break-inside:auto !important; } #planogrammes-container .planogram-support-card:not(.planogram-island-card) .planogram-print-hide { display:none !important; } #planogrammes-container .planogram-elements-board, #planogrammes-container .element-track { display:block !important; } #planogrammes-container .element-gondole-card { display:block !important; width:100% !important; min-width:0 !important; margin:0 !important; border-radius:0 !important; box-sizing:border-box !important; page-break-inside:avoid !important; break-inside:avoid !important; } #planogrammes-container .element-gondole-card:not(.element-gondole-card-last) { page-break-after:always !important; break-after:page !important; } #planogrammes-container .element-print-header { display:block !important; } #planogrammes-container .element-screen-heading { display:none !important; } }';
    document.head.appendChild(printStyle);
  }
}

function afficherPlanImplantationComplet(container) {
  container.replaceChildren();
  const displayedProducts = new Set();
  supports.forEach(support => {
    const isTg = support.type === 'TG';
    const isIsland = support.type === 'Ilot';
    const isMural = support.type === 'Allees';
    if (isTg && Number(support.nbElements) <= 0) return;
    if (isTg) {
      support.nbElements = 1;
      support.largeurElementCm = 133;
    }
    const configuredElementCount = isTg ? 1 : Math.max(0, Number(support.nbElements) || 0);
    let elementCount = configuredElementCount;
    const elementWidth = isTg ? 133 : isIsland ? 80 : Math.max(1, Number(support.largeurElementCm) || 133);
    const nbEtageres = Math.max(1, parseInt(support.nbEtagere, 10) || 4);
    const shelfCount = isIsland ? 1 : nbEtageres;
    const palettesParIlot = isIsland ? PALETTES_PAR_ILOT : 0;
    let capacity = isIsland
      ? elementCount * palettesParIlot
      : elementCount * elementWidth * shelfCount;
    const groups = new Map();
    let occupiedWidth = 0;
    let totalCartons = 0;
    let totalUnits = 0;
    let totalLineaireCm = 0;
    let elementsOptimaux = 1;
    const productsOnSupport = selectedProducts
      .map(index => ({ product: produits[index], index }))
      .filter(({ product, index }) => product
        && String(supportParProduit[supportKeyForProduct(product, index)] || '') === String(support.id)
        && !(support.type === 'TG'
          && (modeForceParProduit[product.ean] || determinerModeEtSupport(product).mode) === 'PALETTE')
        && (support.type !== 'Allees' || produitAutoriseSurMural(product, support)))
      .map(({ product }) => product);

    productsOnSupport.forEach(product => {
      const productWidth = largeurProduitSecurisee(product);
      const details = detailsCommandeSupport(product, support);
      const family = support.type === 'TG'
        && ['epicerie', 'season_epicerie'].includes(support.tgPool)
        ? detecterSousFamilleEpicerie(product).label
        : String(product.famille || 'Sans famille').trim() || 'Sans famille';
      if (isIsland) occupiedWidth += details.paletteCount;
      totalCartons += details.cartons;
      totalUnits += details.units;
      if (!groups.has(family)) groups.set(family, []);
      groups.get(family).push({
        product,
        productWidth,
        family,
        sourceCartons: details.cartons,
        ...details
      });
    });

    const familyEntries = Array.from(groups.entries()).sort((left, right) => left[0].localeCompare(right[0], 'fr'));
    if (isIsland) {
      const requiredPaletteSlots = familyEntries.reduce((total, [, items]) =>
        total + items.reduce((familyTotal, item) => familyTotal + Math.max(1, item.paletteCount), 0), 0);
      if (requiredPaletteSlots > capacity) {
        elementCount = Math.ceil(requiredPaletteSlots / palettesParIlot);
        capacity = elementCount * palettesParIlot;
      }
    }
    const familyElements = [];
    let oversizedFamilies = [];
    let unplaceableProducts = [];
    if (!isIsland) {
      const families = familyEntries
        .flatMap(([family, familyItems]) => {
          const byUniverse = new Map();
          familyItems.forEach(item => {
            const universe = detecterUniversStrict(item.product);
            if (!byUniverse.has(universe)) byUniverse.set(universe, []);
            byUniverse.get(universe).push(item);
          });
          return Array.from(byUniverse, ([universe, items]) => ({ family, universe, items }));
        })
        .filter(group => group.items.length > 0);
      const targetElementOccupation = elementWidth * shelfCount * 1.00;
      totalLineaireCm = families.reduce((sum, group) =>
        sum + group.items.reduce((familySum, item) => {
          const maxDepth = Math.max(1, item.unitesEnProfondeur);
          const occupiedDepth = Math.max(
            Math.max(1, item.minProf),
            Math.min(maxDepth, Math.ceil(item.units / Math.max(2, item.facings)))
          );
          return familySum + Math.max(2, item.facings) * item.productWidth * occupiedDepth / maxDepth;
        }, 0), 0);
      elementsOptimaux = Math.max(
        1,
        Math.round(totalLineaireCm / targetElementOccupation)
      );
      if (isTg) elementsOptimaux = 1;

      const createFamilyElement = () => {
        const familyElement = {
          families: new Set(),
          descents: [],
          shelves: []
        };
        familyElements.push(familyElement);
        return familyElement;
      };
      const orderedFamilies = [...families]
        .sort((left, right) =>
          UNIVERS_STRICTS.findIndex(universe => universe.key === left.universe)
            - UNIVERS_STRICTS.findIndex(universe => universe.key === right.universe)
          || left.family.localeCompare(right.family, 'fr'));
      if (families.length && !elementCount) {
        elementCount = 1;
        capacity = elementWidth * shelfCount;
      }
      let elementIndex = 0;
      let descentIndex = 0;
      let shelfIndex = 0;
      const oversizedFamilyNames = new Set();
      const unplaceableProductNames = new Set();

      const ensureElement = index => {
        while (familyElements.length <= index) createFamilyElement();
        return familyElements[index];
      };
      const ensureDescent = (familyElement, index, universe, familyKey) => {
        while (familyElement.descents.length <= index) {
          const nextIndex = familyElement.descents.length;
          const descent = {
            index: nextIndex,
            universe,
            familyKey,
            widthCm: 0,
            shelves: Array.from({ length: shelfCount }, (_, shelfNumber) => ({
              index: shelfNumber,
              descentIndex: nextIndex,
              items: [],
              occupiedWidth: 0
            }))
          };
          familyElement.descents.push(descent);
          familyElement.shelves.push(...descent.shelves);
        }
        return familyElement.descents[index];
      };
      const getElementWidthUsed = familyElement =>
        familyElement.descents.reduce((sum, descent) => sum + descent.widthCm, 0);
      const elementHasPlacements = familyElement =>
        familyElement.shelves.some(shelf => shelf.items.length > 0);

      const estimateFirstDescentWidth = group => {
        return group.items.reduce((totalWidth, item) => {
          const maxProf = Math.max(1, Number(item.unitesEnProfondeur) || 1);
          const unitesTotales = Math.max(0, Number(item.units) || 0);
          const facingsParEtagere = Math.max(
            2,
            Math.ceil(unitesTotales / (nbEtageres * maxProf))
          );
          return totalWidth + Math.min(elementWidth, facingsParEtagere * item.productWidth);
        }, 0);
      };
      const pendingFamilies = [...orderedFamilies];
      while (pendingFamilies.length) {
        let selectedGroupIndex = 0;
        const currentElement = ensureElement(elementIndex);
        const availableElementWidth = Math.max(0, elementWidth - getElementWidthUsed(currentElement));
        let bestFitWidth = -1;
        pendingFamilies.forEach((candidate, candidateIndex) => {
          if (candidate.universe !== pendingFamilies[0].universe) return;
          const estimatedWidth = estimateFirstDescentWidth(candidate);
          if (estimatedWidth <= availableElementWidth && estimatedWidth > bestFitWidth) {
            selectedGroupIndex = candidateIndex;
            bestFitWidth = estimatedWidth;
          }
        });
        const [group] = pendingFamilies.splice(selectedGroupIndex, 1);
        if (elementHasPlacements(currentElement)) {
          descentIndex = currentElement.descents.length;
          shelfIndex = 0;
        }
        const familyStartElementIndex = elementIndex;
        let lastPlacementPosition = null;

        group.items.forEach((item, itemIndex) => {
          const maxDepth = Math.max(1, Number(item.unitesEnProfondeur) || 1);
          const unitesTotales = Math.max(0, Number(item.units) || 0);
          const facingsParEtagere = Math.max(
            2,
            Math.ceil(unitesTotales / (nbEtageres * maxDepth))
          );
          const totalFacings = facingsParEtagere * nbEtageres;
          const familyKey = `${group.universe}\u001f${group.family}\u001f${itemIndex}`;
          let selectedPlacement = null;

          while (!selectedPlacement) {
            const familyElement = ensureElement(elementIndex);
            const firstDescentIndex = descentIndex;
            const availableElementWidth = Math.max(0, elementWidth - getElementWidthUsed(familyElement));
            const candidateDescentIndexes = [];
            for (let index = firstDescentIndex; index < familyElement.descents.length; index++) {
              if (familyElement.descents[index].familyKey === familyKey) {
                candidateDescentIndexes.push(index);
              }
            }
            candidateDescentIndexes.push(familyElement.descents.length);

            for (const candidateIndex of candidateDescentIndexes) {
              const existingDescent = familyElement.descents[candidateIndex];
              if (existingDescent && existingDescent.familyKey !== familyKey) continue;
              const startShelfIndex = candidateIndex === firstDescentIndex ? shelfIndex : 0;
              const availableShelves = shelfCount - startShelfIndex;
              if (availableShelves <= 0) continue;

              const requiredWidth = Math.min(elementWidth, facingsParEtagere * item.productWidth);
              const widthIncrease = Math.max(0, requiredWidth - (existingDescent ? existingDescent.widthCm : 0));
              if (requiredWidth > elementWidth || widthIncrease > availableElementWidth) {
                continue;
              }

              const descent = existingDescent ||
                ensureDescent(familyElement, candidateIndex, group.universe, familyKey);
              descent.widthCm = Math.max(descent.widthCm, requiredWidth);
              selectedPlacement = { familyElement, descent, candidateIndex, startShelfIndex };
              break;
            }

            if (!selectedPlacement) {
              if (isTg) {
                unplaceableProductNames.add(String(item.product.libelle || item.product.ean || 'Article'));
                return;
              }
              elementIndex++;
              if (elementIndex >= elementCount) {
                elementCount = elementIndex + 1;
                capacity = isIsland
                  ? elementCount * palettesParIlot
                  : elementCount * elementWidth * shelfCount;
              }
              descentIndex = 0;
              shelfIndex = 0;
            }
          }

          const { familyElement, descent, candidateIndex, startShelfIndex } = selectedPlacement;
          const productPlacements = [];
          let remainingFacings = totalFacings;
          const occupiedShelves = nbEtageres;
          const facingsPerShelf = facingsParEtagere;
          let placementShelfIndex = startShelfIndex;
          while (remainingFacings > 0 && placementShelfIndex < startShelfIndex + occupiedShelves) {
            const shelf = descent.shelves[placementShelfIndex];
            const allocationFacings = facingsPerShelf;
            const segmentWidth = Math.min(elementWidth, facingsPerShelf * item.productWidth);
            const placement = {
              ...item,
              family: group.family,
              descentIndex: candidateIndex,
              facings: facingsPerShelf,
              facingsCible: facingsPerShelf,
              facingsTotal: facingsPerShelf * occupiedShelves,
              allocationFacings,
              cartons: 0,
              units: 0,
              ca: 0,
              isContinuation: productPlacements.length > 0,
              profondeurOccupee: Math.max(1, Number(item.minProf) || 1),
              tauxProfondeur: 0,
              realOccupiedWidth: 0,
              width: segmentWidth
            };
            familyElement.families.add(group.family);
            shelf.items.push(placement);
            shelf.occupiedWidth += segmentWidth;
            productPlacements.push(placement);
            remainingFacings -= allocationFacings;
            descent.widthCm = Math.min(elementWidth, Math.max(descent.widthCm, segmentWidth));
            lastPlacementPosition = {
              elementIndex,
              descentIndex: candidateIndex,
              shelfIndex: placementShelfIndex
            };
            placementShelfIndex++;
          }

          let remainingCartons = item.cartons;
          productPlacements.forEach((placement, placementIndex) => {
            const isLastPlacement = placementIndex === productPlacements.length - 1;
            const cartons = isLastPlacement
              ? remainingCartons
              : Math.floor(item.cartons * placement.allocationFacings / totalFacings);
            placement.cartons = cartons;
            placement.units = cartons * item.unitsPerCarton;
            placement.ca = placement.units * item.price;
            remainingCartons -= cartons;
            const occupiedDepth = Math.max(
              Math.max(1, Number(item.minProf) || 1),
              Math.min(maxDepth, Math.ceil(placement.units / placement.facings))
            );
            const depthRate = occupiedDepth / maxDepth;
            placement.profondeurOccupee = occupiedDepth;
            placement.tauxProfondeur = depthRate * 100;
            placement.realOccupiedWidth = placement.width * depthRate;
            delete placement.allocationFacings;
          });
          displayedProducts.add(item.product);

          elementIndex = lastPlacementPosition.elementIndex;
          descentIndex = lastPlacementPosition.descentIndex;
          shelfIndex = lastPlacementPosition.shelfIndex + 1;
          if (shelfIndex >= shelfCount) {
            descentIndex++;
            shelfIndex = 0;
          }
        });

        if (lastPlacementPosition && lastPlacementPosition.elementIndex > familyStartElementIndex) {
          oversizedFamilyNames.add(group.family);
        }
      }

      familyElements.forEach(familyElement => {
        let usedWidth = getElementWidthUsed(familyElement);
        const targetWidth = elementWidth * 0.98;
        while (usedWidth < targetWidth) {
          let bestCandidate = null;
          familyElement.descents.forEach(descent => {
            descent.shelves.forEach(shelf => {
              const shelfWidth = shelf.items.reduce((maxWidth, item) =>
                Math.max(maxWidth, item.facings * item.productWidth), 0);
              if (shelfWidth < descent.widthCm) return;
              shelf.items.forEach(placement => {
                const productWidth = Number(placement.productWidth) || 0;
                const totalFacings = Math.max(1, Number(placement.facingsTotal) || placement.facings);
                const siblingPlacements = descent.shelves.flatMap(descentShelf =>
                  descentShelf.items.filter(sibling => sibling.product === placement.product)
                );
                const maxFacingsPerDescent = productWidth > 0
                  ? Math.floor(elementWidth / productWidth) * shelfCount
                  : 0;
                if (
                  productWidth <= 0 ||
                  productWidth > elementWidth - usedWidth ||
                  placement.facings * productWidth < descent.widthCm ||
                  placement.facings >= Number(placement.facingsCible) ||
                  totalFacings >= maxFacingsPerDescent ||
                  !siblingPlacements.length ||
                  siblingPlacements.some(sibling =>
                    sibling.facings !== placement.facings
                    || sibling.facingsCible !== placement.facingsCible
                  )
                ) return;
                const rotation = Number(placement.product.ventesHebdo) ||
                  Number(placement.product.ventesCatalogue) || 0;
                const score = rotation / totalFacings;
                if (
                  !bestCandidate ||
                  score > bestCandidate.score ||
                  (score === bestCandidate.score && productWidth < bestCandidate.productWidth)
                ) {
                  bestCandidate = { descent, placement, siblingPlacements, productWidth, score };
                }
              });
            });
          });
          if (!bestCandidate) break;

          const { descent, placement, siblingPlacements, productWidth } = bestCandidate;
          const updatedFacingsTotal =
            (Number(placement.facingsTotal) || placement.facings) + siblingPlacements.length;
          siblingPlacements.forEach(siblingPlacement => {
            siblingPlacement.facings++;
            siblingPlacement.facingsTotal = updatedFacingsTotal;
            siblingPlacement.width += productWidth;
            siblingPlacement.realOccupiedWidth += productWidth * (siblingPlacement.tauxProfondeur / 100);
            const siblingShelf = descent.shelves.find(descentShelf =>
              descentShelf.items.includes(siblingPlacement)
            );
            siblingShelf.occupiedWidth += productWidth;
          });
          descent.widthCm = descent.shelves.reduce((maxWidth, descentShelf) =>
            Math.max(maxWidth, ...descentShelf.items.map(item => item.facings * item.productWidth)), 0);
          usedWidth = getElementWidthUsed(familyElement);
        }
      });
      oversizedFamilies = Array.from(oversizedFamilyNames);
      unplaceableProducts = Array.from(unplaceableProductNames);

      occupiedWidth = familyElements.reduce((sum, familyElement) =>
        sum + familyElement.shelves.reduce((elementSum, shelf) =>
          elementSum + shelf.items.reduce((shelfSum, item) => shelfSum + item.realOccupiedWidth, 0), 0), 0);
    }

    const fillRate = capacity > 0 ? (occupiedWidth / capacity) * 100 : 0;
    const safeFillRate = Number.isFinite(fillRate) ? fillRate : 0;
    const card = document.createElement('section');
    card.classList.add('planogram-support-card');
    if (isIsland) card.classList.add('planogram-island-card');
    card.style.cssText = 'margin:0 0 18px; padding:14px; border:1px solid #cbd5e1; border-radius:10px; background:#fff; box-shadow:0 1px 3px #0001; break-inside:avoid;';
    const heading = document.createElement('h3');
    heading.classList.add('planogram-print-hide');
    heading.textContent = isIsland
      ? `📍 ${support.nom} — ${elementCount} îlot(s)${elementCount > configuredElementCount ? ` (${configuredElementCount} configuré(s))` : ''}, ${capacity} emplacements palettes`
      : `📍 ${support.nom} — ${elementCount} élément(s)${elementCount > configuredElementCount ? ` (${configuredElementCount} configuré(s))` : ''}, ${shelfCount} étagère(s) par élément`;
    heading.style.cssText = 'margin:0 0 8px; color:#0f3d66;';
    const occupiedElementCount = familyElements.filter(familyElement =>
      familyElement.shelves.some(shelf => shelf.items.length > 0)
    ).length;
    const emptyElementCount = Math.max(0, elementCount - occupiedElementCount);
    const elementCapacity = elementWidth * shelfCount;
    const averageElementFillRate = occupiedElementCount > 0
      ? occupiedWidth / (occupiedElementCount * elementCapacity) * 100
      : 0;
    const fill = document.createElement('p');
    fill.classList.add('planogram-print-hide');
    fill.textContent = isIsland
      ? `${occupiedWidth} palettes / ${capacity} emplacements palettes (${safeFillRate.toFixed(1)} %) · ${Math.max(0, capacity - occupiedWidth)} emplacement(s) disponible(s)`
      : `Occupation Réelle : ${safeFillRate.toFixed(1)} % (Objectif 100 %) · ${totalCartons.toLocaleString('fr-FR')} colis / ${totalUnits.toLocaleString('fr-FR')} unités · linéaire réel : ${totalLineaireCm.toFixed(1)} cm · éléments optimaux calculés : ${elementsOptimaux} (sur ${elementCount} disponibles, ${occupiedElementCount} utilisés) · occupation moyenne par élément : ${averageElementFillRate.toFixed(1)} %`;
    const fillIsGreen = safeFillRate >= 90 && safeFillRate <= 100;
    fill.style.cssText = `margin:0 0 6px; padding:8px 10px; color:${safeFillRate > 100 ? '#b91c1c' : fillIsGreen ? '#166534' : '#92400e'}; background:${safeFillRate > 100 ? '#fee2e2' : fillIsGreen ? '#dcfce7' : '#fef3c7'}; border:1px solid ${safeFillRate > 100 ? '#ef4444' : fillIsGreen ? '#22c55e' : '#f59e0b'}; border-radius:6px; font-weight:700;`;
    card.append(heading);
    card.appendChild(fill);
    if (!isIsland) {
      const actualVolume = document.createElement('p');
      actualVolume.classList.add('planogram-print-hide');
      actualVolume.textContent = `Occupation réelle : ${occupiedWidth.toFixed(1)} cm équivalent / ${capacity.toFixed(1)} cm · Commande réelle : ${totalCartons.toLocaleString('fr-FR')} colis / ${totalUnits.toLocaleString('fr-FR')} unités`;
      actualVolume.style.cssText = 'margin:0 0 12px; color:#475569; font-size:.85rem;';
      card.appendChild(actualVolume);
    }
    if (elementCount > configuredElementCount) {
      const additionalElementsNotice = document.createElement('p');
      additionalElementsNotice.classList.add('planogram-print-hide');
      additionalElementsNotice.textContent = `ℹ️ ${elementCount - configuredElementCount} élément(s) supplémentaire(s) créé(s) automatiquement pour conserver toutes les références sélectionnées.`;
      additionalElementsNotice.style.cssText = 'margin:0 0 10px; padding:8px 10px; color:#1e40af; background:#dbeafe; border:1px solid #60a5fa; border-radius:6px; font-weight:700;';
      card.appendChild(additionalElementsNotice);
    }
    if (!isIsland && occupiedElementCount > elementsOptimaux) {
      const capacityNotice = document.createElement('p');
      capacityNotice.classList.add('planogram-print-hide');
      capacityNotice.textContent = `ℹ️ ${occupiedElementCount} éléments sont utilisés, contre ${elementsOptimaux} estimés comme optimaux.`;
      capacityNotice.style.cssText = 'margin:0 0 10px; padding:8px 10px; color:#991b1b; background:#fee2e2; border:1px solid #ef4444; border-radius:6px; font-weight:700;';
      card.appendChild(capacityNotice);
    }
    if (!isIsland && oversizedFamilies.length > 0) {
      const familyCapacityNotice = document.createElement('p');
      familyCapacityNotice.classList.add('planogram-print-hide');
      familyCapacityNotice.textContent = `⚠️ Famille(s) nécessitant plusieurs éléments : ${oversizedFamilies.join(', ')}. Leur volume continue sur les éléments suivants.`;
      familyCapacityNotice.style.cssText = 'margin:0 0 10px; padding:8px 10px; color:#92400e; background:#fef3c7; border:1px solid #f59e0b; border-radius:6px; font-weight:700;';
      card.appendChild(familyCapacityNotice);
    }
    if (!isIsland && unplaceableProducts.length > 0) {
      const productCapacityNotice = document.createElement('p');
      productCapacityNotice.classList.add('planogram-print-hide');
      productCapacityNotice.textContent = `⚠️ Produit(s) non implanté(s) : ${unplaceableProducts.join(', ')}. Ils ne tiennent pas dans une descente de ${elementWidth.toLocaleString('fr-FR')} cm par étagère ou dépasseraient les ${elementCount} éléments configurés.`;
      productCapacityNotice.style.cssText = 'margin:0 0 10px; padding:8px 10px; color:#92400e; background:#fef3c7; border:1px solid #f59e0b; border-radius:6px; font-weight:700;';
      card.appendChild(productCapacityNotice);
    }

    const board = document.createElement('div');
    board.style.cssText = 'display:flex; flex-wrap:wrap; align-items:stretch; gap:10px; overflow-x:hidden; padding:2px 0 8px;';
    if (isIsland) {
      board.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:12px; overflow:visible; padding:2px 0 8px;';
      const paletteAssignments = Array(capacity).fill(null);
      const nextSlotByIsland = Array(elementCount).fill(0);
      let nextPaletteSlot = 0;
      familyEntries.forEach(([family, items]) => {
        items.forEach(item => {
          const targets = islandPaletteTargetsByProduct.get(item.product) || [];
          for (let paletteIndex = 0; paletteIndex < Math.max(1, item.paletteCount); paletteIndex++) {
            let islandIndex = targets[paletteIndex];
            let paletteSlot = -1;
            if (targets.length) {
              if (!Number.isInteger(islandIndex)
                || islandIndex < 0
                || islandIndex >= elementCount
                || nextSlotByIsland[islandIndex] >= palettesParIlot) continue;
              paletteSlot = islandIndex * palettesParIlot + nextSlotByIsland[islandIndex]++;
            } else {
              while (nextPaletteSlot < capacity && paletteAssignments[nextPaletteSlot]) nextPaletteSlot++;
              if (nextPaletteSlot < capacity) {
                paletteSlot = nextPaletteSlot++;
                islandIndex = Math.floor(paletteSlot / palettesParIlot);
                nextSlotByIsland[islandIndex] = Math.max(
                  nextSlotByIsland[islandIndex],
                  paletteSlot % palettesParIlot + 1
                );
              }
            }
            if (paletteSlot < 0 || paletteSlot >= capacity) continue;
            paletteAssignments[paletteSlot] = { family, item, paletteIndex };
            displayedProducts.add(item.product);
          }
        });
      });

      for (let islandIndex = 0; islandIndex < elementCount; islandIndex++) {
        const islandCard = document.createElement('section');
        islandCard.style.cssText = 'min-width:0; padding:10px; border:2px solid #b45309; border-radius:8px; background:#fffbeb;';
        const islandHeading = document.createElement('h4');
        islandHeading.textContent = `Îlot ${islandIndex + 1} — ${palettesParIlot} emplacements palettes`;
        islandHeading.style.cssText = 'margin:0 0 8px; color:#78350f; text-align:center;';
        const islandGrid = document.createElement('div');
        islandGrid.style.cssText = 'display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:7px;';
        for (let slot = 0; slot < palettesParIlot; slot++) {
          const paletteIndex = islandIndex * palettesParIlot + slot;
          const assignment = paletteAssignments[paletteIndex];
          const cell = document.createElement('article');
          cell.style.cssText = `min-height:110px; min-width:0; padding:8px; border:1px solid ${assignment ? '#b45309' : '#cbd5e1'}; border-radius:6px; box-sizing:border-box; background:${assignment ? getFamilleCouleur(assignment.family) : '#fff'}; color:${assignment ? '#fff' : '#64748b'}; overflow-wrap:anywhere;`;
          const slotLabel = document.createElement('strong');
          slotLabel.textContent = `Palette ${slot + 1}/${palettesParIlot}`;
          slotLabel.style.cssText = 'display:block; margin-bottom:5px;';
          cell.appendChild(slotLabel);

          if (assignment) {
            const { item, paletteIndex } = assignment;
            const productRow = document.createElement('div');
            productRow.style.cssText = 'display:flex; align-items:flex-start; gap:7px; min-width:0;';
            productRow.appendChild(creerVignetteProduit(item.product, 44));
            const productDetails = document.createElement('div');
            productDetails.style.cssText = 'min-width:0; overflow-wrap:anywhere;';
            const name = document.createElement('strong');
            name.textContent = item.product.libelle || item.product.ean || 'Produit';
            name.style.cssText = 'display:block; margin-bottom:4px;';
            const universe = UNIVERS_STRICTS.find(entry =>
              entry.key === detecterUniversStrict(item.product)
            );
            const rayonFamily = document.createElement('span');
            rayonFamily.textContent = `${universe ? universe.label : item.product.famille} · ${item.product.famille || 'Sans famille'}`;
            rayonFamily.style.cssText = 'display:block; margin-bottom:4px; font-size:.78rem;';
            const cartonsParPalette = Math.max(1, Number(getColisPaletteCap(item.product)) || 1);
            const cartonsCettePalette = Math.max(
              0,
              Math.min(cartonsParPalette, item.cartons - paletteIndex * cartonsParPalette)
            );
            const unitsCettePalette = cartonsCettePalette * item.unitsPerCarton;
            const caCettePalette = unitsCettePalette * item.price;
            const volume = document.createElement('span');
            volume.textContent = `1 palette = ${cartonsCettePalette.toLocaleString('fr-FR')} packs · ${unitsCettePalette.toLocaleString('fr-FR')} unités`;
            volume.style.cssText = 'display:block; margin-bottom:4px; font-size:.78rem;';
            const economics = document.createElement('span');
            economics.textContent = `CA de la palette : ${caCettePalette.toLocaleString('fr-FR', { minimumFractionDigits:2, maximumFractionDigits:2 })} €`;
            economics.style.cssText = 'display:block; font-size:.75rem; font-weight:700;';
            productDetails.append(name, rayonFamily, volume, economics);
            productRow.appendChild(productDetails);
            cell.appendChild(productRow);
          } else {
            const available = document.createElement('span');
            available.textContent = 'Emplacement disponible';
            available.style.cssText = 'display:block; padding-top:14px; text-align:center; font-style:italic;';
            cell.appendChild(available);
          }
          islandGrid.appendChild(cell);
        }
        islandCard.append(islandHeading, islandGrid);
        board.appendChild(islandCard);
      }

      if (occupiedWidth > capacity) {
        const overflow = document.createElement('p');
        overflow.textContent = `⚠️ ${occupiedWidth - capacity} palette(s) commandée(s) dépassent les ${capacity} emplacements configurés.`;
        overflow.style.cssText = 'grid-column:1/-1; margin:0; padding:8px 10px; color:#991b1b; background:#fee2e2; border:1px solid #ef4444; border-radius:6px; font-weight:700;';
        board.appendChild(overflow);
      }
      if (!elementCount) {
        const empty = document.createElement('p');
        empty.textContent = 'Aucun îlot configuré pour ce support.';
        empty.style.cssText = 'color:#94a3b8; font-style:italic;';
        board.appendChild(empty);
      }
      card.appendChild(board);
      container.appendChild(card);
      return;
    }

    board.classList.add('planogram-elements-board');
    board.style.cssText = 'display:flex; flex-direction:column; gap:16px; overflow:visible; padding:2px 0 8px;';
    const universesSummary = new Map();
    const elementDataList = [];
    familyElements.forEach((familyElement, elementIndex) => {
      const occupiedShelves = familyElement.shelves.filter(shelf => shelf.items.length > 0);
      if (!occupiedShelves.length) return;
      const elementItems = occupiedShelves.flatMap(shelf => shelf.items);
      const elementOccupiedWidth = elementItems.reduce((sum, item) => sum + item.realOccupiedWidth, 0);
      const occupiedDescents = familyElement.descents.filter(descent =>
        descent.shelves.some(shelf => shelf.items.length > 0)
      );
      const universes = Array.from(new Set(occupiedDescents.map(descent => descent.universe)));
      elementDataList.push({
        familyElement,
        elementIndex,
        occupiedShelves,
        elementItems,
        elementOccupiedWidth,
        universes
      });

      occupiedDescents.forEach(descent => {
        if (!universesSummary.has(descent.universe)) {
          universesSummary.set(descent.universe, {
            universe: descent.universe,
            descentCount: 0,
            allocatedCapacity: 0,
            linearWidth: 0,
            occupiedWidth: 0,
            cartons: 0,
            units: 0,
            ca: 0,
            margin: 0
          });
        }
        const summary = universesSummary.get(descent.universe);
        summary.descentCount++;
        summary.allocatedCapacity += descent.widthCm * shelfCount;
        summary.linearWidth += descent.widthCm;
        descent.shelves.forEach(shelf => {
          shelf.items.forEach(item => {
            summary.occupiedWidth += item.realOccupiedWidth;
            summary.cartons += item.cartons;
            summary.units += item.units;
            summary.ca += item.ca;
            summary.margin += item.ca * (Number(item.product.marge) || 0) / 100;
          });
        });
      });
    });

    universesSummary.forEach(summaryData => {
      const fillRateByUniverse = summaryData.allocatedCapacity > 0
        ? summaryData.occupiedWidth / summaryData.allocatedCapacity * 100
        : 0;
      const averageCa = summaryData.descentCount > 0 ? summaryData.ca / summaryData.descentCount : 0;
      const universeLabel = UNIVERS_STRICTS.find(universe => universe.key === summaryData.universe);
      const summary = document.createElement('div');
      summary.textContent = `Univers ${universeLabel ? universeLabel.label : summaryData.universe} : ${summaryData.descentCount} descente(s) (${(summaryData.linearWidth / 100).toLocaleString('fr-FR', { minimumFractionDigits:2, maximumFractionDigits:2 })} m de linéaire) • Occupation réelle : ${fillRateByUniverse.toFixed(1)} % • ${summaryData.cartons.toLocaleString('fr-FR')} colis / ${summaryData.units.toLocaleString('fr-FR')} unités • CA ${summaryData.ca.toLocaleString('fr-FR', { minimumFractionDigits:2, maximumFractionDigits:2 })} € • Marge ${summaryData.margin.toLocaleString('fr-FR', { minimumFractionDigits:2, maximumFractionDigits:2 })} € • Ratio moyen CA / descente ${averageCa.toLocaleString('fr-FR', { minimumFractionDigits:2, maximumFractionDigits:2 })} €`;
      summary.classList.add('planogram-print-hide');
      summary.style.cssText = 'margin:0 0 8px; padding:10px 12px; border:1px solid #cbd5e1; border-radius:7px; color:#1e293b; background:#f1f5f9; font-size:.88rem; font-weight:700; line-height:1.5;';
      board.appendChild(summary);
    });

    const elementTrack = document.createElement('div');
    elementTrack.classList.add('element-track');
    elementTrack.style.cssText = 'display:flex; flex-direction:column; flex-wrap:nowrap; align-items:stretch; gap:12px; overflow:visible; padding:2px 0 8px; border-bottom:1px solid #e2e8f0;';
    elementDataList.forEach(elementData => {
        const { familyElement, elementIndex, elementItems, elementOccupiedWidth } = elementData;
        const universeLabels = elementData.universes
          .map(key => {
            const universe = UNIVERS_STRICTS.find(item => item.key === key);
            return universe ? universe.label : key;
          })
          .join(' + ');
        const elementCapacity = elementWidth * shelfCount;
        const elementLinearWidth = elementItems.reduce((sum, item) => sum + item.width, 0);
        const elementFacings = elementItems.reduce((sum, item) => sum + item.facings, 0);
        const elementFillRate = elementCapacity > 0 ? elementOccupiedWidth / elementCapacity * 100 : 0;
        const elementFillIsGreen = elementFillRate >= 90 && elementFillRate <= 100;
        const elementFillColor = elementFillRate > 100
          ? '#b91c1c'
          : elementFillIsGreen ? '#166534' : '#92400e';
        const elementFillBackground = elementFillRate > 100
          ? '#fee2e2'
          : elementFillIsGreen ? '#dcfce7' : '#fef3c7';
        const elementCard = document.createElement('div');
        elementCard.classList.add('element-gondole-card');
        elementCard.style.cssText = 'flex:0 0 100%; width:100%; min-width:0; margin:0; border:2px solid #0f3d66; border-radius:7px; background:#f8fafc; overflow:hidden; box-sizing:border-box;';
        const printHeader = document.createElement('div');
        printHeader.className = 'element-print-header';
        printHeader.textContent = `${support.nom} • Élément ${elementIndex + 1} / ${elementCount} (${(elementWidth / 100).toLocaleString('fr-FR', { minimumFractionDigits:2, maximumFractionDigits:2 })} m) • ${universeLabels} • Occupation Réelle : ${elementFillRate.toFixed(1)} % (Objectif 100 %) • Total Colis ${elementItems.reduce((sum, item) => sum + item.cartons, 0).toLocaleString('fr-FR')}`;
        printHeader.style.cssText = `display:none; padding:8px; color:${elementFillColor}; background:${elementFillBackground}; border-bottom:2px solid #0f3d66; font-size:12pt; font-weight:700;`;
        elementCard.appendChild(printHeader);
        const elementHeading = document.createElement('h4');
        const overflowLabel = elementIndex >= elementCount ? ' — au-delà de la capacité configurée' : '';
        const familyNames = Array.from(familyElement.families);
        const familyHeading = `Familles : ${familyNames.join(' + ') || 'Sans famille'}`;
        elementHeading.textContent = `Élément ${elementIndex + 1} — ${familyHeading} — Occupation Réelle : ${elementFillRate.toFixed(1)} % (Objectif 100 %)${overflowLabel}`;
        elementHeading.classList.add('element-screen-heading');
        elementHeading.style.cssText = `margin:0; padding:7px; color:${elementFillRate > 100 ? '#b91c1c' : elementFillIsGreen ? '#166534' : '#fff'}; background:${elementFillIsGreen ? '#dcfce7' : elementFillRate > 100 ? '#fee2e2' : '#0f3d66'}; text-align:center;`;
        elementCard.appendChild(elementHeading);
        const elementMetrics = document.createElement('div');
        const occupiedLabel = elementOccupiedWidth.toLocaleString('fr-FR', { maximumFractionDigits:1 });
        const capacityLabel = elementCapacity.toLocaleString('fr-FR', { maximumFractionDigits:1 });
        const linearWidthLabel = elementLinearWidth.toLocaleString('fr-FR', { maximumFractionDigits:1 });
        elementMetrics.textContent = `${elementFacings} facings · Occupation Réelle : ${elementFillRate.toFixed(1)} % (Objectif 100 %) · Linéaire pondéré profondeur : ${occupiedLabel} cm / ${capacityLabel} cm · Largeur façade cumulée : ${linearWidthLabel} cm`;
        elementMetrics.style.cssText = `padding:6px; color:${elementFillColor}; background:${elementFillBackground}; font-size:.72rem; font-weight:700; text-align:center;`;
        elementCard.appendChild(elementMetrics);

        const descentBoard = document.createElement('div');
        descentBoard.style.cssText = 'display:flex; flex-wrap:nowrap; align-items:stretch; gap:0; width:100%; overflow:hidden; padding:7px; box-sizing:border-box;';
        familyElement.descents.forEach(descent => {
          if (!descent.shelves.some(shelfState => shelfState.items.length > 0)) return;
          const descentCard = document.createElement('div');
          const descentWidthCm = Math.min(elementWidth, descent.shelves.reduce((maxWidth, shelfState) =>
            Math.max(maxWidth, ...shelfState.items.map(item => item.facings * item.productWidth)), 0));
          const descentWidthPercent = elementWidth > 0 ? descentWidthCm / elementWidth * 100 : 0;
          descentCard.style.cssText = `flex:0 0 ${descentWidthPercent}%; width:${descentWidthPercent}%; min-width:0; border:1px solid #94a3b8; border-radius:6px; background:#fff; overflow:hidden; box-sizing:border-box;`;
          const descentLabel = document.createElement('h5');
          const descentName = `Descente ${descent.index + 1}`;
          const descentUniverse = UNIVERS_STRICTS.find(universe => universe.key === descent.universe);
          descentLabel.textContent = `${descentName} — ${descentUniverse ? descentUniverse.label : descent.universe} — ${descentWidthCm.toFixed(1)} cm`;
          descentLabel.style.cssText = 'margin:0; padding:6px; color:#334155; background:#e2e8f0; text-align:center;';
          descentCard.appendChild(descentLabel);

          descent.shelves.forEach(shelfState => {
            if (!shelfState.items.length) return;
            const shelf = document.createElement('div');
            shelf.style.cssText = `padding:6px; border-bottom:2px solid #94a3b8; background:${shelfState.index % 2 ? '#f1f5f9' : '#fff'};`;
            const shelfLabel = document.createElement('div');
            shelfLabel.textContent = `Étagère ${shelfState.index + 1}`;
            shelfLabel.style.cssText = 'margin-bottom:5px; color:#64748b; font-size:.72rem; font-weight:700;';
            shelf.appendChild(shelfLabel);
            const shelfProducts = shelfState.items;
            const productRow = document.createElement('div');
            productRow.style.cssText = 'display:flex; flex-direction:column; align-items:stretch; gap:4px; width:100%; min-height:48px;';
            shelfProducts.forEach(item => {
              const tile = document.createElement('article');
              const familyName = item.family;
              const productName = item.product.libelle || item.product.ean || 'Produit';
              const depthUnits = item.profondeurOccupee || item.minProf;
              const maxProf = item.unitesEnProfondeur || 1;
              const familyColors = getFamilleCouleursDouces(familyName);
              const tileWidthPercent = descentWidthCm > 0
                ? Math.min(100, item.width / descentWidthCm * 100)
                : 100;
              tile.style.cssText = `display:flex; align-items:flex-start; align-self:flex-start; gap:7px; flex:0 0 ${tileWidthPercent}%; width:${tileWidthPercent}%; min-width:0; min-height:48px; padding:6px 8px; border:1px solid #e2e8f0; border-left:4px solid ${familyColors.border}; border-radius:5px; color:#334155; background:${familyColors.background}; box-sizing:border-box; font-size:.76rem; overflow-wrap:anywhere;`;
              tile.title = `${descentName} • ${productName} • ${item.facings} facings × ${depthUnits}/${maxProf} prof. = ${item.units} unités (${item.cartons} colis)`;
              tile.appendChild(creerVignetteProduit(item.product, 38));
              const productDetails = document.createElement('div');
              productDetails.style.cssText = 'min-width:0; flex:1 1 auto; overflow-wrap:anywhere;';
              const name = document.createElement('strong');
              name.textContent = `${productName} (${familyName})`;
              name.style.cssText = 'display:block; white-space:normal; overflow-wrap:anywhere;';
              const info = document.createElement('span');
              info.textContent = `${item.facings} facings • ${depthUnits}/${maxProf} prof. • ${item.cartons.toLocaleString('fr-FR')} colis (${item.width.toFixed(1)} cm)`;
              info.style.cssText = 'display:block; margin-top:3px; white-space:normal; overflow-wrap:anywhere;';
              productDetails.append(name, info);
              tile.appendChild(productDetails);
              productRow.appendChild(tile);
            });
            shelf.appendChild(productRow);
            descentCard.appendChild(shelf);
          });
          descentBoard.appendChild(descentCard);
        });
        elementCard.appendChild(descentBoard);
        elementTrack.appendChild(elementCard);
      });
    board.appendChild(elementTrack);

    if (!productsOnSupport.length || !familyElements.length) {
      const empty = document.createElement('p');
      empty.textContent = !productsOnSupport.length
        ? 'Aucun produit affecté à ce support.'
        : 'Aucun volume commandé à implanter.';
      empty.style.cssText = 'color:#94a3b8; font-style:italic;';
      card.appendChild(empty);
    }
    card.appendChild(board);
    if (!isIsland && emptyElementCount > 0) {
      const emptyElements = document.createElement('div');
      emptyElements.style.cssText = 'display:none; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:10px; margin-top:10px;';
      for (let emptyIndex = occupiedElementCount; emptyIndex < elementCount; emptyIndex++) {
        const emptyElement = document.createElement('div');
        emptyElement.style.cssText = 'padding:12px; border:1px dashed #94a3b8; border-radius:7px; color:#64748b; background:#f8fafc; text-align:center;';
        emptyElement.textContent = `Élément ${emptyIndex + 1} — vide`;
        emptyElements.appendChild(emptyElement);
      }
      const toggleEmptyElements = document.createElement('button');
      toggleEmptyElements.type = 'button';
      toggleEmptyElements.classList.add('planogram-print-hide');
      toggleEmptyElements.textContent = 'Afficher les éléments vides restants';
      toggleEmptyElements.style.cssText = 'margin-top:8px; padding:8px 12px; border:1px solid #64748b; border-radius:6px; color:#334155; background:#fff; cursor:pointer;';
      toggleEmptyElements.addEventListener('click', () => {
        const showEmptyElements = emptyElements.style.display === 'none';
        emptyElements.style.display = showEmptyElements ? 'grid' : 'none';
        toggleEmptyElements.textContent = showEmptyElements
          ? 'Masquer les éléments vides restants'
          : 'Afficher les éléments vides restants';
      });
      card.append(toggleEmptyElements, emptyElements);
    }
    container.appendChild(card);
  });
  const referencesSansSupport = selectedProducts
    .map(index => produits[index])
    .filter(product => product && !displayedProducts.has(product));
  if (referencesSansSupport.length) {
    const overflowCard = document.createElement('section');
    overflowCard.classList.add('planogram-support-card');
    overflowCard.style.cssText = 'margin:0 0 18px; padding:14px; border:2px solid #d97706; border-radius:10px; background:#fffbeb;';
    const overflowHeading = document.createElement('h3');
    overflowHeading.textContent = 'Références sélectionnées sans support compatible';
    overflowHeading.style.cssText = 'margin:0 0 8px; color:#92400e;';
    const overflowMessage = document.createElement('p');
    overflowMessage.textContent = 'Ces références restent visibles ci-dessous mais n’ont pas pu être affectées à un support configuré.';
    const overflowList = document.createElement('ul');
    referencesSansSupport.forEach(product => {
      const item = document.createElement('li');
      item.textContent = `${product.libelle || product.ean || 'Produit'} — ${product.famille || 'Sans famille'}`;
      overflowList.appendChild(item);
    });
    overflowCard.append(overflowHeading, overflowMessage, overflowList);
    container.appendChild(overflowCard);
  }
  const elementCards = container.querySelectorAll('.element-gondole-card');
  elementCards.forEach((elementCard, index) => {
    if (index === elementCards.length - 1) elementCard.classList.add('element-gondole-card-last');
  });
}

function mettreAJourSchemaEtRemplissage() {
  const container = document.getElementById('planogrammes-container');
  if (!container) return;
  assurerCommandesPlanComplet(container);
  afficherPlanImplantationComplet(container);
}

window.mettreAJourSchemaEtRemplissage = mettreAJourSchemaEtRemplissage;

window.genererPlanImplantationComplet = function (options) {
  produits = loadProductsFromBase();
  const island = supports.find(support => support.type === 'Ilot');
  const mural = supports.find(support => support.type === 'Allees');
  const tgSupports = supports.filter(support => support.type === 'TG');
  const activeIsland = island || null;
  const activeMural = mural || null;
  if (!activeIsland && !activeMural && !tgSupports.length) {
    const message = 'Le plan complet nécessite au moins un emplacement actif parmi les TG, le mural et les îlots.';
    console.error(message);
    alert(message);
    return { ok: false, error: message };
  }

  const placementByProduct = calculerRepartitionParCapacite(
    produits.map((product, index) => index),
    options
  );
  supportAssignmentsManuelles.clear();
  supportsMuralAutomatiques.clear();
  selectedProducts = produits.map((product, index) => index);
  produits.forEach((product, index) => {
    const supportKey = supportKeyForProduct(product, index);
    const supportId = placementByProduct.get(index);
    if (!supportId) {
      delete supportParProduit[supportKey];
      return;
    }
    supportParProduit[supportKey] = supportId;
    supportAssignmentsManuelles.add(supportKey);
  });

  planImplantationCompletActif = true;
  renderProductSelectionTable(produits);
  calculerKPIsEtPropositions();
  mettreAJourGraphique();
  mettreAJourSchemaEtRemplissage();
  return { ok: true, selectedCount: selectedProducts.length };
};

window.appliquerPlanTgAuSchema = function (planItems) {
  if (!Array.isArray(planItems)) {
    console.error('Le plan TG transmis au schéma est invalide.');
    return { ok: false, error: 'Le plan transmis est invalide.' };
  }

  produits = loadProductsFromBase();
  const activeMural = supports.find(support => support.type === 'Allees' && Number(support.nbElements) > 0);
  const activeIsland = supports.find(support => support.type === 'Ilot' && Number(support.nbElements) > 0);
  const supportTargets = {
    mural: activeMural,
    island: activeIsland
  };
  const tgSupportsByPlacement = new Map(supports
    .filter(support => support.type === 'TG' && Number(support.nbElements) > 0 && support.tgPlacementId)
    .map(support => [support.tgPlacementId, support]));
  const tgCategories = new Set(Object.keys(TG_POLES));
  const requiredCategories = new Set(planItems.map(item => item && item.category).filter(Boolean));
  const missingCategory = Array.from(requiredCategories).find(category =>
    tgCategories.has(category)
      ? !Array.from(tgSupportsByPlacement.values()).some(support => support.tgPool === category)
      : !supportTargets[category]
  );
  const invalidTgPlacement = planItems.find(item =>
    item && tgCategories.has(item.category)
      && (!item.placementId
        || !tgSupportsByPlacement.has(item.placementId)
        || tgSupportsByPlacement.get(item.placementId).tgPool !== item.category)
  );
  if (invalidTgPlacement) {
    const message = 'Un TG correspondant au pôle sélectionné n’est pas configuré dans le Catalogue.';
    console.error(message, invalidTgPlacement);
    alert(message);
    return { ok: false, error: message };
  }
  if (missingCategory) {
    const message = `Aucun support visuel configuré pour la catégorie « ${missingCategory} ».`;
    console.error(message);
    alert(message);
    return { ok: false, error: message };
  }

  const chosenIndexes = [];
  const chosenIndexSet = new Set();
  const placementByIndex = new Map();
  const assignedBySupport = {};
  planItems.forEach(item => {
    if (!item || (!tgCategories.has(item.category) && !supportTargets[item.category])) return;
    const ean = String(item.ean == null ? '' : item.ean).trim();
    let index = ean
      ? produits.findIndex(product => String(product.ean == null ? '' : product.ean).trim() === ean)
      : -1;
    if (index < 0 && item.libelle) {
      const family = String(item.famille || '').trim();
      const libelle = String(item.libelle).trim().toLocaleLowerCase('fr');
      index = produits.findIndex(product =>
        String(product.famille || '').trim() === family
        && String(product.libelle || '').trim().toLocaleLowerCase('fr') === libelle
      );
    }
    if (index < 0) return;

    if (chosenIndexSet.has(index)) return;
    chosenIndexSet.add(index);
    chosenIndexes.push(index);
    placementByIndex.set(index, item);
  });

  const promoFamilies = Array.from(new Set(
    planItems
      .filter(item => item && tgCategories.has(item.category))
      .map(item => String(item.famille || '').trim())
      .filter(Boolean)
  ));
  const tgIndexes = [];
  const nonTgIndexes = [];
  const tgPlacementByProduct = new Map();
  let assignmentError = '';
  chosenIndexes.forEach(index => {
    const item = placementByIndex.get(index);
    const product = produits[index];
    if (!item || !product) return;
    if (!tgCategories.has(item.category)
      || determinerModeEtSupport(product).mode === 'PALETTE') {
      nonTgIndexes.push(index);
      return;
    }

    const support = tgSupportsByPlacement.get(item.placementId);
    if (!tgSupportAcceptsProduct(support, product)) {
      const expected = support.tgSubfamilyLabel
        ? `aux sous-familles attribuées (${support.tgSubfamilyLabel})`
        : 'au pôle configuré';
      assignmentError = `Le produit « ${product.libelle || product.ean || 'sans nom'} » ne correspond pas ${expected} pour ${support.nom}.`;
      return;
    }
    tgIndexes.push(index);
    tgPlacementByProduct.set(index, support.id);
  });
  if (assignmentError) {
    console.error(assignmentError);
    alert(assignmentError);
    return { ok: false, error: assignmentError };
  }

  selectedProducts = chosenIndexes;
  supportAssignmentsManuelles.clear();
  supportsMuralAutomatiques.clear();
  const tgAssignments = calculerRepartitionParCapacite(tgIndexes, {
    promoFamilies,
    tgPlacementByProduct
  });
  const otherAssignments = calculerRepartitionParCapacite(nonTgIndexes, {
    promoFamilies,
    disableTGFallback: true
  });
  selectedProducts.forEach(index => {
    const product = produits[index];
    if (!product) return;
    const supportKey = supportKeyForProduct(product, index);
    const supportId = tgAssignments.get(index) || otherAssignments.get(index);
    if (supportId) {
      supportParProduit[supportKey] = supportId;
      supportAssignmentsManuelles.add(supportKey);
    } else {
      delete supportParProduit[supportKey];
    }
    if (supportId) assignedBySupport[supportId] = (assignedBySupport[supportId] || 0) + 1;
  });
  renderProductSelectionTable(produits);
  calculerKPIsEtPropositions();
  mettreAJourGraphique();
  mettreAJourSchemaEtRemplissage();
  return { ok: true, selectedCount: selectedProducts.length, assignedBySupport };
};

function getFamilleCouleur(famille) {
  const couleurs = {
    'Produits laitiers': '#397d3b',
    'Boulangerie': '#d97706',
    'Charcuterie': '#dc2626',
    'Boissons': '#2563eb',
    'Épicerie': '#7c3aed',
    'Fruits & légumes': '#16a34a',
    'Boucherie': '#b91c1c'
  };
  return couleurs[famille] || '#64748b';
}

function getFamilleCouleursDouces(famille) {
  let hash = 0;
  for (const character of String(famille || '')) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  const hue = hash % 360;
  return {
    background: `hsl(${hue}, 70%, 94%)`,
    border: `hsl(${hue}, 48%, 44%)`
  };
}

// --- Module Affiches Promo Magasin A4 (Carrefour Sainte-Maxime) ---

function getProductVolumeOrWeight(p) {
  const text = `${p && p.libelle || ''} ${p && p.famille || ''}`.toLowerCase();
  const match = text.match(/(\d+(?:[.,]\d+)?)\s*(g|kg|ml|cl|l|litres?)\b/);
  return match ? `${match[1]} ${match[2]}` : (p && p.grammage || '1 unité');
}

function getProductBrand(p) {
  if (p && p.marque) return p.marque;
  const parts = String(p && p.libelle || '').trim().split(' ');
  return parts.length > 0 ? parts[0] : 'MARQUE';
}



function ouvrirModalAfficheA4(product) {
  if (!product && produits && produits.length > 0) product = produits[0];
  if (!product) { alert('Aucun produit disponible.'); return; }
  const existing = document.getElementById('affiche-a4-modal-overlay');
  if (existing) existing.remove();

  const defPrix = Number(product.prix || product.prixVenteTTC || 3.99);
  const defAnt = Number((defPrix * 1.25).toFixed(2));

  const overlay = document.createElement('div');
  overlay.id = 'affiche-a4-modal-overlay';
  overlay.style.cssText = 'position:fixed; inset:0; z-index:99999; display:flex; align-items:center; justify-content:center; background:rgba(15,23,42,0.8); padding:20px; box-sizing:border-box;';

  const modal = document.createElement('div');
  modal.style.cssText = 'background:#fff; width:100%; max-width:600px; border-radius:16px; padding:24px; box-shadow:0 20px 25px rgba(0,0,0,0.3); font-family:system-ui, sans-serif; max-height:90vh; overflow-y:auto;';

  modal.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; border-bottom:1px solid #e2e8f0; padding-bottom:12px;">
      <h3 style="color:#004E9E; margin:0; font-size:1.2rem; font-weight:700;">🎨 Créateur Affiche A4 • Carrefour Sainte-Maxime</h3>
      <button type="button" id="btn-close-modal" style="background:#fee2e2; color:#b91c1c; border:none; width:30px; height:30px; border-radius:50%; font-weight:bold; cursor:pointer;">✕</button>
    </div>
    <div style="display:flex; gap:12px; align-items:center; background:#f8fafc; padding:10px; border-radius:8px; margin-bottom:14px; border:1px solid #e2e8f0;">
      <img src="${product.photo || ''}" style="width:56px; height:56px; object-fit:contain; background:#fff; border:1px solid #cbd5e1; border-radius:6px;" onerror="this.style.display='none'">
      <div>
        <div style="font-weight:700; color:#0f172a; font-size:0.9rem;">${product.libelle || ''}</div>
        <div style="font-size:0.8rem; color:#64748b;">EAN: ${product.ean || 'N/A'} • Marque: ${getProductBrand(product)} • ${getProductVolumeOrWeight(product)}</div>
      </div>
    </div>
    <form id="form-affiche" style="display:flex; flex-direction:column; gap:12px;">
      <div>
        <label style="font-size:0.82rem; font-weight:700; color:#334155; display:block; margin-bottom:4px;">Type d'Affiche</label>
        <select id="aff-type" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px; font-weight:600;">
          <option value="prix_choc">1. PRIX CHOC (Prix net cartouche rouge)</option>
          <option value="offre_2">2. OFFRE PAR 2 (Multi-achat LES 2 POUR)</option>
          <option value="reduction">3. RÉDUCTION IMMÉDIATE (-X % pastille jaune)</option>
        </select>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
        <div>
          <label style="font-size:0.8rem; font-weight:600; color:#475569; display:block; margin-bottom:4px;">Prix Antérieur Barré (€)</label>
          <input type="number" id="aff-ant" value="${defAnt}" step="0.01" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;">
        </div>
        <div>
          <label style="font-size:0.8rem; font-weight:600; color:#475569; display:block; margin-bottom:4px;">Prix Promo TTC (€)</label>
          <input type="number" id="aff-promo" value="${defPrix}" step="0.01" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-weight:bold; color:#dc2626;">
        </div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
        <div>
          <label style="font-size:0.8rem; font-weight:600; color:#475569; display:block; margin-bottom:4px;">Prix au Kg / Litre indicatif</label>
          <input type="text" id="aff-kg" value="Soit 7,98 € le kg" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;">
        </div>
        <div>
          <label style="font-size:0.8rem; font-weight:600; color:#475569; display:block; margin-bottom:4px;">Dates de validité</label>
          <input type="text" id="aff-dates" value="Du Mercredi 15 au Mardi 28 Février" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;">
        </div>
      </div>
      <button type="submit" style="background:#004E9E; color:#fff; border:none; padding:12px; border-radius:8px; font-weight:700; cursor:pointer; font-size:0.95rem; margin-top:6px;">🖨️ Générer & Imprimer l'Affiche A4</button>
    </form>
  `;

  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  const close = () => overlay.remove();
  modal.querySelector('#btn-close-modal').addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });

  modal.querySelector('#form-affiche').addEventListener('submit', e => {
    e.preventDefault();
    const typeAffiche = modal.querySelector('#aff-type').value;
    const prixAnterieur = parseFloat(modal.querySelector('#aff-ant').value) || defAnt;
    const prixPromo = parseFloat(modal.querySelector('#aff-promo').value) || defPrix;
    const prixKg = modal.querySelector('#aff-kg').value;
    const datesValidite = modal.querySelector('#aff-dates').value;
    close();
    lancerImpressionAfficheA4({ product, typeAffiche, prixAnterieur, prixPromo, prixKg, datesValidite });
  });
}


function lancerImpressionAfficheA4(data) {
  const { product, typeAffiche, prixAnterieur, prixPromo, prixKg, datesValidite } = data;
  const marque = getProductBrand(product);
  const libelle = product.libelle || 'Produit Carrefour';
  const photo = product.photo || '';
  const volume = getProductVolumeOrWeight(product);

  let tauxReduc = prixAnterieur > prixPromo && prixAnterieur > 0 ? Math.round(((prixAnterieur - prixPromo) / prixAnterieur) * 100) : 25;
  const prixLot = (prixPromo * 2 * 0.85).toFixed(2);

  const win = window.open('', '_blank');
  if (!win) { alert('Veuillez autoriser les popups.'); return; }

  win.document.write(`
    <!DOCTYPE html>
    <html lang="fr">
    <head>
      <meta charset="UTF-8">
      <title>Affiche A4 - ${libelle} - Carrefour Sainte-Maxime</title>
      <style>
        @page { size: A4 portrait; margin: 0; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: Helvetica, Arial, sans-serif; background: #fff; color: #0f172a; width: 210mm; height: 297mm; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; }
        .hdr { background: linear-gradient(135deg, #004E9E, #3898EC); color: #fff; padding: 24px 32px; display: flex; justify-content: space-between; align-items: center; border-bottom-left-radius: 36px; border-bottom-right-radius: 36px; }
        .hdr-title { font-size: 2.2rem; font-weight: 900; text-transform: uppercase; }
        .hdr-badge { background: #dc2626; color: #fff; padding: 10px 20px; border-radius: 9999px; font-size: 1.1rem; font-weight: 800; }
        .card { margin: 20px 24px; background: #fff; border: 4px solid #004E9E; border-radius: 36px; flex: 1; display: flex; flex-direction: column; padding: 36px; box-shadow: 0 12px 40px rgba(0,78,158,0.15); }
        .top-badge { background: #fbbf24; color: #78350f; font-size: 1.6rem; font-weight: 900; padding: 12px; border-radius: 20px; text-align: center; margin-bottom: 24px; text-transform: uppercase; }
        .main { display: flex; flex: 1; gap: 32px; align-items: center; }
        .visuals { flex: 1; display: flex; justify-content: center; align-items: center; gap: 16px; background: #f8fafc; border-radius: 24px; padding: 24px; border: 2px dashed #cbd5e1; min-height: 320px; }
        .img { max-height: 280px; max-width: 220px; object-fit: contain; }
        .details { flex: 1; display: flex; flex-direction: column; gap: 12px; }
        .brand { font-size: 1.4rem; font-weight: 800; color: #004E9E; text-transform: uppercase; }
        .name { font-size: 2.4rem; font-weight: 900; color: #0f172a; line-height: 1.15; }
        .vol { font-size: 1.3rem; font-weight: 700; color: #64748b; }
        .cartouche { background: #dc2626; color: #fff; border-radius: 28px; padding: 24px 32px; text-align: center; box-shadow: 0 10px 25px rgba(220,38,38,0.4); display: flex; flex-direction: column; align-items: center; justify-content: center; min-width: 240px; }
        .cart-title { font-size: 1.4rem; font-weight: 900; text-transform: uppercase; margin-bottom: 4px; }
        .price-box { display: flex; align-items: baseline; gap: 4px; }
        .amount { font-size: 4.2rem; font-weight: 900; line-height: 1; }
        .curr { font-size: 2.2rem; font-weight: 900; }
        .old { font-size: 1.2rem; text-decoration: line-through; opacity: 0.85; margin-top: 6px; }
        .kg { font-size: 1.1rem; font-weight: 700; color: #334155; text-align: right; margin-top: 10px; }
        .ftr { background: linear-gradient(135deg, #3898EC, #004E9E); color: #fff; padding: 20px 32px; display: flex; justify-content: space-between; align-items: center; border-top-left-radius: 36px; border-top-right-radius: 36px; font-weight: 700; font-size: 1.1rem; }
        .store { font-size: 1.15rem; font-weight: 800; }
      </style>
    </head>
    <body>
      <div class="hdr"><div class="hdr-title">L'OFFRE DU MOMENT</div><div class="hdr-badge">CARREFOUR SAINTE-MAXIME</div></div>
      <div class="card">
        ${typeAffiche === 'reduction' ? `<div class="top-badge">⭐ -${tauxReduc}% DE RÉDUCTION IMMÉDIATE ⭐</div>` : ''}
        ${typeAffiche === 'offre_2' ? `<div class="top-badge" style="background:#059669; color:#fff;">📦 OFFRE SPÉCIALE • LES 2 POUR 📦</div>` : ''}
        ${typeAffiche === 'prix_choc' ? `<div class="top-badge" style="background:#dc2626; color:#fff;">🔥 PRIX CHOC EXCLUSIF MAGASIN 🔥</div>` : ''}
        <div class="main">
          <div class="visuals"><img src="${photo}" class="img" onerror="this.style.display='none'">${typeAffiche === 'offre_2' ? `<img src="${photo}" class="img" onerror="this.style.display='none'"` : ''}</div>
          <div class="details"><div class="brand">${marque}</div><div class="name">${libelle}</div><div class="vol">${volume}</div><div class="kg">${prixKg}</div></div>
          <div class="cartouche">
            <div class="cart-title">${typeAffiche === 'offre_2' ? 'LES 2 POUR' : (typeAffiche === 'reduction' ? 'PRIX PROMO' : 'PRIX CHOC')}</div>
            <div class="price-box"><span class="amount">${typeAffiche === 'offre_2' ? prixLot.replace('.', ',') : prixPromo.toFixed(2).replace('.', ',')}</span><span class="curr">€</span></div>
            ${prixAnterieur > prixPromo ? `<div class="old">Prix réf. 30j : ${prixAnterieur.toFixed(2).replace('.', ',')} €</div>` : ''}
          </div>
        </div>
      </div>
      <div class="ftr"><div>📅 ${datesValidite}</div><div class="store">CARREFOUR SAINTE-MAXIME • 164 Route du Plan de la Tour, 83120 Sainte-Maxime</div></div>
      <script>window.onload = function() { setTimeout(function() { window.print(); }, 350); };</script>
    </body>
    </html>
  `);
  win.document.close();
}

document.addEventListener('DOMContentLoaded', () => {
  const btnTop = document.getElementById('btn-create-affiche-top');
  if (btnTop) btnTop.addEventListener('click', () => ouvrirModalAfficheA4(produits[0]));
});

function initCatalogue() {
  produits = loadProductsFromBase();
  selectedProducts = selectedProducts.filter(i => i < produits.length);
  repartirSelectionVersMural();
  renderSupportsInputs();
  renderProductSelectionTable(produits);
  calculerKPIsEtPropositions();
  mettreAJourGraphique();
  mettreAJourSchemaEtRemplissage();
  if (!catalogueParamsInitialized) {
    setupParamsInputs();
    catalogueParamsInitialized = true;
  }
}

function setupCatalogueTabInit() {
  const catalogueTab = document.querySelector('#tabs a[data-tab="catalogue"]');
  if (catalogueTab) {
    catalogueTab.addEventListener('click', () => { initCatalogue(); });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { initCatalogue(); setupCatalogueTabInit(); });
} else {
  initCatalogue();
  setupCatalogueTabInit();
}
