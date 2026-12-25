const KEYS = ['ean','libelle','famille','prix','marge','pcb','ventesHebdo','ventesCatalogue','largeur','facings','modeLivraison','colisPalette'];

// Extended keys if photo is present
const KEYS_EXTENDED = ['photo', 'ean','libelle','famille','prix','marge','pcb','ventesHebdo','ventesCatalogue','largeur','facings','modeLivraison','colisPalette'];

let products = JSON.parse(localStorage.getItem('produits')) || [];
const eanPhotoFetchInProgress = new Set();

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

function estimerLargeurDepuisTexte(text) {
  const normalized = String(text || '')
    .toLocaleLowerCase('fr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const volumeMatches = Array.from(normalized.matchAll(/(\d+(?:[.,]\d+)?)\s*(ml|cl|l|litres?)\b/g));
  const volumesLitres = volumeMatches.map(match => {
    const value = Number(match[1].replace(',', '.'));
    if (match[2] === 'ml') return value / 1000;
    if (match[2] === 'cl') return value / 100;
    return value;
  });
  const hasBottleVolume = volumesLitres.some(volume => volume >= 0.75 && volume <= 2);
  const hasOneLitre = volumesLitres.some(volume => volume >= 0.95 && volume <= 1.05);
  const hasSixUnitPack = /\b(?:pack|lot|paquet)\s*(?:(?:de|of)\s*)?6\b|\b6\s*[x×]\s*\d|\b6\s*(?:bouteilles|flacons|bottles)\b/.test(normalized);

  if (/(grand carton|carton grand format|pack papier|essuie[ -]?tout|essuie main|rouleaux papier|papier toilette grand)/.test(normalized)) return 24;
  if (hasSixUnitPack && hasBottleVolume) return 27;
  if (/(bidon.{0,20}(lessive|detergent|assouplissant)|(lessive|detergent|assouplissant).{0,20}bidon)/.test(normalized)) return 9;
  if (/(bouteille|flacon|bidon)/.test(normalized) && hasBottleVolume) return 9;
  if (/(brique|tetra ?pak|carton.{0,20}1\s*l|1\s*l.{0,20}carton)/.test(normalized) && hasOneLitre) return 10;
  if (/(boite|conserve|bocal)/.test(normalized)) return 10;
  if (/(sachet|paquet|tablette|tube)/.test(normalized)) return 12;
  return null;
}

function largeurDepuisDimensions(produit) {
  function toCentimeters(value, unit) {
    if (value && typeof value === 'object') {
      unit = value.unit || value.uom || unit;
      value = value.value != null ? value.value : value.amount;
    }
    if (typeof value === 'string') {
      const match = value.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?/i);
      if (!match) return null;
      unit = match[2] || unit;
      value = match[1];
    }
    const number = Number(String(value == null ? '' : value).replace(',', '.'));
    if (!(number > 0) || !Number.isFinite(number)) return null;
    const normalizedUnit = String(unit || 'cm').toLowerCase();
    if (normalizedUnit === 'mm') return number / 10;
    if (normalizedUnit === 'm') return number * 100;
    return number;
  }

  const dimensionSets = [produit.product_dimensions, produit.dimensions, produit.packaging_dimensions];
  for (const dimensions of dimensionSets) {
    if (typeof dimensions === 'string') {
      const match = dimensions.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?\s*[x×]/i)
        || dimensions.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m)/i);
      if (match) {
        const trailingUnit = dimensions.match(/\b(mm|cm|m)\b\s*$/i);
        const width = toCentimeters(match[1], match[2] || (trailingUnit && trailingUnit[1]));
        if (width) return width;
      }
    } else if (dimensions && typeof dimensions === 'object') {
      const width = dimensions.width_cm != null ? dimensions.width_cm
        : dimensions.width_mm != null ? dimensions.width_mm
          : dimensions.width != null ? dimensions.width
            : dimensions.x;
      const unit = dimensions.width_mm != null ? 'mm'
        : dimensions.width_cm != null ? 'cm'
          : dimensions.width_unit || dimensions.product_dimensions_unit || dimensions.unit;
      const centimeters = toCentimeters(width, unit);
      if (centimeters) return centimeters;
    }
  }

  const directWidth = produit.width_cm != null ? toCentimeters(produit.width_cm, 'cm')
    : produit.width_mm != null ? toCentimeters(produit.width_mm, 'mm')
      : produit.packaging_width != null ? toCentimeters(produit.packaging_width, produit.width_unit)
        : produit.product_width != null ? toCentimeters(produit.product_width, produit.width_unit)
          : produit.width != null ? toCentimeters(produit.width, produit.width_unit)
            : null;
  return directWidth;
}

