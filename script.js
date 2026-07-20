/* ==========================================================================
   LÓGICA JAVASCRIPT - PLATAFORMA TAF 2850m (NIKE RUN & APPLE EDITION)
   ========================================================================== */

const DB_KEY = 'taf_performance_db_v4';

// ESTRUTURA INICIAL PADRÃO DE MÓDULOS E PRESCRIÇÕES TAF
const DEFAULT_MODULOS = [
    {
        id: "m1",
        titulo: "Módulo 1: Base Aeróbica & VO2 Máx",
        badge: "Fase 1",
        treinos: [
            { id: "t1", data: "2026-07-20", titulo: "Rodagem de Regeneração 5km", pace_alvo: "05:15", peso_xp: 15, descricao: "Corrida contínua em Z2 para desenvolvimento de base mitocondrial e regeneração vascular. Mantenha esforço RPE 4-5.", concluido: false },
            { id: "t2", data: "2026-07-22", titulo: "Tiros de 400m (8 Repetições)", pace_alvo: "04:10", peso_xp: 25, descricao: "8 tiros de 400m na pista com pausa de 1'30\" trotando. Foco na cadência elevada e biomecânica de corrida.", concluido: false },
            { id: "t3", data: "2026-07-25", titulo: "Fartlek Variado 6km", pace_alvo: "04:45", peso_xp: 20, descricao: "Alternar 2 min no ritmo TAF (04'26\") com 1 min de caminhada/trote leve ao longo de 6km.", concluido: false }
        ]
    },
    {
        id: "m2",
        titulo: "Módulo 2: Densidade & Ritmo de Prova",
        badge: "Fase 2",
        treinos: [
            { id: "t4", data: "2026-08-01", titulo: "Intervalado 6x 800m", pace_alvo: "04:20", peso_xp: 30, descricao: "6 séries de 800m mantendo ritmo firme e constante de 3'28\" por volta de 800m. Intervalo de 2 minutos.", concluido: false },
            { id: "t5", data: "2026-08-05", titulo: "Tempo Run 3km no Pace TAF", pace_alvo: "04:26", peso_xp: 35, descricao: "Corrida ritmada contínua de 3000m exatamente no ritmo cravado de prova (04'26\"/km).", concluido: false },
            { id: "t6", data: "2026-08-10", titulo: "Simulado Parcial 2000m", pace_alvo: "04:25", peso_xp: 40, descricao: "Teste parcial de 5 voltas na pista de 400m para aferição da resposta lactática.", concluido: false }
        ]
    },
    {
        id: "m3",
        titulo: "Módulo 3: Polimento & Estratégia",
        badge: "Fase 3",
        treinos: [
            { id: "t7", data: "2026-09-01", titulo: "Controle de Ritmo 4x 1000m", pace_alvo: "04:24", peso_xp: 35, descricao: "Tiros de 1km para consolidação da percepção de ritmo de prova sem desgaste neuromuscular excessivo.", concluido: false },
            { id: "t8", data: "2026-09-15", titulo: "Polimento & Soltura 3km", pace_alvo: "05:00", peso_xp: 20, descricao: "Corrida bem leve para ativação neuromuscular na semana que antecede a avaliação final.", concluido: false }
        ]
    },
    {
        id: "m4",
        titulo: "Módulo 4: Simulado Oficial TAF",
        badge: "Prova Final",
        treinos: [
            { id: "t9", data: "2026-10-07", titulo: "Simulado Oficial TAF 2850m em Pista", pace_alvo: "04:26", peso_xp: 50, descricao: "Avaliação final completa de 2850m (7 voltas de 400m + 50m). Meta: Concluir em até 12min41s.", concluido: false }
        ]
    }
];

const INITIAL_STATE = {
    meta_principal: { pace_alvo_segundos: 266, data_limite: "2026-10-07" },
    modulos: DEFAULT_MODULOS,
    modulos_expandidos: ["m1"],
    execucao_diaria: [],
    metricas_saude: [],
    tema_escuro: true,
    treino_ativo_id: "t1"
};

let STATE = {};
let charts = {};

// CRONÔMETRO DE SIMULADO
let chronoInterval = null;
let chronoStartTime = 0;
let chronoElapsedTime = 0;
let chronoIsRunning = false;
let lapsData = [];

/* ==========================================================================
   INICIALIZAÇÃO DA APLICAÇÃO
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
    initDB();
    updateCountdown();
    renderModulosTree();
    renderActiveTreinoInReader(STATE.treino_ativo_id);
    updateXPWidget();
    populateTreinoSelect();
    renderDashboard();
    
    // Set default date in log form
    const logDataInput = document.getElementById('log-data');
    if (logDataInput && !logDataInput.value) {
        logDataInput.valueAsDate = new Date();
    }

    // Auto-fill pace in log form when workout reference is selected
    const logTreinoRef = document.getElementById('log-treino-ref');
    if (logTreinoRef) {
        logTreinoRef.addEventListener('change', (e) => {
            const id = e.target.value;
            STATE.modulos.forEach(m => {
                const t = m.treinos.find(item => item.id === id);
                if (t && t.pace_alvo && t.pace_alvo !== "00:00") {
                    const paceEl = document.getElementById('log-pace');
                    if (paceEl) paceEl.value = t.pace_alvo;
                }
            });
        });
    }
    
    document.getElementById('form-treino').addEventListener('submit', salvarLogTreino);
    const formModalExec = document.getElementById('form-modal-execution');
    if (formModalExec) {
        formModalExec.addEventListener('submit', salvarModalConclusaoTreino);
    }
});

function initDB() {
    const local = localStorage.getItem(DB_KEY);
    if (local) {
        try {
            STATE = JSON.parse(local);
            if (!STATE.modulos || STATE.modulos.length === 0) STATE.modulos = DEFAULT_MODULOS;
            if (!STATE.modulos_expandidos) STATE.modulos_expandidos = ["m1"];
        } catch (e) {
            STATE = { ...INITIAL_STATE };
        }
    } else {
        STATE = { ...INITIAL_STATE };
    }
    applyTheme();
}

function saveState() {
    localStorage.setItem(DB_KEY, JSON.stringify(STATE));
    updateXPWidget();
}

/* ==========================================================================
   NAVEGAÇÃO E RESPONSIVIDADE (IPHONE / IPAD / MAC)
   ========================================================================== */

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (window.innerWidth <= 767) {
        sidebar.classList.toggle('mobile-open');
    } else {
        sidebar.classList.toggle('collapsed');
    }
}

function toggleTheme() {
    STATE.tema_escuro = !STATE.tema_escuro;
    applyTheme();
    saveState();
    renderCharts();
}

function applyTheme() {
    if (STATE.tema_escuro) {
        document.body.classList.add('dark-theme');
        document.body.classList.remove('light-theme');
        document.getElementById('theme-icon').textContent = '🌓';
    } else {
        document.body.classList.add('light-theme');
        document.body.classList.remove('dark-theme');
        document.getElementById('theme-icon').textContent = '☀️';
    }
}

