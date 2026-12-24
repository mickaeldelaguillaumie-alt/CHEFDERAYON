// Module 4 & 5: Équipe ELS, Négociation Fournisseurs & Photos/PDF

let elsCollaborateurs = JSON.parse(localStorage.getItem('els_collaborateurs')) || [
  { id: 'c1', prenom: 'Thomas', heures: 35, coutHoraire: 18.5 },
  { id: 'c2', prenom: 'Sarah', heures: 28, coutHoraire: 17.0 }
];

let negoAccords = JSON.parse(localStorage.getItem('nego_accords')) || [
  { id: 'a1', fournisseur: 'Marque Nationale A', lineairePct: 22, ca: 12500, gain: 850, duree: 4, statut: 'Signé' }
];

let supportPhotos = JSON.parse(localStorage.getItem('support_photos')) || {};

function initEquipeNegoTab() {
  renderELSCollaborateurs();
  renderELSFamilleTable();
  setupSimulateur();
  renderAccordsTable();
  renderPhotosSupportsTab();
  setupPrintButton();
}

function renderELSCollaborateurs() {
  const tbody = document.querySelector('#els-table tbody');
  if (!tbody) return;
  tbody.innerHTML = '';
  elsCollaborateurs.forEach(c => {
    const coutHebdo = c.heures * c.coutHoraire;
    const tr = document.createElement('tr');
    tr.style.borderBottom = '1px solid #e2e8f0';
    tr.innerHTML = `
      <td style="padding:8px; font-weight:500;">${c.prenom}</td>
      <td style="padding:8px;">${c.heures} h</td>
      <td style="padding:8px;">${c.coutHoraire.toFixed(2)} €/h</td>
      <td style="padding:8px; font-weight:600; color:#0f3d66;">${coutHebdo.toFixed(2)} €</td>
      <td style="padding:8px;"><button class="btn-del-els" data-id="${c.id}" style="background:#fee2e2; color:#b91c1c; border:none; padding:3px 8px; border-radius:4px; cursor:pointer;">Supprimer</button></td>
    `;
    tbody.appendChild(tr);
  });
  document.querySelectorAll('.btn-del-els').forEach(btn => {
    btn.addEventListener('click', e => {
      elsCollaborateurs = elsCollaborateurs.filter(x => x.id !== e.target.dataset.id);
      saveELS();
    });
  });
}

const btnAddEls = document.getElementById('btn-add-els');
if (btnAddEls) {
  btnAddEls.addEventListener('click', () => {
    const prenom = document.getElementById('els-prenom').value.trim();
    const heures = parseFloat(document.getElementById('els-heures').value);
    const cout = parseFloat(document.getElementById('els-cout').value);
    if (!prenom || isNaN(heures) || isNaN(cout)) { alert("Veuillez remplir tous les champs."); return; }
    elsCollaborateurs.push({ id: 'c_' + Date.now(), prenom, heures, coutHoraire: cout });
    document.getElementById('els-prenom').value = '';
    document.getElementById('els-heures').value = '';
    document.getElementById('els-cout').value = '';
    saveELS();
  });
}

function saveELS() {
  localStorage.setItem('els_collaborateurs', JSON.stringify(elsCollaborateurs));
  renderELSCollaborateurs();
  renderELSFamilleTable();
}

