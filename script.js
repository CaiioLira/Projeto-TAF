const DB_KEY = 'taf_performance_db';

const INITIAL_STATE = {
    meta_principal: { pace_alvo_segundos: 266, data_limite: "2026-10-07" },
    fases_macrociclo: [
        { id: "f1", nome: "Base", inicio: "2026-07-01", fim: "2026-07-31" },
        { id: "f2", nome: "Densidade", inicio: "2026-08-01", fim: "2026-08-31" },
        { id: "f3", nome: "Polimento", inicio: "2026-09-01", fim: "2026-10-06" }
    ],
    prescricoes: [], 
    execucao_diaria: [],
    metricas_saude: [],
    tema_escuro: true
};

let STATE = {};
let charts = {};

document.addEventListener("DOMContentLoaded", () => {
    initDB();
    setupNavigation();
    renderPlanejamento();
    populateTreinoSelect();
    renderDashboard();
    renderCharts();
    
    document.getElementById('form-treino').addEventListener('submit', salvarLogTreino);
});

function initDB() {
    const local = localStorage.getItem(DB_KEY);
    STATE = local ? JSON.parse(local) : { ...INITIAL_STATE };
    if(!STATE.prescricoes) STATE.prescricoes = [];
    applyTheme();
}

function saveState() { localStorage.setItem(DB_KEY, JSON.stringify(STATE)); }

function toggleTheme() {
    STATE.tema_escuro = !STATE.tema_escuro;
    applyTheme(); saveState(); renderCharts(); 
}

function applyTheme() { document.body.className = STATE.tema_escuro ? 'dark-theme' : ''; }

function setupNavigation() {
    document.querySelectorAll(".nav-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
            document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
            btn.classList.add("active");
            document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
            if(btn.dataset.tab === 'graficos') renderCharts();
        });
    });
}

function redirecionarParaLog() {
    document.querySelector('[data-tab="log"]').click();
}

// Matemática e Formatação
function paceToSegundos(paceStr) {
    if(!paceStr) return 0;
    let cleanStr = paceStr.replace(/[^0-9]/g, ':').replace(/:+/g, ':').replace(/:$/, '');
    let parts = cleanStr.split(':').map(Number);
    if(parts.length < 2) return 0;
    return (parts[0] * 60) + parts[1];
}

function segundosToFormatPace(segundos) {
    if (!segundos || segundos === 0) return "00'00\"";
    let min = Math.floor(segundos / 60);
    let sec = Math.floor(segundos % 60);
    return `${min.toString().padStart(2, '0')}'${sec.toString().padStart(2, '0')}"`;
}

function calcularCargaInterna(rpe, duracao) { return (rpe && duracao) ? (rpe * duracao) : 0; }

function getFaseAtual() {
    let hoje = new Date().toISOString().split('T')[0];
    let fase = STATE.fases_macrociclo.find(f => hoje >= f.inicio && hoje <= f.fim);
    return fase ? fase : { nome: "Período Off-Season", inicio: "--", fim: "--" };
}

// Upload JSON e Planejamento
function importarPlanejamento(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            if(Array.isArray(data)) {
                // Incorporar id dinâmico caso não exista
                const payload = data.map(t => ({
                    id: t.id || Date.now().toString() + Math.random().toString(16).slice(2),
                    data: t.data,
                    titulo: t.titulo,
                    descricao: t.descricao || "",
                    pace_alvo: t.pace_alvo || "04:26",
                    peso_xp: t.peso_xp || 1
                }));
                STATE.prescricoes = payload.sort((a,b) => new Date(a.data) - new Date(b.data));
                saveState();
                renderPlanejamento();
                populateTreinoSelect();
                renderDashboard();
                alert("Macrociclo importado com sucesso!");
            } else {
                alert("Estrutura JSON inválida. O arquivo deve conter uma lista (array) de treinos.");
            }
        } catch (error) {
            alert("Erro ao ler arquivo JSON.");
        }
    };
    reader.readAsText(file);
}

function renderPlanejamento() {
    const timeline = document.getElementById('timeline-lista');
    timeline.innerHTML = '';
    
    if(STATE.prescricoes.length === 0) {
        timeline.innerHTML = '<p style="color: var(--color-text-light);">Nenhuma prescrição importada ainda.</p>';
        return;
    }

    STATE.prescricoes.forEach(p => {
        let dArr = p.data.split('-');
        let dataFmt = `${dArr[2]}/${dArr[1]}/${dArr[0]}`;
        timeline.innerHTML += `
            <div class="treino-card">
                <div class="t-data">${dataFmt}</div>
                <div class="t-info">
                    <h4>${p.titulo}</h4>
                    <p>${p.descricao}</p>
                </div>
                <div>
                    <span class="badge-xp">${p.peso_xp} XP</span>
                </div>
            </div>`;
    });
}