function switchView(viewName) {
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.mobile-nav-item').forEach(item => item.classList.remove('active'));
    
    const targetSection = document.getElementById(`view-${viewName}`);
    if (targetSection) targetSection.classList.add('active');
    
    const activeBtn = document.querySelector(`.tab-btn[data-view="${viewName}"]`);
    if (activeBtn) activeBtn.classList.add('active');

    const activeMobileItem = document.querySelector(`.mobile-nav-item[data-view="${viewName}"]`);
    if (activeMobileItem) activeMobileItem.classList.add('active');
    
    const sidebar = document.getElementById('sidebar');
    if (sidebar) sidebar.classList.remove('mobile-open');

    const bcMap = {
        'reader': 'Guia de Treino Interativo',
        'simulado': 'Simulado TAF 2850m',
        'dashboard': 'Analytics de Performance',
        'log': 'Registrar Log de Treino'
    };
    document.getElementById('bc-atual').textContent = bcMap[viewName] || 'Geral';

    if (viewName === 'dashboard') {
        renderCharts();
    }
}

/* ==========================================================================
   MODAL DO GUIA DE PISTA PDF
   ========================================================================== */

function abrirPdfModal() {
    const modal = document.getElementById('pdf-modal');
    if (modal) modal.classList.add('active');
}

function fecharPdfModal() {
    const modal = document.getElementById('pdf-modal');
    if (modal) modal.classList.remove('active');
}

function imprimirPdfGuia() {
    window.print();
}

/* ==========================================================================
   MÓDULOS E ÁRVORE DE AULAS/TREINOS DA SIDEBAR (STATEFUL EXPAND)
   ========================================================================== */

function renderModulosTree() {
    const container = document.getElementById('modulos-tree');
    if (!container) return;
    container.innerHTML = '';

    if (!STATE.modulos_expandidos) {
        STATE.modulos_expandidos = ["m1"];
    }

    STATE.modulos.forEach((modulo) => {
        const isExpanded = STATE.modulos_expandidos.includes(modulo.id);
        const modEl = document.createElement('div');
        modEl.className = `modulo-group ${isExpanded ? 'expanded' : ''}`;
        
        let htmlSubitens = '';
        modulo.treinos.forEach(t => {
            const isChecked = t.concluido ? 'checked' : '';
            const isActive = t.id === STATE.treino_ativo_id ? 'active' : '';
            
            htmlSubitens += `
                <div class="indice-item ${isActive}" onclick="selectTreinoItem('${t.id}')">
                    <div class="check-estudado ${isChecked}" onclick="toggleCheckTreino(event, '${t.id}')"></div>
                    <span class="indice-item-text">${t.titulo}</span>
                    <span class="badge-xp-small">+${t.peso_xp}XP</span>
                </div>
            `;
        });

        modEl.innerHTML = `
            <div class="modulo-header" onclick="toggleModuloAccordion('${modulo.id}')">
                <span class="modulo-badge">${modulo.badge}</span>
                <span class="modulo-titulo">${modulo.titulo}</span>
                <span class="modulo-chevron">▶</span>
            </div>
            <div class="modulo-subitens">
                ${htmlSubitens}
            </div>
        `;
        container.appendChild(modEl);
    });
}

function toggleModuloAccordion(moduloId) {
    if (!STATE.modulos_expandidos) STATE.modulos_expandidos = [];
    
    const idx = STATE.modulos_expandidos.indexOf(moduloId);
    if (idx >= 0) {
        STATE.modulos_expandidos.splice(idx, 1);
    } else {
        STATE.modulos_expandidos.push(moduloId);
    }
    
    saveState();
    renderModulosTree();
}

function toggleCheckTreino(event, treinoId) {
    event.stopPropagation();
    STATE.modulos.forEach(m => {
        const t = m.treinos.find(item => item.id === treinoId);
        if (t) t.concluido = !t.concluido;
    });

    saveState();
    renderModulosTree();
    renderActiveTreinoInReader(STATE.treino_ativo_id);
}

function selectTreinoItem(treinoId) {
    STATE.treino_ativo_id = treinoId;
    
    // Auto-expandir o módulo pai do treino selecionado se estiver fechado
    if (!STATE.modulos_expandidos) STATE.modulos_expandidos = [];
    STATE.modulos.forEach(m => {
        if (m.treinos.some(t => t.id === treinoId)) {
            if (!STATE.modulos_expandidos.includes(m.id)) {
                STATE.modulos_expandidos.push(m.id);
            }
        }
    });

    saveState();
    renderModulosTree();
    renderActiveTreinoInReader(treinoId);
    switchView('reader');
}

function renderActiveTreinoInReader(treinoId) {
    let treinoObj = null;
    let moduloPai = null;

    STATE.modulos.forEach(m => {
        const t = m.treinos.find(item => item.id === treinoId);
        if (t) {
            treinoObj = t;
            moduloPai = m;
        }
    });

    if (!treinoObj) return;

    // Header & Badges
    document.getElementById('reader-modulo-tag').textContent = `${moduloPai.titulo} • ${moduloPai.badge}`;
    document.getElementById('reader-titulo').textContent = treinoObj.titulo;
    document.getElementById('reader-subtitulo').textContent = `Data Alvo: ${formatarDataBr(treinoObj.data)}`;
    
    // Calcular Velocidade Estimada em km/h se houver pace
    const paceSec = paceToSegundos(treinoObj.pace_alvo);
    let speedKmH = "--";
    if (paceSec > 0) {
        speedKmH = (3600 / paceSec).toFixed(1) + " km/h";
    } else if (treinoObj.titulo.toLowerCase().includes("musculação")) {
        speedKmH = "Força & Core";
    } else if (treinoObj.titulo.toLowerCase().includes("jiu-jitsu")) {
        speedKmH = "Técnico / Mobilidade";
    } else {
        speedKmH = "Recuperação Passiva";
    }

    document.getElementById('reader-pace-alvo').textContent = treinoObj.pace_alvo !== "00:00" ? `${treinoObj.pace_alvo}/km` : "N/A (Força)";
    document.getElementById('reader-speed-alvo').textContent = speedKmH;
    document.getElementById('reader-xp-reward').textContent = `+${treinoObj.peso_xp} XP`;

    const statusBadge = document.getElementById('reader-status-badge');
    if (statusBadge) {
        statusBadge.textContent = treinoObj.concluido ? '✓ Concluído' : '⏳ Em Andamento';
        statusBadge.style.color = treinoObj.concluido ? 'var(--apple-green)' : 'var(--text-primary)';
    }

    // Botão de conclusão rápida
    const btnFinish = document.getElementById('btn-finish-current-workout');
    if (btnFinish) {
        if (treinoObj.concluido) {
            btnFinish.className = "btn-finish-workout completed";
            btnFinish.innerHTML = "✓ Treino Concluído (+XP Recebido)";
        } else {
            btnFinish.className = "btn-finish-workout";
            btnFinish.innerHTML = "⚡ Marcar Treino de Hoje como Concluído (+XP)";
        }
    }

    // Renderizar Etapas Visuais e Plano Tático Específico deste Treino
    renderWorkoutStagesAndTactics(treinoObj);
}

