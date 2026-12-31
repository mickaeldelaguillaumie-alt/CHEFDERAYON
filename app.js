const KEYS = ['ean','libelle','famille','pa','prix','marge','pcb','ventesHebdo','ventesCatalogue','largeur','profondeur','facings','modeLivraison','colisPalette'];

// Extended keys if photo is present
const KEYS_EXTENDED = ['photo', 'ean','libelle','famille','pa','prix','marge','pcb','ventesHebdo','ventesCatalogue','largeur','profondeur','facings','modeLivraison','colisPalette'];

function parseNumber(val) {
  if (val === undefined || val === null) return NaN;
  if (typeof val === 'number') return val;
  const clean = String(val).replace(/\s/g, '').replace(',', '.');
  const num = parseFloat(clean);
  return num;
}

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
    photoTd.style.cssText = 'position:relative; overflow:visible; text-align:center; vertical-align:middle;';
    if (p.photo) {
      const image = document.createElement('img');
      image.src = p.photo;
      image.alt = p.libelle || 'Photo du produit';
      image.title = 'Cliquer pour agrandir';
      image.tabIndex = 0;
      image.setAttribute('role', 'button');
      image.style.cssText = 'width:64px; height:64px; object-fit:contain; background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:3px; box-sizing:border-box; cursor:zoom-in; transition:transform .15s ease; transform-origin:left center; position:relative;';
      image.addEventListener('mouseenter', () => {
        image.style.transform = 'scale(2.25)';
        image.style.zIndex = '10';
      });
      image.addEventListener('mouseleave', () => {
        image.style.transform = '';
        image.style.zIndex = '';
      });
      image.addEventListener('click', () => ouvrirApercuPhoto(p.photo, p.libelle || 'Photo du produit'));
      image.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          ouvrirApercuPhoto(p.photo, p.libelle || 'Photo du produit');
        }
      });
      image.addEventListener('error', () => photoTd.replaceChildren(creerFallbackPhoto(p)));
      photoTd.appendChild(image);
    } else {
      photoTd.appendChild(creerFallbackPhoto(p));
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

function polePhotoProduit(product) {
  const text = `${String(product && product.famille || '')} ${String(product && product.libelle || '')}`
    .toLocaleLowerCase('fr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (/\b(dph|droguerie|parfumerie|papier|lessive|hygiene|entretien|solaire|dentifrice|deodorant)\b/.test(text)) return '🟩';
  if (/\b(liquide|boisson|eau|eaux|soda|cola|soft|jus|sirop|limonade|biere|vin|rose|champagne|spiritueux|whisky)\b/.test(text)) return '🟦';
  return '🟨';
}

function creerFallbackPhoto(product) {
  const fallback = document.createElement('span');
  fallback.textContent = polePhotoProduit(product);
  fallback.setAttribute('aria-label', `Visuel indisponible — pôle ${fallback.textContent}`);
  fallback.title = 'Visuel produit indisponible';
  fallback.style.cssText = 'display:inline-flex; align-items:center; justify-content:center; width:64px; height:64px; box-sizing:border-box; background:#fff; border:1px solid #cbd5e1; border-radius:8px; color:#64748b; font-size:1.55rem;';
  return fallback;
}

function ouvrirApercuPhoto(source, label) {
  const overlay = document.createElement('div');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `Aperçu photo : ${label}`);
  overlay.style.cssText = 'position:fixed; inset:0; z-index:10000; display:flex; align-items:center; justify-content:center; padding:24px; background:rgba(15,23,42,.78); cursor:zoom-out;';
  const image = document.createElement('img');
  image.src = source;
  image.alt = label;
  image.style.cssText = 'max-width:min(92vw,1000px); max-height:90vh; object-fit:contain; padding:8px; box-sizing:border-box; border:1px solid #cbd5e1; border-radius:10px; background:#fff; cursor:default; box-shadow:0 12px 40px #0006;';
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKeyDown);
  };
  const onKeyDown = event => {
    if (event.key === 'Escape') close();
  };
  overlay.addEventListener('click', event => {
    if (event.target === overlay) close();
  });
  image.addEventListener('click', event => event.stopPropagation());
  overlay.appendChild(image);
  document.body.appendChild(overlay);
  document.addEventListener('keydown', onKeyDown);
}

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
  const fields = [
    'image_front_small_url',
    'image_front_url',
    'image_url',
    'product_name',
    'quantity',
    'product_dimensions',
    'dimensions',
    'packaging_dimensions',
    'width_cm',
    'width_mm',
    'packaging_width',
    'product_width',
    'width',
    'width_unit'
  ].join(',');
  const endpoints = [
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(ean)}.json?fields=${encodeURIComponent(fields)}`,
    `https://world.openbeautyfacts.org/api/v2/product/${encodeURIComponent(ean)}.json?fields=${encodeURIComponent(fields)}`
  ];
  const result = { photo: '', productData: [] };
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint);
      if (!response.ok) continue;
      const data = await response.json();
      if (data.status !== 1 || !data.product) continue;
      result.productData.push(data.product);
      const photo = data.product.image_front_small_url
        || data.product.image_front_url
        || data.product.image_url;
      if (typeof photo === 'string' && photo.trim()) {
        result.photo = photo.trim();
        break;
      }
    } catch (error) {
      console.warn(`Récupération des données impossible pour l'EAN ${ean}.`, error);
    }
  }
  return result;
}

