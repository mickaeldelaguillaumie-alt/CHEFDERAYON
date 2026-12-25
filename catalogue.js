// Catalogue Preparation Module
const DEFAULT_PARAMS = { tendancePourcentage: 15, seuilBasculePalette: 80 };
const PALETTES_PAR_ILOT = 4;

let catalogueParams = { ...DEFAULT_PARAMS };
let supports = [
  { id: 's1', nom: 'TG Tête de Gondole 1', type: 'TG', nbElements: 3, largeurElementCm: 133, nbEtagere: 4, profondeurCm: 50 },
  { id: 's2', nom: 'Îlot Palette Centrale', type: 'Ilot', nbElements: 2, palettesParIlot: PALETTES_PAR_ILOT, largeurElementCm: 80, paletteFormat: '80x120', hauteurMaxCm: 150, colisParPalette: 24, nbEtagere: 1 },
  { id: 's3', nom: 'Mural Allée Centrale', type: 'Allees', nbElements: 4, largeurElementCm: 133, nbEtagere: 4, profondeurCm: 50 }
];
let selectedProducts = [];
let colisParProduit = {};
let supportParProduit = {};
const supportAssignmentsManuelles = new Set();
const supportsMuralAutomatiques = new Set();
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
    const nbPalettes = Math.ceil(cartonsNecessaires / colisPal);
    return nbPalettes * colisPal;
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
  supports.forEach((s) => {
    const isIlot = s.type === 'Ilot';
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
    container.appendChild(card);
  });
  attachSupportListeners();
}