function concluirTreinoAtualPeloReader() {
    if (!STATE.treino_ativo_id) return;
    abrirModalConclusaoTreino(STATE.treino_ativo_id);
}

let currentWorkoutMode = 'corrida';

function setWorkoutMode(mode) {
    currentWorkoutMode = mode;
    const secCorrida = document.getElementById('section-metrics-corrida');
    const secForca = document.getElementById('section-metrics-forca');
    const btnCorrida = document.getElementById('btn-mode-corrida');
    const btnForca = document.getElementById('btn-mode-forca');

    if (mode === 'forca') {
        if (secCorrida) secCorrida.style.display = 'none';
        if (secForca) secForca.style.display = 'block';
        if (btnCorrida) btnCorrida.classList.remove('active');
        if (btnForca) btnForca.classList.add('active');
    } else {
        if (secCorrida) secCorrida.style.display = 'block';
        if (secForca) secForca.style.display = 'none';
        if (btnCorrida) btnCorrida.classList.add('active');
        if (btnForca) btnForca.classList.remove('active');
    }
}

function abrirModalConclusaoTreino(treinoId) {
    let treinoObj = null;
    STATE.modulos.forEach(m => {
        const t = m.treinos.find(item => item.id === (treinoId || STATE.treino_ativo_id));
        if (t) treinoObj = t;
    });

    if (!treinoObj) return;

    // Detectar automaticamente se é treino de força ou corrida
    const isStrength = treinoObj.titulo.toLowerCase().includes("musculação") || treinoObj.descricao.toLowerCase().includes("supino") || treinoObj.descricao.toLowerCase().includes("agachamento");
    setWorkoutMode(isStrength ? 'forca' : 'corrida');

    // Preencher informações do modal
    const nomeEl = document.getElementById('modal-treino-nome');
    if (nomeEl) nomeEl.textContent = `Treino: ${treinoObj.titulo} [${isStrength ? 'Força & Musculação' : 'Alvo: ' + treinoObj.pace_alvo}]`;

    // Data de execução padrão (hoje)
    const dataInput = document.getElementById('m-log-data');
    if (dataInput) dataInput.value = treinoObj.data || new Date().toISOString().split('T')[0];

    // Preencher sugestões para corrida
    const paceInput = document.getElementById('m-log-pace');
    if (paceInput) paceInput.value = (treinoObj.pace_alvo && treinoObj.pace_alvo !== "00:00") ? treinoObj.pace_alvo : "04:26";

    const distInput = document.getElementById('m-log-distancia');
    if (distInput) distInput.value = treinoObj.titulo.toLowerCase().includes("2850m") ? "2.85" : "5.0";

    const durInput = document.getElementById('m-log-duracao');
    if (durInput) durInput.value = treinoObj.titulo.toLowerCase().includes("2850m") ? "12" : "30";

    const fcMedio = document.getElementById('m-log-fc-medio');
    if (fcMedio && !fcMedio.value) fcMedio.value = "162";

    const fcMax = document.getElementById('m-log-fc-max');
    if (fcMax && !fcMax.value) fcMax.value = "178";

    const cadencia = document.getElementById('m-log-cadencia');
    if (cadencia && !cadencia.value) cadencia.value = "174";

    const teInput = document.getElementById('m-log-te');
    if (teInput && !teInput.value) teInput.value = "4.2";

    const rpe = document.getElementById('m-log-rpe');
    if (rpe && !rpe.value) rpe.value = "8";

    // RENDERIZAR INPUTS DE CARGA POR EXERCÍCIO SUGERIDO NA MUSCULAÇÃO
    renderExerciseLoadInputs(treinoObj);

    const series = document.getElementById('m-log-series');
    if (series && !series.value) series.value = "16";

    const descanso = document.getElementById('m-log-descanso');
    if (descanso && !descanso.value) descanso.value = "60";

    const fcForca = document.getElementById('m-log-fc-forca');
    if (fcForca && !fcForca.value) fcForca.value = "135";

    const rpeForca = document.getElementById('m-log-rpe-forca');
    if (rpeForca && !rpeForca.value) rpeForca.value = "7";

    // Métricas de recuperação Zepp
    const readiness = document.getElementById('m-log-readiness');
    if (readiness && !readiness.value) readiness.value = "85";

    const hrv = document.getElementById('m-log-hrv');
    if (hrv && !hrv.value) hrv.value = "68";

    const sonoTot = document.getElementById('m-log-sono-total');
    if (sonoTot && !sonoTot.value) sonoTot.value = "460";

    const sonoProf = document.getElementById('m-log-sono-profundo');
    if (sonoProf && !sonoProf.value) sonoProf.value = "105";

    const dor = document.getElementById('m-log-dor');
    if (dor && !dor.value) dor.value = "2";

    const modal = document.getElementById('modal-log-execution');
    if (modal) modal.classList.add('active');
}

function renderExerciseLoadInputs(treinoObj) {
    const container = document.getElementById('container-cargas-exercicios');
    if (!container) return;

    const exercises = parseStrengthWorkoutDescription(treinoObj.descricao || "");
    if (!exercises || exercises.length === 0) {
        container.innerHTML = `<p style="font-size: 12px; color: var(--text-muted);">Insira as cargas utilizadas no treino de hoje:</p>
        <input type="number" class="form-control input-carga-ex" data-ex-name="Exercício Geral" placeholder="Carga Geral (kg) ex: 50">`;
        return;
    }

    container.innerHTML = `
        <div style="font-size: 12px; font-weight: 800; color: var(--nike-volt); text-transform: uppercase; margin-bottom: 10px;">
            💪 Carga Utilizada em Cada Exercício (kg)
        </div>
        ${exercises.map((ex, idx) => `
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 8px;">
                <span style="font-size: 13px; font-weight: 700; color: var(--text-primary); flex: 1; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">
                    ${idx + 1}. ${ex.name} <span style="font-size: 11px; color: var(--text-muted); font-weight: 400;">(${ex.sets})</span>
                </span>
                <input type="number" class="form-control input-carga-ex" data-ex-name="${ex.name}" style="width: 130px; font-size: 13px; text-align: right;" placeholder="Carga (kg)">
            </div>
        `).join('')}
    `;
}

function fecharModalConclusaoTreino() {
    const modal = document.getElementById('modal-log-execution');
    if (modal) modal.classList.remove('active');
}

/* IMPORTAÇÃO RÁPIDA DE TEXTO DO ZEPP / ESTEIRA */
function processarTextoZepp() {
    const rawText = document.getElementById('zepp-quick-paste').value;
    if (!rawText || !rawText.trim()) {
        alert("Cole um texto copiado do Zepp ou dados da esteira.");
        return;
    }

    parseAndFillMetricsText(rawText);
}

