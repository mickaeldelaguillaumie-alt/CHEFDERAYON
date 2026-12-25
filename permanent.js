document.addEventListener('DOMContentLoaded', () => {
    const c = document.getElementById('rayon-container');
    if (!c) return;
    let s = { nb: 8, larg: 133, etag: 5, sez: 'T1' };
    let radarPole = 'Tous';

    function determinerPole(p) {
        const family = String(p && p.famille || '');
        const label = String(p && p.libelle || '');
        const text = `${family} ${label}`.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (/\b(dph|droguerie|parfumerie|beaute|soin|parfum|shampooing|papier|essuie|lessives?|entretien|solaires?|hygiene|gel|dentifrices?|deodorants?|nettoyants?)\b/.test(text)) return 'DPH';
        if (/\b(liquide|boisson|eaux?|sodas?|colas?|softs?|jus|sirops?|limonades?|bieres?|vins?|roses?|champagnes?|spiritueux|whiskys?|rhums?|vodkas?|cidres?)\b/.test(text)) return 'Liquides';
        return 'Épicerie';
    }

    function analyserRadar(prods) {
        return prods.map(product => {
            const rawStock = product.stock == null || product.stock === '' ? NaN : Number(product.stock);
            const rawSales = Number(product.ventesHebdo);
            const stock = Number.isFinite(rawStock) && rawStock >= 0 ? rawStock : null;
            const sales = Number.isFinite(rawSales) && rawSales > 0 ? rawSales : 0;
            const price = Number(product.prix);
            const marginPercent = product.marge != null && product.marge !== '' && Number.isFinite(Number(product.marge))
                ? Number(product.marge)
                : Number.isFinite(Number(product.pa)) && Number.isFinite(price) && price > 0
                    ? (price - Number(product.pa)) / price * 100
                    : 0;
            const ca = sales * (Number.isFinite(price) && price > 0 ? price : 0);
            return {
                product,
                stock,
                sales,
                coverage: stock == null ? null : sales > 0 ? stock / sales : stock > 0 ? Infinity : null,
                ca,
                margin: ca * marginPercent / 100,
                pole: determinerPole(product)
            };
        });
    }

    function renderRadar(prods, errorMessage) {
        const radar = document.getElementById('permanent-radar');
        if (!radar) return;
        radar.replaceChildren();

        const heading = document.createElement('h3');
        heading.textContent = 'Radar Automatique 80/20 — Audit instantané de la base produits';
        heading.style.cssText = 'margin:0 0 8px; color:#0f3d66;';
        const intro = document.createElement('p');
        intro.textContent = 'Repérage des références à fort poids économique sous-couvertes et des stocks dormants, sans saisie manuelle.';
        intro.style.cssText = 'margin:0 0 10px; color:#475569; font-size:.9rem;';
        const filterLabel = document.createElement('label');
        filterLabel.textContent = 'Pôle : ';
        filterLabel.style.cssText = 'display:inline-flex; align-items:center; gap:6px; margin-bottom:12px; font-weight:700; color:#334155;';
        const filter = document.createElement('select');
        filter.setAttribute('aria-label', 'Filtrer le radar par pôle');
        filter.style.cssText = 'padding:7px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;';
        ['Tous', 'Liquides', 'Épicerie', 'DPH'].forEach(pole => {
            const option = document.createElement('option');
            option.value = pole;
            option.textContent = pole;
            filter.appendChild(option);
        });
        filter.value = radarPole;
        filter.addEventListener('change', () => {
            radarPole = filter.value;
            renderRadar(prods, errorMessage);
        });
        filterLabel.appendChild(filter);
        radar.append(heading, intro, filterLabel);

        if (errorMessage) {
            const error = document.createElement('p');
            error.textContent = errorMessage;
            error.style.cssText = 'padding:10px; color:#991b1b; background:#fee2e2; border:1px solid #ef4444; border-radius:6px;';
            radar.appendChild(error);
            return;
        }

        const analysed = analyserRadar(prods)
            .filter(item => item.stock != null && (radarPole === 'Tous' || item.pole === radarPole));
        const understocked = analysed
            .filter(item => item.sales > 0 && item.coverage < 0.8)
            .sort((left, right) => right.margin - left.margin || right.ca - left.ca)
            .slice(0, 15);
        const dormant = analysed
            .filter(item => item.coverage > 4)
            .sort((left, right) => left.sales - right.sales || left.ca - right.ca || right.coverage - left.coverage)
            .slice(0, 15);
        const fmt = value => Number(value).toLocaleString('fr-FR', { maximumFractionDigits:2 });
        const coverageLabel = value => Number.isFinite(value) ? `${fmt(value)} sem.` : '∞ sem.';

        function createRadarTable(title, items, action, color) {
            const section = document.createElement('section');
            section.style.cssText = 'min-width:0; padding:10px; border:1px solid #dbe3ec; border-radius:7px; background:#fff;';
            const sectionHeading = document.createElement('h4');
            sectionHeading.textContent = `${title} (${items.length})`;
            sectionHeading.style.cssText = `margin:0 0 8px; color:${color};`;
            section.appendChild(sectionHeading);
            if (!items.length) {
                const empty = document.createElement('p');
                empty.textContent = 'Aucun article correspondant.';
                empty.style.cssText = 'margin:0; color:#64748b; font-style:italic;';
                section.appendChild(empty);
                return section;
            }

            const table = document.createElement('table');
            table.style.cssText = 'width:100%; border-collapse:collapse; font-size:.8rem;';
            const header = document.createElement('tr');
            ['EAN', 'Article', 'Stock', 'Ventes/sem.', 'Couverture', 'CA/sem.', 'Marge/sem.', 'Action'].forEach(label => {
                const cell = document.createElement('th');
                cell.textContent = label;
                cell.style.cssText = 'padding:6px; border-bottom:1px solid #cbd5e1; text-align:left; white-space:nowrap;';
                header.appendChild(cell);
            });
            table.appendChild(header);
            items.forEach(item => {
                const row = document.createElement('tr');
                [
                    item.product.ean || '',
                    item.product.libelle || 'Article sans libellé',
                    fmt(item.stock),
                    fmt(item.sales),
                    coverageLabel(item.coverage),
                    `${fmt(item.ca)} €`,
                    `${fmt(item.margin)} €`,
                    action
                ].forEach((value, index) => {
                    const cell = document.createElement('td');
                    cell.textContent = value;
                    cell.style.cssText = `padding:6px; border-bottom:1px solid #e2e8f0; vertical-align:top;${index === 7 ? ` color:${color}; font-weight:700;` : ''}`;
                    row.appendChild(cell);
                });
                table.appendChild(row);
            });
            section.appendChild(table);
            return section;
        }

        const lists = document.createElement('div');
        lists.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(320px,1fr)); gap:10px;';
        lists.append(
            createRadarTable('Sous-implantés / Risque Rupture', understocked, 'Ajouter +1 à +2 facings', '#b91c1c'),
            createRadarTable('Sur-implantés / Dormants', dormant, 'Resserrer à 1 facing', '#b45309')
        );
        radar.appendChild(lists);
    }

    function ren() {
        let prods = [];
        let dataError = '';
        try {
            const stored = localStorage.getItem('produits');
            const source = stored == null ? localStorage.getItem('products') : stored;
            const parsed = source == null ? [] : JSON.parse(source);
            if (!Array.isArray(parsed)) throw new TypeError('La base produits doit être un tableau.');
            prods = parsed.filter(product => product && typeof product === 'object');
        } catch (error) {
            dataError = 'Impossible de lire la base produits depuis le stockage local.';
            console.error(dataError, error);
        }
        let totCA = 0, occ = 0;
        const ev = prods.map(p => {
            const f = Number(p.facings) || 2, l = Number(p.largeur) || 12, lin = f * l;
            const px = Number(p.prix || 1.5), mg = Number(p.marge || 25), vt = Number(p.ventesHebdo || 100);
            const m = s.sez === 'T2' ? 1.1 : s.sez === 'T3' ? 1.25 : s.sez === 'T4' ? 1.15 : 1.0;
            const ca = vt * px * m; occ += lin; totCA += ca;
            return { ...p, facings: f, largeur: l, ca, marge: mg, lin, rec: Math.max(1, Math.round((vt/150)*2)) };
        });
        const avgMg = ev.length ? ev.reduce((a,p)=>a+p.marge,0)/ev.length : 0;
        const occPct = Math.min(100, Math.round((occ/(s.nb*s.larg))*100));
        const rat = Math.round(totCA/s.nb), ratOpt = Math.round(rat*1.18);
        c.innerHTML = `
            <div style="background:#fff; padding:15px; border-radius:8px;">
                <h2 style="color:#0f3d66; margin-top:0;">3. Rayon Permanent</h2>
                <section id="permanent-radar" style="margin:0 0 16px; padding:12px; border:1px solid #cbd5e1; border-radius:8px; background:#f8fafc;"></section>
                <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:8px; margin-bottom:12px; background:#f8fafc; padding:10px;">
                    <div><label>Nb</label><input type="number" id="pn" value="${s.nb}" style="width:100%;"></div>
                    <div><label>Larg</label><input type="number" id="pl" value="${s.larg}" style="width:100%;"></div>
                    <div><label>Étag</label><input type="number" id="pe" value="${s.etag}" style="width:100%;"></div>
                    <div><label>Saison</label><select id="ps" style="width:100%;"><option value="T1">T1</option><option value="T2">T2</option><option value="T3">T3</option><option value="T4">T4</option></select></div>
                </div>
                <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin-bottom:15px;">
                    <div style="background:#0f3d66; color:#fff; padding:10px;">CA: ${Math.round(totCA)}€</div>
                    <div style="background:#0284c7; color:#fff; padding:10px;">Ratio: ${rat}→${ratOpt}€</div>
                    <div style="background:#059669; color:#fff; padding:10px;">Marge: ${avgMg.toFixed(1)}%</div>
                    <div style="background:#d97706; color:#fff; padding:10px;">Occ: ${occPct}%</div>
                </div>
                <div style="height:150px; margin-bottom:15px;"><canvas id="rc"></canvas></div>
                <table style="width:100%; font-size:0.85rem; margin-bottom:15px;">
                    <tr><th>EAN</th><th>Libellé</th><th>Facing</th><th>Rec.</th></tr>
                    ${ev.map(p=>`<tr><td>${p.ean}</td><td>${p.libelle}</td><td><input type="number" class="fi" data-ean="${p.ean}" value="${p.facings}" style="width:40px;"></td><td style="color:#059669;">${p.rec}</td></tr>`).join('')}
                </table>
            </div>
        `;
        renderRadar(prods, dataError);
        document.getElementById('pn').addEventListener('input', e => { s.nb = parseInt(e.target.value)||8; ren(); });
        document.getElementById('pl').addEventListener('input', e => { s.larg = parseInt(e.target.value)||133; ren(); });
        document.getElementById('pe').addEventListener('input', e => { s.etag = parseInt(e.target.value)||5; ren(); });
        document.getElementById('ps').addEventListener('change', e => { s.sez = e.target.value; ren(); });
        c.querySelectorAll('.fi').forEach(i => {
            i.addEventListener('change', e => {
                const p = prods.find(x => x.ean === e.target.dataset.ean);
                if (p) {
                    p.facings = parseInt(e.target.value)||1;
                    try {
                        localStorage.setItem('produits', JSON.stringify(prods));
                    } catch (error) {
                        console.error('Impossible d’enregistrer les facings dans la base produits.', error);
                    }
                    ren();
                }
            });
        });
        setTimeout(() => {
            const ctx = document.getElementById('rc');
            if (ctx && window.Chart) {
                if (window.myRayonChart) window.myRayonChart.destroy();
                window.myRayonChart = new Chart(ctx, {
                    type: 'bar',
                    data: { labels: ev.map(p => p.libelle), datasets: [{ label: 'Avant', data: ev.map(p => Math.round(p.ca)), backgroundColor: '#0284c7' }, { label: 'Après', data: ev.map(p => Math.round(p.ca*1.2)), backgroundColor: '#059669' }] },
                    options: { responsive: true, maintainAspectRatio: false }
                });
            }
        }, 50);
    }
    ren();
});
