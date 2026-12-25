(function () {
  const TASKS_KEY = 'pilotage_terrain_taches';
  const AGREEMENTS_KEY = 'pilotage_terrain_accords';
  const EVALUATIONS_KEY = 'evaluations_collaborateurs';
  const CRITERIA = [
    'Qualité facing & propreté',
    'Rotation DLC & anti-casse',
    'Fiabilité balisage & prix',
    'Rangement & tenue de la réserve',
    'Productivité & respect des temps',
    'Autonomie & accueil client'
  ];

  function readList(key) {
    try {
      const data = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.error(`Données terrain illisibles (${key}).`, error);
      return [];
    }
  }

  function saveList(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (error) {
      console.error(`Impossible d'enregistrer les données terrain (${key}).`, error);
      alert("L'enregistrement a échoué. Vérifiez l'espace disponible dans le navigateur.");
      return false;
    }
  }

  function getCollaborators() {
    const candidates = ['els_collaborateurs', 'equipe', 'team', 'collaborateurs', 'staff', 'employes'];
    for (const key of candidates) {
      const entries = readList(key);
      if (entries.length) {
        return entries.map((entry, index) => {
          if (typeof entry === 'string') return entry;
          return entry.prenom || entry.nom || entry.name || `Collaborateur ${index + 1}`;
        });
      }
    }
    return [];
  }

  function addCell(row, value) {
    const cell = document.createElement('td');
    cell.style.padding = '8px';
    cell.textContent = value == null ? '' : String(value);
    row.appendChild(cell);
    return cell;
  }

  function addOption(select, value, label) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    select.appendChild(option);
  }

  function renderCollaborators() {
    const collaborators = getCollaborators();
    document.querySelectorAll('.terrain-collaborateur').forEach(select => {
      const previous = select.value;
      select.replaceChildren();
      addOption(select, '', '-- Sélectionner --');
      collaborators.forEach(name => addOption(select, name, name));
      if (previous && collaborators.includes(previous)) select.value = previous;
    });
  }

  function createField(labelText, control, className) {
    const wrapper = document.createElement('label');
    wrapper.style.cssText = 'display:flex; flex-direction:column; gap:4px; color:#475569; font-size:.85rem;';
    if (className) wrapper.className = className;
    const label = document.createElement('span');
    label.textContent = labelText;
    wrapper.append(label, control);
    return wrapper;
  }

  function createControl(tag, options) {
    const control = document.createElement(tag);
    control.style.cssText = 'width:100%; min-width:0; padding:8px; border:1px solid #cbd5e1; border-radius:6px; background:#fff; box-sizing:border-box;';
    if (options) Object.keys(options).forEach(key => control.setAttribute(key, options[key]));
    return control;
  }

  function createPanel(title, description) {
    const panel = document.createElement('section');
    panel.style.cssText = 'background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:20px; margin-bottom:20px;';
    const heading = document.createElement('h3');
    heading.textContent = title;
    heading.style.cssText = 'margin:0 0 6px; color:#0f3d66;';
    const copy = document.createElement('p');
    copy.textContent = description;
    copy.style.cssText = 'margin:0 0 16px; color:#64748b; font-size:.9rem;';
    panel.append(heading, copy);
    return panel;
  }

  function makeButton(text, color) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.style.cssText = `padding:9px 14px; color:#fff; background:${color}; border:0; border-radius:6px; font-weight:600; cursor:pointer;`;
    return button;
  }

  function makeTable(headers) {
    const table = document.createElement('table');
    table.style.cssText = 'width:100%; border-collapse:collapse; background:#fff;';
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    headers.forEach(text => {
      const th = document.createElement('th');
      th.textContent = text;
      th.style.cssText = 'padding:9px; text-align:left; background:#f1f5f9; color:#334155;';
      headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    const tbody = document.createElement('tbody');
    table.append(thead, tbody);
    const wrapper = document.createElement('div');
    wrapper.style.overflowX = 'auto';
    wrapper.appendChild(table);
    return { wrapper, tbody };
  }

  function renderTasks(tbody) {
    tbody.replaceChildren();
    readList(TASKS_KEY).forEach(task => {
      const row = document.createElement('tr');
      row.style.borderBottom = '1px solid #e2e8f0';
      const doneCell = document.createElement('td');
      doneCell.style.cssText = 'padding:8px; text-align:center;';
      const done = document.createElement('input');
      done.type = 'checkbox';
      done.checked = Boolean(task.done);
      done.setAttribute('aria-label', `Tâche terminée : ${task.description || ''}`);
      done.addEventListener('change', () => {
        const tasks = readList(TASKS_KEY);
        const match = tasks.find(item => item.id === task.id);
        if (match) {
          match.done = done.checked;
          if (saveList(TASKS_KEY, tasks)) renderTasks(tbody);
        }
      });
      doneCell.appendChild(done);
      row.appendChild(doneCell);
      addCell(row, task.collaborator);
      addCell(row, task.zone);
      addCell(row, task.description);
      addCell(row, `${task.duration} min`);
      addCell(row, task.priority);
      const actionCell = document.createElement('td');
      actionCell.style.padding = '8px';
      const remove = makeButton('Supprimer', '#b91c1c');
      remove.addEventListener('click', () => {
        const tasks = readList(TASKS_KEY).filter(item => item.id !== task.id);
        if (saveList(TASKS_KEY, tasks)) renderTasks(tbody);
      });
      actionCell.appendChild(remove);
      row.appendChild(actionCell);
      tbody.appendChild(row);
    });
  }

  function renderAgreements(tbody, total) {
    tbody.replaceChildren();
    const agreements = readList(AGREEMENTS_KEY);
    const sum = agreements.reduce((value, agreement) => value + (Number(agreement.value) || 0), 0);
    total.textContent = `${sum.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
    agreements.forEach(agreement => {
      const row = document.createElement('tr');
      row.style.borderBottom = '1px solid #e2e8f0';
      addCell(row, agreement.supplier);
      addCell(row, agreement.type);
      addCell(row, `${(Number(agreement.value) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €`);
      addCell(row, agreement.deadline);
      addCell(row, agreement.status);
      const actionCell = document.createElement('td');
      actionCell.style.padding = '8px';
      const remove = makeButton('Supprimer', '#b91c1c');
      remove.addEventListener('click', () => {
        const remaining = readList(AGREEMENTS_KEY).filter(item => item.id !== agreement.id);
        if (saveList(AGREEMENTS_KEY, remaining)) renderAgreements(tbody, total);
      });
      actionCell.appendChild(remove);
      row.appendChild(actionCell);
      tbody.appendChild(row);
    });
  }

  function renderHistory(tbody) {
    tbody.replaceChildren();
    const evaluations = readList(EVALUATIONS_KEY)
      .filter(evaluation => evaluation && evaluation.source === 'pilotage-terrain')
      .sort((left, right) => String(right.date || '').localeCompare(String(left.date || '')));
    evaluations.forEach(evaluation => {
      const row = document.createElement('tr');
      row.style.borderBottom = '1px solid #e2e8f0';
      addCell(row, evaluation.collaborator);
      addCell(row, evaluation.date);
      addCell(row, `${Number(evaluation.score || 0).toFixed(2)} / 20`);
      addCell(row, evaluation.strengths);
      addCell(row, evaluation.improvements);
      tbody.appendChild(row);
    });
    if (!evaluations.length) {
      const row = document.createElement('tr');
      const cell = addCell(row, 'Aucune évaluation enregistrée.');
      cell.colSpan = 5;
      tbody.appendChild(row);
    }
  }

  function cleanDuplicates(terrainTab) {
    document.querySelectorAll('section#tab-terrain').forEach(section => {
      if (section !== terrainTab) section.remove();
    });
    const duplicateIds = [
      'btn-add-task', 'terrain-tasks-table', 'btn-add-accord', 'terrain-accords-table',
      'terrain-total-gains', 'terrain-els', 'eval-els', 'btn-save-eval',
      'eval-history-table', 'btn-print-brief'
    ];
    duplicateIds.forEach(id => {
      document.querySelectorAll(`[id="${id}"]`).forEach(element => {
        if (!terrainTab.contains(element)) {
          const panel = element.closest('div[style*="border-radius"]');
          if (panel && !terrainTab.contains(panel)) panel.remove();
          else element.remove();
        }
      });
    });
    document.querySelectorAll('h1, h2, h3, h4').forEach(heading => {
      if (terrainTab.contains(heading)) return;
      const text = (heading.textContent || '').trim();
      if (/^(?:[1-3]\.\s*(?:Brief Équipe Matin|Accords Locaux|Fiche d'Évaluation)|6\.\s*Pilotage Terrain)/i.test(text)) {
        const panel = heading.closest('section') || heading.closest('div[style*="border-radius"]');
        if (panel && panel !== terrainTab) panel.remove();
        else heading.remove();
      }
    });
  }

  function buildTerrainTab(tab) {
    tab.replaceChildren();
    tab.style.display = tab.style.display || 'none';
    const title = document.createElement('h2');
    title.textContent = '6. Pilotage Terrain';
    tab.appendChild(title);

    const taskPanel = createPanel('1. Brief Équipe Matin', 'Planifiez les missions quotidiennes et suivez leur réalisation.');
    const taskForm = document.createElement('div');
    taskForm.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:10px; align-items:end; margin-bottom:14px;';
    const collaborator = createControl('select');
    collaborator.className = 'terrain-collaborateur';
    const zone = createControl('input', { type: 'text', placeholder: 'Ex. Liquides' });
    const description = createControl('input', { type: 'text', placeholder: 'Ex. Remplir la TG' });
    const duration = createControl('input', { type: 'number', min: '1', max: '480', placeholder: '45' });
    const priority = createControl('select');
    [['Haute', 'Haute'], ['Normale', 'Normale'], ['Basse', 'Basse']].forEach(option => addOption(priority, option[0], option[1]));
    const addTask = makeButton('+ Ajouter une tâche', '#2563eb');
    taskForm.append(
      createField('Collaborateur', collaborator),
      createField('Zone', zone),
      createField('Tâche', description),
      createField('Durée (min)', duration),
      createField('Priorité', priority),
      addTask
    );
    const tasks = makeTable(['Fait', 'Collaborateur', 'Zone', 'Tâche', 'Durée', 'Priorité', 'Action']);
    addTask.addEventListener('click', () => {
      if (!collaborator.value || !zone.value.trim() || !description.value.trim() || !(Number(duration.value) > 0)) {
        alert('Renseignez le collaborateur, la zone, la tâche et une durée valide.');
        return;
      }
      const entries = readList(TASKS_KEY);
      entries.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        collaborator: collaborator.value,
        zone: zone.value.trim(),
        description: description.value.trim(),
        duration: Number(duration.value),
        priority: priority.value,
        done: false
      });
      if (saveList(TASKS_KEY, entries)) {
        zone.value = '';
        description.value = '';
        duration.value = '';
        renderTasks(tasks.tbody);
      }
    });
    taskPanel.append(taskForm, tasks.wrapper);
    tab.appendChild(taskPanel);

    const agreementPanel = createPanel('2. Accords Locaux Chefs de Secteur', 'Suivez les engagements fournisseurs et la valeur totale des gains locaux.');
    const agreementForm = document.createElement('div');
    agreementForm.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:10px; align-items:end; margin-bottom:14px;';
    const supplier = createControl('input', { type: 'text', placeholder: 'Fournisseur' });
    const type = createControl('select');
    ['Gratuités colis', 'Budget TG', 'Reprise invendus', 'Animation', 'Autre'].forEach(value => addOption(type, value, value));
    const value = createControl('input', { type: 'number', min: '0', step: '0.01', placeholder: '250' });
    const deadline = createControl('input', { type: 'date' });
    const status = createControl('select');
    [['Promis', 'Promis'], ['Réalisé', 'Réalisé']].forEach(option => addOption(status, option[0], option[1]));
    const total = document.createElement('strong');
    total.textContent = '0,00 €';
    const totalLabel = document.createElement('div');
    totalLabel.style.cssText = 'padding:10px; border-radius:6px; background:#e0f2fe; color:#0369a1;';
    totalLabel.append('Total Gains Locaux : ', total);
    const addAgreement = makeButton('+ Ajouter un accord', '#059669');
    agreementForm.append(
      createField('Fournisseur', supplier),
      createField("Type d'accord", type),
      createField('Valeur (€)', value),
      createField('Échéance', deadline),
      createField('Statut', status),
      addAgreement,
      totalLabel
    );
    const agreements = makeTable(['Fournisseur', "Type d'accord", 'Valeur (€)', 'Échéance', 'Statut', 'Action']);
    addAgreement.addEventListener('click', () => {
      if (!supplier.value.trim() || !(Number(value.value) >= 0) || !value.value || !deadline.value) {
        alert("Renseignez le fournisseur, une valeur valide et l'échéance.");
        return;
      }
      const entries = readList(AGREEMENTS_KEY);
      entries.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        supplier: supplier.value.trim(),
        type: type.value,
        value: Number(value.value),
        deadline: deadline.value,
        status: status.value
      });
      if (saveList(AGREEMENTS_KEY, entries)) {
        supplier.value = '';
        value.value = '';
        deadline.value = '';
        renderAgreements(agreements.tbody, total);
      }
    });
    agreementPanel.append(agreementForm, agreements.wrapper);
    tab.appendChild(agreementPanel);

    const evaluationPanel = createPanel('3. Fiche d’Évaluation Collaborateur ELS', 'Évaluez six critères sur 5, consignez les commentaires et consultez l’historique.');
    const evaluationForm = document.createElement('div');
    const evalTop = document.createElement('div');
    evalTop.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:10px; margin-bottom:12px;';
    const evalCollaborator = createControl('select');
    evalCollaborator.className = 'terrain-collaborateur';
    const evalDate = createControl('input', { type: 'date' });
    const scoreDisplay = document.createElement('strong');
    scoreDisplay.textContent = '0,00 / 20';
    evalTop.append(createField('Collaborateur', evalCollaborator), createField('Date', evalDate), createField('Note globale', scoreDisplay));

    const criteriaGrid = document.createElement('div');
    criteriaGrid.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(230px,1fr)); gap:10px; margin-bottom:12px;';
    const criterionInputs = CRITERIA.map(label => {
      const select = createControl('select');
      for (let mark = 1; mark <= 5; mark++) addOption(select, String(mark), `${mark} / 5`);
      select.value = '3';
      select.addEventListener('change', updateScore);
      criteriaGrid.appendChild(createField(label, select));
      return select;
    });
    const strengths = createControl('textarea', { rows: '3', placeholder: 'Points forts observés…' });
    const improvements = createControl('textarea', { rows: '3', placeholder: 'Axes d’amélioration…' });
    const notesGrid = document.createElement('div');
    notesGrid.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(230px,1fr)); gap:10px; margin-bottom:12px;';
    notesGrid.append(createField('Points forts', strengths), createField('Axes d’amélioration', improvements));
    const saveEvaluation = makeButton('Enregistrer l’évaluation', '#059669');
    evalDate.value = new Date().toISOString().slice(0, 10);
    function updateScore() {
      const sum = criterionInputs.reduce((value, input) => value + Number(input.value), 0);
      scoreDisplay.textContent = `${((sum / 30) * 20).toFixed(2)} / 20`;
    }
    saveEvaluation.addEventListener('click', () => {
      if (!evalCollaborator.value || !evalDate.value) {
        alert('Sélectionnez un collaborateur et renseignez la date.');
        return;
      }
      const marks = criterionInputs.map(input => Number(input.value));
      const evaluations = readList(EVALUATIONS_KEY);
      evaluations.push({
        id: Date.now(),
        source: 'pilotage-terrain',
        collaborator: evalCollaborator.value,
        collaborateur: evalCollaborator.value,
        date: evalDate.value,
        criteria: Object.fromEntries(CRITERIA.map((name, index) => [name, marks[index]])),
        score: (marks.reduce((sum, mark) => sum + mark, 0) / 30) * 20,
        pointsForts: strengths.value.trim(),
        axesAmelioration: improvements.value.trim(),
        strengths: strengths.value.trim(),
        improvements: improvements.value.trim()
      });
      if (saveList(EVALUATIONS_KEY, evaluations)) {
        strengths.value = '';
        improvements.value = '';
        criterionInputs.forEach(input => { input.value = '3'; });
        updateScore();
        renderHistory(history.tbody);
      }
    });
    evaluationForm.append(evalTop, criteriaGrid, notesGrid, saveEvaluation);
    const historyHeading = document.createElement('h4');
    historyHeading.textContent = 'Historique';
    historyHeading.style.color = '#0f3d66';
    const history = makeTable(['Collaborateur', 'Date', 'Note globale', 'Points forts', 'Axes d’amélioration']);
    evaluationPanel.append(evaluationForm, historyHeading, history.wrapper);
    tab.appendChild(evaluationPanel);

    renderCollaborators();
    renderTasks(tasks.tbody);
    renderAgreements(agreements.tbody, total);
    renderHistory(history.tbody);
    window.addEventListener('storage', event => {
      if (!event.key || ['els_collaborateurs', 'equipe', 'team', 'collaborateurs', 'staff', 'employes'].includes(event.key)) {
        renderCollaborators();
      }
      if (!event.key || event.key === TASKS_KEY) renderTasks(tasks.tbody);
      if (!event.key || event.key === AGREEMENTS_KEY) renderAgreements(agreements.tbody, total);
      if (!event.key || event.key === EVALUATIONS_KEY) renderHistory(history.tbody);
    });
  }

  function init() {
    const tabs = Array.from(document.querySelectorAll('section#tab-terrain'));
    const terrainTab = tabs[0];
    if (!terrainTab) return;
    cleanDuplicates(terrainTab);
    buildTerrainTab(terrainTab);
  }

  if (!window.__pilotageTerrainInitRegistered) {
    window.__pilotageTerrainInitRegistered = true;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
  }
})();
