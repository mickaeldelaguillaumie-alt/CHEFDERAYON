// Catalogue Preparation Module
const DEFAULT_PARAMS = { tendancePourcentage: 15, seuilBasculePalette: 80 };

let catalogueParams = { ...DEFAULT_PARAMS };
let supports = [
  { id: 's1', nom: 'TG Tête de Gondole 1', type: 'TG', nbElements: 3, largeurElementCm: 133, nbEtagere: 4 },
  { id: 's2', nom: 'Îlot Palette Centrale', type: 'Ilot', nbElements: 2, paletteFormat: '80x120', hauteurMaxCm: 150, colisParPalette: 24, nbEtagere: 1 }
];
let selectedProducts = [];
let colisParProduit = {};
let supportParProduit = {};
let modeForceParProduit = {}; // 'CARTON' | 'PALETTE' | null
let produits = [];
let catalogueState = {
  kpis: { caPrevisionnel: 0, margeBrutPrevisionnelle: 0, margeBrutPourcentage: 0, volumeColis: 0, volumeUnites: 0, palettesEstimees: 0 }
};
let catalogueParamsInitialized = false;

function loadProductsFromBase() {
  const stored = localStorage.getItem('produits');
  const prods = stored ? JSON.parse(stored) : [];
  // Appliquer l'analyse et détection automatique "Carton vs Palette" dès le chargement
  return prods.map(p => enrichirProduitPalette(p));
}

function enrichirProduitPalette(p) {
  // 2. Estimation automatique de la capacité palette si la colonne n'est pas remplie
  if (p.colisPalette == null || p.colisPalette === '' || isNaN(p.colisPalette) || p.colisPalette <= 0) {
    const fam = (p.famille || '').toLowerCase();
    if (fam.includes('boisson') || fam.includes('liquide')) {
      p.colisPalette = 40;
    } else {
      p.colisPalette = 60;
    }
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
  return p.colisPalette || 60;
}

function determinerModeEtSupport(p) {
  const besoin = calculerBesoinEstime(p);
  const pcb = p.pcb || 1;
  const cartonsNecessaires = Math.ceil(besoin / pcb);
  const colisPal = getColisPaletteCap(p);
  const seuil = catalogueParams.seuilBasculePalette ?? 80;

  // Si l'utilisateur a forcé manuellement le choix
  let mode = modeForceParProduit[p.ean];
  if (!mode) {
    // Comparaison: Cartons_necessaires >= Colis_par_Palette * (Seuil / 100)
    const seuilColis = colisPal * (seuil / 100);
    if (cartonsNecessaires >= seuilColis) {
      mode = 'PALETTE';
    } else {
      mode = 'CARTON';
    }
  }

  return { mode, cartonsNecessaires, colisPal };
}

function calculerColis(p) {
  const { mode, cartonsNecessaires, colisPal } = determinerModeEtSupport(p);
  if (mode === 'PALETTE') {
    const nbPalettes = Math.max(1, Math.round(cartonsNecessaires / colisPal));
    return nbPalettes * colisPal;
  } else {
    return Math.max(1, cartonsNecessaires);
  }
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
        <label>Palettes sol: <input type="number" class="support-nb-elements-input" data-id="${s.id}" value="${s.nbElements}" min="1" style="width:100%;"></label>
      `;
    } else {
      specificFieldsHtml = `
        <label>Éléments: <input type="number" class="support-nb-elements-input" data-id="${s.id}" value="${s.nbElements}" min="1" style="width:100%;"></label>
        <label>Larg/élém(cm): <input type="number" class="support-width-input" data-id="${s.id}" value="${s.largeurElementCm}" min="10" style="width:100%;"></label>
        <label>Étagères: <input type="number" class="support-shelf-input" data-id="${s.id}" value="${s.nbEtagere}" min="1" style="width:100%;"></label>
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
      if (s) { s.type = e.target.value; mettreAJourSchemaEtRemplissage(); }
    });
  });
  document.querySelectorAll('.support-nb-input').forEach(inp => {
    inp.addEventListener('change', e => {
      const s = supports.find(x => x.id === e.target.dataset.id);
      if (s) { s.nbElements = parseInt(e.target.value) || 1; mettreAJourSchemaEtRemplissage(); }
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
      nbEtagere: 4
    });
    renderSupportsInputs();
    renderProductSelectionTable(produits);
    calculerKPIsEtPropositions();
    mettreAJourGraphique();
    mettreAJourSchemaEtRemplissage();
  });
}


function determinerPoleFamille(famille) {
  const nom = String(famille || '').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/(dph|hygiene|entretien|lessive|beaute|soin|parfum|shampooing|papier toilette)/.test(nom)) return 'dph';
  if (/(liquide|boisson|eau|jus|vin|biere|lait|soda|sirop|spiritueux)/.test(nom)) return 'liquides';
  return 'epicerie';
}

