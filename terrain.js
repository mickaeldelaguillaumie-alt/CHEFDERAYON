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
