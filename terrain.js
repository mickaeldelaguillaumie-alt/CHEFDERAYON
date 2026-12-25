// terrain.js - 6. Pilotage Terrain (Brief Équipe Matin & Accords Locaux Chefs de Secteur)

document.addEventListener('DOMContentLoaded', () => {
  const STORAGE_KEY_TASKS = 'chef_rayon_terrain_briefs';
  const STORAGE_KEY_ACCORDS = 'chef_rayon_terrain_accords';

  let tasks = JSON.parse(localStorage.getItem(STORAGE_KEY_TASKS)) || [
    { id: 1, els: 'Thomas', zone: 'Allée Centrale', desc: 'Implantation TG N°1 & balisage prix', duree: 45, priorite: 'Haute', fait: false },
    { id: 2, els: 'Julie', zone: 'Liquides / Eaux', desc: 'Remplissage massif & facing palettes eau', duree: 60, priorite: 'Normale', fait: true },
    { id: 3, els: 'Marc', zone: 'Frais LS', desc: 'Rotation DLC & vérification balises promos', duree: 30, priorite: 'Haute', fait: false }
  ];

  let accords = JSON.parse(localStorage.getItem(STORAGE_KEY_ACCORDS)) || [
    { id: 1, fournisseur: 'Coca-Cola', type: 'Budget TG', valeur: 350, echeance: '2026-04-15', statut: 'Réalisé' },
    { id: 2, fournisseur: 'Danone', type: 'Gratuités colis', valeur: 180, echeance: '2026-04-30', statut: 'Promis' },
    { id: 3, fournisseur: 'Nestlé', type: 'Animation', valeur: 500, echeance: '2026-05-10', statut: 'Promis' }
  ];

  function saveTasks() {
    localStorage.setItem(STORAGE_KEY_TASKS, JSON.stringify(tasks));
  }

  function saveAccords() {
    localStorage.setItem(STORAGE_KEY_ACCORDS, JSON.stringify(accords));
  }

  function populateElsSelect() {
    const selectEl = document.getElementById('terrain-els');
    if (!selectEl) return;
    
    let elsList = [];
    try {
      const savedEls = localStorage.getItem('els_collaborateurs');
      if (savedEls) elsList = JSON.parse(savedEls);
    } catch(e) {}

    selectEl.innerHTML = '';
    if (!elsList || elsList.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'Aucun collaborateur enregistré (ajoutez-en dans l\'onglet 4)';
      selectEl.appendChild(opt);
      selectEl.disabled = true;
      return;
    }

    selectEl.disabled = false;
    elsList.forEach(els => {
      const name = els.prenom || els.nom || els;
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      selectEl.appendChild(opt);
    });
  }

  function renderTasks() {
    const tbody = document.querySelector('#terrain-tasks-table tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (tasks.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:15px; color:#64748b;">Aucune tâche terrain enregistrée pour ce brief matin.</td></tr>`;
      return;
    }

    tasks.forEach(task => {
      const tr = document.createElement('tr');
      tr.style.borderBottom = '1px solid #e2e8f0';
      if (task.fait) tr.style.background = '#f0fdf4';

      const priorityBadge = task.priorite === 'Haute' 
        ? `<span style="background:#fee2e2; color:#991b1b; padding:2px 8px; border-radius:12px; font-size:0.75rem; font-weight:600;">🔴 Haute</span>`
        : task.priorite === 'Basse'
        ? `<span style="background:#dcfce7; color:#166534; padding:2px 8px; border-radius:12px; font-size:0.75rem; font-weight:600;">🟢 Basse</span>`
        : `<span style="background:#fef9c3; color:#854d0e; padding:2px 8px; border-radius:12px; font-size:0.75rem; font-weight:600;">🟡 Normale</span>`;

      tr.innerHTML = `
        <td style="padding:10px; text-align:center;">
          <input type="checkbox" data-id="${task.id}" class="task-checkbox" ${task.fait ? 'checked' : ''} style="width:18px; height:18px; cursor:pointer;">
        </td>
        <td style="padding:10px; font-weight:600; color:#1e293b;">${escapeHtml(task.els)}</td>
        <td style="padding:10px; color:#475569;">${escapeHtml(task.zone)}</td>
        <td style="padding:10px; color:#1e293b; ${task.fait ? 'text-decoration:line-through; color:#94a3b8;' : ''}">${escapeHtml(task.desc)}</td>
        <td style="padding:10px; color:#475569;">${task.duree} min</td>
        <td style="padding:10px;">${priorityBadge}</td>
        <td style="padding:10px; text-align:center;">
          <button data-id="${task.id}" class="btn-del-task" style="background:#ef4444; color:#fff; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-size:0.8rem;">Suppr</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.task-checkbox').forEach(chk => {
      chk.addEventListener('change', (e) => {
        const id = parseInt(e.target.getAttribute('data-id'));
        const t = tasks.find(x => x.id === id);
        if (t) {
          t.fait = e.target.checked;
          saveTasks();
          renderTasks();
        }
      });
    });

    tbody.querySelectorAll('.btn-del-task').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = parseInt(e.target.getAttribute('data-id'));
        tasks = tasks.filter(x => x.id !== id);
        saveTasks();
        renderTasks();
      });
    });
  }
  function renderAccords() {
    const tbody = document.querySelector('#terrain-accords-table tbody');
    const totalSpan = document.getElementById('terrain-total-gains');
    if (!tbody) return;

    tbody.innerHTML = '';
    let totalGains = 0;

    if (accords.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:15px; color:#64748b;">Aucun accord local enregistré.</td></tr>`;
      if (totalSpan) totalSpan.textContent = '0,00 €';
      return;
    }

    accords.forEach(acc => {
      const val = parseFloat(acc.valeur) || 0;
      totalGains += val;

      const tr = document.createElement('tr');
      tr.style.borderBottom = '1px solid #e2e8f0';
      if (acc.statut === 'Réalisé') tr.style.background = '#f0fdf4';

      tr.innerHTML = `
        <td style="padding:10px; font-weight:600; color:#1e293b;">${escapeHtml(acc.fournisseur)}</td>
        <td style="padding:10px; color:#475569;">${escapeHtml(acc.type)}</td>
        <td style="padding:10px; font-weight:600; color:#059669;">${val.toLocaleString('fr-FR', {style:'currency', currency:'EUR'})}</td>
        <td style="padding:10px; color:#475569;">${acc.echeance || '-'}</td>
        <td style="padding:10px;">
          <select data-id="${acc.id}" class="accord-statut-select" style="padding:4px 8px; border:1px solid #cbd5e1; border-radius:4px; font-size:0.85rem; background:#fff;">
            <option value="Promis" ${acc.statut === 'Promis' ? 'selected' : ''}>⏳ Promis</option>
            <option value="Réalisé" ${acc.statut === 'Réalisé' ? 'selected' : ''}>✅ Réalisé</option>
          </select>
        </td>
        <td style="padding:10px; text-align:center;">
          <button data-id="${acc.id}" class="btn-del-accord" style="background:#ef4444; color:#fff; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-size:0.8rem;">Suppr</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    if (totalSpan) {
      totalSpan.textContent = totalGains.toLocaleString('fr-FR', {style:'currency', currency:'EUR'});
    }

    tbody.querySelectorAll('.accord-statut-select').forEach(sel => {
      sel.addEventListener('change', (e) => {
        const id = parseInt(e.target.getAttribute('data-id'));
        const a = accords.find(x => x.id === id);
        if (a) {
          a.statut = e.target.value;
          saveAccords();
          renderAccords();
        }
      });
    });

    tbody.querySelectorAll('.btn-del-accord').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = parseInt(e.target.getAttribute('data-id'));
        accords = accords.filter(x => x.id !== id);
        saveAccords();
        renderAccords();
      });
    });
  }
  const btnAddTask = document.getElementById('btn-add-task');
  // --- SECTION 3: FICHE D'ÉVALUATION ---
  const STORAGE_KEY_EVALS = 'chef_rayon_terrain_evals';
  let evals = JSON.parse(localStorage.getItem(STORAGE_KEY_EVALS)) || [];
  function saveEvals() { localStorage.setItem(STORAGE_KEY_EVALS, JSON.stringify(evals)); }

  function populateEvalElsSelect() {
    const sel = document.getElementById('eval-els');
    if (!sel) return;
    let elsList = [];
    try { const saved = localStorage.getItem('els_collaborateurs'); if (saved) elsList = JSON.parse(saved); } catch(e) {}
    const currentVal = sel.value;
    sel.innerHTML = '';
    if (!elsList.length) {
      sel.innerHTML = `<option value="">Aucun collaborateur (onglet 4)</option>`;
      sel.disabled = true; return;
    }
    sel.disabled = false;
    elsList.forEach(c => {
      const name = c.prenom || c.nom || c;
      const opt = document.createElement('option');
      opt.value = name; opt.textContent = name;
      if (name === currentVal) opt.selected = true;
      sel.appendChild(opt);
    });
  }
  if (btnAddTask) {
    btnAddTask.addEventListener('click', () => {
      const els = document.getElementById('terrain-els').value;
      const zone = document.getElementById('terrain-zone').value.trim();
      const desc = document.getElementById('terrain-desc').value.trim();
      const duree = parseInt(document.getElementById('terrain-duree').value) || 30;
      const priorite = document.getElementById('terrain-priorite').value;

      if (!desc) {
        alert('Veuillez saisir une description pour la tâche.');
        return;
      }

      tasks.push({
        id: Date.now(),
        els: els || 'Équipe',
        zone: zone || 'Rayon',
        desc,
        duree,
        priorite,
        fait: false
      });
      saveTasks();
      renderTasks();

      document.getElementById('terrain-zone').value = '';
      document.getElementById('terrain-desc').value = '';
      document.getElementById('terrain-duree').value = '';
    });
  }

  const btnAddAccord = document.getElementById('btn-add-accord');
  if (btnAddAccord) {
    btnAddAccord.addEventListener('click', () => {
      const fournisseur = document.getElementById('accord-fournisseur').value.trim();
      const type = document.getElementById('accord-type').value;
      const valeur = parseFloat(document.getElementById('accord-valeur').value) || 0;
      const echeance = document.getElementById('accord-echeance').value;
      const statut = document.getElementById('accord-statut').value;

      if (!fournisseur) {
        alert('Veuillez saisir un fournisseur ou une marque.');
        return;
      }

      accords.push({
        id: Date.now(),
        fournisseur,
        type,
        valeur,
        echeance: echeance || new Date().toISOString().split('T')[0],
        statut
      });
      saveAccords();
      renderAccords();

      document.getElementById('accord-fournisseur').value = '';
      document.getElementById('accord-valeur').value = '';
      document.getElementById('accord-echeance').value = '';
    });
  }

  const btnPrintBrief = document.getElementById('btn-print-brief');
  if (btnPrintBrief) {
    btnPrintBrief.addEventListener('click', () => {
      const printWindow = window.open('', '_blank');
      const todayStr = new Date().toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      
      let html = `
        <!DOCTYPE html>
        <html lang="fr">
        <head>
          <meta charset="UTF-8">
          <title>Brief Équipe Matin & Feuille de Route - ${todayStr}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; color: #1e293b; }
            h1 { color: #0f3d66; border-bottom: 2px solid #0f3d66; padding-bottom: 8px; }
            .date { font-size: 1.1rem; color: #64748b; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; }
            th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; font-size: 0.9rem; }
            th { background: #f1f4f8; color: #0f3d66; }
            .footer { margin-top: 40px; font-size: 0.85rem; color: #64748b; display: flex; justify-content: space-between; }
            @media print { button { display: none; } }
          </style>
        </head>
        <body>
          <h1>📋 Brief Équipe Matin & Feuille de Route</h1>
          <div class="date">Date : ${todayStr}</div>
          <table>
            <thead>
              <tr>
                <th style="width:40px; text-align:center;">[ ]</th>
                <th>Collaborateur ELS</th>
                <th>Zone / Famille</th>
                <th>Description Tâche</th>
                <th>Durée</th>
                <th>Priorité</th>
              </tr>
            </thead>
            <tbody>
      `;

      tasks.forEach(t => {
        html += `
          <tr>
            <td style="text-align:center;">${t.fait ? '[X]' : '[ ]'}</td>
            <td><strong>${escapeHtml(t.els)}</strong></td>
            <td>${escapeHtml(t.zone)}</td>
            <td>${escapeHtml(t.desc)}</td>
            <td>${t.duree} min</td>
            <td>${t.priorite}</td>
          </tr>
        `;
      });

      html += `
            </tbody>
          </table>
          <div class="footer">
            <span>Chef de Rayon - Pilotage Terrain</span>
            <span>Signature Manager : _______________________</span>
          </div>
          <script>window.onload = function() { window.print(); }</script>
        </body>
        </html>
      `;

      printWindow.document.write(html);
      printWindow.document.close();
    });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  populateElsSelect();
  renderTasks();
  renderAccords();
  // 3. Fiche d'Évaluation Collaborateur
  const STORAGE_KEY_EVALS = 'chef_rayon_terrain_evals';
  let evals = JSON.parse(localStorage.getItem(STORAGE_KEY_EVALS)) || [];

  function saveEvals() {
    localStorage.setItem(STORAGE_KEY_EVALS, JSON.stringify(evals));
  }

  function populateEvalElsSelect() {
    const sel = document.getElementById('eval-els');
    if (!sel) return;
    let elsList = [];
    try {
      const saved = localStorage.getItem('els_collaborateurs');
      if (saved) elsList = JSON.parse(saved);
    } catch(e) {}

    sel.innerHTML = '';
    if (!elsList.length) {
      sel.innerHTML = `<option value="">Aucun collaborateur (onglet 4)</option>`;
      sel.disabled = true;
      return;
    }
    sel.disabled = false;
    elsList.forEach(c => {
      const name = c.prenom || c.nom || c;
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      sel.appendChild(opt);
    });
  }

  const evalDateInput = document.getElementById('eval-date');
  if (evalDateInput && !evalDateInput.value) {
    evalDateInput.value = new Date().toISOString().split('T')[0];
  }

  const criteriaIds = ['crit-1', 'crit-2', 'crit-3', 'crit-4', 'crit-5', 'crit-6'];
  const note20Span = document.getElementById('eval-note-20');

  function updateLiveNote20() {
    let sum = 0;
    criteriaIds.forEach(id => {
      const input = document.getElementById(id);
      sum += input ? (parseFloat(input.value) || 3) : 3;
    });
    const note20 = (sum / 30) * 20;
    if (note20Span) {
      note20Span.textContent = note20.toFixed(2) + ' / 20';
    }
  }

  criteriaIds.forEach(id => {
    const input = document.getElementById(id);
    if (input) {
      input.addEventListener('input', updateLiveNote20);
    }
  });
  const btnSaveEval = document.getElementById('btn-save-eval');
  if (btnSaveEval) {
    btnSaveEval.addEventListener('click', () => {
      const els = document.getElementById('eval-els').value;
      const date = document.getElementById('eval-date').value || new Date().toISOString().split('T')[0];
      if (!els) {
        alert('Veuillez sélectionner un collaborateur valide.');
        return;
      }

      const notes = {};
      let sum = 0;
      criteriaIds.forEach((id, idx) => {
        const val = parseFloat(document.getElementById(id).value) || 3;
        notes[`crit_${idx+1}`] = val;
        sum += val;
      });

      const note20 = parseFloat(((sum / 30) * 20).toFixed(2));
      const forts = document.getElementById('eval-forts').value.trim();
      const axes = document.getElementById('eval-axes').value.trim();

      evals.push({
        id: 'ev_' + Date.now(),
        els,
        date,
        notes,
        note20,
        forts,
        axes
  function renderEvalsHistory() {
    const filterSelect = document.getElementById('eval-filter-els');
    const statsDiv = document.getElementById('eval-stats-summary');
    const tbody = document.querySelector('#eval-history-table tbody');
    if (!filterSelect || !tbody) return;

    let elsList = [];
    try {
      const saved = localStorage.getItem('els_collaborateurs');
      if (saved) elsList = JSON.parse(saved);
    } catch(e) {}

    const currentFilter = filterSelect.value || 'Tous';
    filterSelect.innerHTML = `<option value="Tous">Tous les collaborateurs</option>`;
    elsList.forEach(c => {
      const name = c.prenom || c.nom || c;
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      if (name === currentFilter) opt.selected = true;
      filterSelect.appendChild(opt);
    });

    let filtered = evals;
    if (currentFilter !== 'Tous') {
      filtered = evals.filter(e => e.els === currentFilter);
    }

    filtered.sort((a, b) => new Date(a.date) - new Date(b.date));

    if (currentFilter !== 'Tous' && filtered.length > 0) {
      const first = filtered[0].note20;
      const last = filtered[filtered.length - 1].note20;
      const diff = (last - first).toFixed(2);
      const diffStr = diff >= 0 ? `+${diff} pts` : `${diff} pts`;
      const avg = (filtered.reduce((acc, x) => acc + x.note20, 0) / filtered.length).toFixed(2);

      statsDiv.innerHTML = `
        <div style="background:#e0f2fe; color:#0369a1; padding:10px 15px; border-radius:6px; font-weight:600; font-size:0.9rem; border:1px solid #bae6fd;">
          📊 Évolution pour <strong>${escapeHtml(currentFilter)}</strong> : Moyenne globale <strong>${avg} / 20</strong> | Écart 1ère/dernière éval : <strong style="color:${diff >= 0 ? '#166534' : '#991b1b'};">${diffStr}</strong> (${filtered.length} évaluation${filtered.length > 1 ? 's' : ''})
        </div>
      `;
      statsDiv.style.display = 'block';
    } else {
      statsDiv.style.display = 'none';
    }

    tbody.innerHTML = '';
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:15px; color:#64748b;">Aucune évaluation enregistrée pour le critère sélectionné.</td></tr>`;
    } else {
      filtered.slice().reverse().forEach(ev => {
        const tr = document.createElement('tr');
        tr.style.borderBottom = '1px solid #e2e8f0';
        tr.innerHTML = `
          <td style="padding:10px; font-weight:600; color:#475569;">${ev.date}</td>
          <td style="padding:10px; font-weight:600; color:#1e293b;">${escapeHtml(ev.els)}</td>
          <td style="padding:10px; font-weight:700; color:#2563eb; font-size:1.05rem;">${ev.note20} / 20</td>
          <td style="padding:10px; color:#334155; font-size:0.85rem;">
            F: ${ev.notes.crit_1}/5 | R: ${ev.notes.crit_2}/5 | B: ${ev.notes.crit_3}/5 | Z: ${ev.notes.crit_4}/5 | P: ${ev.notes.crit_5}/5 | A: ${ev.notes.crit_6}/5
          </td>
          <td style="padding:10px; color:#475569; font-size:0.85rem;">${escapeHtml(ev.forts || '-')}</td>
          <td style="padding:10px; color:#475569; font-size:0.85rem;">${escapeHtml(ev.axes || '-')}</td>
          <td style="padding:10px; text-align:center;">
            <button data-id="${ev.id}" class="btn-print-eval" style="background:#0f3d66; color:#fff; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-size:0.8rem; margin-right:4px;">Imprimer</button>
            <button data-id="${ev.id}" class="btn-del-eval" style="background:#ef4444; color:#fff; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-size:0.8rem;">Suppr</button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    }

    tbody.querySelectorAll('.btn-print-eval').forEach(btn => {
      btn.addEventListener('click', (e) => printSingleEval(e.target.getAttribute('data-id')));
    });

    tbody.querySelectorAll('.btn-del-eval').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.target.getAttribute('data-id');
        evals = evals.filter(x => x.id !== id);
        saveEvals();
        renderEvalsHistory();
      });
    });

    renderEvalChart(filtered, currentFilter);
  }
      });
      saveEvals();
      renderEvalsHistory();

      document.getElementById('eval-forts').value = '';
      document.getElementById('eval-axes').value = '';
      alert('Fiche d\'évaluation enregistrée avec succès !');
    });
  }

  let evalChartInstance = null;

  // Listen to tab switches or storage changes to refresh ELS list dynamically
  const terrainTabLink = document.querySelector('a[data-tab="terrain"]');
  if (terrainTabLink) {
    terrainTabLink.addEventListener('click', () => {
      populateElsSelect();
    });
  }

  window.addEventListener('storage', (e) => {
    if (e.key === 'els_collaborateurs') {
      populateElsSelect();
  function renderEvalChart(filteredData, collaboratorName) {
    const canvas = document.getElementById('evalChart');
    if (!canvas || typeof Chart === 'undefined') return;

    if (evalChartInstance) {
      evalChartInstance.destroy();
      evalChartInstance = null;
    }

    if (collaboratorName === 'Tous' || filteredData.length === 0) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const labels = filteredData.map(d => d.date);
    const dataPoints = filteredData.map(d => d.note20);

    evalChartInstance = new Chart(canvas, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: `Note / 20 - ${collaboratorName}`,
          data: dataPoints,
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.1)',
          borderWidth: 3,
          fill: true,
          tension: 0.2,
          pointRadius: 5,
          pointBackgroundColor: '#2563eb'
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: true, position: 'top' }
        },
        scales: {
          y: {
            min: 0,
            max: 20,
            ticks: { stepSize: 2 }
          }
        }
      }
    });
  }

  const filterSelect = document.getElementById('eval-filter-els');
  if (filterSelect) {
    filterSelect.addEventListener('change', renderEvalsHistory);
  }

  const btnExportJson = document.getElementById('btn-export-json');
  if (btnExportJson) {
    btnExportJson.addEventListener('click', () => {
      const jsonStr = JSON.stringify(evals, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'historique_evaluations_equipe.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  function printSingleEval(id) {
    const ev = evals.find(x => x.id === id);
    if (!ev) return;

    const printWindow = window.open('', '_blank');
    let html = `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <title>Fiche d'Évaluation - ${escapeHtml(ev.els)} (${ev.date})</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 30px; color: #1e293b; }
          h1 { color: #0f3d66; border-bottom: 2px solid #0f3d66; padding-bottom: 8px; }
          .meta { font-size: 1.1rem; color: #475569; margin-bottom: 20px; font-weight: 600; }
          table { width: 100%; border-collapse: collapse; margin-top: 15px; margin-bottom: 20px; }
          th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; font-size: 0.95rem; }
          th { background: #f1f4f8; color: #0f3d66; }
          .score-box { background: #e0f2fe; color: #0369a1; padding: 15px; border-radius: 8px; font-size: 1.2rem; font-weight: bold; text-align: center; margin-bottom: 20px; border: 1px solid #bae6fd; }
          .comments { background: #f8fafc; border: 1px solid #e2e8f0; padding: 15px; border-radius: 8px; margin-bottom: 20px; }
          .footer { margin-top: 40px; font-size: 0.9rem; color: #64748b; display: flex; justify-content: space-between; }
          @media print { button { display: none; } }
        </style>
      </head>
      <body>
        <h1>⭐ Fiche d'Évaluation Collaborateur ELS</h1>
        <div class="meta">Collaborateur : ${escapeHtml(ev.els)} &nbsp;|&nbsp; Date : ${ev.date}</div>
        
        <div class="score-box">
          Note Globale : ${ev.note20} / 20
        </div>

        <table>
          <thead>
            <tr>
              <th>Critère d'évaluation</th>
              <th style="width:120px; text-align:center;">Note (/5)</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>1. Qualité facing & propreté</td><td style="text-align:center; font-weight:bold;">${ev.notes.crit_1} / 5</td></tr>
            <tr><td>2. Rotation DLC & anti-casse</td><td style="text-align:center; font-weight:bold;">${ev.notes.crit_2} / 5</td></tr>
            <tr><td>3. Fiabilité balisage & prix</td><td style="text-align:center; font-weight:bold;">${ev.notes.crit_3} / 5</td></tr>
            <tr><td>4. Rangement & tenue de la réserve</td><td style="text-align:center; font-weight:bold;">${ev.notes.crit_4} / 5</td></tr>
            <tr><td>5. Productivité & respect des temps</td><td style="text-align:center; font-weight:bold;">${ev.notes.crit_5} / 5</td></tr>
            <tr><td>6. Autonomie & accueil client</td><td style="text-align:center; font-weight:bold;">${ev.notes.crit_6} / 5</td></tr>
          </tbody>
        </table>

        <div class="comments">
          <p><strong>Points forts :</strong> ${escapeHtml(ev.forts || 'Aucun renseigné')}</p>
          <p style="margin-top:10px;"><strong>Axes d'amélioration :</strong> ${escapeHtml(ev.axes || 'Aucun renseigné')}</p>
        </div>

        <div class="footer">
          <span>Chef de Rayon - Gestion Terrain</span>
          <span>Signature Manager : _______________________ &nbsp;&nbsp;&nbsp;&nbsp; Signature ELS : _______________________</span>
        </div>
        <script>window.onload = function() { window.print(); }</script>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  }

  populateEvalElsSelect();
  renderEvalsHistory();
  updateLiveNote20();
    }
  });

  // Also hook into global click events if tabs are switched via app.js
  document.querySelectorAll('#tabs a').forEach(tab => {
    tab.addEventListener('click', () => {
      if (tab.getAttribute('data-tab') === 'terrain') {
        populateElsSelect();
      }
    });
  });
});