function actualiserSelectionRapide(cocher) {
  const select = document.getElementById('cat-select-famille');
  if (!select) return;
  const filter = select.value;
  selectedProducts = produits.reduce((indices, produit, index) => {
    const famille = String(produit.famille || '').trim();
    const matches = filter === 'tous'
      || (filter.startsWith('pole:') && determinerPoleFamille(famille) === filter.slice(5))
      || (filter.startsWith('famille:') && famille === decodeURIComponent(filter.slice(8)));
    if (matches && cocher) indices.push(index);
    return indices;
  }, []);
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
    select.setAttribute('aria-label', 'Filtrer par pôle ou famille');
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
  [
    ['pole:liquides', '🟦 Liquides'],
    ['pole:epicerie', '🟨 Épicerie'],
    ['pole:dph', '🟩 DPH']
  ].forEach(([value, label]) => {
    const option = document.createElement('option');
    option.value = value;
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
  const tbody = document.querySelector('#catalogue-product-table tbody');
  if (!tbody) return;
  assurerBarreSelectionRapide();
  tbody.innerHTML = '';
  products.forEach((p, idx) => {
    const besoin = calculerBesoinEstime(p);
    const { mode, cartonsNecessaires, colisPal } = determinerModeEtSupport(p);

    let colisDefault = mode === 'PALETTE' 
      ? Math.max(1, Math.round(cartonsNecessaires / colisPal)) * colisPal 
      : Math.max(1, cartonsNecessaires);

    const colis = colisParProduit[p.ean] != null ? colisParProduit[p.ean] : colisDefault;
    colisParProduit[p.ean] = colis;
    const unites = calculerUnites(p);
    const ca = unites * (p.prix || 0);
    const marge = ca * ((p.marge || 0) / 100);
    const selected = selectedProducts.includes(idx);

    if (!supportParProduit[p.ean] && supports.length > 0) {
      if (mode === 'PALETTE') {
        const ilot = supports.find(s => s.type === 'Ilot');
        supportParProduit[p.ean] = ilot ? ilot.id : supports[0].id;
      } else {
        const tg = supports.find(s => s.type === 'TG' || s.type === 'Allees') || supports[0];
        supportParProduit[p.ean] = tg ? tg.id : supports[0].id;
      }
    }
    const currentSupportId = supportParProduit[p.ean] || (supports[0] ? supports[0].id : '');

    const badgeHtml = mode === 'PALETTE' 
      ? `<span style="background:#dbeafe; color:#1e40af; padding:2px 6px; border-radius:4px; font-size:0.7rem; font-weight:bold; border:1px solid #bfdbfe;">PALETTE</span>`
      : `<span style="background:#f1f5f9; color:#475569; padding:2px 6px; border-radius:4px; font-size:0.7rem; font-weight:bold; border:1px solid #cbd5e1;">CARTON</span>`;

    const manualSelectHtml = `
      <select class="mode-force-select" data-ean="${p.ean}" style="font-size:0.7rem; padding:1px; border-radius:3px; border:1px solid #cbd5e1; margin-left:4px;">
        <option value="AUTO" ${!modeForceParProduit[p.ean] ? 'selected' : ''}>Auto</option>
        <option value="CARTON" ${modeForceParProduit[p.ean] === 'CARTON' ? 'selected' : ''}>Carton</option>
        <option value="PALETTE" ${modeForceParProduit[p.ean] === 'PALETTE' ? 'selected' : ''}>Palette</option>
      </select>
    `;

    let commandeDisplay = mode === 'PALETTE'
      ? `<div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap;"><input type="number" class="colis-input" data-index="${idx}" value="${colis}" min="0" style="width:55px">${badgeHtml}${manualSelectHtml}</div><span style="font-size:0.75rem; color:#0f3d66; font-weight:600;">(${Math.max(1, Math.round(colis / colisPal))} pal, ${colis} col)</span>`
      : `<div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap;"><input type="number" class="colis-input" data-index="${idx}" value="${colis}" min="0" style="width:55px">${badgeHtml}${manualSelectHtml}</div>`;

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
        <select class="product-support-select" data-ean="${p.ean}" style="width:140px; padding:3px; border-radius:4px; border:1px solid #ccc;">
          ${supports.map(s => `<option value="${s.id}" ${currentSupportId === s.id ? 'selected' : ''}>${s.nom}</option>`).join('')}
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
      if (!isNaN(val)) { colisParProduit[p.ean] = val; renderProductSelectionTable(produits); calculerKPIsEtPropositions(); mettreAJourGraphique(); mettreAJourSchemaEtRemplissage(); }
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
        if (val === 'PALETTE') {
          const ilot = supports.find(s => s.type === 'Ilot');
          if (ilot) supportParProduit[ean] = ilot.id;
        } else if (val === 'CARTON') {
          const tg = supports.find(s => s.type === 'TG' || s.type === 'Allees');
          if (tg) supportParProduit[ean] = tg.id;
        }
      }
      renderProductSelectionTable(produits);
      calculerKPIsEtPropositions();
      mettreAJourGraphique();
      mettreAJourSchemaEtRemplissage();
    });
  });
  document.querySelectorAll('.product-support-select').forEach(sel => {
    sel.addEventListener('change', e => {
      supportParProduit[e.target.dataset.ean] = e.target.value;
      mettreAJourSchemaEtRemplissage();
    });
  });
}


