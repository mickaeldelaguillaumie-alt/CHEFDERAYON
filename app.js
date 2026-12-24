const KEYS = ['ean','libelle','famille','prix','marge','pcb','ventesHebdo','ventesCatalogue','largeur','facings','modeLivraison','colisPalette'];

// Extended keys if photo is present
const KEYS_EXTENDED = ['photo', 'ean','libelle','famille','prix','marge','pcb','ventesHebdo','ventesCatalogue','largeur','facings','modeLivraison','colisPalette'];

let products = JSON.parse(localStorage.getItem('produits')) || [];

const tabsNav = document.getElementById('tabs');
tabsNav.addEventListener('click', e => {
  if (e.target.tagName !== 'A') return;
  e.preventDefault();
  tabsNav.querySelectorAll('a').forEach(a => a.classList.remove('active'));
  e.target.classList.add('active');
  document.querySelectorAll('.tab').forEach(t => (t.style.display = 'none'));
  document.getElementById('tab-' + e.target.dataset.tab).style.display = 'block';
});

const render = (filter = '') => {
  const tbody = document.querySelector('#products-table tbody');
  tbody.innerHTML = '';
  const f = filter.toLowerCase();
  products.filter(p => JSON.stringify(p).toLowerCase().includes(f)).forEach(p => {
    const tr = document.createElement('tr');
    
    // Photo column
    const photoTd = document.createElement('td');
    if (p.photo) {
      photoTd.innerHTML = `<img src="${p.photo}" alt="produit" style="width:40px; height:40px; object-fit:cover; border-radius:4px;" title="${p.libelle || ''}">`;
    } else {
      photoTd.innerHTML = `<span style="color:#aaa; font-size:0.75rem;">Aucune</span>`;
    }
    tr.appendChild(photoTd);

    // Render columns
    KEYS.forEach(k => {
      const td = document.createElement('td');
      if (k === 'modeLivraison') {
        const select = document.createElement('select');
        select.innerHTML = `
          <option value="Colis" ${p.modeLivraison==='Colis'||!p.modeLivraison?'selected':''}>Colis</option>
          <option value="Palette" ${p.modeLivraison==='Palette'?'selected':''}>Palette</option>
        `;
        select.addEventListener('change', e => {
          p.modeLivraison = e.target.value;
          save();
        });
        td.appendChild(select);
      } else if (k === 'colisPalette') {
        const input = document.createElement('input');
        input.type = 'number';
        input.value = p.colisPalette != null ? p.colisPalette : 60;
        input.style.width = '60px';
        input.addEventListener('change', e => {
          const val = parseInt(e.target.value);
          if (!isNaN(val)) {
            p.colisPalette = val;
            save();
          }
        });
        td.appendChild(input);
      } else {
        td.textContent = p[k] != null ? p[k] : '';
      }
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
};

const save = () => {
  localStorage.setItem('produits', JSON.stringify(products));
  render(document.getElementById('search').value);
};

document.getElementById('search').addEventListener('input', e => render(e.target.value));

const EXAMPLE = [
  {ean:'3270190000001',libelle:'Lait demi-écrémé 1L',famille:'Produits laitiers',prix:0.89,marge:18,pcb:6,ventesHebdo:450,ventesCatalogue:400,largeur:7,facings:4,modeLivraison:'Palette',colisPalette:60},
  {ean:'3270190000002',libelle:'Baguette de tradition',famille:'Boulangerie',prix:1.10,marge:22,pcb:1,ventesHebdo:2000,ventesCatalogue:1800,largeur:28,facings:6,modeLivraison:'Colis',colisPalette:60},
  {ean:'3270190000003',libelle:'Jambon cuit tranché 200g',famille:'Charcuterie',prix:2.45,marge:30,pcb:8,ventesHebdo:150,ventesCatalogue:140,largeur:5,facings:3,modeLivraison:'Colis',colisPalette:60},
  {ean:'3270190000004',libelle:'Coca-Cola 1.5L',famille:'Boissons',prix:1.99,marge:25,pcb:6,ventesHebdo:320,ventesCatalogue:300,largeur:9,facings:4,modeLivraison:'Palette',colisPalette:60},
  {ean:'3270190000005',libelle:'Pâtes 500g',famille:'Épicerie',prix:0.95,marge:28,pcb:24,ventesHebdo:280,ventesCatalogue:250,largeur:4,facings:3,modeLivraison:'Colis',colisPalette:60},
  {ean:'3270190000006',libelle:'Pommes de terre 2kg',famille:'Fruits & légumes',prix:1.79,marge:15,pcb:10,ventesHebdo:180,ventesCatalogue:160,largeur:6,facings:3,modeLivraison:'Palette',colisPalette:50},
  {ean:'3270190000007',libelle:'Fromage Emmental 300g',famille:'Produits laitiers',prix:4.20,marge:35,pcb:12,ventesHebdo:90,ventesCatalogue:85,largeur:5,facings:2,modeLivraison:'Colis',colisPalette:60},
  {ean:'3270190000008',libelle:'Escalope de poulet 300g',famille:'Boucherie',prix:5.90,marge:40,pcb:10,ventesHebdo:110,ventesCatalogue:100,largeur:5,facings:3,modeLivraison:'Colis',colisPalette:60},
  {ean:'3270190000009',libelle:'Yaourt nature 4x125g',famille:'Produits laitiers',prix:1.35,marge:20,pcb:6,ventesHebdo:220,ventesCatalogue:200,largeur:4,facings:3,modeLivraison:'Palette',colisPalette:80},
  {ean:'3270190000010',libelle:'Café moulu 250g',famille:'Épicerie',prix:3.75,marge:32,pcb:20,ventesHebdo:75,ventesCatalogue:70,largeur:3,facings:2,modeLivraison:'Colis',colisPalette:60}
];

document.getElementById('btn-example').addEventListener('click', () => {
  products = EXAMPLE.map(r => {
    const p = {...r};
    if (p.colisPalette == null || p.colisPalette <= 0) {
      const fam = (p.famille || '').toLowerCase();
      p.colisPalette = (fam.includes('boisson') || fam.includes('liquide')) ? 40 : 60;
    }
    return p;
  });
  save();
});

document.getElementById('btn-import').addEventListener('click', () => {
  document.getElementById('file-input').click();
});

document.getElementById('file-input').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
// Bouton Open Food Facts EAN API
document.getElementById('btn-ean-api').addEventListener('click', async () => {
  if (!products.length) {
    alert("Aucun produit dans la base. Veuillez d'abord charger les données d'exemple ou importer un fichier.");
    return;
  }

  const btn = document.getElementById('btn-ean-api');
  const originalText = btn.textContent;
  btn.disabled = true;
  
  let updatedCount = 0;
  let totalProcessed = 0;

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const ean = String(p.ean || '').trim();
    if (!ean || ean.length < 8) continue;

    totalProcessed++;
    btn.textContent = `Interrogation Open Food Facts (${totalProcessed}/${products.length})...`;

    try {
      const res = await fetch(`https://world.openfoodfacts.org/api/v0/product/${ean}.json`);
      if (!res.ok) continue;
      const data = await res.json();
      
      if (data.status === 1 && data.product) {
        const prod = data.product;
        let changed = false;

        // Photo
        if (!p.photo && (prod.image_front_url || prod.image_url)) {
          p.photo = prod.image_front_url || prod.image_url;
          changed = true;
        }

        // Libellé si manquant ou générique
        if ((!p.libelle || p.libelle.startsWith('Produit')) && (prod.product_name || prod.product_name_fr)) {
          p.libelle = prod.product_name_fr || prod.product_name;
          changed = true;
        }

        // Emballage / Dimensions (largeur cm) estimées intelligemment
        if (!p.largeur || p.largeur <= 0 || p.largeur == 5) {
          let estimatedWidth = 7; // défaut
          const quantityStr = (prod.quantity || '').toLowerCase();
          
          // Parse quantity string e.g. "500 g", "1 L", "1.5 kg", "6 x 33 cl"
          if (quantityStr) {
            if (quantityStr.includes('kg')) {
              const val = parseFloat(quantityStr.replace(',', '.'));
              if (!isNaN(val)) estimatedWidth = Math.max(5, Math.round(val * 12));
            } else if (quantityStr.includes(' g') || quantityStr.endsWith('g')) {
              const val = parseFloat(quantityStr.replace(',', '.'));
              if (!isNaN(val)) estimatedWidth = Math.max(3, Math.round((val / 100) * 1.5));
            } else if (quantityStr.includes('cl') || quantityStr.includes('ml')) {
              const val = parseFloat(quantityStr.replace(',', '.'));
              if (!isNaN(val)) estimatedWidth = Math.max(4, Math.round((val / 100) * 1.2));
            } else if (quantityStr.includes(' l') || quantityStr.endsWith('l')) {
              const val = parseFloat(quantityStr.replace(',', '.'));
              if (!isNaN(val)) estimatedWidth = Math.max(5, Math.round(val * 8));
            }
          }

          // Si quantite non parse, estimation par grammage ou type de produit
          if (estimatedWidth === 7 && prod.product_quantity) {
            const pq = parseFloat(prod.product_quantity);
            if (!isNaN(pq) && pq > 0) {
              estimatedWidth = Math.max(3, Math.round(Math.pow(pq, 0.33) * 2));
            }
          }

          p.largeur = estimatedWidth;
          changed = true;
        }

        // Facings par défaut si absents
        if (!p.facings || p.facings <= 0) {
          p.facings = 3;
          changed = true;
        }

        if (changed) {
          updatedCount++;
        }
      }
    } catch (err) {
      console.warn(`Erreur EAN ${ean}:`, err);
    }

    // Petite pause pour ne pas saturer l'API
    await new Promise(r => setTimeout(r, 250));
  }

  save();
  btn.disabled = false;
  btn.textContent = originalText;
  alert(`Mise à jour Open Food Facts terminée !\n${updatedCount} produits enrichis (photos, dimensions, emballages).`);
});

  reader.onload = ev => {
    const data = new Uint8Array(ev.target.result);
    const wb = XLSX.read(data, {type: 'array'});
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, {header: 1});
    if (!rows.length) return;
    const imported = rows.slice(1).map(row => {
      const obj = {};
      KEYS.forEach((k, i) => { obj[k] = row[i]; });
      // 2. Estimation automatique de la capacité palette si la colonne n'est pas remplie
      if (obj.colisPalette == null || obj.colisPalette === '' || isNaN(obj.colisPalette) || obj.colisPalette <= 0) {
        const fam = (obj.famille || '').toLowerCase();
        if (fam.includes('boisson') || fam.includes('liquide')) {
          obj.colisPalette = 40;
        } else {
          obj.colisPalette = 60;
        }
      }
      return obj;
    }).filter(o => o.ean);
    products = [...products, ...imported];
    save();
  };
  reader.readAsArrayBuffer(file);
});

render();