function renderELSFamilleTable() {
  const tbody = document.querySelector('#els-famille-table tbody');
  if (!tbody) return;
  tbody.innerHTML = '';
  const storedProducts = JSON.parse(localStorage.getItem('produits')) || [];
  const famillesMap = {};
  storedProducts.forEach(p => {
    const fam = p.famille || 'Autre';
    if (!famillesMap[fam]) famillesMap[fam] = { ca: 0, marge: 0 };
    const ca = (p.ventesHebdo || 100) * (p.prix || 1);
    const marge = ca * ((p.marge || 25) / 100);
    famillesMap[fam].ca += ca;
    famillesMap[fam].marge += marge;
  });
  const totalCoutSalarial = elsCollaborateurs.reduce((acc, c) => acc + (c.heures * c.coutHoraire), 0);
  const totalHeures = elsCollaborateurs.reduce((acc, c) => acc + c.heures, 0);
  const familles = Object.keys(famillesMap);
  if (!familles.length) familles.push('Produits laitiers', 'Boulangerie', 'Charcuterie', 'Boissons', 'Épicerie', 'Fruits & légumes');

  familles.forEach(famille => {
    const data = famillesMap[famille] || { ca: 5000, marge: 1250 };
    const pct = Math.round(100 / familles.length);
    const coutSalFam = totalCoutSalarial * (pct / 100);
    const heuresFam = totalHeures * (pct / 100);
    const fpCa = data.ca > 0 ? (coutSalFam / data.ca) * 100 : 0;
    const prod = heuresFam > 0 ? data.ca / heuresFam : 0;
    const margeNette = data.marge - coutSalFam;

    const tr = document.createElement('tr');
    tr.style.borderBottom = '1px solid #e2e8f0';
    tr.innerHTML = `
      <td style="padding:8px; font-weight:600; color:#0f3d66;">${famille}</td>
      <td style="padding:8px;">${Math.round(data.ca).toLocaleString()} €</td>
      <td style="padding:8px;">${Math.round(coutSalFam).toLocaleString()} €</td>
      <td style="padding:8px; font-weight:600; color:${fpCa > 12 ? '#dc2626' : '#16a34a'}">${fpCa.toFixed(1)} %</td>
      <td style="padding:8px; font-weight:600;">${Math.round(prod)} €/h</td>
      <td style="padding:8px;">${Math.round(data.marge).toLocaleString()} €</td>
      <td style="padding:8px; font-weight:bold; color:${margeNette >= 0 ? '#16a34a' : '#dc2626'}">${Math.round(margeNette).toLocaleString()} €</td>
    `;
    tbody.appendChild(tr);
  });
}


function setupSimulateur() {
  const btnRun = document.getElementById('btn-run-sim');
  if (btnRun) {
    btnRun.onclick = () => {
      const fournisseur = document.getElementById('sim-fournisseur').value;
      const ca = parseFloat(document.getElementById('sim-ca').value) || 5000;
      const margePct = parseFloat(document.getElementById('sim-marge-pct').value) || 25;
      const gratuites = parseFloat(document.getElementById('sim-gratuites').value) || 0;
      const remise = parseFloat(document.getElementById('sim-remise').value) || 0;
      const budgetTg = parseFloat(document.getElementById('sim-budget-tg').value) || 0;
      const duree = parseInt(document.getElementById('sim-duree').value) || 3;

      const margeInit = ca * (margePct / 100);
      const gainRemise = ca * (remise / 100);
      const gainGrat = gratuites * (ca / 1000) * 15;
      const gainTotal = gainRemise + gainGrat + budgetTg;
      const nouvelleMarge = margeInit + gainTotal;
      const nouvellePct = (nouvelleMarge / ca) * 100;

      document.getElementById('sim-results').innerHTML = `
        <strong>Fournisseur :</strong> ${fournisseur} (${duree} sem)<br>
        • CA : <strong>${ca.toLocaleString()} €</strong> | Marge Init : ${Math.round(margeInit)} € (${margePct}%)<br>
        • Gain Nego Total : <strong>+${Math.round(gainTotal)} €</strong><br>
        • <strong>Nouvelle Marge : ${Math.round(nouvelleMarge)} € (${nouvellePct.toFixed(1)} %)</strong>
      `;
      window.lastSimulation = { fournisseur, ca, gain: Math.round(gainTotal), duree, statut: 'Signé' };
    };
  }

  const btnSaveAccord = document.getElementById('btn-save-accord');
  if (btnSaveAccord) {
    btnSaveAccord.onclick = () => {
      if (!window.lastSimulation) { alert("Lancez d'abord une simulation."); return; }
      negoAccords.push({ id: 'a_' + Date.now(), ...window.lastSimulation, lineairePct: 20 });
      localStorage.setItem('nego_accords', JSON.stringify(negoAccords));
      renderAccordsTable();
      alert("Accord enregistré !");
    };
  }
}