function populateTreinoSelect() {
    let sel = document.getElementById('log-treino-ref');
    sel.innerHTML = '<option value="">Selecione o Treino Programado...</option>';
    STATE.prescricoes.forEach(p => {
        let d = p.data.split('-').reverse().join('/');
        sel.innerHTML += `<option value="${p.id}">[${d}] ${p.titulo}</option>`;
    });
}

// Execução Diária
function salvarLogTreino(e) {
    e.preventDefault();
    let paceInput = document.getElementById('log-pace').value;
    let rpe = parseInt(document.getElementById('log-rpe').value) || 0;
    let dur = parseInt(document.getElementById('log-duracao').value) || 0;
    let sonoTotal = parseInt(document.getElementById('log-sono-total').value) || 0;
    let sonoProf = parseInt(document.getElementById('log-sono-profundo').value) || 0;
    let dataExecucao = document.getElementById('log-data').value;
    let idUnico = Date.now().toString();

    STATE.execucao_diaria.push({
        id: idUnico,
        data_execucao: dataExecucao,
        id_treino_catalogo: document.getElementById('log-treino-ref').value,
        status: 'Concluído',
        ritmo_medio_segundos: paceToSegundos(paceInput),
        distancia_km: parseFloat(document.getElementById('log-distancia').value) || 0,
        rpe: rpe,
        duracao_minutos: dur,
        cit: calcularCargaInterna(rpe, dur)
    });

    if(sonoTotal > 0 || sonoProf > 0) {
        STATE.metricas_saude.push({ id: idUnico, data: dataExecucao, sono_total: sonoTotal, sono_profundo: sonoProf });
    }

    saveState();
    renderDashboard();
    renderCharts();
    e.target.reset();
    alert("Execução registrada. XP e Carga Interna (CIT) calculados.");
}