async function fetchPhotoForEAN(ean) {
  const endpoints = [
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(ean)}.json`,
    `https://world.openbeautyfacts.org/api/v2/product/${encodeURIComponent(ean)}.json`
  ];
  const result = { photo: '', productData: [] };
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint);
      if (!response.ok) continue;
      const data = await response.json();
      if (data.status !== 1 || !data.product) continue;
      result.productData.push(data.product);
      if (!result.photo) {
        const photo = data.product.image_front_small_url || data.product.image_url;
        if (typeof photo === 'string' && photo.trim()) result.photo = photo.trim();
      }
    } catch (error) {
      console.warn(`Récupération des données impossible pour l'EAN ${ean}.`, error);
    }
  }
  return result;
}

async function autoFetchPhotosEAN() {
  const missingPhotos = products.filter(product => {
    const ean = String(product.ean == null ? '' : product.ean).trim();
    const width = Number(product.largeur);
    const missingWidth = product.largeur == null || product.largeur === '' || !Number.isFinite(width) || width === 0;
    return /^\d{8,}$/.test(ean) && (!product.photo || missingWidth) && !eanPhotoFetchInProgress.has(ean);
  });

  for (let start = 0; start < missingPhotos.length; start += 5) {
    const batch = missingPhotos.slice(start, start + 5);
    batch.forEach(product => eanPhotoFetchInProgress.add(String(product.ean).trim()));
    const results = await Promise.all(batch.map(async product => {
      const ean = String(product.ean).trim();
      try {
        return { ean, data: await fetchPhotoForEAN(ean) };
      } finally {
        eanPhotoFetchInProgress.delete(ean);
      }
    }));

    let updated = false;
    results.forEach(result => {
      const currentProduct = products.find(product => String(product.ean == null ? '' : product.ean).trim() === result.ean);
      if (!currentProduct) return;
      if (!currentProduct.photo && result.data.photo) {
        currentProduct.photo = result.data.photo;
        updated = true;
      }

      const currentWidth = Number(currentProduct.largeur);
      const missingWidth = currentProduct.largeur == null || currentProduct.largeur === '' || !Number.isFinite(currentWidth) || currentWidth === 0;
      if (missingWidth) {
        const apiWidth = result.data.productData.map(largeurDepuisDimensions).find(width => width > 0);
        const apiDescription = result.data.productData.map(productData =>
          [productData.quantity, productData.product_name, productData.product_name_fr, productData.packaging]
            .filter(Boolean)
            .join(' ')
        ).join(' ');
        const estimatedWidth = apiWidth || estimerLargeurDepuisTexte([
          currentProduct.libelle,
          apiDescription
        ].filter(Boolean).join(' '));
        if (estimatedWidth) {
          currentProduct.largeur = estimatedWidth;
          updated = true;
        }
      }
    });
    if (updated) save();
  }
}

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
  autoFetchPhotosEAN();
});

document.getElementById('btn-import').addEventListener('click', () => {
  document.getElementById('file-input').click();
});