/* LEITOR OCR REAL DE PRINT DA ESTEIRA OU ZEPP VIA TESSERACT.JS */
function processarPrintImagem(event) {
    const file = event.target.files[0];
    const statusEl = document.getElementById('print-upload-status');
    if (!file) return;

    if (statusEl) statusEl.textContent = "⏳ Analisando texto da imagem via Tesseract OCR...";

    if (typeof Tesseract === 'undefined') {
        if (statusEl) statusEl.textContent = "⚠️ Tesseract OCR não carregou. Use a colagem de texto.";
        alert("A biblioteca Tesseract OCR está carregando. Se necessário, use a caixa de colagem de texto acima.");
        return;
    }

    Tesseract.recognize(
        file,
        'por+eng',
        { logger: m => {
            if (m.status === 'recognizing text' && statusEl) {
                statusEl.textContent = `⏳ Lendo Print: ${Math.round(m.progress * 100)}%`;
            }
        }}
    ).then(({ data: { text } }) => {
        if (statusEl) statusEl.textContent = "✓ OCR concluído com sucesso!";
        console.log("Texto extraído da imagem pelo Tesseract:", text);
        parseAndFillMetricsText(text);
    }).catch(err => {
        console.error("Erro no Tesseract OCR:", err);
        if (statusEl) statusEl.textContent = "⚠️ Não foi possível ler o texto da imagem.";
        alert("Não conseguimos extrair texto claro dessa imagem. Tente colar os dados como texto na caixa acima!");
    });
}

