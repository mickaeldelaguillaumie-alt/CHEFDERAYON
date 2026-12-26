(function () {
  const CONFIG_KEY = 'plan_tg_configuration';
  const FAMILY_KEY = 'plan_tg_familles';
  const MURAL_AUTO_UNIVERSE = 'all';
  const MONTHS = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ];
  const POLES = [
    { key: 'epicerie_sucree', label: '🟨 Épicerie Sucrée', color: '#fef3c7', seasonality: 'epicerie' },
    { key: 'epicerie_salee', label: '🟧 Épicerie Salée', color: '#ffedd5', seasonality: 'epicerie' },
    { key: 'liquides_softs_eaux', label: '🟦 Liquides Softs & Eaux', color: '#dbeafe', seasonality: 'liquides' },
    { key: 'liquides_alcools', label: '🍷 Liquides Alcools', color: '#fce7f3', seasonality: 'liquides' },
    { key: 'dph', label: '🟩 DPH', color: '#dcfce7', seasonality: 'dph' }
  ];
  const ISLAND_RAYONS = [
    { key: 'all', label: '🤖 Auto', poles: POLES.map(pole => pole.key) },
    { key: 'liquides', label: '🟦 Liquides', poles: ['liquides_softs_eaux', 'liquides_alcools'] },
    { key: 'epicerie', label: '🟨 Épicerie', poles: ['epicerie_sucree', 'epicerie_salee'] },
    { key: 'dph', label: '🟩 DPH', poles: ['dph'] }
  ];
  const EPICERIE_SUBFAMILIES = [
    { key: 'aperitif_chips', label: 'Apéritif & Chips', pattern: /\b(aperitifs?|chips?|tuc|cacahuetes?|olives?|biscuits?\s+sales?)\b/ },
    { key: 'petit_dejeuner_cafe', label: 'Petit-Déjeuner & Café', pattern: /\b(cafes?|thes?|pates?\s+a\s+tartiner|nutella|confitures?|cereales?|miels?|biscottes?)\b/ },
    { key: 'biscuits_chocolats', label: 'Biscuits & Chocolats', pattern: /\b(biscuits?|prince|chocolats?|lindt|tablettes?|gouters?|gateaux?|confiseries?)\b/ },
    { key: 'pates_riz_sauces', label: 'Pâtes, Riz & Sauces', pattern: /\b(pates?|riz|sauces?|tomates?|pestos?|huiles?|condiments?|moutardes?|mayonnaises?)\b/ },
    { key: 'conserves_provence', label: 'Conserves & Spécialités Provence', pattern: /\b(conserves?|mais|thons?|sardines?|plats?|soupes?|tapenades?|provence)\b/ },
    { key: 'autres_epicerie', label: 'Autres Épicerie', pattern: null }
  ];
  const SEASONALITY = {
    liquides: [0.92, 0.9, 0.98, 1, 1.05, 1.2, 1.35, 1.3, 1.08, 0.98, 1.02, 1.14],
    epicerie: [1.04, 0.96, 1, 1.02, 1.03, 1.01, 1.02, 1, 1.02, 1.08, 1.16, 1.32],
    dph: [1.08, 1.1, 1.05, 1, 0.98, 1, 1.02, 1, 1.04, 1.1, 1.17, 1.28]
  };
  const SUPPORT_TYPES = [
    { key: 'epicerie', label: 'TG Épicerie', controlLabel: '🟨 TG Épicerie', initial: 2, factor: 1.15, familyPoles: ['epicerie_sucree', 'epicerie_salee'] },
    { key: 'liquides', label: 'TG Liquides', controlLabel: '🟦 TG Liquides', initial: 2, factor: 1.15, familyPoles: ['liquides_softs_eaux', 'liquides_alcools'] },
    { key: 'dph', label: 'TG DPH', controlLabel: '🟩 TG DPH', initial: 1, factor: 1.15, familyPoles: ['dph'] },
    { key: 'season_epicerie', label: 'TG Saisonnière Épicerie', controlLabel: '🟨 TG Saisonnière Épicerie', initial: 1, factor: 1, seasonal: true, familyPoles: ['epicerie_sucree', 'epicerie_salee'] },
    { key: 'season_liquides', label: 'TG Saisonnière Liquides', controlLabel: '🟦 TG Saisonnière Liquides', initial: 1, factor: 1, seasonal: true, familyPoles: ['liquides_softs_eaux', 'liquides_alcools'] },
    { key: 'season_dph', label: 'TG Saisonnière DPH', controlLabel: '🟩 TG Saisonnière DPH', initial: 0, factor: 1, seasonal: true, familyPoles: ['dph'] },
    { key: 'mural', label: 'Élément Mural Allée Centrale', controlLabel: 'Éléments Mural Allée Centrale', initial: 4, factor: 1 },
    { key: 'island', label: 'Îlot Palette au sol', controlLabel: 'Îlots Palette au sol', initial: 2, factor: 1 }
  ];
  let state;
  let familyChoices;
  let selectedFamilies = {};
  let products = [];
  let seasonalEligibilityCache = new Map();
  let seasonalEligibilityCacheProducts = null;
  let seasonalEligibilityCacheSignature = '';

  function readJSON(key, fallback) {
    try {
      const data = JSON.parse(localStorage.getItem(key) || 'null');
      return data == null ? fallback : data;
    } catch (error) {
      console.error(`Données illisibles (${key}).`, error);
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`Impossible d'enregistrer (${key}).`, error);
      alert("Impossible d'enregistrer le plan TG. Vérifiez l'espace disponible dans le navigateur.");
      return false;
    }
  }

  function synchroniserCatalogue() {
    if (typeof window.synchroniserSupportsCatalogue !== 'function') return;
    const result = window.synchroniserSupportsCatalogue({ skipPlanRegeneration: true });
    if (!result.ok) console.error(result.error);
  }

  function normaliserUniversMural(universes) {
    const selected = Array.isArray(universes)
      ? universes.filter(value => value === MURAL_AUTO_UNIVERSE || POLES.some(pole => pole.key === value))
      : [];
    if (!selected.length || selected.includes(MURAL_AUTO_UNIVERSE)) return [MURAL_AUTO_UNIVERSE];
    return POLES.map(pole => pole.key).filter(key => selected.includes(key));
  }

  function actualiserCasesUniversMural() {
    document.querySelectorAll('[data-plan-tg-mural-universe]').forEach(input => {
      input.checked = state.muralUniverses.includes(input.value);
    });
  }

  function definirUniversMural(universes, notifierCatalogue) {
    state.muralUniverses = normaliserUniversMural(universes);
    saveJSON(CONFIG_KEY, state);
    actualiserCasesUniversMural();
    renderPlacements();
    if (notifierCatalogue && typeof window.mettreAJourRayonsMuralCatalogue === 'function') {
      window.mettreAJourRayonsMuralCatalogue(state.muralUniverses, { source: 'plan_tg' });
    }
  }

  function detecterUniversStrict(p) {
    const family = typeof p === 'string' ? p : String(p && p.famille || '');
    const label = typeof p === 'object' && p
      ? String(p.libelle || p.nom || '')
      : '';
    const text = `${family} ${label}`.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const has = pattern => pattern.test(text);

    if (has(/\b(dph|droguerie|parfumerie|beaute|soin|parfum|shampooing|papier|essuie|lessives?|entretien|solaires?|hygiene|gel|dentifrices?|deodorants?|nettoyants?)\b/)) return 'dph';
    if (has(/\b(bieres?|vins?|roses?|champagnes?|spiritueux|whiskys?|rhums?|vodkas?|aperitif alcool|cidres?)\b/)) return 'liquides_alcools';
    if (has(/\b(eaux?|sodas?|colas?|softs?|jus|sirops?|limonades?|boissons?|the glace)\b/)) return 'liquides_softs_eaux';
    if (has(/\b(aperitifs?|tuc|chips?|biscuits?\s+sales?|pates?|riz|conserves?|sauces?|condiments?|huiles?|provence|tapenades?|soupes?|plats?)\b/)) return 'epicerie_salee';
    if (has(/\b(sucres?|biscuits?|chocolats?|cafes?|thes?|confitures?|pate a tartiner|nutella|petit dejeuner|gouters?|gateaux?|miels?|cereales?|biscottes?|confiseries?|prince|lindt|tablettes?)\b/)) return 'epicerie_sucree';
    if (has(/\b(liquide|liquides)\b/)) return 'liquides_softs_eaux';
    return 'epicerie_salee';
  }

  function detecterSousFamilleEpicerie(product) {
    const text = `${product && product.famille || ''} ${product && (product.libelle || product.nom) || ''}`
      .toLocaleLowerCase('fr')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return EPICERIE_SUBFAMILIES.find(subfamily => subfamily.pattern && subfamily.pattern.test(text))
      || EPICERIE_SUBFAMILIES[EPICERIE_SUBFAMILIES.length - 1];
  }

  function seasonalProductKey(product) {
    const ean = String(product && product.ean || '').trim();
    const label = String(product && (product.libelle || product.nom) || '')
      .trim()
      .toLocaleLowerCase('fr');
    return ean
      ? `ean:${ean}`
      : `product:${String(product && product.famille || '').trim()}|${label}`;
  }

  function isProductHorsPromo(product) {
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

  function seasonalEligibleProducts(pool) {
    const threshold = Number(state && state.seasonalMarginMin);
    const marginThreshold = Number.isFinite(threshold) ? threshold : 25;
    const signature = `${marginThreshold}|${SUPPORT_TYPES
      .filter(type => type.seasonal)
      .map(type => `${type.key}:${Number(state && state[type.key]) || 0}`)
      .join('|')}`;
    if (seasonalEligibilityCacheProducts !== products || seasonalEligibilityCacheSignature !== signature) {
      seasonalEligibilityCacheProducts = products;
      seasonalEligibilityCacheSignature = signature;
      seasonalEligibilityCache = new Map();
      SUPPORT_TYPES.filter(type => type.seasonal).forEach(type => {
        const candidates = products.filter(product =>
          type.familyPoles.includes(detecterUniversStrict(product))
          && isProductHorsPromo(product)
        );
        const qualifying = candidates.filter(product => {
          const margin = Number(product && product.marge);
          return Number.isFinite(margin) && margin >= marginThreshold;
        });
        const qualifyingKeys = new Set(qualifying.map(seasonalProductKey));
        const requiredProducts = Math.max(0, Math.floor(Number(state && state[type.key]) || 0));
        const fallbackCount = Math.max(0, requiredProducts - qualifying.length);
        const fallback = candidates
          .filter(product => !qualifyingKeys.has(seasonalProductKey(product)))
          .sort((left, right) => {
            const leftMargin = Number(left && left.marge);
            const rightMargin = Number(right && right.marge);
            return (Number.isFinite(rightMargin) ? rightMargin : -Infinity)
              - (Number.isFinite(leftMargin) ? leftMargin : -Infinity);
          })
          .slice(0, fallbackCount);
        seasonalEligibilityCache.set(type.key, new Set(
          [...qualifying, ...fallback].map(seasonalProductKey)
        ));
      });
    }
    return seasonalEligibilityCache.get(pool) || new Set();
  }

  function produitEligibleTGSAisonniere(product) {
    const pool = SUPPORT_TYPES.find(type =>
      type.seasonal && type.familyPoles.includes(detecterUniversStrict(product))
    );
    return Boolean(pool && seasonalEligibleProducts(pool.key).has(seasonalProductKey(product)));
  }

  function seasonalityFor(pole) {
    const definition = POLES.find(item => item.key === pole);
    return SEASONALITY[definition ? definition.seasonality : 'epicerie'];
  }

  function euro(amount) {
    return `${Number(amount || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} €`;
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function productData() {
    const values = readJSON('produits', []);
    return Array.isArray(values) ? values.filter(product => product && product.famille) : [];
  }

  function collectFamilies() {
    const map = new Map();
    products.forEach(product => {
      const name = String(product.famille).trim();
      const pole = detecterUniversStrict(product);
      if (name) {
        if (pole === 'epicerie_sucree' || pole === 'epicerie_salee') {
          const subfamily = detecterSousFamilleEpicerie(product);
          const id = `epicerie:${subfamily.key}::${pole}`;
          if (!map.has(id)) {
            map.set(id, {
              id,
              name: subfamily.label,
              pole,
              subfamilyKey: subfamily.key,
              subfamilyLabel: subfamily.label
            });
          }
          return;
        }
        const id = `${encodeURIComponent(name)}::${pole}`;
        if (!map.has(id)) map.set(id, { id, name, pole });
      }
    });
    return Array.from(map.values());
  }

  function collectIslandFamilies() {
    const map = new Map();
    products.forEach(product => {
      const name = String(product.famille || '').trim();
      const pole = detecterUniversStrict(product);
      if (!name) return;
      const id = `${encodeURIComponent(name)}::${pole}`;
      if (!map.has(id)) map.set(id, { id, name, pole });
    });
    return Array.from(map.values()).sort((left, right) =>
      left.name.localeCompare(right.name, 'fr') || left.pole.localeCompare(right.pole, 'fr'));
  }

  function getIslandConfiguration(islandIndex) {
    const id = `island-${islandIndex + 1}`;
    const saved = state.islandAssignments && state.islandAssignments[id];
    return {
      id,
      rayon: ISLAND_RAYONS.some(rayon => rayon.key === (saved && saved.rayon))
        ? saved.rayon
        : 'all',
      familyIds: Array.isArray(saved && saved.familyIds) ? saved.familyIds : []
    };
  }

  function getIslandFamiliesForRayon(rayonKey, availableFamilies) {
    const rayon = ISLAND_RAYONS.find(item => item.key === rayonKey) || ISLAND_RAYONS[0];
    return availableFamilies.filter(family => rayon.poles.includes(family.pole));
  }

  function resolveSavedFamily(id, value) {
    let family = familyChoices.find(choice => choice.id === value)
      || familyChoices.find(choice => choice.name === value);
    if (family || !/^epicerie-\d+$/.test(id)) return family;
    const rawName = String(value || '').split('::')[0];
    let familyName = rawName;
    try {
      familyName = decodeURIComponent(rawName);
    } catch (error) {
      console.warn('Une ancienne famille Épicerie ne peut pas être décodée.', error);
    }
    const product = products.find(item => String(item.famille).trim() === familyName);
    if (!product) return null;
    const pole = detecterUniversStrict(product);
    const subfamily = detecterSousFamilleEpicerie(product);
    return familyChoices.find(choice =>
      choice.subfamilyKey === subfamily.key && choice.pole === pole
    ) || null;
  }

  function resolveSavedFamilies(id, savedValue) {
    const values = Array.isArray(savedValue) ? savedValue : [savedValue];
    return values
      .map(value => resolveSavedFamily(id, value))
      .filter(Boolean);
  }

  function productsForFamilyChoice(choice) {
    return products.filter(product =>
      detecterUniversStrict(product) === choice.pole
      && (choice.subfamilyKey
        ? detecterSousFamilleEpicerie(product).key === choice.subfamilyKey
        : String(product.famille).trim() === choice.name)
    );
  }

  function productsForPlacement(placement) {
    const choices = Array.isArray(placement.familyChoices) ? placement.familyChoices : [placement];
    const seen = new Set();
    return choices.flatMap(choice => productsForFamilyChoice(choice).filter(product => {
      const seasonalEligible = produitEligibleTGSAisonniere(product);
      if (placement.isSeasonalIneligibleOverflow) return !seasonalEligible;
      if (placement.type.seasonal) return seasonalEligible;
      return !(placement.seasonalReservedChoiceIds
        && placement.seasonalReservedChoiceIds.includes(choice.id)
        && seasonalEligible);
    }))
      .filter(product => {
        if (seen.has(product)) return false;
        seen.add(product);
        return true;
      });
  }

  function familyValue(family, monthIndex, seasonalOnly) {
    const familyProducts = productsForFamilyChoice(family)
      .filter(product => !seasonalOnly || produitEligibleTGSAisonniere(product));
    const seasonal = seasonalityFor(family.pole)[monthIndex];
    return familyProducts.reduce((total, product) => {
      const units = Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0;
      return total + units * (Number(product.prix) || 0) * seasonal;
    }, 0);
  }

  function familyHasSeasonalProducts(family) {
    return productsForFamilyChoice(family).some(produitEligibleTGSAisonniere);
  }

  function topFamilies(pole, monthIndex, seasonalOnly) {
    return familyChoices
      .filter(family => family.pole === pole)
      .sort((left, right) =>
        familyValue(right, monthIndex, seasonalOnly) - familyValue(left, monthIndex, seasonalOnly));
  }

  function familiesForSupport(type, monthIndex) {
    const poles = type.familyPoles || POLES.map(pole => pole.key);
    return poles
      .flatMap(pole => topFamilies(pole, monthIndex, type.seasonal))
      .sort((left, right) =>
        familyValue(right, monthIndex, type.seasonal) - familyValue(left, monthIndex, type.seasonal));
  }

  function makePlacementId(type, index) {
    return `${type}-${index + 1}`;
  }

  function createNumberControl(label, key, min, max) {
    const wrapper = element('label');
    wrapper.style.cssText = 'display:flex; flex-direction:column; gap:5px; min-width:150px; color:#334155; font-weight:600;';
    wrapper.appendChild(element('span', label));
    const input = document.createElement('input');
    input.type = 'number';
    input.min = String(min);
    input.max = String(max);
    input.step = key === 'seasonalMarginMin' ? 'any' : '1';
    input.value = String(state[key]);
    input.id = ({
      season_epicerie: 'ptg-season-epicerie',
      season_liquides: 'ptg-season-liquides',
      season_dph: 'ptg-season-dph',
      mural: 'ptg-mural',
      island: 'ptg-island'
    })[key] || `ptg-${key}`;
    input.dataset.planTgSetting = key;
    input.style.cssText = 'padding:8px; border:1px solid #cbd5e1; border-radius:6px; width:100%; box-sizing:border-box;';
    wrapper.appendChild(input);
    return wrapper;
  }

  function actualiserLibellesMargeSaisonniere() {
    const marginLabel = document.getElementById('plan-tg-season-margin-value');
    if (marginLabel) marginLabel.textContent = `Seuil actif : ${state.seasonalMarginMin} %`;
    SUPPORT_TYPES.filter(type => type.seasonal).forEach(type => {
      const heading = document.getElementById(`plan-tg-${type.key}-heading`);
      if (heading) {
        heading.textContent = `${type.controlLabel} (hors promo) — marge ≥ ${state.seasonalMarginMin} %`;
      }
    });
  }

  function createMuralUniverseControl() {
    const fieldset = element('fieldset');
    fieldset.style.cssText = 'flex-basis:100%; margin:0; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; background:#fff;';
    const legend = element('legend', 'Rayon(s) autorisé(s) dans le Mural Allée Centrale');
    legend.style.cssText = 'padding:0 4px; color:#0f3d66; font-weight:700;';
    fieldset.appendChild(legend);
    const options = [{ key: MURAL_AUTO_UNIVERSE, label: '🌐 Tous les rayons (Auto)' }, ...POLES];
    options.forEach(option => {
      const label = element('label');
      label.style.cssText = 'display:inline-flex; align-items:center; gap:5px; margin:4px 12px 4px 0; color:#334155;';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = option.key;
      input.dataset.planTgMuralUniverse = 'true';
      label.append(input, document.createTextNode(option.label));
      fieldset.appendChild(label);
    });
    actualiserCasesUniversMural();
    return fieldset;
  }

  function traiterReglagePlanTg(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement)) return;
    if (input.dataset.planTgSetting) {
      if (input.value === '') return;
      const minimum = Number(input.min) || 0;
      const maximum = Number(input.max) || 40;
      const parsedValue = Number(input.value);
      const boundedValue = Math.max(minimum, Math.min(
        maximum,
        Number.isFinite(parsedValue) ? parsedValue : 0
      ));
      const nextValue = input.dataset.planTgSetting === 'seasonalMarginMin'
        ? boundedValue
        : Math.floor(boundedValue);
      if (state[input.dataset.planTgSetting] === nextValue && input.value === String(nextValue)) return;
      state[input.dataset.planTgSetting] = nextValue;
      input.value = String(nextValue);
    } else if (input.dataset.planTgMonth) {
      const nextMonth = Math.max(0, Math.min(11, Number(input.value) || 0));
      if (state.month === nextMonth) return;
      state.month = nextMonth;
    } else if (input.dataset.planTgMuralUniverse) {
      const fieldset = input.closest('fieldset');
      const selected = Array.from(fieldset.querySelectorAll('[data-plan-tg-mural-universe]:checked'))
        .map(checkbox => checkbox.value);
      const nextUniverses = normaliserUniversMural(
        input.value === MURAL_AUTO_UNIVERSE && input.checked
          ? [MURAL_AUTO_UNIVERSE]
          : selected.filter(value => value !== MURAL_AUTO_UNIVERSE)
      );
      if (JSON.stringify(state.muralUniverses) === JSON.stringify(nextUniverses)) return;
      state.muralUniverses = nextUniverses;
      actualiserCasesUniversMural();
    } else {
      return;
    }
    saveJSON(CONFIG_KEY, state);
    if (input.dataset.planTgSetting === 'seasonalMarginMin') {
      actualiserLibellesMargeSaisonniere();
    }
    const result = window.genererPlanTG();
    if (result && !result.ok) console.error(result.error);
  }

  function traiterSelectionSousFamille(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement)) return;
    if (input.dataset.planTgIslandRayon || input.dataset.planTgIslandFamily) {
      const islandCard = input.closest('[data-plan-tg-island-card]');
      if (!islandCard) return;
      const islandIndex = Number(islandCard.dataset.planTgIslandCard) - 1;
      const config = getIslandConfiguration(islandIndex);
      if (input.dataset.planTgIslandRayon) {
        config.rayon = ISLAND_RAYONS.some(rayon => rayon.key === input.value)
          ? input.value
          : 'all';
        const availableIds = new Set(getIslandFamiliesForRayon(
          config.rayon,
          collectIslandFamilies()
        ).map(family => family.id));
        config.familyIds = config.familyIds.filter(id => availableIds.has(id));
      } else {
        config.familyIds = Array.from(islandCard.querySelectorAll('[data-plan-tg-island-family]:checked'))
          .map(checkbox => checkbox.value);
      }
      const nextConfig = { rayon: config.rayon, familyIds: config.familyIds };
      const savedConfig = state.islandAssignments && state.islandAssignments[config.id];
      if (JSON.stringify(savedConfig || { rayon: 'all', familyIds: [] }) === JSON.stringify(nextConfig)) return;
      if (!state.islandAssignments) state.islandAssignments = {};
      state.islandAssignments[config.id] = nextConfig;
      if (!saveJSON(CONFIG_KEY, state)) return;
      const result = window.genererPlanTG();
      if (result && !result.ok) console.error(result.error);
      return;
    }
    if (!(input instanceof HTMLInputElement)) return;
    const selectionId = input.dataset.planTgFamilySelection || input.dataset.planTgFamilyAuto;
    if (!selectionId) return;
    const saved = readJSON(FAMILY_KEY, {});
    if (input.dataset.planTgFamilyAuto) {
      if (!input.checked) {
        input.checked = true;
        return;
      }
      if (!Object.prototype.hasOwnProperty.call(saved, selectionId)) return;
      delete saved[selectionId];
    } else {
      const fieldset = input.closest('fieldset');
      const selectedIds = Array.from(fieldset.querySelectorAll('[data-plan-tg-family-selection]:checked'))
        .map(checkbox => checkbox.value);
      const previousIds = Array.isArray(saved[selectionId])
        ? saved[selectionId]
        : saved[selectionId] ? [saved[selectionId]] : [];
      if (JSON.stringify(previousIds) === JSON.stringify(selectedIds)) return;
      const autoCheckbox = fieldset.querySelector('[data-plan-tg-family-auto]');
      if (autoCheckbox) autoCheckbox.checked = false;
      if (selectedIds.length) saved[selectionId] = selectedIds;
      else delete saved[selectionId];
    }
    if (!saveJSON(FAMILY_KEY, saved)) return;
    selectedFamilies = saved;
    const result = window.genererPlanTG();
    if (result && !result.ok) console.error(result.error);
  }

  function renderIslandSettings(container) {
    const availableFamilies = collectIslandFamilies();
    if (!state.island) {
      container.appendChild(element('p', 'Aucun îlot programmé.'));
      return;
    }
    for (let index = 0; index < state.island; index++) {
      const config = getIslandConfiguration(index);
      const card = element('article');
      card.dataset.planTgIslandCard = String(index + 1);
      card.style.cssText = 'padding:13px; border:1px solid #dbe3ec; border-radius:8px; background:#fff;';
      const heading = element('h3', `Îlot #${index + 1}`);
      heading.style.cssText = 'margin:0 0 10px; color:#0f3d66; font-size:1.05rem;';
      const rayonField = element('label');
      rayonField.style.cssText = 'display:flex; flex-direction:column; gap:5px; margin-bottom:10px; color:#334155; font-weight:600;';
      rayonField.appendChild(element('span', 'Rayon'));
      const rayonSelect = document.createElement('select');
      rayonSelect.dataset.planTgIslandRayon = config.id;
      rayonSelect.style.cssText = 'padding:8px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;';
      ISLAND_RAYONS.forEach(rayon => {
        const option = element('option', rayon.label);
        option.value = rayon.key;
        rayonSelect.appendChild(option);
      });
      rayonSelect.value = config.rayon;
      rayonField.appendChild(rayonSelect);
      const familyField = document.createElement('fieldset');
      familyField.style.cssText = 'margin:0; padding:9px; border:1px solid #cbd5e1; border-radius:7px; color:#475569;';
      familyField.appendChild(element('legend', 'Familles ciblées (aucune = automatique)'));
      const familyOptions = getIslandFamiliesForRayon(config.rayon, availableFamilies);
      if (!familyOptions.length) {
        familyField.appendChild(element('span', 'Aucune famille disponible pour ce rayon.'));
      } else {
        familyOptions.forEach(family => {
          const optionLabel = element('label');
          optionLabel.style.cssText = 'display:flex; align-items:center; gap:7px; padding:4px 2px;';
          const checkbox = document.createElement('input');
          checkbox.type = 'checkbox';
          checkbox.value = family.id;
          checkbox.dataset.planTgIslandFamily = config.id;
          checkbox.checked = config.familyIds.includes(family.id);
          const pole = POLES.find(item => item.key === family.pole);
          optionLabel.append(checkbox, element('span', `${family.name} — ${pole ? pole.label : family.pole}`));
          familyField.appendChild(optionLabel);
        });
      }
      card.append(heading, rayonField, familyField);
      container.appendChild(card);
    }
  }

  function buildUI(catalogue) {
    const root = element('section');
    root.id = 'plan-tg-pilotage';
    root.style.cssText = 'margin:0 0 24px; padding:18px; border:1px solid #cbd5e1; border-radius:10px; background:#f8fafc;';
    const heading = element('h2', 'Pilotage hebdomadaire des TG');
    heading.style.cssText = 'margin:0 0 6px; color:#0f3d66;';
    const intro = element('p', 'Sélectionnez le mois et les volumes de supports. Chaque TG reste dédié à son pôle; plusieurs familles peuvent partager ses descentes distinctes.');
    intro.style.cssText = 'margin:0 0 14px; color:#64748b;';
    root.append(heading, intro);

    const controls = element('div');
    controls.id = 'plan-tg-controls';
    controls.style.cssText = 'display:flex; flex-wrap:wrap; gap:12px; align-items:end; margin-bottom:16px;';
    SUPPORT_TYPES.forEach(type => {
      controls.appendChild(createNumberControl(type.controlLabel, type.key, 0, 40));
    });
    const seasonalMarginControl = createNumberControl(
      'Marge min. TG Saisonnière (%)',
      'seasonalMarginMin',
      0,
      60
    );
    const seasonalMarginLabel = element('span', `Seuil actif : ${state.seasonalMarginMin} %`);
    seasonalMarginLabel.id = 'plan-tg-season-margin-value';
    seasonalMarginLabel.style.cssText = 'font-size:12px; color:#64748b; font-weight:400;';
    seasonalMarginControl.appendChild(seasonalMarginLabel);
    controls.appendChild(seasonalMarginControl);
    controls.appendChild(createMuralUniverseControl());
    controls.appendChild(createNumberControl('Articles max/TG', 'maxArticles', 1, 50));
    const monthField = element('label');
    monthField.style.cssText = 'display:flex; flex-direction:column; gap:5px; min-width:170px; color:#334155; font-weight:600;';
    monthField.appendChild(element('span', 'Mois de référence'));
    const monthSelect = document.createElement('select');
    monthSelect.id = 'plan-tg-month';
    monthSelect.dataset.planTgMonth = 'true';
    monthSelect.style.cssText = 'padding:8px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;';
    MONTHS.forEach((month, index) => {
      const option = element('option', month);
      option.value = String(index);
      monthSelect.appendChild(option);
    });
    monthSelect.value = String(state.month);
    monthField.appendChild(monthSelect);
    controls.appendChild(monthField);
    controls.addEventListener('input', traiterReglagePlanTg);
    controls.addEventListener('change', traiterReglagePlanTg);
    root.appendChild(controls);
    root.addEventListener('input', traiterSelectionSousFamille);
    root.addEventListener('change', traiterSelectionSousFamille);

    [
      ['epicerie', '🟨 TG Épicerie par famille'],
      ['liquides', '🟦 TG Liquides par famille'],
      ['dph', '🟩 TG DPH par famille'],
      ['season_epicerie', '🟨 TG Saisonnière Épicerie (hors promo)'],
      ['season_liquides', '🟦 TG Saisonnière Liquides (hors promo)'],
      ['season_dph', '🟩 TG Saisonnière DPH (hors promo)'],
      ['mural', '🏬 Mural Allée Centrale (Éléments de Gondole 1,33 m)'],
      ['island', '🏗️ Îlots Palette Allée Centrale']
    ].forEach(([key, label]) => {
      const seasonalType = SUPPORT_TYPES.find(type => type.key === key && type.seasonal);
      const sectionHeading = element('h3', seasonalType
        ? `${label} — marge ≥ ${state.seasonalMarginMin} %`
        : label);
      if (seasonalType) sectionHeading.id = `plan-tg-${key}-heading`;
      sectionHeading.style.cssText = 'margin:16px 0 8px; color:#0f3d66;';
      if (key === 'mural') {
        const muralInfo = element('p');
        muralInfo.id = 'plan-tg-mural-info';
        muralInfo.style.cssText = 'margin:0 0 10px; color:#475569; font-weight:600;';
        root.appendChild(sectionHeading);
        root.appendChild(muralInfo);
      } else {
        root.appendChild(sectionHeading);
      }
      const placementList = element('div');
      placementList.id = `plan-tg-${key}-placements`;
      placementList.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:12px; margin-bottom:14px;';
      root.appendChild(placementList);
    });

    const poleHeading = element('h3', 'Bilan prévisionnel CA & Marge par univers');
    poleHeading.style.cssText = 'margin:16px 0 8px; color:#0f3d66;';
    const poleSummary = element('div');
    poleSummary.id = 'plan-tg-pole-summary';
    poleSummary.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:10px; margin-bottom:18px;';
    root.append(poleHeading, poleSummary);

    const applyButton = element('button', '📐 Appliquer au Schéma Gondoles & Îlots');
    applyButton.type = 'button';
    applyButton.style.cssText = 'padding:10px 16px; border:0; border-radius:7px; color:#fff; background:#0f3d66; font-weight:700; cursor:pointer;';
    const generateCompleteButton = element('button', '🔥 Générer le Plan TG');
    generateCompleteButton.type = 'button';
    generateCompleteButton.style.cssText = 'margin-left:8px; padding:10px 16px; border:0; border-radius:7px; color:#fff; background:#15803d; font-weight:700; cursor:pointer;';
    const applyStatus = element('p');
    applyStatus.setAttribute('role', 'status');
    applyStatus.style.cssText = 'margin:8px 0 0; color:#475569;';
    applyButton.addEventListener('click', () => {
      if (typeof window.synchroniserSupportsCatalogue === 'function') {
        const syncResult = window.synchroniserSupportsCatalogue({ skipPlanRegeneration: true });
        if (!syncResult.ok) {
          applyStatus.textContent = syncResult.error;
          return;
        }
      }
      applyPlanToCatalogue(applyStatus);
    });
    generateCompleteButton.addEventListener('click', () => {
      const generate = window.genererPlanImplantationComplet;
      if (typeof generate !== 'function') {
        const message = 'Le schéma Catalogue n’est pas disponible. Ouvrez ou rechargez l’onglet Catalogue puis réessayez.';
        console.error(message);
        applyStatus.textContent = message;
        return;
      }
      if (typeof window.synchroniserSupportsCatalogue === 'function') {
        const syncResult = window.synchroniserSupportsCatalogue({ skipPlanRegeneration: true });
        if (!syncResult.ok) {
          applyStatus.textContent = syncResult.error;
          return;
        }
      }
      const promoFamilies = Array.from(new Set(
        mountedPlacements()
          .filter(placement => placement.type.familyPoles || placement.type.seasonal)
          .flatMap(placement => placement.familyChoices.map(family => family.name))
      ));
      const result = generate({ promoFamilies });
      applyStatus.textContent = result && result.ok
        ? `Plan complet généré : ${result.selectedCount} produit(s). Palettes aux îlots, colis au mural en priorité; TG utilisés pour le surplus.`
        : result && result.error
          ? result.error
          : 'La génération du plan complet a échoué.';
    });
    root.append(applyButton, generateCompleteButton, applyStatus);

    catalogue.insertBefore(root, catalogue.firstChild);
    renderPlacements();
  }

  function applyPlanToCatalogue(status) {
    products = productData();
    familyChoices = collectFamilies();
    selectedFamilies = readJSON(FAMILY_KEY, {});
    const placements = mountedPlacements();
    const monthIndex = Math.max(0, Math.min(11, Number(state.month) || 0));
    const selectedByProduct = new Map();

    placements.forEach(placement => {
      productsForPlacement(placement)
        .sort((left, right) => {
          const monthlyCa = product => (Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0)
            * (Number(product.prix) || 0) * seasonalityFor(detecterUniversStrict(product))[monthIndex];
          return monthlyCa(right) - monthlyCa(left);
        })
        .forEach((product, index) => {
          const ean = String(product.ean == null ? '' : product.ean).trim();
          const identity = ean
            ? `ean:${ean}`
            : `product:${String(product.famille).trim()}|${String(product.libelle || index).trim().toLocaleLowerCase('fr')}`;
          if (!selectedByProduct.has(identity)) {
            selectedByProduct.set(identity, {
              ean,
              libelle: product.libelle || '',
              famille: product.famille,
              category: placement.type.key,
              placementId: placement.id
            });
          }
        });
    });

    const apply = window.appliquerPlanTgAuSchema;
    if (typeof apply !== 'function') {
      const message = 'Le schéma Catalogue n’est pas disponible. Ouvrez ou rechargez l’onglet Catalogue puis réessayez.';
      console.error(message);
      status.textContent = message;
      return;
    }
    const result = apply(Array.from(selectedByProduct.values()));
    if (!result || !result.ok) {
      status.textContent = result && result.error ? result.error : "L'application du plan au schéma a échoué.";
      return;
    }
    status.textContent = `Plan appliqué : ${result.selectedCount} produit(s) coché(s) sur le schéma des gondoles et îlots.`;
  }

  function mountedPlacements() {
    const list = [];
    const assignedChoiceIds = new Set();
    const assignedSeasonalChoiceIds = new Set();
    SUPPORT_TYPES.forEach(type => {
      if (type.key === 'mural' || type.key === 'island') return;
      for (let index = 0; index < state[type.key]; index++) {
        const id = makePlacementId(type.key, index);
        const choices = familiesForSupport(type, state.month);
        const selectedIds = Array.isArray(selectedFamilies[id])
          ? selectedFamilies[id]
          : selectedFamilies[id] ? [selectedFamilies[id]] : [];
        const manuallySelected = choices.filter(choice => selectedIds.includes(choice.id));
        const isAuto = manuallySelected.length === 0;
        let assignedChoices = manuallySelected;
        if (isAuto && choices.length) {
          if (type.seasonal) {
            const availableChoices = choices.filter(choice =>
              !assignedSeasonalChoiceIds.has(choice.id)
              && familyHasSeasonalProducts(choice)
            );
            const eligibleChoices = availableChoices.length
              ? availableChoices
              : choices.filter(familyHasSeasonalProducts);
            assignedChoices = eligibleChoices.length ? [eligibleChoices[0]] : [];
          } else {
            assignedChoices = choices[index] ? [choices[index]] : [];
          }
        }
        assignedChoices.forEach(choice => {
          assignedChoiceIds.add(choice.id);
          if (type.seasonal) assignedSeasonalChoiceIds.add(choice.id);
        });
        list.push({
          id,
          index: index + 1,
          type,
          familyChoices: assignedChoices,
          family: assignedChoices.map(choice => choice.name).join(' + '),
          pole: assignedChoices.length === 1 ? assignedChoices[0].pole : '',
          isAuto,
          familySelectionId: id
        });
      }
    });
    const seasonalChoices = Array.from(new Map(list
      .filter(placement => placement.type.seasonal)
      .flatMap(placement => placement.familyChoices.map(choice => [choice.id, choice]))
    ).values());
    const seasonalChoiceIds = seasonalChoices.map(choice => choice.id);
    list.filter(placement => !placement.type.seasonal && placement.type.key !== 'mural')
      .forEach(placement => {
        placement.seasonalReservedChoiceIds = seasonalChoiceIds;
      });
    const muralType = SUPPORT_TYPES.find(type => type.key === 'mural');
    const poolTypeForPole = pole => SUPPORT_TYPES.find(type =>
      Array.isArray(type.familyPoles) && type.familyPoles.includes(pole)
    );
    familyChoices.forEach((family, index) => {
      if (assignedChoiceIds.has(family.id)) return;
      const familyType = poolTypeForPole(family.pole);
      if (!familyType) return;
      list.push({
        id: `mural-overflow-${family.id}`,
        index: index + 1,
        type: muralType,
        familyType,
        familyChoices: [family],
        family: family.name,
        pole: family.pole,
        isAutoSubfamilyOverflow: true
      });
    });
    const promoChoiceIds = new Set(list
      .filter(placement => placement.type.familyPoles && !placement.type.seasonal)
      .flatMap(placement => placement.familyChoices.map(family => family.id)));
    seasonalChoices.forEach((family, index) => {
      if (promoChoiceIds.has(family.id)) return;
      list.push({
        id: `mural-seasonal-overflow-${family.id}`,
        index: index + 1,
        type: muralType,
        familyType: SUPPORT_TYPES.find(type =>
          Array.isArray(type.familyPoles) && type.familyPoles.includes(family.pole)
        ),
        familyChoices: [family],
        family: family.name,
        pole: family.pole,
        isSeasonalIneligibleOverflow: true
      });
    });
    return list;
  }

  function toutesLesTGProgrammees() {
    return mountedPlacements()
      .filter(placement => placement.type.key !== 'mural' && placement.type.key !== 'island')
      .map(placement => {
        const familyChoices = placement.familyChoices.map(family => ({
          id: family.id,
          name: family.name,
          pole: family.pole,
          subfamilyKey: family.subfamilyKey
        }));
        const familyLabels = familyChoices.map(family => family.name).join(' + ');
        return {
          placementId: placement.id,
          pool: placement.type.key,
          title: `${placement.type.label} #${placement.index} — ${familyLabels || '🤖 Auto'}`,
          familyChoices
        };
      });
  }

  function renderPlacements() {
    const placementContainers = Object.fromEntries(SUPPORT_TYPES.map(type => [
      type.key,
      document.getElementById(`plan-tg-${type.key}-placements`)
    ]));
    const summary = document.getElementById('plan-tg-pole-summary');
    const muralInfo = document.getElementById('plan-tg-mural-info');
    if (Object.values(placementContainers).some(container => !container) || !summary || !muralInfo) return;
    const muralUniverseLabel = state.muralUniverses.includes(MURAL_AUTO_UNIVERSE)
      ? 'Tous les rayons (Auto)'
      : POLES.filter(pole => state.muralUniverses.includes(pole.key)).map(pole => pole.label).join(', ');
    muralInfo.textContent = `Rayon(s) autorisé(s) : ${muralUniverseLabel} · Linéaire total du mural : ${(state.mural * 1.33).toFixed(2)} m (${state.mural} éléments × 1,33 m).`;
    products = productData();
    familyChoices = collectFamilies();
    const savedFamilies = readJSON(FAMILY_KEY, {});
    if (!familyChoices.length) {
      Object.values(placementContainers).forEach(container => {
        container.replaceChildren(element('p', 'Ajoutez des produits avec leur famille dans la Base Produits pour préparer les supports.'));
      });
      renderIslandSettings(placementContainers.island);
      renderPoleSummary(summary, []);
      return;
    }

    const savedFamilyState = JSON.stringify(savedFamilies || {});
    selectedFamilies = {};
    Object.keys(savedFamilies || {}).forEach(id => {
      const resolved = resolveSavedFamilies(id, savedFamilies[id]);
      if (resolved.length) {
        selectedFamilies[id] = Array.from(new Set(resolved.map(family => family.id)));
      }
    });
    const placements = mountedPlacements();
    if (JSON.stringify(selectedFamilies) !== savedFamilyState) {
      saveJSON(FAMILY_KEY, selectedFamilies);
    }
    const muralFamilyCounts = placements
      .filter(placement => placement.type.key === 'mural')
      .reduce((counts, placement) => {
        const key = `${placement.family}::${placement.pole}`;
        counts[key] = (counts[key] || 0) + 1;
        return counts;
      }, {});
    Object.values(placementContainers).forEach(container => container.replaceChildren());
    SUPPORT_TYPES.forEach(type => {
      if (type.key === 'island') {
        renderIslandSettings(placementContainers[type.key]);
        return;
      }
      if (!placements.some(placement => placement.type.key === type.key)) {
        const message = type.familyPoles
          ? 'Aucune famille disponible dans ce pôle.'
          : 'Aucun support configuré pour cette catégorie.';
        placementContainers[type.key].appendChild(element('p', message));
      }
    });
    const monthlyIndex = Math.max(0, Math.min(11, Number(state.month) || 0));
    placements.forEach(placement => {
      const card = element('article');
      card.style.cssText = 'padding:13px; border:1px solid #dbe3ec; border-radius:8px; background:#fff;';
      const familyLabel = placement.familyChoices.map(choice => choice.name).join(' + ');
      const title = element('h3', placement.isAutoSubfamilyOverflow
        ? `${placement.family} → Mural (non attitrée à une TG)`
        : placement.type.key === 'mural'
          ? `Mural — ${placement.family}`
          : `${placement.type.label} #${placement.index} — ${familyLabel || 'Aucune sous-famille disponible'}`);
      title.style.cssText = 'margin:0 0 8px; color:#0f3d66; font-size:1.1rem;';
      const placementPoles = Array.from(new Set(placement.familyChoices.map(choice => choice.pole)));
      const poleLabels = placementPoles.map(pole => POLES.find(item => item.key === pole)).filter(Boolean);
      const poleBadge = element('span', poleLabels.length
        ? poleLabels.map(pole => pole.label).join(' + ')
        : '🤖 Attribution automatique');
      poleBadge.style.cssText = `display:inline-block; margin:0 0 10px; padding:4px 8px; border-radius:12px; background:${poleLabels[0] ? poleLabels[0].color : '#e2e8f0'}; font-weight:600;`;
      const familyField = document.createElement('fieldset');
      familyField.style.cssText = 'display:flex; flex-direction:column; gap:7px; margin:0; padding:10px; border:1px solid #cbd5e1; border-radius:7px; color:#475569; font-size:.85rem;';
      const familyLegend = element('legend', placement.type.key === 'mural'
        ? 'Sous-famille reportée au Mural'
        : 'Sous-familles attribuées à cette TG');
      familyField.appendChild(familyLegend);
      if (placement.type.key === 'mural') {
        familyField.appendChild(element('span', placement.family));
      } else {
        const autoLabel = document.createElement('label');
        autoLabel.style.cssText = 'display:flex; align-items:center; gap:7px; font-weight:700;';
        const autoCheckbox = document.createElement('input');
        autoCheckbox.type = 'checkbox';
        autoCheckbox.checked = placement.isAuto;
        autoCheckbox.dataset.planTgFamilyAuto = placement.familySelectionId;
        autoLabel.append(autoCheckbox, element('span', placement.type.seasonal
          ? '🤖 Auto (selon mois / saison)'
          : '🤖 Auto'));
        familyField.appendChild(autoLabel);
        const optionList = element('div');
        optionList.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:6px;';
        const options = familiesForSupport(placement.type, monthlyIndex);
        options.forEach(family => {
          const optionLabel = document.createElement('label');
          optionLabel.style.cssText = 'display:flex; align-items:flex-start; gap:7px; padding:5px 7px; border-radius:5px; background:#f8fafc;';
          const checkbox = document.createElement('input');
          checkbox.type = 'checkbox';
          checkbox.value = family.id;
          checkbox.dataset.planTgFamilySelection = placement.familySelectionId;
          checkbox.checked = !placement.isAuto
            && placement.familyChoices.some(choice => choice.id === family.id);
          const pole = POLES.find(item => item.key === family.pole);
          optionLabel.append(checkbox, element('span', `${family.name} — ${pole ? pole.label : family.pole}`));
          optionList.appendChild(optionLabel);
        });
        familyField.appendChild(optionList);
      }
      card.append(title, poleBadge, familyField);
      const familyProducts = productsForPlacement(placement)
        .sort((left, right) => {
          const monthlyCa = product => (Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0)
            * (Number(product.prix) || 0) * seasonalityFor(detecterUniversStrict(product))[monthlyIndex];
          return monthlyCa(right) - monthlyCa(left);
        })
        .slice(0, state.maxArticles);
      const placementKey = `${placement.family}::${placement.pole}`;
      const familyShare = placement.type.key === 'mural' ? 1 / muralFamilyCounts[placementKey] : 1;
      const articles = element('ul');
      articles.style.cssText = 'margin:10px 0 0; padding-left:20px;';
      let totalCa = 0;
      let totalMargin = 0;
      familyProducts.forEach(product => {
        const baseUnits = Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0;
        const ca = baseUnits * (Number(product.prix) || 0)
          * seasonalityFor(detecterUniversStrict(product))[monthlyIndex] * placement.type.factor * familyShare;
        const margin = ca * (Number(product.marge) || 0) / 100;
        totalCa += ca;
        totalMargin += margin;
        articles.appendChild(element('li', `${product.libelle || product.ean || 'Article'} — CA ${euro(ca)}, marge ${euro(margin)}`));
      });
      if (!familyProducts.length) articles.appendChild(element('li', 'Aucun article dans cette famille.'));
      let facingInfo = '';
      if (placement.type.key === 'mural') {
        const widths = familyProducts.map(product => Number(product.largeur)).filter(width => width > 0);
        if (widths.length) {
          const averageWidth = widths.reduce((sum, width) => sum + width, 0) / widths.length;
          facingInfo = `Facings disponibles par élément : ${Math.floor(133 / averageWidth)} (largeur moyenne ${averageWidth.toFixed(1)} cm)`;
        } else {
          facingInfo = 'Facings disponibles par élément : largeur produit manquante';
        }
      }
      const totals = element('p', `${facingInfo ? `${facingInfo}\n` : ''}CA par élément : ${euro(totalCa)}\nMarge Brute par élément : ${euro(totalMargin)}`);
      totals.style.cssText = 'margin:10px 0 0; white-space:pre-line; font-weight:700; color:#334155;';
      card.append(articles, totals);
      placementContainers[placement.type.key].appendChild(card);
    });
    renderPoleSummary(summary, placements);
  }

  function renderPoleSummary(container, placements) {
    container.replaceChildren();
    const totals = Object.fromEntries(POLES.map(pole => [pole.key, { ca: 0, margin: 0 }]));
    const monthIndex = Math.max(0, Math.min(11, Number(state.month) || 0));
    placements.forEach(placement => {
      productsForPlacement(placement)
        .sort((left, right) =>
          ((Number(right.ventesHebdo) || Number(right.ventesCatalogue) || 0) * (Number(right.prix) || 0)) -
          ((Number(left.ventesHebdo) || Number(left.ventesCatalogue) || 0) * (Number(left.prix) || 0)))
        .slice(0, state.maxArticles)
        .forEach(product => {
          const units = Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0;
          const pole = detecterUniversStrict(product);
          const muralShare = placement.type.key === 'mural'
            ? 1 / placements.filter(item => item.type.key === 'mural'
              && item.family === placement.family && item.pole === pole).length
            : 1;
          const ca = units * (Number(product.prix) || 0)
            * seasonalityFor(pole)[monthIndex] * placement.type.factor * muralShare;
          totals[pole].ca += ca;
          totals[pole].margin += ca * (Number(product.marge) || 0) / 100;
        });
    });
    POLES.forEach(pole => {
      const card = element('div');
      card.style.cssText = `padding:12px; border-radius:8px; background:${pole.color};`;
      const heading = element('strong', pole.label);
      const values = element('p', `CA : ${euro(totals[pole.key].ca)}\nMarge : ${euro(totals[pole.key].margin)}`);
      values.style.cssText = 'margin:7px 0 0; white-space:pre-line;';
      card.append(heading, values);
      container.appendChild(card);
    });
  }

  function init() {
    const catalogue = document.querySelector('#tab-catalogue');
    if (!catalogue) return;
    const stored = readJSON(CONFIG_KEY, {});
    const storedSeasonalMargin = Number(stored.seasonalMarginMin);
    state = {
      epicerie: Number.isFinite(Number(stored.epicerie)) ? Number(stored.epicerie) : 2,
      liquides: Number.isFinite(Number(stored.liquides)) ? Number(stored.liquides) : 2,
      dph: Number.isFinite(Number(stored.dph)) ? Number(stored.dph) : 1,
      season_epicerie: Number.isFinite(Number(stored.season_epicerie)) ? Number(stored.season_epicerie) : 1,
      season_liquides: Number.isFinite(Number(stored.season_liquides)) ? Number(stored.season_liquides) : 1,
      season_dph: Number.isFinite(Number(stored.season_dph)) ? Number(stored.season_dph) : 0,
      seasonalMarginMin: Number.isFinite(storedSeasonalMargin)
        ? Math.max(0, Math.min(60, storedSeasonalMargin))
        : 25,
      mural: Number.isFinite(Number(stored.mural)) ? Number(stored.mural) : 4,
      island: Number.isFinite(Number(stored.island)) ? Number(stored.island) : 2,
      islandAssignments: stored.islandAssignments && typeof stored.islandAssignments === 'object'
        ? stored.islandAssignments
        : {},
      muralUniverses: normaliserUniversMural(stored.muralUniverses),
      maxArticles: Number.isFinite(Number(stored.maxArticles)) ? Number(stored.maxArticles) : 8,
      month: Number.isFinite(Number(stored.month)) ? Number(stored.month) : new Date().getMonth()
    };
    window.genererPlanTG = function (options) {
      renderPlacements();
      if (options && options.skipSupportSync) {
        if (typeof window.mettreAJourSchemaEtRemplissage === 'function') {
          window.mettreAJourSchemaEtRemplissage();
        }
        return { ok: true };
      }
      if (typeof window.synchroniserSupportsCatalogue === 'function') {
        return window.synchroniserSupportsCatalogue();
      }
      if (typeof window.mettreAJourSchemaEtRemplissage === 'function') {
        window.mettreAJourSchemaEtRemplissage();
      }
      return { ok: true };
    };
    window.mettreAJourElementsMuralPlanTg = value => {
      state.mural = Math.max(0, Math.min(40, Math.floor(Number(value) || 0)));
      const muralInput = document.getElementById('ptg-mural');
      if (muralInput) muralInput.value = String(state.mural);
      saveJSON(CONFIG_KEY, state);
      renderPlacements();
    };
    window.getPlanTgUniversMural = () => normaliserUniversMural(state.muralUniverses);
    window.mettreAJourRayonsMuralPlanTg = universes => definirUniversMural(universes, false);
    if (document.getElementById('plan-tg-pilotage')) document.getElementById('plan-tg-pilotage').remove();
    products = productData();
    familyChoices = collectFamilies();
    selectedFamilies = readJSON(FAMILY_KEY, {});
    window.getPlanTgIlotsProgrammees = function () {
      products = productData();
      const availableFamilies = collectIslandFamilies();
      return Array.from({ length: Math.max(0, Math.floor(Number(state.island) || 0)) }, (_, index) => {
        const config = getIslandConfiguration(index);
        const familyOptions = getIslandFamiliesForRayon(config.rayon, availableFamilies);
        const hasFamilySelection = config.familyIds.length > 0;
        return {
          islandIndex: index,
          rayon: config.rayon,
          hasFamilySelection,
          familyChoices: hasFamilySelection
            ? familyOptions.filter(family => config.familyIds.includes(family.id))
              .map(({ id, name, pole }) => ({ id, name, pole }))
            : []
        };
      });
    };
    window.getPlanTgMargeSaisonniere = () => state.seasonalMarginMin;
    window.isPlanTgProduitEligibleSaisonnier = produitEligibleTGSAisonniere;
    window.getPlanTgTGProgrammees = function () {
      products = productData();
      familyChoices = collectFamilies();
      selectedFamilies = readJSON(FAMILY_KEY, {});
      return toutesLesTGProgrammees();
    };
    window.getPlanTgFamillesParTG = function () {
      products = productData();
      familyChoices = collectFamilies();
      selectedFamilies = readJSON(FAMILY_KEY, {});
      return toutesLesTGProgrammees().map(({ placementId, pool, familyChoices }) => ({
        placementId,
        pool,
        choices: familyChoices
      }));
    };
    window.getPlanTgFamillesPromo = function () {
      products = productData();
      familyChoices = collectFamilies();
      selectedFamilies = readJSON(FAMILY_KEY, {});
      return Array.from(new Set(
        mountedPlacements()
          .filter(placement => placement.type.familyPoles || placement.type.seasonal)
          .flatMap(placement => placement.familyChoices.map(family => family.name))
      ));
    };
    buildUI(catalogue);
    if (typeof window.synchroniserSupportsCatalogue === 'function') {
      window.synchroniserSupportsCatalogue({ skipPlanRegeneration: true });
    }
    window.addEventListener('storage', event => {
      if (!event.key || event.key === 'produits') {
        renderPlacements();
        synchroniserCatalogue();
      }
    });
  }

  if (!window.__planTgInitialized) {
    window.__planTgInitialized = true;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
  }
})();
