(function () {
  const TEAM_KEY = 'els_collaborateurs';
  const AGREEMENTS_KEY = 'nego_accords';
  const PHOTOS_KEY = 'support_photos';
  function readStored(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null');
      return value == null ? fallback : value;
    } catch (error) {
      console.error(`Données illisibles (${key}).`, error);
      return fallback;
    }
  }

  let elsCollaborateurs = readStored(TEAM_KEY, [
    { id: 'c1', prenom: 'Thomas', heures: 35, coutHoraire: 18.5 },
    { id: 'c2', prenom: 'Sarah', heures: 28, coutHoraire: 17 }
  ]);
  if (!Array.isArray(elsCollaborateurs)) elsCollaborateurs = [];

  let negoAccords = readStored(AGREEMENTS_KEY, [
    { id: 'a1', fournisseur: 'Marque Nationale A', lineairePct: 22, ca: 12500, gain: 850, duree: 4, statut: 'Signé' }
  ]);
  if (!Array.isArray(negoAccords)) negoAccords = [];

  let supportPhotos = readStored(PHOTOS_KEY, {});
  if (!supportPhotos || typeof supportPhotos !== 'object' || Array.isArray(supportPhotos)) supportPhotos = {};

  function persist(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`Impossible d'enregistrer les données (${key}).`, error);
      alert("L'enregistrement a échoué. Vérifiez l'espace disponible dans le navigateur.");
      return false;
    }
  }

  function money(amount) {
    return `${Number(amount || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  }

  function makeCell(text) {
    const cell = document.createElement('td');
    cell.style.padding = '8px';
    cell.textContent = text == null ? '' : String(text);
    return cell;
  }

  function renderELSCollaborateurs() {
    const tbody = document.querySelector('#els-table tbody');
    if (!tbody) return;
    tbody.replaceChildren();
    elsCollaborateurs.forEach(collaborator => {
      const row = document.createElement('tr');
      row.style.borderBottom = '1px solid #e2e8f0';
      row.appendChild(makeCell(collaborator.prenom));
      row.appendChild(makeCell(`${Number(collaborator.heures) || 0} h`));
      row.appendChild(makeCell(`${(Number(collaborator.coutHoraire) || 0).toFixed(2)} €/h`));
      row.appendChild(makeCell(money((Number(collaborator.heures) || 0) * (Number(collaborator.coutHoraire) || 0))));
      const action = document.createElement('td');
      action.style.padding = '8px';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Supprimer';
      remove.style.cssText = 'background:#fee2e2; color:#b91c1c; border:0; padding:3px 8px; border-radius:4px; cursor:pointer;';
      remove.addEventListener('click', () => {
        elsCollaborateurs = elsCollaborateurs.filter(item => item.id !== collaborator.id);
        saveELS();
      });
      action.appendChild(remove);
      row.appendChild(action);
      tbody.appendChild(row);
    });
  }

  function products() {
    const data = readStored('produits', []);
    return Array.isArray(data) ? data : [];
  }

  function renderELSFamilleTable() {
    const tbody = document.querySelector('#els-famille-table tbody');
    if (!tbody) return;
    tbody.replaceChildren();
    const byFamily = {};
    products().forEach(product => {
      const family = product.famille || 'Autre';
      if (!byFamily[family]) byFamily[family] = { ca: 0, marge: 0 };
      const ca = (Number(product.ventesHebdo) || 100) * (Number(product.prix) || 1);
      byFamily[family].ca += ca;
      byFamily[family].marge += ca * ((Number(product.marge) || 25) / 100);
    });
    const salaryCost = elsCollaborateurs.reduce((sum, item) => sum + (Number(item.heures) || 0) * (Number(item.coutHoraire) || 0), 0);
    const totalHours = elsCollaborateurs.reduce((sum, item) => sum + (Number(item.heures) || 0), 0);
    const families = Object.keys(byFamily);
    if (!families.length) families.push('Produits laitiers', 'Boulangerie', 'Charcuterie', 'Boissons', 'Épicerie', 'Fruits & légumes');
    families.forEach(family => {
      const data = byFamily[family] || { ca: 5000, marge: 1250 };
      const ratio = 1 / families.length;
      const familyCost = salaryCost * ratio;
      const familyHours = totalHours * ratio;
      const laborShare = data.ca > 0 ? (familyCost / data.ca) * 100 : 0;
      const row = document.createElement('tr');
      row.style.borderBottom = '1px solid #e2e8f0';
      row.appendChild(makeCell(family));
      row.appendChild(makeCell(money(data.ca)));
      row.appendChild(makeCell(money(familyCost)));
      row.appendChild(makeCell(`${laborShare.toFixed(1)} %`));
      row.appendChild(makeCell(`${familyHours > 0 ? Math.round(data.ca / familyHours) : 0} €/h`));
      row.appendChild(makeCell(money(data.marge)));
      row.appendChild(makeCell(money(data.marge - familyCost)));
      tbody.appendChild(row);
    });
  }

  function saveELS() {
    if (!persist(TEAM_KEY, elsCollaborateurs)) return;
    renderELSCollaborateurs();
    renderELSFamilleTable();
  }

  function setupAddCollaborator() {
    const button = document.getElementById('btn-add-els');
    if (!button || button.dataset.bound) return;
    button.dataset.bound = 'true';
    button.addEventListener('click', () => {
      const name = document.getElementById('els-prenom').value.trim();
      const hours = Number(document.getElementById('els-heures').value);
      const cost = Number(document.getElementById('els-cout').value);
      if (!name || !(hours > 0) || !(cost > 0)) {
        alert('Veuillez saisir un prénom, des heures et un coût horaire valides.');
        return;
      }
      elsCollaborateurs.push({ id: `c_${Date.now()}`, prenom: name, heures: hours, coutHoraire: cost });
      document.getElementById('els-prenom').value = '';
      document.getElementById('els-heures').value = '';
      document.getElementById('els-cout').value = '';
      saveELS();
    });
  }

  function setupSimulateur() {
    const run = document.getElementById('btn-run-sim');
    if (run && !run.dataset.bound) {
      run.dataset.bound = 'true';
      run.addEventListener('click', () => {
        const supplier = document.getElementById('sim-fournisseur').value.trim();
        const ca = Number(document.getElementById('sim-ca').value) || 5000;
        const marginRate = Number(document.getElementById('sim-marge-pct').value) || 25;
        const freeCases = Number(document.getElementById('sim-gratuites').value) || 0;
        const discountRate = Number(document.getElementById('sim-remise').value) || 0;
        const tgBudget = Number(document.getElementById('sim-budget-tg').value) || 0;
        const duration = Number.parseInt(document.getElementById('sim-duree').value, 10) || 3;
        const initialMargin = ca * marginRate / 100;
        const gain = ca * discountRate / 100 + freeCases * (ca / 1000) * 15 + tgBudget;
        const finalMargin = initialMargin + gain;
        document.getElementById('sim-results').textContent =
          `Fournisseur : ${supplier} (${duration} sem) | CA : ${money(ca)} | Marge initiale : ${money(initialMargin)} (${marginRate} %) | Gain négociation : +${money(gain)} | Nouvelle marge : ${money(finalMargin)} (${(finalMargin / ca * 100).toFixed(1)} %)`;
        window.lastSimulation = { fournisseur: supplier, ca, gain: Math.round(gain), duree: duration, statut: 'Signé' };
      });
    }
    const save = document.getElementById('btn-save-accord');
    if (save && !save.dataset.bound) {
      save.dataset.bound = 'true';
      save.addEventListener('click', () => {
        if (!window.lastSimulation) {
          alert("Lancez d'abord une simulation.");
          return;
        }
        negoAccords.push({ id: `a_${Date.now()}`, ...window.lastSimulation, lineairePct: 20 });
        if (persist(AGREEMENTS_KEY, negoAccords)) {
          renderAccordsTable();
          alert('Accord enregistré !');
        }
      });
    }
  }

  function ensureNegotiationPanel() {
    const teamTab = document.getElementById('tab-equipe');
    if (!teamTab || document.getElementById('negotiation-simulator')) return;
    const panel = document.createElement('section');
    panel.id = 'negotiation-simulator';
    panel.style.cssText = 'background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:20px; margin:0 0 24px;';
    const title = document.createElement('h3');
    title.textContent = '🤝 Simulateur de négociation fournisseurs';
    title.style.cssText = 'margin:0 0 14px; color:#0f3d66;';
    const fields = document.createElement('div');
    fields.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:10px; align-items:end;';
    const controls = [
      ['Fournisseur', 'sim-fournisseur', 'text', 'Ex. Fournisseur'],
      ['CA hebdomadaire (€)', 'sim-ca', 'number', '5000'],
      ['Marge actuelle (%)', 'sim-marge-pct', 'number', '25'],
      ['Gratuités (colis)', 'sim-gratuites', 'number', '0'],
      ['Remise négociée (%)', 'sim-remise', 'number', '0'],
      ['Budget TG (€)', 'sim-budget-tg', 'number', '0'],
      ['Durée (semaines)', 'sim-duree', 'number', '3']
    ];
    controls.forEach(([labelText, id, type, placeholder]) => {
      const label = document.createElement('label');
      label.style.cssText = 'display:flex; flex-direction:column; gap:5px; color:#475569; font-size:.85rem;';
      const caption = document.createElement('span');
      caption.textContent = labelText;
      const input = document.createElement('input');
      input.id = id;
      input.type = type;
      input.placeholder = placeholder;
      input.value = type === 'number' ? placeholder : '';
      input.style.cssText = 'padding:8px; border:1px solid #cbd5e1; border-radius:6px; box-sizing:border-box;';
      label.append(caption, input);
      fields.appendChild(label);
    });
    const run = document.createElement('button');
    run.id = 'btn-run-sim';
    run.type = 'button';
    run.textContent = 'Calculer la négociation';
    run.style.cssText = 'padding:9px 14px; border:0; border-radius:6px; color:#fff; background:#2563eb; font-weight:600; cursor:pointer;';
    fields.appendChild(run);
    const result = document.createElement('p');
    result.id = 'sim-results';
    result.setAttribute('aria-live', 'polite');
    result.style.cssText = 'padding:12px; background:#fff; border-radius:6px; color:#334155;';
    const save = document.createElement('button');
    save.id = 'btn-save-accord';
    save.type = 'button';
    save.textContent = 'Enregistrer cet accord';
    save.style.cssText = 'padding:9px 14px; border:0; border-radius:6px; color:#fff; background:#059669; font-weight:600; cursor:pointer;';
    const agreementsTitle = document.createElement('h4');
    agreementsTitle.textContent = 'Accords négociés';
    agreementsTitle.style.color = '#0f3d66';
    const table = document.createElement('table');
    table.id = 'accords-table';
    table.style.cssText = 'width:100%; border-collapse:collapse; background:#fff;';
    table.innerHTML = '<thead><tr style="background:#f1f5f9;text-align:left"><th>Fournisseur</th><th>Linéaire</th><th>CA</th><th>Gain</th><th>Durée</th><th>Statut</th><th>Action</th></tr></thead><tbody></tbody>';
    panel.append(title, fields, result, save, agreementsTitle, table);
    teamTab.appendChild(panel);
  }

  function renderAccordsTable() {
    const tbody = document.querySelector('#accords-table tbody');
    if (!tbody) return;
    tbody.replaceChildren();
    negoAccords.forEach(agreement => {
      const row = document.createElement('tr');
      row.style.borderBottom = '1px solid #e2e8f0';
      row.appendChild(makeCell(agreement.fournisseur));
      row.appendChild(makeCell(`${Number(agreement.lineairePct) || 0} %`));
      row.appendChild(makeCell(money(agreement.ca)));
      row.appendChild(makeCell(`+${money(agreement.gain)}`));
      row.appendChild(makeCell(`${agreement.duree} sem`));
      row.appendChild(makeCell(agreement.statut));
      const action = document.createElement('td');
      action.style.padding = '8px';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Supprimer';
      remove.addEventListener('click', () => {
        negoAccords = negoAccords.filter(item => item.id !== agreement.id);
        if (persist(AGREEMENTS_KEY, negoAccords)) renderAccordsTable();
      });
      action.appendChild(remove);
      row.appendChild(action);
      tbody.appendChild(row);
    });
  }

  function renderPhotosSupportsTab() {
    const container = document.getElementById('photos-supports-container');
    if (!container) return;
    container.replaceChildren();
    const saved = supportPhotos.photoReport && typeof supportPhotos.photoReport === 'object'
      ? supportPhotos.photoReport
      : {};
    const report = {
      emplacement: saved.emplacement || '',
      pole: ['Liquides', 'Épicerie', 'DPH'].includes(saved.pole) ? saved.pole : 'Liquides',
      lineaire: Number(saved.lineaire) > 0 ? Number(saved.lineaire) : 1.33,
      image: typeof saved.image === 'string' ? saved.image : ''
    };

    const panel = document.createElement('section');
    panel.style.cssText = 'grid-column:1 / -1; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:16px; display:grid; gap:12px;';
    const title = document.createElement('h3');
    title.textContent = '📸 Photo & Bilan de Rentabilité économique';
    title.style.cssText = 'margin:0; color:#0f3d66;';

    const fields = document.createElement('div');
    fields.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:10px; align-items:end;';
    const field = (labelText, control) => {
      const label = document.createElement('label');
      label.style.cssText = 'display:flex; flex-direction:column; gap:5px; color:#475569; font-size:.9rem; font-weight:600;';
      const caption = document.createElement('span');
      caption.textContent = labelText;
      label.append(caption, control);
      return label;
    };
    const controlStyle = 'width:100%; padding:9px; border:1px solid #cbd5e1; border-radius:6px; background:#fff; box-sizing:border-box;';

    const location = document.createElement('input');
    location.type = 'text';
    location.value = report.emplacement;
    location.placeholder = 'Ex. TG entrée magasin';
    location.style.cssText = controlStyle;

    const pole = document.createElement('select');
    pole.style.cssText = controlStyle;
    ['Liquides', 'Épicerie', 'DPH'].forEach(name => {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      pole.appendChild(option);
    });
    pole.value = report.pole;

    const linear = document.createElement('input');
    linear.type = 'number';
    linear.min = '0.01';
    linear.step = '0.01';
    linear.value = String(report.lineaire);
    linear.style.cssText = controlStyle;

    const photoInput = document.createElement('input');
    photoInput.type = 'file';
    photoInput.accept = 'image/*';
    photoInput.setAttribute('capture', 'environment');
    photoInput.setAttribute('aria-label', 'Prendre ou choisir une photo du support');
    photoInput.style.display = 'none';
    const photoControl = document.createElement('div');
    const photoButton = document.createElement('button');
    photoButton.type = 'button';
    photoButton.textContent = '📷 Prendre une Photo';
    photoButton.style.cssText = 'min-height:48px; padding:10px 16px; border:0; border-radius:7px; background:#2563eb; color:#fff; font-size:1rem; font-weight:600; cursor:pointer; touch-action:manipulation;';
    photoButton.addEventListener('click', () => photoInput.click());
    photoControl.append(photoInput, photoButton);

    fields.append(
      field('Emplacement', location),
      field('Pôle', pole),
      field('Linéaire occupé (m)', linear),
      field('Prendre / choisir une photo', photoControl)
    );

    const status = document.createElement('small');
    status.setAttribute('role', 'status');
    status.style.color = '#64748b';

    const photoArea = document.createElement('div');
    photoArea.style.cssText = 'display:grid; gap:12px;';
    const preview = document.createElement('div');
    preview.style.cssText = 'min-height:120px; background:#fff; border:1px dashed #cbd5e1; border-radius:6px; display:flex; align-items:center; justify-content:center; overflow:hidden;';
    const profitability = document.createElement('div');
    profitability.style.cssText = 'background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px; padding:14px;';
    const profitabilityTitle = document.createElement('h4');
    profitabilityTitle.textContent = 'Bilan de Rentabilité économique';
    profitabilityTitle.style.cssText = 'margin:0 0 10px; color:#0f3d66;';
    const metrics = document.createElement('div');
    metrics.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:10px;';
    const metricValues = {};
    [
      ['CA hebdo du pôle', 'ca'],
      ['Marge brute (€)', 'margin'],
      ['Rendement (€/mètre)', 'yield'],
      ['Heures d’ELS financées', 'hours']
    ].forEach(([labelText, key]) => {
      const box = document.createElement('div');
      box.style.cssText = 'background:#fff; border-radius:6px; padding:11px;';
      const label = document.createElement('div');
      label.textContent = labelText;
      label.style.cssText = 'color:#64748b; font-size:.85rem;';
      const value = document.createElement('strong');
      value.style.cssText = 'display:block; margin-top:5px; color:#0f3d66;';
      box.append(label, value);
      metrics.appendChild(box);
      metricValues[key] = value;
    });
    profitability.append(profitabilityTitle, metrics);
    photoArea.append(preview, profitability);
    panel.append(title, fields, status, photoArea);
    container.appendChild(panel);

    function saveReport() {
      const previous = supportPhotos.photoReport;
      report.emplacement = location.value.trim();
      report.pole = pole.value;
      const linearValue = Number(linear.value);
      if (linearValue > 0) report.lineaire = linearValue;
      supportPhotos.photoReport = { ...report };
      if (!persist(PHOTOS_KEY, supportPhotos)) {
        supportPhotos.photoReport = previous;
        return false;
      }
      updateProfitability();
      return true;
    }

    function showPhoto() {
      preview.replaceChildren();
      if (!report.image) {
        const empty = document.createElement('span');
        empty.textContent = 'La photo apparaîtra ici après la prise de vue ou le choix du fichier.';
        empty.style.cssText = 'padding:14px; color:#64748b; text-align:center;';
        preview.appendChild(empty);
        return;
      }
      const image = document.createElement('img');
      image.src = report.image;
      image.alt = `Photo du support${report.emplacement ? ` — ${report.emplacement}` : ''}`;
      image.style.cssText = 'display:block; max-width:100%; max-height:420px; object-fit:contain;';
      preview.appendChild(image);
    }

    function poleFor(family) {
      const name = String(family || '').toLocaleLowerCase('fr');
      if (/(dph|hygi[eè]ne|entretien|lessive|beaut[eé]|soin|parfum|shampooing|papier toilette)/.test(name)) return 'DPH';
      if (/(liquide|boisson|eau|jus|vin|bi[eè]re|lait|soda|sirop|spiritueux)/.test(name)) return 'Liquides';
      return 'Épicerie';
    }

    function updateProfitability() {
      const poleProducts = products().filter(product => poleFor(product.famille) === report.pole);
      const ca = poleProducts.reduce((sum, product) =>
        sum + (Number(product.ventesHebdo) || 0) * (Number(product.prix) || 0), 0);
      const margin = poleProducts.reduce((sum, product) => {
        const productCa = (Number(product.ventesHebdo) || 0) * (Number(product.prix) || 0);
        return sum + productCa * (Number(product.marge) || 0) / 100;
      }, 0);
      metricValues.ca.textContent = money(ca);
      metricValues.margin.textContent = money(margin);
      metricValues.yield.textContent = report.lineaire > 0 ? `${money(ca / report.lineaire)} / m` : '—';
      metricValues.hours.textContent = `${(margin / 18.5).toFixed(1)} h (18,50 €/h)`;
    }

    location.addEventListener('change', saveReport);
    pole.addEventListener('change', saveReport);
    linear.addEventListener('change', () => {
      if (!(Number(linear.value) > 0)) {
        linear.value = String(report.lineaire);
        alert('Le linéaire occupé doit être supérieur à zéro.');
        return;
      }
      saveReport();
    });
    photoInput.addEventListener('change', () => {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        status.textContent = 'Sélectionnez un fichier image.';
        return;
      }
      status.textContent = 'Compression de la photo…';
      const objectUrl = URL.createObjectURL(file);
      const sourceImage = new Image();
      sourceImage.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const maxDimension = 1280;
        const scale = Math.min(1, maxDimension / Math.max(sourceImage.naturalWidth, sourceImage.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(sourceImage.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(sourceImage.naturalHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) {
          status.textContent = "La compression de la photo n'a pas pu démarrer.";
          return;
        }
        context.drawImage(sourceImage, 0, 0, canvas.width, canvas.height);
        try {
          const compressed = canvas.toDataURL('image/jpeg', 0.72);
          const previous = supportPhotos.photoReport;
          report.image = compressed;
          report.emplacement = location.value.trim();
          report.pole = pole.value;
          report.lineaire = Number(linear.value) > 0 ? Number(linear.value) : 1.33;
          supportPhotos.photoReport = { ...report };
          if (persist(PHOTOS_KEY, supportPhotos)) {
            showPhoto();
            updateProfitability();
            status.textContent = 'Photo compressée et enregistrée.';
          } else {
            supportPhotos.photoReport = previous;
            report.image = previous && previous.image ? previous.image : '';
            showPhoto();
            status.textContent = "La photo n'a pas pu être enregistrée.";
          }
        } catch (error) {
          console.error('Échec de la compression de la photo.', error);
          status.textContent = "La photo n'a pas pu être compressée.";
        }
      };
      sourceImage.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        status.textContent = "Impossible de lire cette image.";
      };
      sourceImage.src = objectUrl;
    });

    showPhoto();
    updateProfitability();
  }

  function setupPrintButton() {
    const button = document.getElementById('btn-print-pdf');
    if (button && !button.dataset.bound) {
      button.dataset.bound = 'true';
      button.addEventListener('click', () => window.print());
    }
  }

  function init() {
    ensureNegotiationPanel();
    renderELSCollaborateurs();
    renderELSFamilleTable();
    setupAddCollaborator();
    setupSimulateur();
    renderAccordsTable();
    renderPhotosSupportsTab();
    setupPrintButton();
    const photosTab = document.querySelector('#tabs a[data-tab="photos-pdf"]');
    if (photosTab && !photosTab.dataset.photoBound) {
      photosTab.dataset.photoBound = 'true';
      photosTab.addEventListener('click', renderPhotosSupportsTab);
    }
  }

  if (!window.__equipeNegoInitialized) {
    window.__equipeNegoInitialized = true;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
  }
})();
