(function () {
  const CONFIG_KEY = 'plan_tg_configuration';
  const FAMILY_KEY = 'plan_tg_familles';
  const MONTHS = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ];
  const POLES = [
    { key: 'liquides', label: '🟦 Liquides', color: '#dbeafe' },
    { key: 'epicerie', label: '🟨 Épicerie', color: '#fef3c7' },
    { key: 'dph', label: '🟩 DPH', color: '#dcfce7' }
  ];
  const SEASONALITY = {
    liquides: [0.92, 0.9, 0.98, 1, 1.05, 1.2, 1.35, 1.3, 1.08, 0.98, 1.02, 1.14],
    epicerie: [1.04, 0.96, 1, 1.02, 1.03, 1.01, 1.02, 1, 1.02, 1.08, 1.16, 1.32],
    dph: [1.08, 1.1, 1.05, 1, 0.98, 1, 1.02, 1, 1.04, 1.1, 1.17, 1.28]
  };
  const SUPPORT_TYPES = [
    { key: 'promo', label: 'TG Promo', controlLabel: 'TG Promo', initial: 4, factor: 1.15 },
    { key: 'season', label: 'TG Saisonnière', controlLabel: 'TG Saisonnières Hors Promo', initial: 2, factor: 1 },
    { key: 'island', label: 'Îlot Allée Centrale', controlLabel: 'Îlots Allée Centrale', initial: 2, factor: 1 }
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

  function poleFor(family) {
    const name = String(family || '').toLocaleLowerCase('fr');
    if (/(dph|hygi[eè]ne|entretien|lessive|beaut[eé]|soin|parfum|shampooing|papier toilette)/.test(name)) return 'dph';
    if (/(liquide|boisson|eau|jus|vin|bi[eè]re|lait|soda|sirop|spiritueux)/.test(name)) return 'liquides';
    return 'epicerie';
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
      if (name) map.set(name, poleFor(name));
    });
    return Array.from(map, ([name, pole]) => ({ name, pole }));
  }

  function familyValue(family, monthIndex) {
    const familyProducts = products.filter(product => String(product.famille).trim() === family);
    const pole = poleFor(family);
    const seasonal = SEASONALITY[pole][monthIndex];
    return familyProducts.reduce((total, product) => {
      const units = Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0;
      return total + units * (Number(product.prix) || 0) * seasonal;
    }, 0);
  }

  function topFamilies(pole, monthIndex) {
    return familyChoices
      .filter(family => family.pole === pole)
      .sort((left, right) => familyValue(right.name, monthIndex) - familyValue(left.name, monthIndex));
  }

  function makePlacementId(type, index) {
    return `${type}-${index + 1}`;
  }

  function defaultFamily(typeIndex, index, monthIndex) {
    const choices = topFamilies(POLES[typeIndex % POLES.length].key, monthIndex);
    return choices.length ? choices[0].name : (familyChoices[0] ? familyChoices[0].name : '');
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
    input.style.cssText = 'padding:8px; border:1px solid #cbd5e1; border-radius:6px; width:100%; box-sizing:border-box;';
    input.addEventListener('change', () => {
      state[key] = Math.max(min, Math.min(max, Math.floor(Number(input.value) || 0)));
      input.value = String(state[key]);
      if (saveJSON(CONFIG_KEY, state)) renderPlacements();
    });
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
      ['island', 'Îlots Allée Centrale — une famille par support']
    ].forEach(([key, label]) => {
      const sectionHeading = element('h3', label);
      sectionHeading.style.cssText = 'margin:16px 0 8px; color:#0f3d66;';
      const placementList = element('div');
      placementList.id = `plan-tg-${key}-placements`;
      placementList.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:12px; margin-bottom:14px;';
      root.append(sectionHeading, placementList);
    });

    const poleHeading = element('h3', 'Bilan prévisionnel CA & Marge par pôle');
    poleHeading.style.cssText = 'margin:16px 0 8px; color:#0f3d66;';
    const poleSummary = element('div');
    poleSummary.id = 'plan-tg-pole-summary';
    poleSummary.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:10px; margin-bottom:18px;';
    root.append(poleHeading, poleSummary);
    catalogue.insertBefore(root, catalogue.firstChild);
    renderPlacements();
  }

  function mountedPlacements() {
    const list = [];
    SUPPORT_TYPES.forEach(type => {
      for (let index = 0; index < state[type.key]; index++) {
        const id = makePlacementId(type.key, index);
        if (!familyChoices.length) continue;
        if (!familyChoices.some(choice => choice.name === selectedFamilies[id])) {
          selectedFamilies[id] = defaultFamily((SUPPORT_TYPES.indexOf(type) + index) % POLES.length, index, state.month);
        }
        list.push({ id, type, family: selectedFamilies[id] });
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
    if (Object.values(placementContainers).some(container => !container) || !summary) return;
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
      if (familyChoices.some(choice => choice.name === savedFamilies[id])) selectedFamilies[id] = savedFamilies[id];
    });
    const placements = mountedPlacements();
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
      const pole = poleFor(placement.family);
      const poleInfo = POLES.find(item => item.key === pole);
      const poleBadge = element('span', poleInfo ? poleInfo.label : '🟨 Épicerie');
      poleBadge.style.cssText = `display:inline-block; margin:0 0 10px; padding:4px 8px; border-radius:12px; background:${poleInfo ? poleInfo.color : '#fef3c7'}; font-weight:600;`;
      const familyField = element('label', 'Famille unique de la TG');
      familyField.style.cssText = 'display:flex; flex-direction:column; gap:5px; color:#475569; font-size:.85rem;';
      const select = document.createElement('select');
      select.style.cssText = 'padding:8px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;';
      const options = POLES.flatMap(pole => topFamilies(pole.key, monthlyIndex));
      options.forEach(family => {
        const option = element('option', family.name);
        option.value = family.name;
        select.appendChild(option);
      });
      select.value = placement.family;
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
        .filter(product => String(product.famille).trim() === placement.family)
        .sort((left, right) => {
          const monthlyCa = product => (Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0) * (Number(product.prix) || 0) * SEASONALITY[pole][monthlyIndex];
          return monthlyCa(right) - monthlyCa(left);
        })
        .slice(0, state.maxArticles);
      const articles = element('ul');
      articles.style.cssText = 'margin:10px 0 0; padding-left:20px;';
      let totalCa = 0;
      let totalMargin = 0;
      familyProducts.forEach(product => {
        const baseUnits = Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0;
        const ca = baseUnits * (Number(product.prix) || 0) * SEASONALITY[pole][monthlyIndex] * placement.type.factor;
        const margin = ca * (Number(product.marge) || 0) / 100;
        totalCa += ca;
        totalMargin += margin;
        articles.appendChild(element('li', `${product.libelle || product.ean || 'Article'} — CA ${euro(ca)}, marge ${euro(margin)}`));
      });
      if (!familyProducts.length) articles.appendChild(element('li', 'Aucun article dans cette famille.'));
      const totals = element('p', `CA : ${euro(totalCa)}\nMarge Brute : ${euro(totalMargin)}`);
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
      const pole = poleFor(placement.family);
      products
        .filter(product => String(product.famille).trim() === placement.family)
        .sort((left, right) =>
          ((Number(right.ventesHebdo) || Number(right.ventesCatalogue) || 0) * (Number(right.prix) || 0)) -
          ((Number(left.ventesHebdo) || Number(left.ventesCatalogue) || 0) * (Number(left.prix) || 0)))
        .slice(0, state.maxArticles)
        .forEach(product => {
          const units = Number(product.ventesHebdo) || Number(product.ventesCatalogue) || 0;
          const ca = units * (Number(product.prix) || 0) * SEASONALITY[pole][monthIndex] * placement.type.factor;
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
    state = {
      promo: Number.isFinite(Number(stored.promo)) ? Number(stored.promo) : 4,
      season: Number.isFinite(Number(stored.season)) ? Number(stored.season) : 2,
      island: Number.isFinite(Number(stored.island)) ? Number(stored.island) : 2,
      maxArticles: Number.isFinite(Number(stored.maxArticles)) ? Number(stored.maxArticles) : 8,
      month: Number.isFinite(Number(stored.month)) ? Number(stored.month) : new Date().getMonth()
    };
    if (document.getElementById('plan-tg-pilotage')) document.getElementById('plan-tg-pilotage').remove();
    products = productData();
    familyChoices = collectFamilies();
    selectedFamilies = readJSON(FAMILY_KEY, {});
    buildUI(catalogue);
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