function calculerKPIsEtPropositions() {
  let caPrevisionnel = 0, margeBrutPrevisionnelle = 0, volumeColis = 0, volumeUnites = 0, palettesCompletes = 0, colisVrac = 0;
  selectedProducts.forEach(idx => {
    const p = produits[idx];
    if (!p) return;
    const { mode, colisPal } = determinerModeEtSupport(p);
    const colis = colisParProduit[p.ean] != null ? colisParProduit[p.ean] : calculerColis(p);
    const unites = calculerUnites(p);
    const ca = unites * (p.prix || 0);
    const marge = ca * ((p.marge || 0) / 100);
    caPrevisionnel += ca;
    margeBrutPrevisionnelle += marge;
    volumeColis += colis;
    volumeUnites += unites;

    if (mode === 'PALETTE') {
      palettesCompletes += Math.max(1, Math.round(colis / colisPal));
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
  if (kpiPalettesCompletes) kpiPalettesCompletes.textContent = `${catalogueState.kpis.palettesCompletes} pal`;
  if (kpiColisVrac) kpiColisVrac.textContent = `${catalogueState.kpis.colisVrac} colis`;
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

function calculerFacingsNecessaires(p, largeurElementCm) {
  const unites = calculerUnites(p);
  const largeurTotale = unites * (p.largeur || 7);
  return Math.max(1, Math.ceil(largeurTotale / largeurElementCm));
}

function mettreAJourSchemaEtRemplissage() {
  const container = document.getElementById('planogrammes-container');
  if (!container) return;
  container.innerHTML = '';
  supports.forEach(support => {
    const supportCard = document.createElement('div');
    supportCard.style.cssText = 'background:#fff; border:1px solid #e2e8f0; border-radius:8px; padding:15px; margin-bottom:15px; box-shadow:0 1px 3px rgba(0,0,0,0.05);';
    const largeurTotaleSupport = support.nbElements * support.largeurElementCm;
    const hauteurElement = 35;
    const hauteurTotale = support.nbEtagere * hauteurElement;
    const produitsSupport = selectedProducts.map(idx => produits[idx]).filter(p => {
      if (!p) return false;
      const supId = supportParProduit[p.ean] || (supports[0] ? supports[0].id : '');
      return supId === support.id;
    });
    let largeurOccupieeTotale = 0;
    let blocsHtml = '';
    produitsSupport.forEach(p => {
      const facings = calculerFacingsNecessaires(p, support.largeurElementCm);
      const largeurOccupiee = facings * support.largeurElementCm;
      largeurOccupieeTotale += largeurOccupiee;
      const couleur = getFamilleCouleur(p.famille || 'Autre');
      const isOver = largeurOccupiee > support.largeurElementCm;
      blocsHtml += `
        <div style="background:${couleur}; width:${Math.min(largeurOccupiee, 250)}px; height:${hauteurTotale}px; border-radius:4px; padding:6px; color:#fff; display:flex; flex-direction:column; justify-content:space-between; font-size:0.75rem; box-shadow:0 1px 2px rgba(0,0,0,0.15); ${isOver ? 'border:2px dashed #ff4444;' : ''}" title="${p.libelle} — Facings: ${facings}">
          <span style="font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${p.libelle}</span>
          <span>${facings} facings (${calculerUnites(p)} u)</span>
        </div>
      `;
    });
    const tauxRemplissage = largeurTotaleSupport > 0 ? (largeurOccupieeTotale / largeurTotaleSupport) * 100 : 0;
    let jaugeColor = '#3b82f6';
    if (tauxRemplissage > 100) jaugeColor = '#ef4444';
    else if (tauxRemplissage >= 80) jaugeColor = '#10b981';
    supportCard.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <h4 style="color:#0f3d66; font-size:1.05rem;">📍 ${support.nom} <span style="font-size:0.8rem; font-weight:normal; color:#666;">(${support.type} — ${support.nbElements} élém. × ${support.largeurElementCm}cm = ${largeurTotaleSupport} cm)</span></h4>
        <div style="font-weight:600; font-size:0.9rem; background:${tauxRemplissage > 100 ? '#fee2e2' : '#f1f5f9'}; padding:4px 10px; border-radius:6px; color:${jaugeColor};">
          Remplissage : ${tauxRemplissage.toFixed(1)} %
        </div>
      </div>
      <div style="width:100%; background:#e2e8f0; height:10px; border-radius:5px; margin-bottom:12px; overflow:hidden;">
        <div style="width:${Math.min(tauxRemplissage, 100)}%; background:${jaugeColor}; height:100%; transition:width 0.3s;"></div>
      </div>
      <div style="display:flex; gap:6px; flex-wrap:wrap; min-height:${hauteurTotale}px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:6px; padding:8px; align-items:center; overflow-x:auto;">
        ${blocsHtml.length ? blocsHtml : '<span style="color:#94a3b8; font-style:italic; font-size:0.85rem;">Aucun produit promotionnel affecté à ce support.</span>'}
      </div>
    `;
    container.appendChild(supportCard);
  });
}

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

function initCatalogue() {
  produits = loadProductsFromBase();
  selectedProducts = selectedProducts.filter(i => i < produits.length);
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