function renderAccordsTable() {
  const tbody = document.querySelector('#accords-table tbody');
  if (!tbody) return;
  tbody.innerHTML = '';
  negoAccords.forEach(a => {
    const tr = document.createElement('tr');
    tr.style.borderBottom = '1px solid #e2e8f0';
    tr.innerHTML = `
      <td style="padding:8px; font-weight:600; color:#0f3d66;">${a.fournisseur}</td>
      <td style="padding:8px;">${a.lineairePct} %</td>
      <td style="padding:8px;">${a.ca.toLocaleString()} €</td>
      <td style="padding:8px; font-weight:600; color:#16a34a;">+${a.gain} €</td>
      <td style="padding:8px;">${a.duree} sem</td>
      <td style="padding:8px;"><span style="background:#dcfce7; color:#166534; padding:2px 8px; border-radius:4px; font-size:0.75rem; font-weight:bold;">${a.statut}</span></td>
      <td style="padding:8px;"><button class="btn-del-accord" data-id="${a.id}" style="background:#fee2e2; color:#b91c1c; border:none; padding:3px 8px; border-radius:4px; cursor:pointer;">Supprimer</button></td>
    `;
    tbody.appendChild(tr);
  });
  document.querySelectorAll('.btn-del-accord').forEach(btn => {
    btn.addEventListener('click', e => {
      negoAccords = negoAccords.filter(x => x.id !== e.target.dataset.id);
      localStorage.setItem('nego_accords', JSON.stringify(negoAccords));
      renderAccordsTable();
    });
  });
}

function renderPhotosSupportsTab() {
  const container = document.getElementById('photos-supports-container');
  if (!container) return;
  container.innerHTML = '';
  const list = [
    { id: 's1', nom: 'TG Tête de Gondole 1 (Promo)' },
    { id: 's2', nom: 'Îlot Palette Centrale' },
    { id: 'r1', nom: 'Gondole Rayon Permanent' }
  ];
  list.forEach(s => {
    const url = supportPhotos[s.id] || '';
    const card = document.createElement('div');
    card.style.cssText = 'background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:12px; display:flex; flex-direction:column; gap:8px;';
    card.innerHTML = `
      <div style="font-weight:600; color:#0f3d66;">📍 ${s.nom}</div>
      <div style="width:100%; height:120px; background:#f1f5f9; border:1px dashed #cbd5e1; border-radius:6px; display:flex; align-items:center; justify-content:center; overflow:hidden;">
        ${url ? `<img src="${url}" alt="" style="width:100%; height:100%; object-fit:cover;">` : `<span style="color:#94a3b8; font-size:0.8rem;">Aucune photo</span>`}
      </div>
      <input type="text" class="support-photo-url" data-id="${s.id}" placeholder="URL de la photo..." value="${url}" style="width:100%; padding:4px; font-size:0.8rem; border:1px solid #ccc; border-radius:4px;">
    `;
    container.appendChild(card);
  });
  document.querySelectorAll('.support-photo-url').forEach(inp => {
    inp.addEventListener('input', e => {
      supportPhotos[e.target.dataset.id] = e.target.value.trim();
      localStorage.setItem('support_photos', JSON.stringify(supportPhotos));
    });
  });
}

function setupPrintButton() {
  const btn = document.getElementById('btn-print-pdf');
  if (btn) btn.onclick = () => window.print();
}

const eqTab = document.querySelector('#tabs a[data-tab="equipe"]');
if (eqTab) eqTab.addEventListener('click', initEquipeNegoTab);
const phTab = document.querySelector('#tabs a[data-tab="photos-pdf"]');
if (phTab) phTab.addEventListener('click', renderPhotosSupportsTab);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initEquipeNegoTab);
} else {
  initEquipeNegoTab();
}