function synchroniserSupportsCatalogue(options) {
  const promoInput = document.getElementById('ptg-p');
  const seasonInput = document.getElementById('ptg-s');
  const muralInput = document.getElementById('ptg-mural');
  const islandInput = document.getElementById('ptg-island');
  if (!promoInput || !seasonInput || !muralInput || !islandInput) {
    return { ok: false, error: 'Les compteurs du pilotage TG ne sont pas disponibles.' };
  }

  const parseCount = input => Math.max(0, Math.min(40, parseInt(input.value, 10) || 0));
  const nbTGTotal = parseCount(promoInput) + parseCount(seasonInput);
  const nbElementsMural = parseCount(muralInput);
  const nbIlotsPalette = parseCount(islandInput);
  const existingTGs = supports.filter(support => support.type === 'TG');
  const mural = supports.find(support => support.type === 'Allees') || {
    id: 's3', nom: 'Mural Allée Centrale', type: 'Allees', largeurElementCm: 133, nbEtagere: 4, profondeurCm: 50
  };
  const island = supports.find(support => support.type === 'Ilot') || {
    id: 's2', nom: 'Îlot Palette Centrale', type: 'Ilot', palettesParIlot: PALETTES_PAR_ILOT, largeurElementCm: 80,
    paletteFormat: '80x120', hauteurMaxCm: 150, colisParPalette: 24, nbEtagere: 1
  };
  const nextTGs = Array.from({ length: nbTGTotal }, (_, index) => {
    const previous = existingTGs[index];
    return {
      ...(previous || { largeurElementCm: 133, nbEtagere: 4, profondeurCm: 50 }),
      id: previous ? previous.id : `tg-${index + 1}`,
      nom: `TG #${index + 1}`,
      type: 'TG',
      profondeurCm: Number(previous && previous.profondeurCm) > 0
        ? Number(previous.profondeurCm)
        : 50
    };
  });
  const nextMural = {
    ...mural,
    nbElements: nbElementsMural,
    profondeurCm: Number(mural.profondeurCm) > 0 ? Number(mural.profondeurCm) : 50
  };
  const nextIsland = { ...island, nbElements: nbIlotsPalette, palettesParIlot: PALETTES_PAR_ILOT, largeurElementCm: 80, nbEtagere: 1 };
  const nextTGIds = new Set(nextTGs.map(support => support.id));
  const unavailableSupportIds = new Set(existingTGs
    .map(support => support.id)
    .filter(id => !nextTGIds.has(id)));
  if (!nbElementsMural) unavailableSupportIds.add(nextMural.id);
  if (!nbIlotsPalette) unavailableSupportIds.add(nextIsland.id);
  supports = [...nextTGs, nextIsland, nextMural];

  if (unavailableSupportIds.size) {
    if (!produits.length) produits = loadProductsFromBase();
    Object.keys(supportParProduit).forEach(key => {
      if (!unavailableSupportIds.has(supportParProduit[key])) return;
      const index = produits.findIndex((product, productIndex) => supportKeyForProduct(product, productIndex) === key);
      const product = index >= 0 ? produits[index] : null;
      const mode = product
        ? (modeForceParProduit[product.ean] || determinerModeEtSupport(product).mode)
        : 'CARTON';
      const fallback = mode === 'PALETTE'
        ? (nbIlotsPalette > 0 ? nextIsland : nextTGs[0] || null)
        : (nbElementsMural > 0 ? nextMural : nextTGs[0] || null);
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
  return { ok: true, nbTGTotal, nbElementsMural, nbIlotsPalette };
}

window.synchroniserSupportsCatalogue = synchroniserSupportsCatalogue;

function attachSupportListeners() {
  document.querySelectorAll('.support-name-input').forEach(inp => {
    inp.addEventListener('input', e => {
      const s = supports.find(x => x.id === e.target.dataset.id);
      if (s) { s.nom = e.target.value; mettreAJourSchemaEtRemplissage(); }
    });
  });
  document.querySelectorAll('.support-type-select').forEach(sel => {
    sel.addEventListener('change', e => {
      const s = supports.find(x => x.id === e.target.dataset.id);
      if (s) {
        s.type = e.target.value;
        if (s.type === 'Ilot') s.palettesParIlot = PALETTES_PAR_ILOT;
        if (s.type === 'TG' || s.type === 'Allees') {
          s.profondeurCm = Number(s.profondeurCm) > 0 ? Number(s.profondeurCm) : 50;
        }
        mettreAJourSchemaEtRemplissage();
      }
    });
  });
  document.querySelectorAll('.support-nb-elements-input').forEach(inp => {
    inp.addEventListener('input', e => {
      const s = supports.find(x => x.id === e.target.dataset.id);
      if (!s || e.target.value === '') return;
      const count = parseInt(e.target.value, 10);
      if (!Number.isFinite(count)) return;
      s.nbElements = s.id === 's3' && s.type === 'Allees'
        ? Math.max(1, Math.min(40, count))
        : Math.max(1, count);
      e.target.value = String(s.nbElements);
      if (s.id === 's3' && s.type === 'Allees') {
        const muralInput = document.getElementById('ptg-mural');
        if (muralInput) muralInput.value = String(s.nbElements);
        if (typeof window.mettreAJourElementsMuralPlanTg === 'function') {
          window.mettreAJourElementsMuralPlanTg(s.nbElements);
        }
      }
      mettreAJourSchemaEtRemplissage();
    });
  });
  document.querySelectorAll('.support-width-input').forEach(inp => {
    inp.addEventListener('change', e => {
      const s = supports.find(x => x.id === e.target.dataset.id);
      if (s) { s.largeurElementCm = parseInt(e.target.value) || 100; mettreAJourSchemaEtRemplissage(); }
    });
  });
  document.querySelectorAll('.support-shelf-input').forEach(inp => {
    inp.addEventListener('change', e => {
      const s = supports.find(x => x.id === e.target.dataset.id);
      if (s) { s.nbEtagere = parseInt(e.target.value) || 1; mettreAJourSchemaEtRemplissage(); }
    });
    document.querySelectorAll('.support-depth-input').forEach(inp => {
      inp.addEventListener('change', e => {
        const s = supports.find(x => x.id === e.target.dataset.id);
        if (s) {
          const depth = Number(e.target.value);
          s.profondeurCm = Number.isFinite(depth) && depth > 0 ? depth : 50;
          e.target.value = String(s.profondeurCm);
          mettreAJourSchemaEtRemplissage();
        }
      });
    });
  });
  document.querySelectorAll('.btn-del-support').forEach(btn => {
    btn.addEventListener('click', e => {
      if (supports.length <= 1) { alert("Conservez au moins un support."); return; }
      supports = supports.filter(x => x.id !== e.target.dataset.id);
      renderSupportsInputs();
      renderProductSelectionTable(produits);
      calculerKPIsEtPropositions();
      mettreAJourGraphique();
      mettreAJourSchemaEtRemplissage();
    });
  });
}

const btnAddSupport = document.getElementById('btn-add-support');
if (btnAddSupport) {
  btnAddSupport.addEventListener('click', () => {
    supports.push({
      id: 's_' + Date.now(),
      nom: `Support ${supports.length + 1}`,
      type: 'TG',
      nbElements: 2,
      largeurElementCm: 133,
      nbEtagere: 4,
      profondeurCm: 50
    });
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
  if (has(/\b(sucres?|biscuits?|chocolats?|cafes?|thes?|confitures?|pate a tartiner|petit dejeuner|gouters?|gateaux?|miels?|cereales?)\b/)) {
    return 'epicerie_sucree';
  }
  if (has(/\b(liquide|liquides)\b/)) return 'liquides_softs_eaux';
  return 'epicerie_salee';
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

    const preferredTypes = mode === 'PALETTE' ? ['Ilot', 'TG'] : ['Allees', 'TG'];
    const eligibleSupports = preferredTypes
      .map(type => supports.filter(support => support.type === type && Number(support.nbElements) > 0))
      .flat();
    const assignedSupport = supports.find(support => support.id === supportParProduit[supportKey]);
    if (!assignedSupport || !preferredTypes.includes(assignedSupport.type)
      || Number(assignedSupport.nbElements) <= 0) {
      if (eligibleSupports[0]) supportParProduit[supportKey] = eligibleSupports[0].id;
      else delete supportParProduit[supportKey];
    }
    const currentSupportId = supportParProduit[supportKey] || '';
    const supportOptionsHtml = eligibleSupports.length
      ? eligibleSupports.map(support =>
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
      <td>${p.libelle || ''}</td>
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
    `;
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

function calculerRepartitionParCapacite(indexes, options) {
  const island = supports.find(support => support.type === 'Ilot');
  const mural = supports.find(support => support.type === 'Allees');
  const tgSupports = supports.filter(support => support.type === 'TG' && Number(support.nbElements) > 0);
  const activeIsland = island && Number(island.nbElements) > 0 ? island : null;
  const activeMural = mural && Number(mural.nbElements) > 0 ? mural : null;
  const muralElementWidth = activeMural && Number(activeMural.largeurElementCm) > 0
    ? Number(activeMural.largeurElementCm)
    : 133;
  const muralCapacity = activeMural
    ? Number(activeMural.nbElements) * muralElementWidth * Math.max(1, Number(activeMural.nbEtagere) || 4)
    : 0;
  const islandCapacity = activeIsland
    ? Number(activeIsland.nbElements) * PALETTES_PAR_ILOT
    : 0;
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
      width: productWidth * facings,
      paletteCount,
      weeklyValue
    };
    (mode === 'PALETTE' ? paletteItems : otherItems).push(item);
  });

  paletteItems.sort((left, right) =>
    right.paletteCount - left.paletteCount || right.weeklyValue - left.weeklyValue);
  let palettesUsed = 0;
  const paletteOverflow = [];
  paletteItems.forEach(item => {
    if (activeIsland && palettesUsed + item.paletteCount <= islandCapacity) {
      assignments.set(item.index, activeIsland.id);
      palettesUsed += item.paletteCount;
    } else if (activeIsland && item.paletteCount === 0) {
      assignments.set(item.index, activeIsland.id);
    } else {
      paletteOverflow.push(item);
    }
  });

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
      if (activeMural && item.width <= muralCapacity - used) {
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
  const packingPlans = [
    packMural(otherItems.slice().sort(priorityOrder)),
    packMural(otherItems.slice().sort((left, right) => left.width - right.width || priorityOrder(left, right))),
    packMural(otherItems.slice().sort((left, right) => right.width - left.width || priorityOrder(left, right)))
  ];
  const bestPacking = packingPlans.reduce((best, candidate) => {
    if (!best || candidate.used > best.used) return candidate;
    if (candidate.used === best.used && candidate.preferredCount > best.preferredCount) return candidate;
    if (candidate.used === best.used && candidate.preferredCount === best.preferredCount
      && candidate.weeklyValue > best.weeklyValue) return candidate;
    return best;
  }, null);
  bestPacking.selected.forEach(item => assignments.set(item.index, activeMural.id));

  const tgUniverseBySupport = new Map();
  const assignSurplusToTGs = items => {
    if (!items.length) return;
    const surplusGroups = new Map();
    items.forEach(item => {
      const universe = detecterUniversStrict(produits[item.index]);
      const key = `${universe}\u001f${item.family}`;
      if (!surplusGroups.has(key)) surplusGroups.set(key, { universe, family: item.family, items: [] });
      surplusGroups.get(key).items.push(item);
    });
    const orderedSurplusGroups = Array.from(surplusGroups.values())
      .sort((left, right) =>
        (familyValues.get(right.family) || 0) - (familyValues.get(left.family) || 0));
    orderedSurplusGroups.forEach(group => {
      const target = tgSupports.find(support => tgUniverseBySupport.get(support.id) === group.universe)
        || tgSupports.find(support => !tgUniverseBySupport.has(support.id));
      const supportId = target ? target.id : activeMural ? activeMural.id : null;
      if (target) tgUniverseBySupport.set(target.id, group.universe);
      if (supportId) {
        group.items.forEach(item => assignments.set(item.index, supportId));
      }
    });
  };
  assignSurplusToTGs(bestPacking.overflow);
  assignSurplusToTGs(paletteOverflow);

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
    printStyle.textContent = '@media print { body * { visibility:hidden !important; } #planogrammes-container, #planogrammes-container * { visibility:visible !important; } #planogrammes-container { position:absolute !important; left:0 !important; top:0 !important; width:100% !important; overflow:visible !important; } #planogrammes-container * { overflow:visible !important; } }';
    document.head.appendChild(printStyle);
  }
}

function afficherPlanImplantationComplet(container) {
  container.replaceChildren();
  supports.forEach(support => {
    const isIsland = support.type === 'Ilot';
    const isMural = support.type === 'Allees';
    const elementCount = Math.max(0, Number(support.nbElements) || 0);
    const elementWidth = isIsland ? 80 : Math.max(1, Number(support.largeurElementCm) || 133);
    const shelfCount = isIsland ? 1 : Math.max(1, Number(support.nbEtagere) || 4);
    const palettesParIlot = isIsland ? PALETTES_PAR_ILOT : 0;
    const capacity = isIsland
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
        && String(supportParProduit[supportKeyForProduct(product, index)] || '') === String(support.id))
      .map(({ product }) => product);

    productsOnSupport.forEach(product => {
      const productWidth = largeurProduitSecurisee(product);
      const details = detailsCommandeSupport(product, support);
      const family = String(product.famille || 'Sans famille').trim() || 'Sans famille';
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
    const familyElements = [];
    let oversizedFamilies = [];
    let oversizedProducts = [];
    if (!isIsland) {
      const families = familyEntries
        .flatMap(([family, familyItems]) => {
          const byUniverse = new Map();
          familyItems.filter(item => item.cartons > 0).forEach(item => {
            const universe = detecterUniversStrict(item.product);
            if (!byUniverse.has(universe)) byUniverse.set(universe, []);
            byUniverse.get(universe).push(item);
          });
          return Array.from(byUniverse, ([universe, items]) => ({ family, universe, items }));
        })
        .filter(group => group.items.length > 0);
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
        Math.min(elementCount, Math.round(totalLineaireCm / (532 * 0.8)))
      );

      const createFamilyElement = () => {
        const familyElement = {
          families: new Set(),
          universe: null,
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
      const targetElementOccupation = 532 * 0.8;
      let elementIndex = 0;
      let descentIndex = 0;
      let shelfIndex = 0;
      const oversizedFamilyNames = new Set();
      const oversizedProductNames = new Set();

      const ensureElement = index => {
        while (familyElements.length <= index) createFamilyElement();
        return familyElements[index];
      };
      const ensureDescent = (familyElement, index) => {
        while (familyElement.descents.length <= index) {
          const nextIndex = familyElement.descents.length;
          const descent = {
            index: nextIndex,
            universe: familyElement.universe,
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
      const getElementOccupation = familyElement =>
        familyElement.shelves.reduce((sum, shelf) =>
          sum + shelf.items.reduce((shelfSum, item) => shelfSum + item.realOccupiedWidth, 0), 0);
      const elementHasPlacements = familyElement =>
        familyElement.shelves.some(shelf => shelf.items.length > 0);

      orderedFamilies.forEach(group => {
        let currentElement = ensureElement(elementIndex);
        const elementHasOtherUniverse = elementHasPlacements(currentElement)
          && currentElement.universe !== group.universe;
        const reachedTargetOccupation = elementHasPlacements(currentElement)
          && getElementOccupation(currentElement) >= targetElementOccupation
          && elementIndex + 1 < elementsOptimaux;
        if (elementHasOtherUniverse || reachedTargetOccupation) {
          elementIndex++;
          descentIndex = 0;
          shelfIndex = 0;
          currentElement = ensureElement(elementIndex);
        }
        currentElement.universe = group.universe;
        const familyStartElementIndex = elementIndex;
        let lastPlacementPosition = null;

        group.items.forEach(item => {
          const totalFacings = Math.max(1, Math.floor(Number(item.facings) || 1));
          const maxDepth = Math.max(1, item.unitesEnProfondeur);
          const occupiedDepth = Math.max(
            Math.max(1, item.minProf),
            Math.min(maxDepth, Math.ceil(item.units / totalFacings))
          );
          const depthRate = occupiedDepth / maxDepth;
          const productName = String(item.product.libelle || item.product.ean || 'Produit');
          let selectedPlacement = null;

          while (!selectedPlacement) {
            const familyElement = ensureElement(elementIndex);
            familyElement.universe = group.universe;
            const firstDescentIndex = descentIndex;
            const availableElementWidth = Math.max(0, elementWidth - getElementWidthUsed(familyElement));
            const candidateDescentIndexes = [];
            for (let index = firstDescentIndex; index < familyElement.descents.length; index++) {
              candidateDescentIndexes.push(index);
            }
            candidateDescentIndexes.push(familyElement.descents.length);

            for (const candidateIndex of candidateDescentIndexes) {
              const descent = ensureDescent(familyElement, candidateIndex);
              const startShelfIndex = candidateIndex === firstDescentIndex ? shelfIndex : 0;
              const availableShelves = shelfCount - startShelfIndex;
              if (availableShelves <= 0) continue;

              const facingsPerShelf = Math.max(1, Math.ceil(totalFacings / availableShelves));
              const requiredWidth = facingsPerShelf * item.productWidth;
              const widthIncrease = Math.max(0, requiredWidth - descent.widthCm);
              if (widthIncrease > availableElementWidth) {
                if (requiredWidth > elementWidth
                  && getElementWidthUsed(familyElement) === 0
                  && candidateIndex === familyElement.descents.length - 1) {
                  descent.widthCm = elementWidth;
                  selectedPlacement = { familyElement, descent, candidateIndex, startShelfIndex };
                  oversizedProductNames.add(productName);
                  break;
                }
                continue;
              }

              descent.widthCm = Math.max(descent.widthCm, requiredWidth);
              selectedPlacement = { familyElement, descent, candidateIndex, startShelfIndex };
              break;
            }

            if (!selectedPlacement) {
              elementIndex++;
              descentIndex = 0;
              shelfIndex = 0;
            }
          }

          const { familyElement, descent, candidateIndex, startShelfIndex } = selectedPlacement;
          const productPlacements = [];
          let remainingFacings = totalFacings;
          const maxFacingsOnShelf = Math.max(1, Math.floor(descent.widthCm / item.productWidth));
          let placementShelfIndex = startShelfIndex;
          while (remainingFacings > 0 && placementShelfIndex < shelfCount) {
            const shelf = descent.shelves[placementShelfIndex];
            const segmentFacings = Math.min(remainingFacings, maxFacingsOnShelf);
            const segmentWidth = segmentFacings * item.productWidth;
            const placement = {
              ...item,
              family: group.family,
              descentIndex: candidateIndex,
              facings: segmentFacings,
              facingsTotal: totalFacings,
              cartons: 0,
              units: 0,
              ca: 0,
              isContinuation: productPlacements.length > 0,
              profondeurOccupee: occupiedDepth,
              tauxProfondeur: depthRate * 100,
              realOccupiedWidth: segmentWidth * depthRate,
              width: segmentWidth
            };
            familyElement.families.add(group.family);
            shelf.items.push(placement);
            shelf.occupiedWidth += segmentWidth;
            productPlacements.push(placement);
            remainingFacings -= segmentFacings;
            descent.widthCm = Math.max(descent.widthCm, segmentWidth);
            lastPlacementPosition = {
              elementIndex,
              descentIndex: candidateIndex,
              shelfIndex: placementShelfIndex
            };
            placementShelfIndex++;
          }

          if (remainingFacings > 0) {
            oversizedProductNames.add(productName);
            const shelf = descent.shelves[shelfCount - 1];
            const segmentWidth = remainingFacings * item.productWidth;
            const placement = {
              ...item,
              family: group.family,
              descentIndex: candidateIndex,
              facings: remainingFacings,
              facingsTotal: totalFacings,
              cartons: 0,
              units: 0,
              ca: 0,
              isContinuation: true,
              profondeurOccupee: occupiedDepth,
              tauxProfondeur: depthRate * 100,
              realOccupiedWidth: segmentWidth * depthRate,
              width: segmentWidth
            };
            shelf.items.push(placement);
            shelf.occupiedWidth += segmentWidth;
            productPlacements.push(placement);
            descent.widthCm = Math.max(descent.widthCm, Math.min(elementWidth, segmentWidth));
            lastPlacementPosition = {
              elementIndex,
              descentIndex: candidateIndex,
              shelfIndex: shelfCount - 1
            };
          }

          let remainingCartons = item.cartons;
          productPlacements.forEach((placement, placementIndex) => {
            const isLastPlacement = placementIndex === productPlacements.length - 1;
            const cartons = isLastPlacement
              ? remainingCartons
              : Math.floor(item.cartons * placement.facings / totalFacings);
            placement.cartons = cartons;
            placement.units = cartons * item.unitsPerCarton;
            placement.ca = placement.units * item.price;
            remainingCartons -= cartons;
          });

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
      });
      oversizedFamilies = Array.from(oversizedFamilyNames);
      oversizedProducts = Array.from(oversizedProductNames);

      occupiedWidth = familyElements.reduce((sum, familyElement) =>
        sum + familyElement.shelves.reduce((elementSum, shelf) =>
          elementSum + shelf.items.reduce((shelfSum, item) => shelfSum + item.realOccupiedWidth, 0), 0), 0);
    }

    const fillRate = capacity > 0 ? (occupiedWidth / capacity) * 100 : 0;
    const safeFillRate = Number.isFinite(fillRate) ? fillRate : 0;
    const card = document.createElement('section');
    card.style.cssText = 'margin:0 0 18px; padding:14px; border:1px solid #cbd5e1; border-radius:10px; background:#fff; box-shadow:0 1px 3px #0001; break-inside:avoid;';
    const heading = document.createElement('h3');
    heading.textContent = isIsland
      ? `📍 ${support.nom} — ${elementCount} îlot(s), ${capacity} emplacements palettes`
      : `📍 ${support.nom} — ${elementCount} élément(s), ${shelfCount} étagère(s) par élément`;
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
    fill.textContent = isIsland
      ? `${occupiedWidth} palettes / ${capacity} emplacements palettes (${safeFillRate.toFixed(1)} %) · ${Math.max(0, capacity - occupiedWidth)} emplacement(s) disponible(s)`
      : `100 % des volumes installés (${totalCartons.toLocaleString('fr-FR')} colis / ${totalUnits.toLocaleString('fr-FR')} unités) · linéaire réel : ${totalLineaireCm.toFixed(1)} cm · éléments optimaux calculés : ${elementsOptimaux} (sur ${elementCount} disponibles, ${occupiedElementCount} utilisés) · occupation moyenne : ${averageElementFillRate.toFixed(1)} %`;
    fill.style.cssText = `margin:0 0 6px; padding:8px 10px; color:${safeFillRate > 100 ? '#b91c1c' : safeFillRate >= 80 ? '#166534' : '#92400e'}; background:${safeFillRate > 100 ? '#fee2e2' : safeFillRate >= 80 ? '#dcfce7' : '#fef3c7'}; border:1px solid ${safeFillRate > 100 ? '#ef4444' : safeFillRate >= 80 ? '#22c55e' : '#f59e0b'}; border-radius:6px; font-weight:700;`;
    card.append(heading);
    card.appendChild(fill);
    if (!isIsland) {
      const actualVolume = document.createElement('p');
      actualVolume.textContent = `Occupation réelle : ${occupiedWidth.toFixed(1)} cm équivalent / ${capacity.toFixed(1)} cm · Commande réelle : ${totalCartons.toLocaleString('fr-FR')} colis / ${totalUnits.toLocaleString('fr-FR')} unités`;
      actualVolume.style.cssText = 'margin:0 0 12px; color:#475569; font-size:.85rem;';
      card.appendChild(actualVolume);
    }
    if (!isIsland && occupiedElementCount > elementsOptimaux) {
      const capacityNotice = document.createElement('p');
      const virtualElementNotice = occupiedElementCount > elementCount
        ? ` ${occupiedElementCount - elementCount} élément(s) supplémentaire(s) affiché(s) au-delà de la capacité configurée.`
        : '';
      capacityNotice.textContent = `⚠️ ${occupiedElementCount} éléments ont été nécessaires au placement complet, contre ${elementsOptimaux} optimaux calculés et ${elementCount} disponibles. Aucun volume n’a été tronqué.${virtualElementNotice}`;
      capacityNotice.style.cssText = 'margin:0 0 10px; padding:8px 10px; color:#991b1b; background:#fee2e2; border:1px solid #ef4444; border-radius:6px; font-weight:700;';
      card.appendChild(capacityNotice);
    }
    if (!isIsland && oversizedFamilies.length > 0) {
      const familyCapacityNotice = document.createElement('p');
      familyCapacityNotice.textContent = `⚠️ Famille(s) nécessitant plusieurs éléments : ${oversizedFamilies.join(', ')}. Leur volume continue sur les éléments suivants.`;
      familyCapacityNotice.style.cssText = 'margin:0 0 10px; padding:8px 10px; color:#92400e; background:#fef3c7; border:1px solid #f59e0b; border-radius:6px; font-weight:700;';
      card.appendChild(familyCapacityNotice);
    }
    if (!isIsland && oversizedProducts.length > 0) {
      const productCapacityNotice = document.createElement('p');
      productCapacityNotice.textContent = `⚠️ Produit(s) trop large(s) pour une descente de 4 étagères : ${oversizedProducts.join(', ')}. Chaque référence reste entière dans une seule descente, avec dépassement visuel signalé.`;
      productCapacityNotice.style.cssText = 'margin:0 0 10px; padding:8px 10px; color:#92400e; background:#fef3c7; border:1px solid #f59e0b; border-radius:6px; font-weight:700;';
      card.appendChild(productCapacityNotice);
    }

    const board = document.createElement('div');
    board.style.cssText = 'display:flex; flex-wrap:wrap; align-items:stretch; gap:10px; overflow-x:hidden; padding:2px 0 8px;';
    if (isIsland) {
      board.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:12px; overflow:visible; padding:2px 0 8px;';
      const paletteAssignments = Array(capacity).fill(null);
      let nextPaletteSlot = 0;
      familyEntries.forEach(([family, items]) => {
        items.forEach(item => {
          let showTotals = true;
          for (let paletteIndex = 0; paletteIndex < item.paletteCount && nextPaletteSlot < capacity; paletteIndex++) {
            paletteAssignments[nextPaletteSlot++] = { family, item, showTotals };
            showTotals = false;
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
            const { item } = assignment;
            const name = document.createElement('strong');
            name.textContent = item.product.libelle || item.product.ean || 'Produit';
            name.style.cssText = 'display:block; margin-bottom:4px;';
            cell.appendChild(name);
            if (assignment.showTotals) {
              const volume = document.createElement('span');
              volume.textContent = `${item.paletteCount} palettes · ${item.cartons.toLocaleString('fr-FR')} colis / ${item.units.toLocaleString('fr-FR')} unités`;
              volume.style.cssText = 'display:block; margin-bottom:4px; font-size:.78rem;';
              const economics = document.createElement('span');
              economics.textContent = `Prix ${item.price.toLocaleString('fr-FR', { minimumFractionDigits:2, maximumFractionDigits:2 })} € · CA ${item.ca.toLocaleString('fr-FR', { minimumFractionDigits:2, maximumFractionDigits:2 })} €`;
              economics.style.cssText = 'display:block; font-size:.75rem; font-weight:700;';
              cell.append(volume, economics);
            } else {
              const continuation = document.createElement('span');
              continuation.textContent = 'Même référence — palette suivante';
              continuation.style.cssText = 'display:block; font-size:.78rem;';
              cell.appendChild(continuation);
            }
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

    board.style.cssText = 'display:flex; flex-direction:column; gap:16px; overflow:visible; padding:2px 0 8px;';
    const ensembles = new Map();
    familyElements.forEach((familyElement, elementIndex) => {
      const occupiedShelves = familyElement.shelves.filter(shelf => shelf.items.length > 0);
      if (!occupiedShelves.length) return;
      const elementItems = occupiedShelves.flatMap(shelf => shelf.items);
      const universe = familyElement.universe;
      if (!ensembles.has(universe)) {
        ensembles.set(universe, {
          universe,
          elements: [],
          cartons: 0,
          units: 0,
          ca: 0,
          margin: 0,
          occupiedWidth: 0
        });
      }
      const ensemble = ensembles.get(universe);
      const elementOccupiedWidth = elementItems.reduce((sum, item) => sum + item.realOccupiedWidth, 0);
      ensemble.elements.push({
        familyElement,
        elementIndex,
        occupiedShelves,
        elementItems,
        elementOccupiedWidth
      });
      elementItems.forEach(item => {
        ensemble.cartons += item.cartons;
        ensemble.units += item.units;
        ensemble.ca += item.ca;
        ensemble.margin += item.ca * (Number(item.product.marge) || 0) / 100;
      });
      ensemble.occupiedWidth += elementOccupiedWidth;
    });

    ensembles.forEach(ensemble => {
      const ensembleElementCount = ensemble.elements.length;
      const ensembleCapacity = ensembleElementCount * elementWidth * shelfCount;
      const ensembleFillRate = ensembleCapacity > 0 ? ensemble.occupiedWidth / ensembleCapacity * 100 : 0;
      const linearMeters = ensembleElementCount * elementWidth / 100;
      const averageCa = ensembleElementCount > 0 ? ensemble.ca / ensembleElementCount : 0;
      const universeLabel = UNIVERS_STRICTS.find(universe => universe.key === ensemble.universe);
      const summary = document.createElement('div');
      summary.textContent = `Ensemble ${universeLabel ? universeLabel.label : ensemble.universe} : ${ensembleElementCount} élément(s) (${linearMeters.toLocaleString('fr-FR', { minimumFractionDigits:2, maximumFractionDigits:2 })} m de linéaire) • Occupation globale : ${ensembleFillRate.toFixed(1)} % • ${ensemble.cartons.toLocaleString('fr-FR')} colis / ${ensemble.units.toLocaleString('fr-FR')} unités • CA Ensemble ${ensemble.ca.toLocaleString('fr-FR', { minimumFractionDigits:2, maximumFractionDigits:2 })} € • Marge ${ensemble.margin.toLocaleString('fr-FR', { minimumFractionDigits:2, maximumFractionDigits:2 })} € • Ratio moyen CA / Élément ${averageCa.toLocaleString('fr-FR', { minimumFractionDigits:2, maximumFractionDigits:2 })} €`;
      summary.style.cssText = 'margin:0 0 8px; padding:10px 12px; border:1px solid #cbd5e1; border-radius:7px; color:#1e293b; background:#f1f5f9; font-size:.88rem; font-weight:700; line-height:1.5;';
      board.appendChild(summary);

      const elementTrack = document.createElement('div');
      elementTrack.style.cssText = 'display:flex; flex-wrap:nowrap; align-items:stretch; gap:0; overflow-x:auto; padding:2px 0 8px; border-bottom:1px solid #e2e8f0;';
      ensemble.elements.forEach(elementData => {
        const { familyElement, elementIndex, occupiedShelves, elementItems, elementOccupiedWidth } = elementData;
        const elementCapacity = elementWidth * shelfCount;
        const elementLinearWidth = elementItems.reduce((sum, item) => sum + item.width, 0);
        const elementFacings = elementItems.reduce((sum, item) => sum + item.facings, 0);
        const elementFillRate = elementCapacity > 0 ? elementOccupiedWidth / elementCapacity * 100 : 0;
        const elementCard = document.createElement('div');
        elementCard.style.cssText = 'flex:0 0 min(340px, 88vw); min-width:300px; margin-right:7px; border:2px solid #0f3d66; border-right:2px dashed #94a3b8; border-radius:7px; background:#f8fafc; overflow:hidden;';
        const elementHeading = document.createElement('h4');
        const overflowLabel = elementIndex >= elementCount ? ' — au-delà de la capacité configurée' : '';
        const familyNames = Array.from(familyElement.families);
        const familyHeading = `Familles : ${familyNames.join(' + ') || 'Sans famille'}`;
        elementHeading.textContent = `Élément ${elementIndex + 1} — ${familyHeading} — Occupation Réelle : ${elementFillRate.toFixed(1)} %${overflowLabel}`;
        elementHeading.style.cssText = 'margin:0; padding:7px; color:#fff; background:#0f3d66; text-align:center;';
        elementCard.appendChild(elementHeading);
        const elementMetrics = document.createElement('div');
        const occupiedLabel = elementOccupiedWidth.toLocaleString('fr-FR', { maximumFractionDigits:1 });
        const capacityLabel = elementCapacity.toLocaleString('fr-FR', { maximumFractionDigits:1 });
        const linearWidthLabel = elementLinearWidth.toLocaleString('fr-FR', { maximumFractionDigits:1 });
        elementMetrics.textContent = `${elementFacings} facings · Linéaire pondéré profondeur : ${occupiedLabel} cm / ${capacityLabel} cm · Largeur façade cumulée : ${linearWidthLabel} cm`;
        elementMetrics.style.cssText = 'padding:6px; color:#334155; background:#e2e8f0; font-size:.72rem; font-weight:700; text-align:center;';
        elementCard.appendChild(elementMetrics);

        const descentBoard = document.createElement('div');
        descentBoard.style.cssText = 'display:flex; align-items:stretch; gap:8px; padding:7px;';
        familyElement.descents.forEach(descent => {
          if (!descent.shelves.some(shelfState => shelfState.items.length > 0)) return;
          const descentCard = document.createElement('div');
          const descentWidthCm = Math.min(elementWidth, descent.shelves.reduce((maxWidth, shelfState) =>
            Math.max(maxWidth, ...shelfState.items.map(item => item.facings * item.productWidth)), 0));
          descentCard.style.cssText = `flex:${descentWidthCm} 1 0; min-width:0; border:1px solid #94a3b8; border-radius:6px; background:#fff; overflow:hidden;`;
          const descentLabel = document.createElement('h5');
          const descentName = `Descente ${descent.index + 1}`;
          descentLabel.textContent = `${descentName} — ${descentWidthCm.toFixed(1)} cm`;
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
              tile.style.cssText = `flex:0 0 100%; width:100%; min-width:0; min-height:48px; padding:6px 8px; border:1px solid #e2e8f0; border-left:4px solid ${familyColors.border}; border-radius:5px; color:#334155; background:${familyColors.background}; box-sizing:border-box; font-size:.76rem; overflow-wrap:anywhere;`;
              tile.title = `${descentName} • ${productName} • ${item.facings} facings × ${depthUnits}/${maxProf} prof. = ${item.units} unités (${item.cartons} colis)`;
              const name = document.createElement('strong');
              name.textContent = `${productName} (${familyName})`;
              name.style.cssText = 'display:block; white-space:normal; overflow-wrap:anywhere;';
              const info = document.createElement('span');
              info.textContent = `${item.facings} facings • ${depthUnits}/${maxProf} prof. • ${item.cartons.toLocaleString('fr-FR')} colis (${item.width.toFixed(1)} cm)`;
              info.style.cssText = 'display:block; margin-top:3px; white-space:normal; overflow-wrap:anywhere;';
              tile.append(name, info);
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
    });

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
}

function mettreAJourSchemaEtRemplissage() {
  const container = document.getElementById('planogrammes-container');
  if (!container) return;
  assurerCommandesPlanComplet(container);
  afficherPlanImplantationComplet(container);
}

window.genererPlanImplantationComplet = function (options) {
  produits = loadProductsFromBase();
  const island = supports.find(support => support.type === 'Ilot');
  const mural = supports.find(support => support.type === 'Allees');
  const tgSupports = supports.filter(support => support.type === 'TG' && Number(support.nbElements) > 0);
  const activeIsland = island && Number(island.nbElements) > 0 ? island : null;
  const activeMural = mural && Number(mural.nbElements) > 0 ? mural : null;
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
    if (!supportId) return;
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
  const tgSupport = supports.find(support => support.type === 'TG' && Number(support.nbElements) > 0);
  const activeMural = supports.find(support => support.type === 'Allees' && Number(support.nbElements) > 0);
  const activeIsland = supports.find(support => support.type === 'Ilot' && Number(support.nbElements) > 0);
  const supportTargets = {
    promo: tgSupport || activeMural || activeIsland,
    season: tgSupport || activeMural || activeIsland,
    mural: activeMural || tgSupport || activeIsland,
    island: activeIsland || tgSupport || activeMural
  };
  const requiredCategories = new Set(planItems.map(item => item && item.category).filter(Boolean));
  const missingCategory = Array.from(requiredCategories).find(category => !supportTargets[category]);
  if (missingCategory) {
    const message = `Aucun support visuel configuré pour la catégorie « ${missingCategory} ».`;
    console.error(message);
    alert(message);
    return { ok: false, error: message };
  }

  const chosenIndexes = [];
  const chosenIndexSet = new Set();
  const assignedBySupport = {};
  supportAssignmentsManuelles.clear();
  supportsMuralAutomatiques.clear();
  planItems.forEach(item => {
    if (!item || !supportTargets[item.category]) return;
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
  });

  selectedProducts = chosenIndexes;
  const promoFamilies = Array.from(new Set(
    planItems
      .filter(item => item && (item.category === 'promo' || item.category === 'season'))
      .map(item => String(item.famille || '').trim())
      .filter(Boolean)
  ));
  const placementByProduct = calculerRepartitionParCapacite(selectedProducts, { promoFamilies });
  selectedProducts.forEach(index => {
    const product = produits[index];
    if (!product) return;
    const supportKey = supportKeyForProduct(product, index);
    const supportId = placementByProduct.get(index);
    if (supportId) {
      supportParProduit[supportKey] = supportId;
      supportAssignmentsManuelles.add(supportKey);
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
