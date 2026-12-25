(function () {
  const CONFIG_KEY = 'plan_tg_configuration';
  const FAMILY_KEY = 'plan_tg_familles';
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
  const SEASONALITY = {
    liquides: [0.92, 0.9, 0.98, 1, 1.05, 1.2, 1.35, 1.3, 1.08, 0.98, 1.02, 1.14],
    epicerie: [1.04, 0.96, 1, 1.02, 1.03, 1.01, 1.02, 1, 1.02, 1.08, 1.16, 1.32],
    dph: [1.08, 1.1, 1.05, 1, 0.98, 1, 1.02, 1, 1.04, 1.1, 1.17, 1.28]
  };
  const SUPPORT_TYPES = [
    { key: 'promo', label: 'TG Promo', controlLabel: 'TG Promo', initial: 4, factor: 1.15 },
    { key: 'season', label: 'TG Saisonnière', controlLabel: 'TG Saisonnières Hors Promo', initial: 2, factor: 1 },
    { key: 'mural', label: 'Élément Mural Allée Centrale', controlLabel: 'Éléments Mural Allée Centrale', initial: 4, factor: 1 },
    { key: 'island', label: 'Îlot Palette au sol', controlLabel: 'Îlots Palette au sol', initial: 2, factor: 1 }
  ];
  let state;
  let familyChoices;
  let selectedFamilies = {};
  let products = [];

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
    if (has(/\b(sucres?|biscuits?|chocolats?|cafes?|thes?|confitures?|pate a tartiner|petit dejeuner|gouters?|gateaux?|miels?|cereales?)\b/)) return 'epicerie_sucree';
    if (has(/\b(liquide|liquides)\b/)) return 'liquides_softs_eaux';
    return 'epicerie_salee';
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
        const id = `${encodeURIComponent(name)}::${pole}`;
        if (!map.has(id)) map.set(id, { id, name, pole });
      }
    });
    return Array.from(map.values());
  }

  function familyValue(family, monthIndex) {
    const familyProducts = products.filter(product =>
      String(product.famille).trim() === family.name && detecterUniversStrict(product) === family.pole);
    const seasonal = seasonalityFor(family.pole)[monthIndex];
    return familyProducts.reduce((total, product) => {
      const units = Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0;
      return total + units * (Number(product.prix) || 0) * seasonal;
    }, 0);
  }

  function topFamilies(pole, monthIndex) {
    return familyChoices
      .filter(family => family.pole === pole)
      .sort((left, right) => familyValue(right, monthIndex) - familyValue(left, monthIndex));
  }

  function makePlacementId(type, index) {
    return `${type}-${index + 1}`;
  }

  function defaultFamily(typeIndex, index, monthIndex) {
    const choices = topFamilies(POLES[typeIndex % POLES.length].key, monthIndex);
    return choices.length ? choices[0].id : (familyChoices[0] ? familyChoices[0].id : '');
  }

  function createNumberControl(label, key, min, max) {
    const wrapper = element('label');
    wrapper.style.cssText = 'display:flex; flex-direction:column; gap:5px; min-width:150px; color:#334155; font-weight:600;';
    wrapper.appendChild(element('span', label));
    const input = document.createElement('input');
    input.type = 'number';
    input.min = String(min);
    input.max = String(max);
    input.step = '1';
    input.value = String(state[key]);
    input.id = ({ promo: 'ptg-p', season: 'ptg-s', mural: 'ptg-mural', island: 'ptg-island' })[key] || `ptg-${key}`;
    input.style.cssText = 'padding:8px; border:1px solid #cbd5e1; border-radius:6px; width:100%; box-sizing:border-box;';
    const updateCount = () => {
      if (input.value === '') return;
      const nextValue = Math.max(min, Math.min(max, Math.floor(Number(input.value) || 0)));
      if (state[key] === nextValue && input.value === String(nextValue)) return;
      state[key] = nextValue;
      input.value = String(state[key]);
      saveJSON(CONFIG_KEY, state);
      renderPlacements();
      if (['promo', 'season', 'mural', 'island'].includes(key)
        && typeof window.synchroniserSupportsCatalogue === 'function') {
        window.synchroniserSupportsCatalogue();
      }
    };
    input.addEventListener('input', updateCount);
    input.addEventListener('change', updateCount);
    wrapper.appendChild(input);
    return wrapper;
  }

  function buildUI(catalogue) {
    const root = element('section');
    root.id = 'plan-tg-pilotage';
    root.style.cssText = 'margin:0 0 24px; padding:18px; border:1px solid #cbd5e1; border-radius:10px; background:#f8fafc;';
    const heading = element('h2', 'Pilotage hebdomadaire des TG');
    heading.style.cssText = 'margin:0 0 6px; color:#0f3d66;';
    const intro = element('p', 'Sélectionnez le mois et les volumes de supports. Chaque support reste homogène : une seule famille de produits par TG ou îlot.');
    intro.style.cssText = 'margin:0 0 14px; color:#64748b;';
    root.append(heading, intro);

    const controls = element('div');
    controls.style.cssText = 'display:flex; flex-wrap:wrap; gap:12px; align-items:end; margin-bottom:16px;';
    SUPPORT_TYPES.forEach(type => {
      controls.appendChild(createNumberControl(type.controlLabel, type.key, 0, 40));
    });
    controls.appendChild(createNumberControl('Articles max/TG', 'maxArticles', 1, 50));
    const monthField = element('label');
    monthField.style.cssText = 'display:flex; flex-direction:column; gap:5px; min-width:170px; color:#334155; font-weight:600;';
    monthField.appendChild(element('span', 'Mois de référence'));
    const monthSelect = document.createElement('select');
    monthSelect.id = 'plan-tg-month';
    monthSelect.style.cssText = 'padding:8px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;';
    MONTHS.forEach((month, index) => {
      const option = element('option', month);
      option.value = String(index);
      monthSelect.appendChild(option);
    });
    monthSelect.value = String(state.month);
    monthSelect.addEventListener('change', () => {
      state.month = Number(monthSelect.value);
      saveJSON(CONFIG_KEY, state);
      renderPlacements();
    });
    monthField.appendChild(monthSelect);
    controls.appendChild(monthField);
    root.appendChild(controls);

    [
      ['promo', '🔥 Bloc 1 : TG Promo par Famille'],
      ['season', '☀️ Bloc 2 : TG Saisonnières Hors Promo par Famille (Pleine Marge)'],
      ['mural', '🏬 Bloc 3 : Mural Allée Centrale (Éléments de Gondole 1,33 m)'],
      ['island', '🏗️ Bloc 4 : Îlots Palette Allée Centrale']
    ].forEach(([key, label]) => {
      const sectionHeading = element('h3', label);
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
          .filter(placement => placement.type.key === 'promo' || placement.type.key === 'season')
          .map(placement => placement.family)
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
      products
        .filter(product => String(product.famille).trim() === placement.family
          && detecterUniversStrict(product) === placement.pole)
        .sort((left, right) => {
          const monthlyCa = product => (Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0)
            * (Number(product.prix) || 0) * seasonalityFor(placement.pole)[monthIndex];
          return monthlyCa(right) - monthlyCa(left);
        })
        .slice(0, state.maxArticles)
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
              category: placement.type.key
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
    SUPPORT_TYPES.forEach(type => {
      for (let index = 0; index < state[type.key]; index++) {
        const id = makePlacementId(type.key, index);
        if (!familyChoices.length) continue;
        let family = familyChoices.find(choice => choice.id === selectedFamilies[id])
          || familyChoices.find(choice => choice.name === selectedFamilies[id]);
        if (!family) {
          selectedFamilies[id] = defaultFamily((SUPPORT_TYPES.indexOf(type) + index) % POLES.length, index, state.month);
          family = familyChoices.find(choice => choice.id === selectedFamilies[id]) || familyChoices[0];
        }
        selectedFamilies[id] = family.id;
        list.push({ id, type, family: family.name, pole: family.pole, choiceId: family.id });
      }
    });
    return list;
  }

  function renderPlacements() {
    const placementContainers = Object.fromEntries(SUPPORT_TYPES.map(type => [
      type.key,
      document.getElementById(`plan-tg-${type.key}-placements`)
    ]));
    const summary = document.getElementById('plan-tg-pole-summary');
    const muralInfo = document.getElementById('plan-tg-mural-info');
    if (Object.values(placementContainers).some(container => !container) || !summary || !muralInfo) return;
    muralInfo.textContent = `Linéaire total du mural : ${(state.mural * 1.33).toFixed(2)} m (${state.mural} éléments × 1,33 m).`;
    products = productData();
    familyChoices = collectFamilies();
    const savedFamilies = readJSON(FAMILY_KEY, {});
    if (!familyChoices.length) {
      Object.values(placementContainers).forEach(container => {
        container.replaceChildren(element('p', 'Ajoutez des produits avec leur famille dans la Base Produits pour préparer les supports.'));
      });
      renderPoleSummary(summary, []);
      return;
    }

    selectedFamilies = {};
    Object.keys(savedFamilies || {}).forEach(id => {
      const family = familyChoices.find(choice => choice.id === savedFamilies[id])
        || familyChoices.find(choice => choice.name === savedFamilies[id]);
      if (family) selectedFamilies[id] = family.id;
    });
    const placements = mountedPlacements();
    const muralFamilyCounts = placements
      .filter(placement => placement.type.key === 'mural')
      .reduce((counts, placement) => {
        const key = `${placement.family}::${placement.pole}`;
        counts[key] = (counts[key] || 0) + 1;
        return counts;
      }, {});
    Object.values(placementContainers).forEach(container => container.replaceChildren());
    SUPPORT_TYPES.forEach(type => {
      if (!placements.some(placement => placement.type.key === type.key)) {
        placementContainers[type.key].appendChild(element('p', 'Aucun support configuré pour cette catégorie.'));
      }
    });
    const monthlyIndex = Math.max(0, Math.min(11, Number(state.month) || 0));
    placements.forEach(placement => {
      const card = element('article');
      card.style.cssText = 'padding:13px; border:1px solid #dbe3ec; border-radius:8px; background:#fff;';
      const title = element('h3', `${placement.type.label} — Famille : ${placement.family}`);
      title.style.cssText = 'margin:0 0 8px; color:#0f3d66; font-size:1.1rem;';
      const poleInfo = POLES.find(item => item.key === placement.pole);
      const poleBadge = element('span', poleInfo ? poleInfo.label : '🟨 Épicerie');
      poleBadge.style.cssText = `display:inline-block; margin:0 0 10px; padding:4px 8px; border-radius:12px; background:${poleInfo ? poleInfo.color : '#fef3c7'}; font-weight:600;`;
      const familyField = element('label', 'Famille unique de la TG');
      familyField.style.cssText = 'display:flex; flex-direction:column; gap:5px; color:#475569; font-size:.85rem;';
      const select = document.createElement('select');
      select.style.cssText = 'padding:8px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;';
      const options = POLES.flatMap(pole => topFamilies(pole.key, monthlyIndex));
      options.forEach(family => {
        const pole = POLES.find(item => item.key === family.pole);
        const option = element('option', `${family.name} — ${pole ? pole.label : family.pole}`);
        option.value = family.id;
        select.appendChild(option);
      });
      select.value = placement.choiceId;
      select.addEventListener('change', () => {
        const saved = readJSON(FAMILY_KEY, {});
        saved[placement.id] = select.value;
        if (saveJSON(FAMILY_KEY, saved)) {
          selectedFamilies[placement.id] = select.value;
          renderPlacements();
        }
      });
      familyField.appendChild(select);
      card.append(title, poleBadge, familyField);
      const familyProducts = products
        .filter(product => String(product.famille).trim() === placement.family
          && detecterUniversStrict(product) === placement.pole)
        .sort((left, right) => {
          const monthlyCa = product => (Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0)
            * (Number(product.prix) || 0) * seasonalityFor(placement.pole)[monthlyIndex];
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
        const ca = baseUnits * (Number(product.prix) || 0) * seasonalityFor(placement.pole)[monthlyIndex] * placement.type.factor * familyShare;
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
      products
        .filter(product => String(product.famille).trim() === placement.family
          && detecterUniversStrict(product) === placement.pole)
        .sort((left, right) =>
          ((Number(right.ventesHebdo) || Number(right.ventesCatalogue) || 0) * (Number(right.prix) || 0)) -
          ((Number(left.ventesHebdo) || Number(left.ventesCatalogue) || 0) * (Number(left.prix) || 0)))
        .slice(0, state.maxArticles)
        .forEach(product => {
          const units = Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0;
          const muralShare = placement.type.key === 'mural'
            ? 1 / placements.filter(item => item.type.key === 'mural'
              && item.family === placement.family && item.pole === placement.pole).length
            : 1;
          const ca = units * (Number(product.prix) || 0)
            * seasonalityFor(placement.pole)[monthIndex] * placement.type.factor * muralShare;
          totals[placement.pole].ca += ca;
          totals[placement.pole].margin += ca * (Number(product.marge) || 0) / 100;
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
    state = {
      promo: Number.isFinite(Number(stored.promo)) ? Number(stored.promo) : 4,
      season: Number.isFinite(Number(stored.season)) ? Number(stored.season) : 2,
      mural: Number.isFinite(Number(stored.mural)) ? Number(stored.mural) : 4,
      island: Number.isFinite(Number(stored.island)) ? Number(stored.island) : 2,
      maxArticles: Number.isFinite(Number(stored.maxArticles)) ? Number(stored.maxArticles) : 8,
      month: Number.isFinite(Number(stored.month)) ? Number(stored.month) : new Date().getMonth()
    };
    window.mettreAJourElementsMuralPlanTg = value => {
      state.mural = Math.max(0, Math.min(40, Math.floor(Number(value) || 0)));
      const muralInput = document.getElementById('ptg-mural');
      if (muralInput) muralInput.value = String(state.mural);
      saveJSON(CONFIG_KEY, state);
      renderPlacements();
    };
    if (document.getElementById('plan-tg-pilotage')) document.getElementById('plan-tg-pilotage').remove();
    products = productData();
    familyChoices = collectFamilies();
    selectedFamilies = readJSON(FAMILY_KEY, {});
    window.getPlanTgFamillesPromo = function () {
      products = productData();
      familyChoices = collectFamilies();
      selectedFamilies = readJSON(FAMILY_KEY, {});
      return Array.from(new Set(
        mountedPlacements()
          .filter(placement => placement.type.key === 'promo' || placement.type.key === 'season')
          .map(placement => placement.family)
      ));
    };
    buildUI(catalogue);
    if (typeof window.synchroniserSupportsCatalogue === 'function') {
      window.synchroniserSupportsCatalogue({ skipPlanRegeneration: true });
    }
    window.addEventListener('storage', event => {
      if (!event.key || event.key === 'produits') renderPlacements();
    });
  }

  if (!window.__planTgInitialized) {
    window.__planTgInitialized = true;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
  }
})();