async function autoFetchPhotosEAN(options = {}) {
  const forcePhotos = options.forcePhotos === true;
  const candidates = new Map();
  products.forEach(product => {
    const cleanEan = String(product.ean || '').replace(/\D/g, '');
    const width = Number(product.largeur);
    const missingWidth = product.largeur == null || product.largeur === '' || !Number.isFinite(width) || width === 0;
    if (/^\d{8,}$/.test(cleanEan)
      && (forcePhotos || !product.photo || missingWidth)
      && !eanPhotoFetchInProgress.has(cleanEan)
      && !candidates.has(cleanEan)) {
      candidates.set(cleanEan, product);
    }
  });
  const missingPhotos = Array.from(candidates, ([ean, product]) => ({ ean, product }));

  for (let start = 0; start < missingPhotos.length; start += 5) {
    const batch = missingPhotos.slice(start, start + 5);
    batch.forEach(({ ean }) => eanPhotoFetchInProgress.add(ean));
    const results = await Promise.all(batch.map(async ({ ean }) => {
      try {
        return { ean, data: await fetchPhotoForEAN(ean) };
      } finally {
        eanPhotoFetchInProgress.delete(ean);
      }
    }));

    let updated = false;
    results.forEach(result => {
      const currentProduct = products.find(product =>
        String(product.ean || '').replace(/\D/g, '') === result.ean
      );
      if (!currentProduct) return;
      if ((forcePhotos || !currentProduct.photo) && result.data.photo) {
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

const loadEanPhotosButton = document.createElement('button');
loadEanPhotosButton.type = 'button';
loadEanPhotosButton.textContent = '🖼️ Charger Photos EAN';
loadEanPhotosButton.style.cssText = 'margin:8px 0; padding:9px 14px; border:0; border-radius:6px; color:#fff; background:#2563eb; font-weight:700; cursor:pointer;';
loadEanPhotosButton.addEventListener('click', () => {
  autoFetchPhotosEAN({ forcePhotos: true });
});
const productsTable = document.getElementById('products-table');
if (productsTable && productsTable.parentElement) {
  productsTable.parentElement.insertBefore(loadEanPhotosButton, productsTable);
} else {
  console.error('Impossible d’ajouter le bouton de chargement des photos EAN : tableau produits introuvable.');
}

const EXAMPLE = [
  {ean:'3274080005003',libelle:'Eau Minérale Cristaline 6x1.5L',famille:'Liquides - Eaux',pa:1.45,prix:1.95,ventesHebdo:210,pcb:1,colisPalette:84,largeur:27,profondeur:18,modeLivraison:'Palette'},
  {ean:'3068320115160',libelle:'Eau Gazeuse Perrier 6x1L',famille:'Liquides - Eaux',pa:3.40,prix:4.65,ventesHebdo:95,pcb:1,colisPalette:72,largeur:26,profondeur:18,modeLivraison:'Palette'},
  {ean:'5449000000996',libelle:'Cola Coca-Cola 6x1.5L',famille:'Liquides - Softs',pa:6.40,prix:8.50,ventesHebdo:130,pcb:1,colisPalette:60,largeur:27,profondeur:18,modeLivraison:'Palette'},
  {ean:'3124480191182',libelle:'Orangina Pack 6x1.5L',famille:'Liquides - Softs',pa:5.90,prix:7.90,ventesHebdo:75,pcb:1,colisPalette:60,largeur:27,profondeur:18,modeLivraison:'Palette'},
  {ean:'3502110009449',libelle:"Pur Jus d'Orange Tropicana 1L",famille:'Liquides - Jus',pa:1.85,prix:2.89,ventesHebdo:54,pcb:6,colisPalette:80,largeur:9,profondeur:9,modeLivraison:'Colis'},
  {ean:'3092718637033',libelle:'Sirop Teisseire Menthe 75cl',famille:'Liquides - Sirops',pa:2.45,prix:3.85,ventesHebdo:48,pcb:6,colisPalette:80,largeur:8,profondeur:8,modeLivraison:'Colis'},
  {ean:'3119780259625',libelle:'Bière Blonde Heineken 20x25cl',famille:'Liquides - Bières',pa:10.20,prix:13.90,ventesHebdo:85,pcb:1,colisPalette:48,largeur:32,profondeur:25,modeLivraison:'Palette'},
  {ean:'3080216052762',libelle:'Bière 1664 Blonde 12x25cl',famille:'Liquides - Bières',pa:6.80,prix:9.50,ventesHebdo:52,pcb:1,colisPalette:60,largeur:24,profondeur:18,modeLivraison:'Colis'},
  {ean:'3254381020304',libelle:'Rosé Côtes de Provence AOC 75cl',famille:'Liquides - Vins & Rosés',pa:4.30,prix:6.90,ventesHebdo:72,pcb:6,colisPalette:75,largeur:8,profondeur:8,modeLivraison:'Colis'},
  {ean:'3185370729977',libelle:'Champagne Brut Grande Marque 75cl',famille:'Liquides - Champagnes',pa:18.50,prix:26.90,ventesHebdo:24,pcb:6,colisPalette:60,largeur:9,profondeur:9,modeLivraison:'Colis'},
  {ean:'5000299223017',libelle:'Whisky Écossais 70cl',famille:'Liquides - Spiritueux',pa:11.40,prix:15.90,ventesHebdo:30,pcb:6,colisPalette:70,largeur:9,profondeur:8,modeLivraison:'Colis'},
  {ean:'3168930010265',libelle:"Chips Lay's Nature Familiale 250g",famille:'Épicerie - Apéritif',pa:1.35,prix:2.25,ventesHebdo:75,pcb:15,colisPalette:40,largeur:18,profondeur:10,modeLivraison:'Colis'},
  {ean:'3017760000109',libelle:'Biscuits Apéritif Tuc Original 3x100g',famille:'Épicerie - Apéritif',pa:1.65,prix:2.69,ventesHebdo:60,pcb:12,colisPalette:60,largeur:16,profondeur:6,modeLivraison:'Colis'},
  {ean:'3250391234561',libelle:'Tapenade Noire Provence 180g',famille:'Épicerie - Provence',pa:2.10,prix:3.65,ventesHebdo:36,pcb:12,colisPalette:90,largeur:7,profondeur:7,modeLivraison:'Colis'},
  {ean:'3038350013101',libelle:'Pâtes Penne Rigate Panzani 500g',famille:'Épicerie - Pâtes & Riz',pa:0.72,prix:1.25,ventesHebdo:90,pcb:18,colisPalette:55,largeur:11,profondeur:7,modeLivraison:'Colis'},
  {ean:'3038352880305',libelle:'Sauce Tomate Basilic 400g',famille:'Épicerie - Condiments',pa:1.15,prix:1.95,ventesHebdo:60,pcb:12,colisPalette:72,largeur:8,profondeur:8,modeLivraison:'Colis'},
  {ean:'3046920029759',libelle:"Huile d'Olive Vierge Extra 1L",famille:'Épicerie - Huiles',pa:6.20,prix:9.40,ventesHebdo:42,pcb:6,colisPalette:80,largeur:9,profondeur:9,modeLivraison:'Colis'},
  {ean:'3017620422003',libelle:'Pâte à Tartiner Nutella 750g',famille:'Épicerie - Petit-Déjeuner',pa:3.20,prix:4.95,ventesHebdo:60,pcb:12,colisPalette:60,largeur:11,profondeur:9,modeLivraison:'Colis'},
  {ean:'3155251205319',libelle:'Café Moulu Carte Noire 2x250g',famille:'Épicerie - Petit-Déjeuner',pa:4.10,prix:6.35,ventesHebdo:48,pcb:12,colisPalette:50,largeur:14,profondeur:8,modeLivraison:'Colis'},
  {ean:'3045320001570',libelle:'Confiture Fraise Bonne Maman 370g',famille:'Épicerie - Petit-Déjeuner',pa:1.65,prix:2.65,ventesHebdo:48,pcb:12,colisPalette:75,largeur:8,profondeur:8,modeLivraison:'Colis'},
  {ean:'7622210449283',libelle:'Biscuits Prince Chocolat 300g',famille:'Épicerie - Biscuits',pa:1.15,prix:1.89,ventesHebdo:72,pcb:18,colisPalette:50,largeur:15,profondeur:6,modeLivraison:'Colis'},
  {ean:'3046920022651',libelle:'Tablette Chocolat Noir Lindt 70%',famille:'Épicerie - Chocolats',pa:1.45,prix:2.39,ventesHebdo:60,pcb:20,colisPalette:80,largeur:9,profondeur:2,modeLivraison:'Colis'},
  {ean:'3083680085304',libelle:'Maïs Doux Bonduelle 3x140g',famille:'Épicerie - Conserves',pa:1.75,prix:2.79,ventesHebdo:48,pcb:12,colisPalette:65,largeur:21,profondeur:7,modeLivraison:'Colis'},
  {ean:'3014260284923',libelle:'Essuie-Tout Okay Pack 12 Rouleaux',famille:'DPH - Papier',pa:4.90,prix:7.50,ventesHebdo:65,pcb:1,colisPalette:36,largeur:28,profondeur:22,modeLivraison:'Colis'},
  {ean:'3160040112345',libelle:'Papier Toilette Lotus 18 Rouleaux',famille:'DPH - Papier',pa:5.40,prix:8.40,ventesHebdo:58,pcb:1,colisPalette:32,largeur:30,profondeur:22,modeLivraison:'Colis'},
  {ean:'8001090203045',libelle:'Lessive Liquide Ariel 3L',famille:'DPH - Lessives',pa:6.80,prix:10.90,ventesHebdo:44,pcb:4,colisPalette:48,largeur:16,profondeur:12,modeLivraison:'Colis'},
  {ean:'3045200123456',libelle:'Spray Nettoyant Désinfectant 750ml',famille:'DPH - Entretien',pa:1.85,prix:3.15,ventesHebdo:48,pcb:12,colisPalette:65,largeur:10,profondeur:6,modeLivraison:'Colis'},
  {ean:'8710908123456',libelle:'Liquide Vaisselle Paic Citron 750ml',famille:'DPH - Entretien',pa:1.25,prix:2.15,ventesHebdo:48,pcb:12,colisPalette:70,largeur:9,profondeur:6,modeLivraison:'Colis'},
  {ean:'3574661234567',libelle:'Lait Solaire Mixa SPF50 200ml',famille:'DPH - Solaire',pa:7.20,prix:12.90,ventesHebdo:36,pcb:6,colisPalette:80,largeur:7,profondeur:5,modeLivraison:'Colis'},
  {ean:'3600550987654',libelle:'Gel Douche Dop Surgras 250ml',famille:'DPH - Hygiène',pa:1.35,prix:2.35,ventesHebdo:60,pcb:12,colisPalette:85,largeur:7,profondeur:5,modeLivraison:'Colis'},
  {ean:'3014260876543',libelle:'Dentifrice Signal Protection 2x75ml',famille:'DPH - Hygiène',pa:1.75,prix:2.95,ventesHebdo:48,pcb:12,colisPalette:90,largeur:12,profondeur:4,modeLivraison:'Colis'},
  {ean:'3560070112233',libelle:'Déodorant Spray Homme/Femme 200ml',famille:'DPH - Hygiène',pa:2.15,prix:3.65,ventesHebdo:48,pcb:12,colisPalette:90,largeur:5,profondeur:5,modeLivraison:'Colis'}
];

document.getElementById('btn-example').addEventListener('click', () => {
  products = EXAMPLE.map(r => {
    const p = {...r};
    p.ventesCatalogue = p.ventesHebdo;
    p.facings = 2;
    p.marge = p.prix > 0 ? Math.round((p.prix - p.pa) / p.prix * 100) : 0;
    if (p.colisPalette == null || p.colisPalette <= 0) {
      const fam = (p.famille || '').toLowerCase();
      p.colisPalette = (fam.includes('boisson') || fam.includes('liquide')) ? 40 : 60;
    }
    return p;
  });
  save();
  autoFetchPhotosEAN({ forcePhotos: true });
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

      // 3. Calcul automatique de la moyenne des semaines G.O.L.D. (S01..S52 ou Sem...)
      const weekValues = [];
      headers.forEach((h, i) => {
        if (/^s(em(aine)?)?[\s_-]*0?\d{1,2}$/i.test(h)) {
          const val = row[i];
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            const num = parseNumber(val);
            if (!isNaN(num) && num > 0) {
              weekValues.push(num);
            }
          }
        }
      });

      // Also map via header names if headers exist
      headers.forEach((h, i) => {
        const val = row[i];
        if (val === undefined || val === null || String(val).trim() === '') return;
        if (h.includes('ean') || h.includes('barre')) rowData.ean = String(val).trim();
        else if (h.includes('libelle') || h.includes('libellé') || h.includes('nom') || h.includes('designation') || h.includes('désignation')) rowData.libelle = String(val).trim();
        else if (h.includes('famille') || h.includes('rayon') || h.includes('univers')) rowData.famille = String(val).trim();
        else if (h.includes('stock')) {
          const num = parseNumber(val);
          if (!isNaN(num)) rowData.stock = num;
        }
        else if (/pa\b|achat|cession|revient/i.test(h)) {
          const num = parseNumber(val);
          if (!isNaN(num)) rowData.pa = num;
        }
        else if (!/achat|cession|revient/i.test(h) && (h.includes('prix') || h.includes('pv') || h.includes('ttc') || h.includes('tarif') || (h.includes('vente') && !h.includes('hebdo') && !h.includes('catalogue')))) {
          const num = parseNumber(val);
          if (!isNaN(num)) rowData.prix = num;
        }
        else if (h.includes('marge')) {
          const num = parseNumber(val);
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
          const num = parseNumber(val);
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

      if (rowData.ventesHebdo == null || isNaN(rowData.ventesHebdo)) {
        if (weekValues.length > 0) {
          const sumWeeks = weekValues.reduce((acc, v) => acc + v, 0);
          rowData.ventesHebdo = Math.round((sumWeeks / weekValues.length) * 10) / 10;
        }
      }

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