// Dashboard
function renderDashboard() {
    let totalXpMacrociclo = STATE.prescricoes.reduce((acc, p) => acc + p.peso_xp, 0) || 100; 
    
    let xpAtual = STATE.execucao_diaria
        .filter(t => t.status === 'Concluído')
        .reduce((acc, t) => {
            let cat = STATE.prescricoes.find(c => c.id === t.id_treino_catalogo);
            return acc + (cat ? cat.peso_xp : 0);
        }, 0);
        
    let perc = Math.min((xpAtual / totalXpMacrociclo) * 100, 100).toFixed(1);
    document.getElementById('xp-percentage').textContent = `${perc}% (${xpAtual}/${totalXpMacrociclo} XP)`;
    document.getElementById('xp-bar').style.width = `${perc}%`;

    let fase = getFaseAtual();
    document.getElementById('fase-atual').textContent = fase.nome;
    let fData = (iso) => iso !== "--" ? iso.split('-').reverse().join('/') : "--";
    document.getElementById('fase-datas').textContent = `${fData(fase.inicio)} até ${fData(fase.fim)}`;

    // Busca o treino de Hoje e Amanhã
    let hojeObj = new Date();
    // Offset local fix for exact date matching
    let hojeIso = new Date(hojeObj.getTime() - (hojeObj.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    
    let amanhaDate = new Date(hojeObj);
    amanhaDate.setDate(amanhaDate.getDate() + 1);
    let amanhaIso = new Date(amanhaDate.getTime() - (amanhaDate.getTimezoneOffset() * 60000)).toISOString().split('T')[0];

    let tHoje = STATE.prescricoes.find(p => p.data === hojeIso);
    let tAmanha = STATE.prescricoes.find(p => p.data === amanhaIso);

    // Renderiza Treino Destaque (Hoje)
    document.getElementById('td-data').textContent = `Hoje (${hojeIso.split('-').reverse().join('/')})`;
    if(tHoje) {
        document.getElementById('td-titulo').textContent = tHoje.titulo;
        document.getElementById('td-pace').textContent = tHoje.pace_alvo;
        document.getElementById('td-descricao').textContent = tHoje.descricao;
        document.getElementById('td-xp').textContent = `${tHoje.peso_xp} XP`;
    } else {
        document.getElementById('td-titulo').textContent = "Descanso";
        document.getElementById('td-pace').textContent = "--";
        document.getElementById('td-descricao').textContent = "Recuperação ativa ou repouso integral.";
        document.getElementById('td-xp').textContent = "0 XP";
    }
    
    // Renderiza Card Menor (Amanhã)
    document.getElementById('treino-amanha').textContent = tAmanha ? tAmanha.titulo : "Descanso";
    document.getElementById('treino-amanha-desc').textContent = tAmanha ? `Alvo: ${tAmanha.pace_alvo}` : "Aguardando próxima prescrição.";
}

// Gráficos
function renderCharts() {
    let fontColor = STATE.tema_escuro ? '#9ca3af' : '#5a626b';
    let gridColor = STATE.tema_escuro ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    
    let cPrimary = '#2C4C63';
    let cPrimarySoft = 'rgba(44, 76, 99, 0.15)';
    let cSecondary = '#FA4C56';
    let cSecondarySoft = 'rgba(250, 76, 86, 0.15)';

    const commonOptions = { responsive: true, plugins: { legend: { labels: { color: fontColor } } }, scales: { x: { ticks: { color: fontColor }, grid: { color: gridColor } }, y: { ticks: { color: fontColor }, grid: { color: gridColor } } } };

    let logsCorridas = STATE.execucao_diaria.filter(e => e.ritmo_medio_segundos > 0).sort((a,b) => new Date(a.data_execucao) - new Date(b.data_execucao)).slice(-10);
    let labelsDatas = logsCorridas.map(l => l.data_execucao.substring(5).replace('-','/'));
    
    // Pace
    let pacesRealizados = logsCorridas.map(l => l.ritmo_medio_segundos);
    let pacesAlvoArray = logsCorridas.map(() => STATE.meta_principal.pace_alvo_segundos);

    if(charts.pace) charts.pace.destroy();
    charts.pace = new Chart(document.getElementById('chart-pace'), {
        type: 'line',
        data: {
            labels: labelsDatas.length ? labelsDatas : ['Sem Dados'],
            datasets: [
                { label: 'Pace Médio Realizado', data: pacesRealizados, borderColor: cPrimary, tension: 0.3, backgroundColor: cPrimarySoft, fill: true },
                { label: 'Alvo TAF (04\'26")', data: pacesAlvoArray, borderColor: cSecondary, borderDash: [5,5] }
            ]
        },
        options: {
            responsive: true,
            plugins: { legend: { labels: { color: fontColor } }, tooltip: { callbacks: { label: function(context) { return 'Pace: ' + segundosToFormatPace(context.parsed.y) + '/km'; } } } },
            scales: { x: { ticks: { color: fontColor }, grid: { color: gridColor } }, y: { ticks: { color: fontColor, callback: function(value) { return segundosToFormatPace(value); } }, grid: { color: gridColor } } }
        }
    });
    
    // Volume
    let volumesRealizados = logsCorridas.map(l => l.distancia_km);
    if(charts.volume) charts.volume.destroy();
    charts.volume = new Chart(document.getElementById('chart-volume'), {
        type: 'bar',
        data: { labels: labelsDatas.length ? labelsDatas : ['Sem Dados'], datasets: [{ label: 'Volume (km)', data: volumesRealizados, backgroundColor: cPrimary, borderRadius: 6 }] },
        options: commonOptions
    });

    // SNC
    let logsSnc = STATE.metricas_saude.sort((a,b) => new Date(a.data) - new Date(b.data)).slice(-10);
    let labelsSnc = logsSnc.map(l => l.data.substring(5).replace('-','/'));
    let sonoProfData = logsSnc.map(l => l.sono_profundo);
    let citData = logsSnc.map(l => {
        let e = STATE.execucao_diaria.find(ex => ex.data_execucao === l.data);
        return e ? e.cit : 0;
    });

    if(charts.saude) charts.saude.destroy();
    charts.saude = new Chart(document.getElementById('chart-saude'), {
        type: 'line',
        data: {
            labels: labelsSnc.length ? labelsSnc : ['Sem Dados'],
            datasets: [
                { label: 'Carga Interna (CIT)', data: citData, borderColor: cSecondary, backgroundColor: cSecondarySoft, yAxisID: 'y', fill: true, tension: 0.3 },
                { label: 'Sono Profundo (min)', data: sonoProfData, borderColor: cPrimary, backgroundColor: cPrimarySoft, yAxisID: 'y1', fill: true, tension: 0.3 }
            ]
        },
        options: {
            responsive: true,
            plugins: { legend: { labels: { color: fontColor } } },
            scales: {
                x: { ticks: { color: fontColor }, grid: { color: gridColor } },
                y: { type: 'linear', display: true, position: 'left', ticks: { color: fontColor }, grid: { color: gridColor } },
                y1: { type: 'linear', display: true, position: 'right', ticks: { color: fontColor }, grid: { drawOnChartArea: false } }
            }
        }
    });
}