document.getElementById('file-input').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const data = new Uint8Array(ev.target.result);
    const wb = XLSX.read(data, {type: 'array'});
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, {header: 1});
    if (!rows.length) return;

    // Detect header row or map columns
    const headers = rows[0].map(h => String(h || '').trim().toLowerCase());
    
    // Helper to find column index for various possible header names
    const findColIndex = (possibleNames) => {
      for (let name of possibleNames) {
        const idx = headers.findIndex(h => h.includes(name));
        if (idx !== -1) return idx;
      }
      return -1;
    };

    const eanIdx = findColIndex(['ean', 'code barre', 'code-barre', 'barcode']);
    const libelleIdx = findColIndex(['libelle', 'libellé', 'nom', 'produit', 'désignation', 'designation', 'description']);

    let enrichedCount = 0;
    let addedCount = 0;

    // Process each row (starting from index 1)
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || !row.length) continue;

      const rawEan = eanIdx !== -1 ? String(row[eanIdx] || '').trim() : '';
      const rawLibelle = libelleIdx !== -1 ? String(row[libelleIdx] || '').trim() : '';

      // Skip row if both EAN and Libellé are empty
      if (!rawEan && !rawLibelle) continue;

      // Build row data object mapped to KEYS or extended keys
      const rowData = {};
      KEYS.forEach((k, i) => {
        let val = row[i];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          rowData[k] = val;
        }
      });

      // Also map via header names if headers exist
      headers.forEach((h, i) => {
        const val = row[i];
        if (val === undefined || val === null || String(val).trim() === '') return;
        if (h.includes('ean') || h.includes('barre')) rowData.ean = String(val).trim();
        else if (h.includes('libelle') || h.includes('libellé') || h.includes('nom') || h.includes('designation') || h.includes('désignation')) rowData.libelle = String(val).trim();
        else if (h.includes('famille') || h.includes('rayon') || h.includes('univers')) rowData.famille = String(val).trim();
        else if (h.includes('prix') || h.includes('achat') || h.includes('vente') || h.includes('tarif')) {
          const num = parseFloat(String(val).replace(',', '.'));
          if (!isNaN(num)) rowData.prix = num;
        }
        else if (h.includes('marge')) {
          const num = parseFloat(String(val).replace(',', '.'));
          if (!isNaN(num)) rowData.marge = num;
        }
        else if (h.includes('pcb') || h.includes('colisage')) {
          const num = parseInt(val);
          if (!isNaN(num)) rowData.pcb = num;
        }
        else if (h.includes('vente') && h.includes('hebdo')) {
          const num = parseInt(val);
          if (!isNaN(num)) rowData.ventesHebdo = num;
        }
        else if (h.includes('vente') && h.includes('catalogue')) {
          const num = parseInt(val);
          if (!isNaN(num)) rowData.ventesCatalogue = num;
        }
        else if (h.includes('largeur') || h.includes('dimension')) {
          const num = parseFloat(String(val).replace(',', '.'));
          if (!isNaN(num)) rowData.largeur = num;
        }
        else if (h.includes('facing')) {
          const num = parseInt(val);
          if (!isNaN(num)) rowData.facings = num;
        }
        else if (h.includes('livraison')) rowData.modeLivraison = String(val).trim();
        else if (h.includes('palette') || h.includes('colis/palette')) {
          const num = parseInt(val);
          if (!isNaN(num)) rowData.colisPalette = num;
        }
      });

      if (rawEan) rowData.ean = rawEan;
      if (rawLibelle) rowData.libelle = rawLibelle;

      // Ensure we have at least ean or libelle identifier
      const eanKey = rowData.ean ? String(rowData.ean).trim() : '';
      const libKey = rowData.libelle ? String(rowData.libelle).trim().toLowerCase() : '';

      if (!eanKey && !libKey) continue;

      // Search existing product in products array by EAN (or Libellé if EAN absent/non-matching)
      let existing = null;
      if (eanKey) {
        existing = products.find(p => String(p.ean || '').trim() === eanKey);
      }
      if (!existing && libKey) {
        existing = products.find(p => String(p.libelle || '').trim().toLowerCase() === libKey);
      }

      if (existing) {
        // Update and complete only fields present in this new file/row
        Object.keys(rowData).forEach(k => {
          if (rowData[k] !== undefined && rowData[k] !== null && String(rowData[k]).trim() !== '') {
            existing[k] = rowData[k];
          }
        });

        // Estimation automatique de la capacité palette si absente
        if (existing.colisPalette == null || existing.colisPalette === '' || isNaN(existing.colisPalette) || existing.colisPalette <= 0) {
          const fam = (existing.famille || '').toLowerCase();
          existing.colisPalette = (fam.includes('boisson') || fam.includes('liquide')) ? 40 : 60;
        }

        enrichedCount++;
      } else {
        // Add new product
        const newProd = {...rowData};
        if (newProd.colisPalette == null || newProd.colisPalette === '' || isNaN(newProd.colisPalette) || newProd.colisPalette <= 0) {
          const fam = (newProd.famille || '').toLowerCase();
          newProd.colisPalette = (fam.includes('boisson') || fam.includes('liquide')) ? 40 : 60;
        }
        products.push(newProd);
        addedCount++;
      }
    }

    save();
    autoFetchPhotosEAN();
    alert(`Fusion terminée : ${enrichedCount} articles enrichis/croisés, ${addedCount} nouveaux articles ajoutés.`);
  };
  reader.readAsArrayBuffer(file);
});


render();
autoFetchPhotosEAN();
