document.addEventListener('DOMContentLoaded', () => {
    const c = document.getElementById('rayon-container');
    if (!c) return;
    let s = { nb: 8, larg: 133, etag: 5, sez: 'T1' };
    function ren() {
        let prods = [];
        try { prods = JSON.parse(localStorage.getItem('products') || '[]'); } catch(e) {}
        if (!prods.length) prods = [{ ean: '301', libelle: 'Yaourt', famille: 'Frais', prix: 1.25, marge: 28, ventesHebdo: 150, largeur: 15, facings: 2 }];
        let totCA = 0, occ = 0;
        const ev = prods.map(p => {
            const f = Number(p.facings) || 2, l = Number(p.largeur) || 12, lin = f * l;
            const px = Number(p.prix || 1.5), mg = Number(p.marge || 25), vt = Number(p.ventesHebdo || 100);
            const m = s.sez === 'T2' ? 1.1 : s.sez === 'T3' ? 1.25 : s.sez === 'T4' ? 1.15 : 1.0;
            const ca = vt * px * m; occ += lin; totCA += ca;
            return { ...p, facings: f, largeur: l, ca, marge: mg, lin, rec: Math.max(1, Math.round((vt/150)*2)) };
        });
        const avgMg = ev.reduce((a,p)=>a+p.marge,0)/ev.length;
        const occPct = Math.min(100, Math.round((occ/(s.nb*s.larg))*100));
        const rat = Math.round(totCA/s.nb), ratOpt = Math.round(rat*1.18);
        c.innerHTML = `
            <div style="background:#fff; padding:15px; border-radius:8px;">
                <h2 style="color:#0f3d66; margin-top:0;">3. Rayon Permanent</h2>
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
        document.getElementById('pn').addEventListener('input', e => { s.nb = parseInt(e.target.value)||8; ren(); });
        document.getElementById('pl').addEventListener('input', e => { s.larg = parseInt(e.target.value)||133; ren(); });
        document.getElementById('pe').addEventListener('input', e => { s.etag = parseInt(e.target.value)||5; ren(); });
        document.getElementById('ps').addEventListener('change', e => { s.sez = e.target.value; ren(); });
        c.querySelectorAll('.fi').forEach(i => {
            i.addEventListener('change', e => {
                const p = prods.find(x => x.ean === e.target.dataset.ean);
                if (p) { p.facings = parseInt(e.target.value)||1; try{localStorage.setItem('products', JSON.stringify(prods));}catch(err){} ren(); }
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
