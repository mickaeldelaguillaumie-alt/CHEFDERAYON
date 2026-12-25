document.addEventListener('DOMContentLoaded', () => {
    const tabTerrain = document.getElementById('tab-terrain');
    if (!tabTerrain) return;

    const evalContainer = document.createElement('div');
    evalContainer.className = 'card mt-4 p-4';
    evalContainer.id = 'eval-collaborateur-section';
    evalContainer.innerHTML = `
        <h3 class="text-xl font-bold mb-4 text-gray-800 flex items-center justify-between">
            <span>📋 Fiche d'Évaluation Collaborateur</span>
            <button id="btn-print-eval" class="bg-gray-600 hover:bg-gray-700 text-white text-sm px-3 py-1.5 rounded shadow">🖨️ Imprimer Fiche</button>
        </h3>
        
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
                <label class="block text-sm font-medium text-gray-700 mb-1">Collaborateur</label>
                <select id="eval-collaborateur-select" class="w-full border border-gray-300 rounded p-2 focus:ring focus:ring-blue-200">
                    <option value="">-- Sélectionner un collaborateur --</option>
                </select>
            </div>
            <div>
                <label class="block text-sm font-medium text-gray-700 mb-1">Date de l'évaluation</label>
                <input type="date" id="eval-date" class="w-full border border-gray-300 rounded p-2 focus:ring focus:ring-blue-200">
            </div>
        </div>

        <div class="mb-4">
            <h4 class="font-semibold text-gray-700 mb-2">Critères d'évaluation (Notés de 1 à 5)</h4>
            <div id="eval-criteres-list" class="grid grid-cols-1 md:grid-cols-2 gap-3"></div>
        </div>

        <div class="bg-blue-50 p-4 rounded-lg flex items-center justify-between mb-4">
            <span class="font-bold text-gray-700">Note Globale :</span>
            <span id="eval-note-globale" class="text-2xl font-extrabold text-blue-600">-- / 20</span>
        </div>

    tabTerrain.appendChild(evalContainer);

    const criteres = [
        "Qualité facing & propreté",
        "Rotation DLC & anti-casse",
        "Fiabilité balisage & prix",
        "Rangement & tenue de la réserve",
        "Productivité & respect des temps",
        "Autonomie & accueil client"
    ];

    const criteresContainer = document.getElementById('eval-criteres-list');
    criteres.forEach((critere, index) => {
        const div = document.createElement('div');
        div.className = 'flex items-center justify-between bg-gray-50 p-2.5 rounded border border-gray-200';
        div.innerHTML = `
            <span class="text-sm text-gray-800 font-medium">${critere}</span>
            <select data-critere-index="${index}" class="eval-critere-select border border-gray-300 rounded p-1 text-sm bg-white">
                <option value="1">1 - Insuffisant</option>
                <option value="2">2 - À améliorer</option>
                <option value="3" selected>3 - Conforme</option>
                <option value="4">4 - Bon</option>
                <option value="5">5 - Excellent</option>
            </select>
        `;
        criteresContainer.appendChild(div);
    });

    const dateInput = document.getElementById('eval-date');
    if (dateInput) {
        dateInput.valueAsDate = new Date();
    }


        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
                <label class="block text-sm font-medium text-gray-700 mb-1">Points forts</label>

    function loadCollaborateurs() {
        const selectColl = document.getElementById('eval-collaborateur-select');
        const filterColl = document.getElementById('eval-filter-select');
        if (!selectColl || !filterColl) return;

        let equipe = [];
        try {
            const possibleKeys = ['equipe', 'team', 'collaborateurs', 'staff', 'employes'];
            for (let k of possibleKeys) {
                const data = localStorage.getItem(k);
                if (data) {
                    const parsed = JSON.parse(data);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        equipe = parsed;
                        break;
                    }
                }
            }
            if (equipe.length === 0) {
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    try {
                        const parsed = JSON.parse(localStorage.getItem(key));
                        if (Array.isArray(parsed) && parsed.length > 0 && (parsed[0].nom || parsed[0].name || parsed[0].prenom)) {
                            equipe = parsed;
                            break;
                        }
                    } catch(e){}
                }
            }
        } catch(e) {
            console.error(e);
        }

        const currentSelVal = selectColl.value;
        const currentFilterVal = filterColl.value;

        selectColl.innerHTML = '<option value="">-- Sélectionner un collaborateur --</option>';
        filterColl.innerHTML = '<option value="">Tous les collaborateurs</option>';

        equipe.forEach((emp, idx) => {
            const name = emp.nom || emp.name || emp.prenom || `Collaborateur ${idx+1}`;
            
            const opt1 = document.createElement('option');
            opt1.value = name;
            opt1.textContent = name;
            selectColl.appendChild(opt1);

            const opt2 = document.createElement('option');
            opt2.value = name;
            opt2.textContent = name;
            filterColl.appendChild(opt2);
        });

        selectColl.value = currentSelVal;
        filterColl.value = currentFilterVal;
    }

    loadCollaborateurs();
    window.addEventListener('storage', loadCollaborateurs);

                <textarea id="eval-points-forts" rows="3" class="w-full border border-gray-300 rounded p-2" placeholder="Points forts observés..."></textarea>
            </div>
            <div>
                <label class="block text-sm font-medium text-gray-700 mb-1">Axes d'amélioration</label>
                <textarea id="eval-axes-amelioration" rows="3" class="w-full border border-gray-300 rounded p-2" placeholder="Axes d'amélioration..."></textarea>
            </div>
        </div>

        <div class="flex justify-end mb-6">
            <button id="btn-save-eval" class="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2 rounded shadow">Enregistrer l'évaluation</button>
        </div>

        <hr class="my-6 border-gray-200">

        <div>
            <h4 class="text-lg font-bold mb-3 text-gray-800">Historique des Évaluations</h4>
            <div class="mb-4 flex items-center space-x-2">

    function calculateNoteGlobale() {
        const selects = document.querySelectorAll('.eval-critere-select');
        let somme = 0;
        selects.forEach(s => {
            somme += parseInt(s.value) || 0;
        });
        const note20 = (somme / 30) * 20;
        const noteDisplay = document.getElementById('eval-note-globale');
        if (noteDisplay) {
            noteDisplay.textContent = `${note20.toFixed(2)} / 20`;
        }
        return { somme, note20 };
    }

    document.querySelectorAll('.eval-critere-select').forEach(s => {
        s.addEventListener('change', calculateNoteGlobale);
    });
    calculateNoteGlobale();

                <label class="text-sm font-medium text-gray-700">Filtrer par collaborateur :</label>
                <select id="eval-filter-select" class="border border-gray-300 rounded p-1.5 text-sm">
                    <option value="">Tous les collaborateurs</option>

    const btnSave = document.getElementById('btn-save-eval');
    if (btnSave) {
        btnSave.addEventListener('click', () => {
            const collaborateur = document.getElementById('eval-collaborateur-select').value;
            const date = document.getElementById('eval-date').value;
            const pointsForts = document.getElementById('eval-points-forts').value;
            const axesAmelioration = document.getElementById('eval-axes-amelioration').value;

            if (!collaborateur) {
                alert("Veuillez sélectionner un collaborateur.");
                return;
            }
            if (!date) {
                alert("Veuillez renseigner la date.");
                return;
            }

            const notesCriteres = {};
            document.querySelectorAll('.eval-critere-select').forEach((s, idx) => {
                notesCriteres[criteres[idx]] = parseInt(s.value);
            });

            const { somme, note20 } = calculateNoteGlobale();

            const nouvelleEval = {
                id: Date.now(),
                collaborateur,
                date,
                notesCriteres,
                somme,
                note20: parseFloat(note20.toFixed(2)),
                pointsForts,
                axesAmelioration
            };

            let evaluations = [];
            try {
                evaluations = JSON.parse(localStorage.getItem('evaluations_collaborateurs') || '[]');
            } catch(e) {
                evaluations = [];
            }

            evaluations.push(nouvelleEval);
            localStorage.setItem('evaluations_collaborateurs', JSON.stringify(evaluations));

            alert("Évaluation enregistrée avec succès !");
            
            document.getElementById('eval-points-forts').value = '';
            document.getElementById('eval-axes-amelioration').value = '';
            document.querySelectorAll('.eval-critere-select').forEach(s => s.value = '3');
            calculateNoteGlobale();

            renderHistoriqueEtChart();
        });
    }

                </select>
            </div>
            
            <div class="mb-6 bg-white p-4 rounded shadow border border-gray-100">
                <canvas id="eval-chart" height="100"></canvas>
            </div>


    let evalChartInstance = null;

    function renderHistoriqueEtChart() {
        const filterColl = document.getElementById('eval-filter-select').value;
        let evaluations = [];
        try {
            evaluations = JSON.parse(localStorage.getItem('evaluations_collaborateurs') || '[]');
        } catch(e) {
            evaluations = [];
        }

        evaluations.sort((a, b) => new Date(b.date) - new Date(a.date));
        const filtered = filterColl ? evaluations.filter(e => e.collaborateur === filterColl) : evaluations;

        const historiqueList = document.getElementById('eval-historique-list');
        if (historiqueList) {
            if (filtered.length === 0) {
                historiqueList.innerHTML = `<p class="text-sm text-gray-500 italic">Aucune évaluation enregistrée.</p>`;
            } else {
                historiqueList.innerHTML = filtered.map(ev => `
                    <div class="bg-white p-3 rounded border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                        <div>
                            <div class="font-bold text-gray-800">${ev.collaborateur} <span class="text-xs font-normal text-gray-500">(${ev.date})</span></div>
                            <div class="text-sm text-gray-600">Note : <span class="font-semibold text-blue-600">${ev.note20} / 20</span></div>
                            ${ev.pointsForts ? `<div class="text-xs text-gray-500 mt-1"><strong>Points forts:</strong> ${ev.pointsForts}</div>` : ''}
                        </div>
                        <div class="flex items-center space-x-2">
                            <button onclick="window.supprimerEvaluation(${ev.id})" class="text-red-600 hover:text-red-800 text-xs px-2 py-1 bg-red-50 rounded border border-red-200">Supprimer</button>
                        </div>
                    </div>
                `).join('');
            }
        }

            <div id="eval-historique-list" class="space-y-3"></div>
        </div>
    `;


        const ctx = document.getElementById('eval-chart');
        if (ctx && window.Chart) {
            const chartData = [...filtered].reverse();
            const labels = chartData.map(e => `${e.date} (${e.collaborateur})`);
            const dataNotes = chartData.map(e => e.note20);

            if (evalChartInstance) {
                evalChartInstance.destroy();
            }

            evalChartInstance = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Note Globale (/20)',
                        data: dataNotes,
                        borderColor: '#2563eb',
                        backgroundColor: 'rgba(37, 99, 235, 0.1)',
                        borderWidth: 2,
                        fill: true,
                        tension: 0.1
                    }]
                },
                options: {
                    responsive: true,
                    scales: {
                        y: {
                            min: 0,
                            max: 20,
                            ticks: { stepSize: 5 }
                        }
                    }
                }
            });
        }
    }

    window.supprimerEvaluation = function(id) {
        if (!confirm("Voulez-vous supprimer cette évaluation ?")) return;
        try {
            let evaluations = JSON.parse(localStorage.getItem('evaluations_collaborateurs') || '[]');
            evaluations = evaluations.filter(e => e.id !== id);
            localStorage.setItem('evaluations_collaborateurs', JSON.stringify(evaluations));
            renderHistoriqueEtChart();
        } catch(e) {
            console.error(e);
        }
    };

    const filterSelect = document.getElementById('eval-filter-select');
    if (filterSelect) {
        filterSelect.addEventListener('change', renderHistoriqueEtChart);
    }

    const btnPrint = document.getElementById('btn-print-eval');
    if (btnPrint) {
        btnPrint.addEventListener('click', () => {
            const collaborateur = document.getElementById('eval-collaborateur-select').value;
            const date = document.getElementById('eval-date').value;
            const noteGlobale = document.getElementById('eval-note-globale').textContent;
            const pointsForts = document.getElementById('eval-points-forts').value;
            const axesAmelioration = document.getElementById('eval-axes-amelioration').value;

            let detailsCriteresHTML = '';
            document.querySelectorAll('.eval-critere-select').forEach((s, idx) => {
                detailsCriteresHTML += `<li><strong>${criteres[idx]}</strong> : ${s.value} / 5</li>`;
            });

            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <html>
                    <head>
                        <title>Fiche d'Évaluation - ${collaborateur || 'Collaborateur'}</title>
                        <style>
                            body { font-family: Arial, sans-serif; padding: 20px; color: #333; }
                            h1 { color: #1e3a8a; border-bottom: 2px solid #1e3a8a; padding-bottom: 5px; }
                            .info { margin-bottom: 15px; font-size: 16px; }
                            .note { font-size: 20px; font-weight: bold; color: #2563eb; margin: 15px 0; }
                            ul { list-style-type: disc; margin-left: 20px; }
                            li { margin-bottom: 5px; }
                            .commentaires { margin-top: 20px; }
                            .commentaires div { margin-bottom: 10px; background: #f3f4f6; padding: 10px; border-radius: 5px; }
                        </style>
                    </head>
                    <body>
                        <h1>Fiche d'Évaluation Collaborateur</h1>
                        <div class="info"><strong>Collaborateur :</strong> ${collaborateur || 'Non spécifié'}</div>
                        <div class="info"><strong>Date :</strong> ${date}</div>
                        <div class="note">Note Globale : ${noteGlobale}</div>
                        
                        <h3>Détail des critères :</h3>
                        <ul>${detailsCriteresHTML}</ul>

                        <div class="commentaires">
                            <div><strong>Points forts :</strong><br>${pointsForts || 'Aucun'}</div>
                            <div><strong>Axes d'amélioration :</strong><br>${axesAmelioration || 'Aucun'}</div>
                        </div>
                    </body>
                </html>
            `);
            printWindow.document.close();
            printWindow.focus();
            setTimeout(() => { printWindow.print(); }, 250);
        });
    }

    renderHistoriqueEtChart();