/* FUNÇÃO CENTRAL DE REGEX PARSING DE TEXTO E PREENCHIMENTO */
function parseAndFillMetricsText(text) {
    let detectados = [];

    // Distância (ex: 5.00 km, 2,85 km, 2.85km)
    const distMatch = text.match(/(\d+[.,]\d+)\s*k?m/i) || text.match(/\b(\d+[\.,]\d{2})\b/);
    if (distMatch) {
        const dVal = distMatch[1].replace(',', '.');
        const dEl = document.getElementById('m-log-distancia');
        if (dEl) dEl.value = dVal;
        detectados.push(`Distância: ${dVal}km`);
    }

    // Pace (ex: pace 04:26, 4:26, 04'26")
    const paceMatch = text.match(/(?:pace\s*)?(\d{1,2})[':](\d{2})/i);
    if (paceMatch) {
        const pVal = `${paceMatch[1].padStart(2, '0')}:${paceMatch[2]}`;
        const pEl = document.getElementById('m-log-pace');
        if (pEl) pEl.value = pVal;
        detectados.push(`Pace: ${pVal}`);
    }

    // Duração (ex: 12 min, 12:00, 12m)
    const durMatch = text.match(/(\d+)\s*(?:min|m\b)/i);
    if (durMatch && !durMatch[0].includes('km')) {
        const durEl = document.getElementById('m-log-duracao');
        if (durEl) durEl.value = durMatch[1];
        detectados.push(`Duração: ${durMatch[1]}min`);
    }

    // Frequência Cardíaca (ex: 165 bpm, 165bpm, HR 165)
    const bpmMatch = text.match(/(\d{2,3})\s*bpm/i) || text.match(/hr\s*(\d{2,3})/i);
    if (bpmMatch) {
        const fcEl = document.getElementById('m-log-fc-medio');
        if (fcEl) fcEl.value = bpmMatch[1];
        detectados.push(`FC: ${bpmMatch[1]}bpm`);
    }

    // Cadência (ex: 176 spm, 176spm, cad 176)
    const spmMatch = text.match(/(\d{2,3})\s*spm/i) || text.match(/cad\w*\s*(\d{2,3})/i);
    if (spmMatch) {
        const cadEl = document.getElementById('m-log-cadencia');
        if (cadEl) cadEl.value = spmMatch[1];
        detectados.push(`Cadência: ${spmMatch[1]}spm`);
    }

    // Training Effect TE (ex: TE 4.2, TE 3.5)
    const teMatch = text.match(/te\s*(\d+[.,]\d+)/i);
    if (teMatch) {
        const teVal = teMatch[1].replace(',', '.');
        const teEl = document.getElementById('m-log-te');
        if (teEl) teEl.value = teVal;
        detectados.push(`TE: ${teVal}`);
    }

    if (detectados.length > 0) {
        alert(`✨ Leitura concluída!\nMétricas auto-preenchidas: ${detectados.join(', ')}`);
    } else {
        alert("O leitor encontrou o texto, mas não conseguiu mapear números específicos de pace/distância/FC. Verifique se a imagem está legível.");
    }
}

function salvarModalConclusaoTreino(e) {
    e.preventDefault();
    
    let treinoObj = null;
    STATE.modulos.forEach(m => {
        const t = m.treinos.find(item => item.id === STATE.treino_ativo_id);
        if (t) treinoObj = t;
    });

    const dataExec = document.getElementById('m-log-data').value;
    const isStrength = currentWorkoutMode === 'forca';
    const idUnico = Date.now().toString();

    let execEntry = {
        id: idUnico,
        data_execucao: dataExec,
        id_treino_catalogo: STATE.treino_ativo_id,
        tipo: isStrength ? 'forca' : 'corrida'
    };

    if (isStrength) {
        // Coletar cargas dos exercícios individuais
        const cargasInputs = document.querySelectorAll('.input-carga-ex');
        const cargasList = [];
        cargasInputs.forEach(inp => {
            const exName = inp.getAttribute('data-ex-name') || 'Exercício';
            const valKg = parseFloat(inp.value) || 0;
            cargasList.push({ exercicio: exName, carga_kg: valKg });
        });

        execEntry.cargas_exercicios = cargasList;
        execEntry.series_totais = parseInt(document.getElementById('m-log-series').value) || 0;
        execEntry.descanso_segundos = parseInt(document.getElementById('m-log-descanso').value) || 0;
        execEntry.fc_medio = parseInt(document.getElementById('m-log-fc-forca').value) || 0;
        execEntry.rpe = parseInt(document.getElementById('m-log-rpe-forca').value) || 7;
        execEntry.cit = execEntry.rpe * 45;
    } else {
        const paceVal = document.getElementById('m-log-pace').value;
        const durVal = parseInt(document.getElementById('m-log-duracao').value) || 0;
        const rpeVal = parseInt(document.getElementById('m-log-rpe').value) || 8;

        execEntry.ritmo_medio_segundos = paceToSegundos(paceVal);
        execEntry.distancia_km = parseFloat(document.getElementById('m-log-distancia').value) || 0;
        execEntry.duracao_minutos = durVal;
        execEntry.fc_medio = parseInt(document.getElementById('m-log-fc-medio').value) || 0;
        execEntry.fc_max = parseInt(document.getElementById('m-log-fc-max').value) || 0;
        execEntry.cadencia = parseInt(document.getElementById('m-log-cadencia').value) || 0;
        execEntry.te_aerobico = parseFloat(document.getElementById('m-log-te').value) || 4.0;
        execEntry.rpe = rpeVal;
        execEntry.cit = rpeVal * durVal;
    }

    STATE.execucao_diaria.push(execEntry);

    // Salvar Métricas de Saúde, HRV e Zepp Readiness
    STATE.metricas_saude.push({
        id: idUnico,
        data: dataExec,
        readiness_score: parseInt(document.getElementById('m-log-readiness').value) || 85,
        hrv: parseInt(document.getElementById('m-log-hrv').value) || 68,
        sono_total: parseInt(document.getElementById('m-log-sono-total').value) || 460,
        sono_profundo: parseInt(document.getElementById('m-log-sono-profundo').value) || 105,
        dor_muscular: parseInt(document.getElementById('m-log-dor').value) || 2
    });

    // Marcar treino como concluído
    if (treinoObj) {
        treinoObj.concluido = true;
    }

    saveState();
    renderModulosTree();
    renderActiveTreinoInReader(STATE.treino_ativo_id);
    renderDashboard();
    renderCharts();
    
    fecharModalConclusaoTreino();
    alert(`🏆 Treino registrado com sucesso! Leitura e cargas individuais salvas (+${treinoObj ? treinoObj.peso_xp : 20} XP).`);
}

function renderWorkoutStagesAndTactics(treinoObj) {
    const stagesContainer = document.getElementById('workout-stages-container');
    const tacticalContainer = document.getElementById('workout-tactical-container');
    if (!stagesContainer || !tacticalContainer) return;

    const desc = treinoObj.descricao || "";
    const descLower = desc.toLowerCase();
    const tituloLower = (treinoObj.titulo || "").toLowerCase();

    // 1. VERIFICAR SE É TREINO DE CORRIDA ESTRUTURADO
    if (descLower.includes("aquecimento:") || descLower.includes("principal:") || descLower.includes("tiros")) {
        const parts = parseRunningWorkoutDescription(desc);
        
        stagesContainer.innerHTML = `
            ${parts.aquecimento ? `
                <div class="workout-stage-card stage-warmup">
                    <div class="stage-header-line">
                        <span class="stage-title-text">🔥 1. Aquecimento & Ativação</span>
                        <span class="stage-badge-tag">Z2 / Ativação</span>
                    </div>
                    <div class="stage-body-text">${parts.aquecimento}</div>
                </div>
            ` : ''}

            ${parts.principal ? `
                <div class="workout-stage-card stage-main">
                    <div class="stage-header-line">
                        <span class="stage-title-text">⚡ 2. Bloco Principal (Estímulo Alvo)</span>
                        <span class="stage-badge-tag" style="background: var(--nike-volt); color: #000;">Z4 / VO2 Máx</span>
                    </div>
                    <div class="stage-body-text" style="font-size: 15px; font-weight: 600; color: var(--text-primary);">${parts.principal}</div>
                </div>
            ` : ''}

            ${parts.intervalo ? `
                <div class="workout-stage-card stage-rest">
                    <div class="stage-header-line">
                        <span class="stage-title-text">⏱️ 3. Intervalo de Recuperação</span>
                        <span class="stage-badge-tag" style="color: var(--apple-cyan);">Caminhada Ativa</span>
                    </div>
                    <div class="stage-body-text">${parts.intervalo}</div>
                </div>
            ` : ''}

            ${parts.desaquecimento ? `
                <div class="workout-stage-card stage-cooldown">
                    <div class="stage-header-line">
                        <span class="stage-title-text">🧊 4. Desaquecimento & Volta à Calma</span>
                        <span class="stage-badge-tag">Regeneração</span>
                    </div>
                    <div class="stage-body-text">${parts.desaquecimento}</div>
                </div>
            ` : ''}
        `;

        // PLANO TÁTICO ESPECÍFICO DESTE TREINO DE CORRIDA
        tacticalContainer.innerHTML = `
            <h3 style="font-size: 13px; color: var(--nike-volt); font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 16px; display: flex; align-items: center; gap: 8px;">
                <span>🎯 Plano Tático de Execução Deste Treino</span>
            </h3>
            <div class="track-strategy-grid">
                <div class="track-split-card">
                    <div class="split-header">
                        <span class="split-phase">🚀 ETAPA 1: AQUECIMENTO</span>
                        <span class="split-dist">Primeiros 5-10 min</span>
                    </div>
                    <div class="split-metrics">
                        <span class="split-pace">Progressivo</span>
                        <span class="split-speed">Até 9.0 km/h</span>
                    </div>
                    <div class="split-desc">Eleve os batimentos sem acumular ácido lático. Mantenha inclinação de 1.0%.</div>
                </div>

                <div class="track-split-card">
                    <div class="split-header">
                        <span class="split-phase">⚡ ETAPA 2: TIROS / ESTÍMULO</span>
                        <span class="split-dist">Bloco Principal</span>
                    </div>
                    <div class="split-metrics">
                        <span class="split-pace">Pace ${treinoObj.pace_alvo}</span>
                        <span class="split-speed">Velocidade Alvo</span>
                    </div>
                    <div class="split-desc">Foque na cadência alta (>175 spm) e orelhas alinhadas com os ombros. Solte os braços.</div>
                </div>

                <div class="track-split-card">
                    <div class="split-header">
                        <span class="split-phase">⏱️ ETAPA 3: PAUSA ATIVA</span>
                        <span class="split-dist">Entre as Séries</span>
                    </div>
                    <div class="split-metrics">
                        <span class="split-pace">Caminhada</span>
                        <span class="split-speed">4.5 - 5.0 km/h</span>
                    </div>
                    <div class="split-desc">Não pare totalmente de andar. Mantenha a bomba muscular panturrilha ativa para drenar o lactato.</div>
                </div>

                <div class="track-split-card">
                    <div class="split-header">
                        <span class="split-phase">🧊 ETAPA 4: REGENERAÇÃO</span>
                        <span class="split-dist">Finalização</span>
                    </div>
                    <div class="split-metrics">
                        <span class="split-pace">Trote Leve</span>
                        <span class="split-speed">Desaceleração</span>
                    </div>
                    <div class="split-desc">Expire profundamente pelo nariz para acionar o sistema parassimpático pós-treino.</div>
                </div>
            </div>
        `;

    // 2. VERIFICAR SE É TREINO DE MUSCULAÇÃO OU CORE
    } else if (tituloLower.includes("musculação") || descLower.includes("supino") || descLower.includes("agachamento") || descLower.includes("puxada")) {
        const exercises = parseStrengthWorkoutDescription(desc);
        
        stagesContainer.innerHTML = `
            <div class="workout-stage-card stage-main">
                <div class="stage-header-line">
                    <span class="stage-title-text">🏋️ Foco Muscular & Fortalecimento de Base TAF</span>
                    <span class="stage-badge-tag" style="background: var(--nike-volt); color: #000;">Força & Estabilidade</span>
                </div>
                <p style="color: var(--text-secondary); font-size: 13.5px; margin-bottom: 12px;">
                    Execute os exercícios mantendo cadência controlada (especialmente na fase de descida do peso).
                </p>
                
                <div class="exercises-cards-grid">
                    ${exercises.map(ex => `
                        <div class="exercise-item-card">
                            <span class="exercise-name">${ex.name}</span>
                            <span class="exercise-sets">${ex.sets}</span>
                            ${ex.notes ? `<span class="exercise-notes">${ex.notes}</span>` : ''}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        tacticalContainer.innerHTML = `
            <h3 style="font-size: 13px; color: var(--nike-volt); font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 16px;">
                <span>🎯 Diretrizes Táticas para a Musculação</span>
            </h3>
            <div class="track-strategy-grid">
                <div class="track-split-card">
                    <div class="split-header">
                        <span class="split-phase">⏱️ CADÊNCIA EXCENTRICA</span>
                        <span class="split-dist">3 Segundos na Descida</span>
                    </div>
                    <div class="split-desc">Controle a fase negativa do movimento para fortalecer tendões e prevenir canelite na corrida.</div>
                </div>

                <div class="track-split-card">
                    <div class="split-header">
                        <span class="split-phase">🛡️ PROTEÇÃO LOMBAR & CORE</span>
                        <span class="split-dist">Bracing Abdominal</span>
                    </div>
                    <div class="split-desc">Mantenha a musculatura do Core contraída em todas as séries para proteger a coluna.</div>
                </div>

                <div class="track-split-card">
                    <div class="split-header">
                        <span class="split-phase">💧 INTERVALO INTER-SÉRIES</span>
                        <span class="split-dist">60 a 90 Segundos</span>
                    </div>
                    <div class="split-desc">Descanse o tempo necessário para recuperar o trifosfato de adenosina (ATP) sem esfriar o corpo.</div>
                </div>
            </div>
        `;

    // 3. OUTROS TREINOS (Jiu-Jitsu / Descanso / Rodagem simples)
    } else {
        stagesContainer.innerHTML = `
            <div class="workout-stage-card stage-warmup">
                <div class="stage-header-line">
                    <span class="stage-title-text">📌 Orientação do Dia</span>
                    <span class="stage-badge-tag">Rotina Geral</span>
                </div>
                <div class="stage-body-text">${desc}</div>
            </div>
        `;

        tacticalContainer.innerHTML = `
            <h3 style="font-size: 13px; color: var(--nike-volt); font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 16px;">
                <span>🎯 Diretrizes de Recuperação</span>
            </h3>
            <div class="track-strategy-grid">
                <div class="track-split-card">
                    <div class="split-header">
                        <span class="split-phase">🌙 RECUPERAÇÃO DO SNC</span>
                        <span class="split-dist">Descanso Passivo</span>
                    </div>
                    <div class="split-desc">Foque em sono reparador profundo e hidratação para supercompensar os treinos da semana.</div>
                </div>
            </div>
        `;
    }
}

// HELPER PARA PARSE DE TEXTO DE CORRIDA
function parseRunningWorkoutDescription(text) {
    const result = { aquecimento: '', principal: '', intervalo: '', desaquecimento: '' };
    
    const parts = text.split(/(Aquecimento:|Principal:|Intervalo:|Desaquecimento:)/i);
    for (let i = 1; i < parts.length; i += 2) {
        const key = parts[i].toLowerCase().replace(':', '').trim();
        const val = parts[i + 1] ? parts[i + 1].trim() : '';
        if (key.includes('aquecimento')) result.aquecimento = val;
        else if (key.includes('principal')) result.principal = val;
        else if (key.includes('intervalo')) result.intervalo = val;
        else if (key.includes('desaquecimento')) result.desaquecimento = val;
    }
    
    if (!result.principal) result.principal = text;
    return result;
}

// HELPER PARA PARSE DE EXERCÍCIOS DE MUSCULAÇÃO
function parseStrengthWorkoutDescription(text) {
    const exercises = [];
    const sentences = text.split('. ');

    sentences.forEach(s => {
        if (!s.trim()) return;
        const match = s.match(/(.*?):\s*(\d+x\d+[-\d]*|\d+\s*séries|\d+\s*série[s]?)(.*)/i);
        if (match) {
            exercises.push({
                name: match[1].trim(),
                sets: match[2].trim(),
                notes: match[3] ? match[3].replace(/^\s*\(|\)\s*$/g, '').trim() : ''
            });
        } else {
            exercises.push({
                name: s.trim(),
                sets: "3x12",
                notes: ""
            });
        }
    });

    return exercises.length > 0 ? exercises : [{ name: text, sets: "Geral", notes: "" }];
}

/* ==========================================================================
   XP WIDGET E METRICAS GLOBAIS
   ========================================================================== */

function updateXPWidget() {
    let totalXpPossivel = 0;
    let xpConquistado = 0;

    STATE.modulos.forEach(m => {
        m.treinos.forEach(t => {
            totalXpPossivel += (t.peso_xp || 0);
            if (t.concluido) xpConquistado += (t.peso_xp || 0);
        });
    });

    if (totalXpPossivel === 0) totalXpPossivel = 100;
    const perc = Math.min((xpConquistado / totalXpPossivel) * 100, 100).toFixed(1);

    document.getElementById('xp-text').textContent = `${xpConquistado} / ${totalXpPossivel} XP (${perc}%)`;
    document.getElementById('xp-bar-fill').style.width = `${perc}%`;
}

function updateCountdown() {
    const dataAlvo = new Date(STATE.meta_principal.data_limite);
    const hoje = new Date();
    const diffTime = dataAlvo - hoje;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    const tagEl = document.getElementById('dias-restantes-tag');
    if (tagEl) {
        tagEl.textContent = diffDays > 0 ? `Restam ${diffDays} dias para a prova` : `Dia da Prova Chegou!`;
    }
}

/* ==========================================================================
   CRONÔMETRO INTERATIVO DE SIMULADO TAF
   ========================================================================== */

function abrirSimulado(tipo) {
    switchView('simulado');
}

function startChrono() {
    if (chronoIsRunning) return;
    chronoIsRunning = true;
    chronoStartTime = Date.now() - chronoElapsedTime;
    
    chronoInterval = setInterval(() => {
        chronoElapsedTime = Date.now() - chronoStartTime;
        updateChronoDisplay();
    }, 10);

    document.getElementById('btn-start-chrono').style.display = 'none';
    document.getElementById('btn-pause-chrono').style.display = 'inline-flex';
    document.getElementById('btn-lap-chrono').disabled = false;
}

function pauseChrono() {
    if (!chronoIsRunning) return;
    chronoIsRunning = false;
    clearInterval(chronoInterval);

    document.getElementById('btn-start-chrono').style.display = 'inline-flex';
    document.getElementById('btn-pause-chrono').style.display = 'none';
}

function resetChrono() {
    pauseChrono();
    chronoElapsedTime = 0;
    lapsData = [];
    updateChronoDisplay();
    renderLapsTable();
    document.getElementById('btn-lap-chrono').disabled = true;
}

function updateChronoDisplay() {
    const totalMs = chronoElapsedTime;
    const minutes = Math.floor(totalMs / 60000);
    const seconds = Math.floor((totalMs % 60000) / 1000);
    const ms = Math.floor((totalMs % 1000) / 10);

    const minStr = String(minutes).padStart(2, '0');
    const secStr = String(seconds).padStart(2, '0');
    const msStr = String(ms).padStart(2, '0');

    document.getElementById('chrono-display').innerHTML = `${minStr}:${secStr}.<span class="ms">${msStr}</span>`;
}

function recordLap() {
    if (!chronoIsRunning) return;
    
    const lapNumber = lapsData.length + 1;
    const lapDistanceMeters = 400;
    const cumulativeMeters = lapNumber * lapDistanceMeters;
    
    const currentTotalTime = chronoElapsedTime;
    const lastLapTotalTime = lapsData.length > 0 ? lapsData[lapsData.length - 1].cumulativeTime : 0;
    const lapTimeMs = currentTotalTime - lastLapTotalTime;
    
    const lapTimeSec = lapTimeMs / 1000;
    const lapPaceSecPerKm = (lapTimeSec / 0.4);

    lapsData.push({
        lapNumber,
        distanceMeters: cumulativeMeters,
        lapTimeMs,
        cumulativeTime: currentTotalTime,
        paceSecPerKm: lapPaceSecPerKm
    });

    renderLapsTable();
}

function renderLapsTable() {
    const tbody = document.getElementById('laps-tbody');
    if (lapsData.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">
                    Nenhuma volta registrada. Pressione "Iniciar Simulado" para começar!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = lapsData.map(lap => `
        <tr>
            <td><strong>Volta ${lap.lapNumber}</strong></td>
            <td>${lap.distanceMeters}m</td>
            <td>${formatMs(lap.lapTimeMs)}</td>
            <td>${formatMs(lap.cumulativeTime)}</td>
            <td><strong style="color: var(--nike-volt);">${segundosToFormatPace(lap.paceSecPerKm)}/km</strong></td>
        </tr>
    `).reverse().join('');
}

function formatMs(ms) {
    const min = Math.floor(ms / 60000);
    const sec = Math.floor((ms % 60000) / 1000);
    const milli = Math.floor((ms % 1000) / 10);
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(milli).padStart(2, '0')}`;
}

/* ==========================================================================
   LOG DE TREINO MANUAL E IMPORTAÇÃO
   ========================================================================== */

function populateTreinoSelect() {
    const sel = document.getElementById('log-treino-ref');
    if (!sel) return;
    sel.innerHTML = '<option value="">Selecione um Treino Prescrito...</option>';

    STATE.modulos.forEach(m => {
        m.treinos.forEach(t => {
            sel.innerHTML += `<option value="${t.id}">[${t.pace_alvo}] ${t.titulo}</option>`;
        });
    });
}

function salvarLogTreino(e) {
    e.preventDefault();
    const paceInput = document.getElementById('log-pace').value;
    const rpe = parseInt(document.getElementById('log-rpe').value) || 0;
    const dur = parseInt(document.getElementById('log-duracao').value) || 0;
    const sonoTotal = parseInt(document.getElementById('log-sono-total').value) || 0;
    const sonoProf = parseInt(document.getElementById('log-sono-profundo').value) || 0;
    const dataExecucao = document.getElementById('log-data').value;
    const treinoRefId = document.getElementById('log-treino-ref').value;

    const logEntry = {
        id: Date.now().toString(),
        data_execucao: dataExecucao,
        id_treino_catalogo: treinoRefId,
        ritmo_medio_segundos: paceToSegundos(paceInput),
        distancia_km: parseFloat(document.getElementById('log-distancia').value) || 0,
        rpe,
        duracao_minutos: dur,
        cit: rpe * dur
    };

    STATE.execucao_diaria.push(logEntry);

    if (sonoTotal > 0 || sonoProf > 0) {
        STATE.metricas_saude.push({
            id: logEntry.id,
            data: dataExecucao,
            sono_total: sonoTotal,
            sono_profundo: sonoProf
        });
    }

    if (treinoRefId) {
        STATE.modulos.forEach(m => {
            const t = m.treinos.find(item => item.id === treinoRefId);
            if (t) t.concluido = true;
        });
    }

    saveState();
    renderModulosTree();
    renderDashboard();
    renderCharts();
    e.target.reset();

    // Reset default date in log form
    const logDataInput = document.getElementById('log-data');
    if (logDataInput) logDataInput.valueAsDate = new Date();
    
    alert("Execução registrada com sucesso! Seu nível de energia (XP) foi atualizado.");
    switchView('dashboard');
}

function importarPlanejamento(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            if (Array.isArray(data)) {
                // Categorizar treinos por fases de periodização
                const mBase = { id: "m1", titulo: "Módulo 1: Fase de Base", badge: "Base", treinos: [] };
                const mChoque = { id: "m2", titulo: "Módulo 2: Fase de Choque", badge: "Choque", treinos: [] };
                const mDeload = { id: "m3", titulo: "Módulo 3: Fase de Deload", badge: "Deload", treinos: [] };
                const mPeak = { id: "m4", titulo: "Módulo 4: Polimento & Peak", badge: "Peak", treinos: [] };

                data.forEach((t, index) => {
                    const item = {
                        id: t.id || `json_t_${index}_${Date.now()}`,
                        data: t.data || "2026-07-20",
                        titulo: t.titulo,
                        descricao: t.descricao || "",
                        pace_alvo: t.pace_alvo || "04:26",
                        peso_xp: t.peso_xp || 2,
                        concluido: false
                    };

                    const tituloLower = (t.titulo || "").toLowerCase();
                    if (tituloLower.includes("choque")) {
                        mChoque.treinos.push(item);
                    } else if (tituloLower.includes("deload") || tituloLower.includes("regenera")) {
                        mDeload.treinos.push(item);
                    } else if (tituloLower.includes("peak") || tituloLower.includes("polimento") || tituloLower.includes("simulado")) {
                        mPeak.treinos.push(item);
                    } else {
                        mBase.treinos.push(item);
                    }
                });

                const novosModulos = [mBase, mChoque, mDeload, mPeak].filter(m => m.treinos.length > 0);
                STATE.modulos = novosModulos.length > 0 ? novosModulos : DEFAULT_MODULOS;
                STATE.modulos_expandidos = STATE.modulos.map(m => m.id); // Expandir todos ao importar

                if (STATE.modulos[0] && STATE.modulos[0].treinos[0]) {
                    STATE.treino_ativo_id = STATE.modulos[0].treinos[0].id;
                }

                saveState();
                renderModulosTree();
                populateTreinoSelect();
                if (STATE.treino_ativo_id) renderActiveTreinoInReader(STATE.treino_ativo_id);
                alert(`Macrociclo importado com sucesso! ${data.length} treinos organizados na estrutura de módulos.`);
            }
        } catch (err) {
            alert("Erro ao ler o arquivo JSON. Certifique-se de que é uma lista válida de treinos.");
        }
    };
    reader.readAsText(file);
}

/* ==========================================================================
   DASHBOARD & GRÁFICOS (CHART.JS COM NIKE VOLT ACCENTS)
   ========================================================================== */

function renderDashboard() {
    let totalConcluidos = 0;
    let totalTreinos = 0;

    STATE.modulos.forEach(m => {
        m.treinos.forEach(t => {
            totalTreinos++;
            if (t.concluido) totalConcluidos++;
        });
    });

    const elTotal = document.getElementById('dash-total-concluidos');
    if (elTotal) elTotal.textContent = `${totalConcluidos} / ${totalTreinos}`;

    // Calcular o melhor pace registrado nos logs
    const logsComPace = STATE.execucao_diaria.filter(e => e.ritmo_medio_segundos > 0);
    const bestPaceEl = document.getElementById('dash-best-pace');
    if (bestPaceEl) {
        if (logsComPace.length > 0) {
            const minSegundos = Math.min(...logsComPace.map(l => l.ritmo_medio_segundos));
            bestPaceEl.textContent = `${segundosToFormatPace(minSegundos)}/km`;
        } else {
            bestPaceEl.textContent = `04'26"/km (Alvo)`;
        }
    }
}

function renderCharts() {
    const isDark = STATE.tema_escuro;
    const fontColor = isDark ? '#98989D' : '#636366';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';

    const logs = [...STATE.execucao_diaria].sort((a,b) => new Date(a.data_execucao) - new Date(b.data_execucao)).slice(-10);
    const labels = logs.length ? logs.map(l => formatarDataShort(l.data_execucao)) : ['Sem dados'];
    const pacesRealizados = logs.length ? logs.map(l => l.ritmo_medio_segundos) : [270];
    const pacesAlvo = logs.length ? logs.map(() => 266) : [266];
    const fcMedioData = logs.length ? logs.map(l => l.fc_medio || 162) : [160];
    const cadenciaData = logs.length ? logs.map(l => l.cadencia || 174) : [174];
    const volumes = logs.length ? logs.map(l => l.distancia_km) : [0];

    // Gráfico 1: Pace Realizado vs Meta & FC Médio
    if (charts.pace) charts.pace.destroy();
    const ctxPace = document.getElementById('chart-pace');
    if (ctxPace) {
        charts.pace = new Chart(ctxPace, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    { label: 'Pace Realizado', data: pacesRealizados, borderColor: '#CCFF00', backgroundColor: 'rgba(204, 255, 0, 0.15)', fill: true, tension: 0.35, borderWidth: 3, yAxisID: 'y' },
                    { label: 'Meta TAF (04\'26")', data: pacesAlvo, borderColor: '#FF2D55', borderDash: [5, 5], borderWidth: 2, yAxisID: 'y' },
                    { label: 'FC Médio (BPM)', data: fcMedioData, borderColor: '#FF9500', backgroundColor: 'transparent', borderWidth: 2, yAxisID: 'y1', tension: 0.3 }
                ]
            },
            options: {
                responsive: true,
                plugins: { legend: { labels: { color: fontColor } } },
                scales: {
                    x: { ticks: { color: fontColor }, grid: { color: gridColor } },
                    y: { position: 'left', ticks: { color: fontColor, callback: (v) => segundosToFormatPace(v) }, grid: { color: gridColor } },
                    y1: { position: 'right', display: true, ticks: { color: '#FF9500', callback: (v) => `${v} bpm` }, grid: { drawOnChartArea: false } }
                }
            }
        });
    }

    // Gráfico 2: Volume (km) vs Cadência (SPM)
    if (charts.volume) charts.volume.destroy();
    const ctxVol = document.getElementById('chart-volume');
    if (ctxVol) {
        charts.volume = new Chart(ctxVol, {
            type: 'bar',
            data: {
                labels,
                datasets: [
                    { label: 'Volume (km)', data: volumes, backgroundColor: '#00F0FF', borderRadius: 8, yAxisID: 'y' },
                    { label: 'Cadência (SPM)', data: cadenciaData, type: 'line', borderColor: '#CCFF00', backgroundColor: 'transparent', borderWidth: 3, yAxisID: 'y1', tension: 0.3 }
                ]
            },
            options: {
                responsive: true,
                plugins: { legend: { labels: { color: fontColor } } },
                scales: {
                    x: { ticks: { color: fontColor }, grid: { color: gridColor } },
                    y: { position: 'left', ticks: { color: fontColor }, grid: { color: gridColor } },
                    y1: { position: 'right', display: true, ticks: { color: '#CCFF00', callback: (v) => `${v} spm` }, grid: { drawOnChartArea: false } }
                }
            }
        });
    }

    // Gráfico 3: Saúde SNC (Carga CIT vs Sono NREM & HRV)
    if (charts.saude) charts.saude.destroy();
    const ctxSnc = document.getElementById('chart-saude');
    if (ctxSnc) {
        const saudeLogs = [...STATE.metricas_saude].sort((a,b) => new Date(a.data) - new Date(b.data)).slice(-10);
        const saudeLabels = saudeLogs.length ? saudeLogs.map(l => formatarDataShort(l.data)) : ['Sem dados'];
        const sonoData = saudeLogs.length ? saudeLogs.map(l => l.sono_profundo || 100) : [0];
        const hrvData = saudeLogs.length ? saudeLogs.map(l => l.hrv || 65) : [0];
        const citData = saudeLogs.length ? saudeLogs.map(l => {
            const ex = STATE.execucao_diaria.find(e => e.data_execucao === l.data);
            return ex ? ex.cit : 0;
        }) : [0];

        charts.saude = new Chart(ctxSnc, {
            type: 'line',
            data: {
                labels: saudeLabels,
                datasets: [
                    { label: 'Carga Interna (CIT)', data: citData, borderColor: '#FF9500', backgroundColor: 'rgba(255, 149, 0, 0.15)', fill: true, yAxisID: 'y', tension: 0.3 },
                    { label: 'Sono Profundo NREM (min)', data: sonoData, borderColor: '#30D158', backgroundColor: 'rgba(48, 209, 88, 0.15)', fill: true, yAxisID: 'y1', tension: 0.3 },
                    { label: 'HRV / VFC (ms)', data: hrvData, borderColor: '#AF52DE', backgroundColor: 'transparent', borderWidth: 2.5, yAxisID: 'y1', tension: 0.3 }
                ]
            },
            options: {
                responsive: true,
                plugins: { legend: { labels: { color: fontColor } } },
                scales: {
                    x: { ticks: { color: fontColor }, grid: { color: gridColor } },
                    y: { position: 'left', ticks: { color: fontColor }, grid: { color: gridColor } },
                    y1: { position: 'right', ticks: { color: fontColor }, grid: { drawOnChartArea: false } }
                }
            }
        });
    }
}

/* ==========================================================================
   FUNÇÕES AUXILIARES
   ========================================================================== */

function paceToSegundos(paceStr) {
    if (!paceStr) return 0;
    const cleanStr = paceStr.replace(/[^0-9]/g, ':').replace(/:+/g, ':').replace(/:$/, '');
    const parts = cleanStr.split(':').map(Number);
    if (parts.length < 2) return 0;
    return (parts[0] * 60) + parts[1];
}

function segundosToFormatPace(segundos) {
    if (!segundos || isNaN(segundos)) return "00'00\"";
    const min = Math.floor(segundos / 60);
    const sec = Math.floor(segundos % 60);
    return `${String(min).padStart(2, '0')}'${String(sec).padStart(2, '0')}"`;
}

function formatarDataBr(isoDate) {
    if (!isoDate) return "--/--/----";
    const parts = isoDate.split('-');
    if (parts.length < 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatarDataShort(isoDate) {
    if (!isoDate) return "--/--";
    const parts = isoDate.split('-');
    if (parts.length < 3) return isoDate;
    return `${parts[2]}/${parts[1]}`;
}