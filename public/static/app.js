// BNCC Explorer & Dashboard Frontend Logic

let currentSkills = [];
let currentPage = 1;
let totalPages = 1;
let basket = JSON.parse(localStorage.getItem('bncc_basket') || '[]');
let statsData = null;
let chartsInitialized = false;

// Debounce helper
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// DOM Elements
const searchInput = document.getElementById('search-input');
const btnClearSearch = document.getElementById('btn-clear-search');
const filterEtapa = document.getElementById('filter-etapa');
const filterComponente = document.getElementById('filter-componente');
const filterAno = document.getElementById('filter-ano');
const toggleFoco = document.getElementById('toggle-foco');
const toggleComp = document.getElementById('toggle-comp');
const btnResetFilters = document.getElementById('btn-reset-filters');
const skillsGrid = document.getElementById('skills-grid');
const resultsCount = document.getElementById('results-count');
const currentPageEl = document.getElementById('current-page');
const totalPagesEl = document.getElementById('total-pages');
const btnPrevPage = document.getElementById('btn-prev-page');
const btnNextPage = document.getElementById('btn-next-page');
const paginationNumbers = document.getElementById('pagination-numbers');

// Modals and Drawers
const skillModal = document.getElementById('skill-modal');
const modalContent = document.getElementById('modal-content');
const btnCloseModal = document.getElementById('btn-close-modal');

const basketDrawer = document.getElementById('basket-drawer');
const btnOpenBasket = document.getElementById('btn-open-basket');
const btnCloseBasket = document.getElementById('btn-close-basket');
const basketBadge = document.getElementById('basket-badge');
const basketSkillsList = document.getElementById('basket-skills-list');
const btnClearBasket = document.getElementById('btn-clear-basket');
const btnExportPrint = document.getElementById('btn-export-print');

const analyticsModal = document.getElementById('analytics-modal');
const btnOpenAnalytics = document.getElementById('btn-open-analytics');
const btnCloseAnalytics = document.getElementById('btn-close-analytics');

// State
let filterState = {
  q: '',
  etapa: '',
  componente: '',
  ano: '',
  apenas_foco: false,
  apenas_computacao: false
};

// Initialize Application
async function init() {
  lucide.createIcons();
  updateBasketUI();
  await loadStats();
  await loadFilters();
  await fetchSkills();
  setupEventListeners();
}

// Load KPIs & Stats
async function loadStats() {
  try {
    const res = await fetch('/api/stats');
    statsData = await res.json();
    
    document.getElementById('stat-total').textContent = statsData.total_habilidades.toLocaleString('pt-BR');
    document.getElementById('stat-ef').textContent = (statsData.por_etapa['Ensino Fundamental'] || 0).toLocaleString('pt-BR');
    document.getElementById('stat-em').textContent = (statsData.por_etapa['Ensino Médio'] || 0).toLocaleString('pt-BR');
    document.getElementById('stat-ei').textContent = (statsData.por_etapa['Educação Infantil'] || 0).toLocaleString('pt-BR');
    document.getElementById('stat-foco').textContent = statsData.em_foco_total.toLocaleString('pt-BR');
    document.getElementById('stat-comp').textContent = statsData.computacao_total.toLocaleString('pt-BR');
  } catch (err) {
    console.error('Erro ao carregar estatísticas:', err);
  }
}

// Load Dynamic Filter Options with Categorized Years/Grades
async function loadFilters() {
  try {
    const res = await fetch('/api/filters');
    const data = await res.json();

    // Etapas
    filterEtapa.innerHTML = '<option value="">Todas as Etapas</option>';
    data.etapas.forEach(e => {
      const opt = document.createElement('option');
      opt.value = e;
      opt.textContent = e;
      filterEtapa.appendChild(opt);
    });

    // Componentes
    filterComponente.innerHTML = '<option value="">Todos os Componentes</option>';
    data.componentes.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      filterComponente.appendChild(opt);
    });

    // Anos Escolares (Grupos Claros para EF e EM)
    filterAno.innerHTML = '<option value="">Todos os Anos / Faixas</option>';
    if (data.anos_grupos) {
      data.anos_grupos.forEach(grp => {
        const optgroup = document.createElement('optgroup');
        optgroup.label = grp.grupo;
        grp.opcoes.forEach(op => {
          const opt = document.createElement('option');
          opt.value = op.valor;
          opt.textContent = op.label;
          optgroup.appendChild(opt);
        });
        filterAno.appendChild(optgroup);
      });
    }
  } catch (err) {
    console.error('Erro ao carregar filtros:', err);
  }
}

// Fetch Skills from API
async function fetchSkills(page = 1) {
  currentPage = page;
  skillsGrid.innerHTML = `
    <div class="glass-card p-5 animate-pulse h-48"></div>
    <div class="glass-card p-5 animate-pulse h-48"></div>
    <div class="glass-card p-5 animate-pulse h-48"></div>
  `;

  const params = new URLSearchParams({
    q: filterState.q,
    etapa: filterState.etapa,
    componente: filterState.componente,
    ano: filterState.ano,
    apenas_foco: filterState.apenas_foco,
    apenas_computacao: filterState.apenas_computacao,
    page: currentPage,
    page_size: 18
  });

  try {
    const res = await fetch(`/api/skills?${params.toString()}`);
    const data = await res.json();
    currentSkills = data.items;
    totalPages = data.total_pages;

    renderSkills(data);
    renderPagination(data);
  } catch (err) {
    console.error('Erro ao buscar habilidades:', err);
    skillsGrid.innerHTML = `<div class="col-span-3 text-center py-12 text-rose-400">Erro ao carregar dados. Verifique a conexão com o servidor.</div>`;
  }
}

// Format friendly grade for card display
function formatGradeName(skill) {
  const ano = (skill.ano_ou_faixa || '').trim();
  const etapa = skill.etapa || '';

  if (etapa === 'Ensino Médio') return 'Ensino Médio (1º ao 3º Ano)';
  if (ano === '01') return '1º Ano (EF)';
  if (ano === '02') return '2º Ano (EF)';
  if (ano === '03') return '3º Ano (EF)';
  if (ano === '04') return '4º Ano (EF)';
  if (ano === '05') return '5º Ano (EF)';
  if (ano === '06') return '6º Ano (EF)';
  if (ano === '07') return '7º Ano (EF)';
  if (ano === '08') return '8º Ano (EF)';
  if (ano === '09') return '9º Ano (EF)';
  if (ano === '12') return '1º e 2º Anos (EF)';
  if (ano === '35') return '3º ao 5º Ano (EF)';
  if (ano === '15' || ano.includes('1-5')) return '1º ao 5º Ano (EF)';
  if (ano === '67') return '6º e 7º Anos (EF)';
  if (ano === '89') return '8º e 9º Anos (EF)';
  if (ano === '69' || ano.includes('6-9')) return '6º ao 9º Ano (EF)';
  return ano ? `Ano/Faixa: ${ano}` : etapa;
}

// Render Skill Cards
function renderSkills(data) {
  resultsCount.innerHTML = `
    <i data-lucide="sparkles" class="w-4 h-4 text-cyan-400"></i>
    <span>Encontradas <strong class="text-white">${data.total.toLocaleString('pt-BR')}</strong> habilidades</span>
  `;

  currentPageEl.textContent = data.page;
  totalPagesEl.textContent = data.total_pages;

  if (data.items.length === 0) {
    skillsGrid.innerHTML = `
      <div class="col-span-1 md:col-span-2 lg:col-span-3 text-center py-16 glass-panel">
        <i data-lucide="search-x" class="w-12 h-12 text-slate-500 mx-auto mb-3"></i>
        <h3 class="text-lg font-bold text-slate-300">Nenhuma habilidade encontrada</h3>
        <p class="text-sm text-slate-400 mt-1">Tente ajustar seus termos de busca ou filtros de ano.</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  skillsGrid.innerHTML = data.items.map(skill => {
    const isInBasket = basket.includes(skill.codigo);
    const isFoco = skill.em_foco;
    const isComp = (skill.codigo && skill.codigo.startsWith('EF') && skill.codigo.includes('CO')) || skill.componente === 'Computação';
    const gradeDisplay = formatGradeName(skill);

    return `
      <div class="glass-card p-5 flex flex-col justify-between space-y-4 group">
        <div>
          <!-- Header Card: Code & Badges -->
          <div class="flex items-center justify-between gap-2 mb-2.5">
            <span class="font-mono text-sm font-extrabold text-cyan-400 bg-cyan-950/70 border border-cyan-500/40 px-2.5 py-1 rounded-lg">
              ${skill.codigo}
            </span>
            <div class="flex flex-wrap items-center gap-1.5 justify-end">
              ${isFoco ? '<span class="badge-foco text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1"><i data-lucide="target" class="w-3 h-3"></i>Foco</span>' : ''}
              ${isComp ? '<span class="badge-computacao text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1"><i data-lucide="code" class="w-3 h-3"></i>Comp</span>' : ''}
              <span class="badge-etapa text-[10px] font-medium px-2 py-0.5 rounded-md">
                ${skill.etapa || 'Geral'}
              </span>
            </div>
          </div>

          <!-- Componente & Ano -->
          <div class="text-xs text-slate-400 font-medium flex items-center space-x-1 mb-2">
            <span class="text-emerald-400 font-semibold">${skill.componente || skill.area || 'Geral'}</span>
            <span>• <span class="text-slate-300">${gradeDisplay}</span></span>
          </div>

          <!-- Habilidade Enunciado -->
          <p class="text-sm text-slate-200 line-clamp-3 leading-relaxed group-hover:text-white transition">
            ${skill.habilidade}
          </p>

          <!-- Unidade Temática ou Objeto -->
          ${skill.unidade_tematica ? `
            <div class="mt-2 text-[11px] text-slate-400 bg-black/20 p-2 rounded-lg border border-white/5 truncate">
              <strong class="text-slate-300">Unidade:</strong> ${skill.unidade_tematica}
            </div>
          ` : ''}
        </div>

        <!-- Card Actions -->
        <div class="pt-3 border-t border-slate-700/60 flex items-center justify-between gap-2">
          <button onclick="openSkillModal('${skill.codigo}')" class="text-xs font-semibold text-cyan-400 hover:text-cyan-300 flex items-center space-x-1 transition">
            <span>Ver Detalhes</span>
            <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
          </button>

          <button 
            onclick="toggleBasketSkill('${skill.codigo}')" 
            class="px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1 ${
              isInBasket 
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30' 
                : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30'
            }"
          >
            <i data-lucide="${isInBasket ? 'minus' : 'plus'}" class="w-3.5 h-3.5"></i>
            <span>${isInBasket ? 'Remover' : 'Plano'}</span>
          </button>
        </div>
      </div>
    `;
  }).join('');

  lucide.createIcons();
}

// Render Pagination
function renderPagination(data) {
  btnPrevPage.disabled = data.page <= 1;
  btnNextPage.disabled = data.page >= data.total_pages;

  let pages = [];
  const cur = data.page;
  const tot = data.total_pages;

  if (tot <= 7) {
    for (let i = 1; i <= tot; i++) pages.push(i);
  } else {
    pages.push(1);
    if (cur > 3) pages.push('...');
    const start = Math.max(2, cur - 1);
    const end = Math.min(tot - 1, cur + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (cur < tot - 2) pages.push('...');
    pages.push(tot);
  }

  paginationNumbers.innerHTML = pages.map(p => {
    if (p === '...') return `<span class="px-2 text-slate-500">...</span>`;
    return `
      <button 
        onclick="fetchSkills(${p})" 
        class="w-8 h-8 rounded-lg text-xs font-mono font-bold transition ${
          p === cur 
            ? 'bg-cyan-500 text-black shadow-md glow-cyan' 
            : 'glass-card text-slate-300 hover:border-cyan-400'
        }"
      >
        ${p}
      </button>
    `;
  }).join('');
}

// Modal Skill Details
async function openSkillModal(codigo) {
  try {
    const res = await fetch(`/api/skill/${codigo}`);
    if (!res.ok) throw new Error('Não encontrado');
    const skill = await res.json();

    const isInBasket = basket.includes(skill.codigo);
    const gradeDisplay = formatGradeName(skill);

    modalContent.innerHTML = `
      <div class="flex items-center justify-between pb-3 border-b border-slate-700">
        <div class="flex items-center space-x-3">
          <span class="font-mono text-lg font-extrabold text-cyan-400 bg-cyan-950/80 border border-cyan-500/50 px-3 py-1 rounded-xl">
            ${skill.codigo}
          </span>
          <div>
            <h2 class="text-base font-bold text-white">${skill.componente || skill.area || 'Geral'}</h2>
            <p class="text-xs text-slate-400">${skill.etapa} • ${gradeDisplay}</p>
          </div>
        </div>
      </div>

      <!-- Enunciado da Habilidade -->
      <div class="bg-black/30 p-4 rounded-xl border border-white/10 space-y-2">
        <h4 class="text-xs uppercase font-bold text-cyan-400 tracking-wider">Texto da Habilidade</h4>
        <p class="text-slate-100 text-sm leading-relaxed">${skill.habilidade}</p>
      </div>

      <!-- Estrutura BNCC -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        ${skill.unidade_tematica ? `
          <div class="p-3 bg-white/5 rounded-xl border border-white/5">
            <span class="text-slate-400 font-semibold block mb-1">Unidade Temática / Eixo:</span>
            <span class="text-slate-200 font-medium">${skill.unidade_tematica}</span>
          </div>
        ` : ''}
        ${skill.objeto_conhecimento ? `
          <div class="p-3 bg-white/5 rounded-xl border border-white/5">
            <span class="text-slate-400 font-semibold block mb-1">Objeto de Conhecimento:</span>
            <span class="text-slate-200 font-medium">${skill.objeto_conhecimento}</span>
          </div>
        ` : ''}
        ${skill.campo_experiencia ? `
          <div class="p-3 bg-white/5 rounded-xl border border-white/5 sm:col-span-2">
            <span class="text-slate-400 font-semibold block mb-1">Campo de Experiência:</span>
            <span class="text-slate-200 font-medium">${skill.campo_experiencia}</span>
          </div>
        ` : ''}
      </div>

      <!-- Camada do Mapa de Foco (Instituto Reúna) -->
      ${skill.em_foco && skill.mapa_foco ? `
        <div class="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3">
          <div class="flex items-center space-x-2 text-amber-300">
            <i data-lucide="target" class="w-5 h-5"></i>
            <h3 class="font-bold text-sm">Mapa de Foco (Instituto Reúna)</h3>
            <span class="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 font-bold border border-amber-500/40">
              ${skill.mapa_foco.classificacao || 'Priorizada'}
            </span>
          </div>

          ${skill.mapa_foco.objetivos_aprendizagem ? `
            <div class="text-xs">
              <strong class="text-amber-200 block mb-0.5">Objetivos de Aprendizagem:</strong>
              <p class="text-slate-300">${skill.mapa_foco.objetivos_aprendizagem}</p>
            </div>
          ` : ''}

          ${skill.mapa_foco.conhecimento_previo ? `
            <div class="text-xs">
              <strong class="text-amber-200 block mb-0.5">Conhecimento Prévio Necessário:</strong>
              <p class="text-slate-300">${skill.mapa_foco.conhecimento_previo}</p>
            </div>
          ` : ''}

          ${skill.mapa_foco.competencias_relacionadas ? `
            <div class="text-xs">
              <strong class="text-amber-200 block mb-0.5">Competências Relacionadas:</strong>
              <p class="text-slate-300">${skill.mapa_foco.competencias_relacionadas}</p>
            </div>
          ` : ''}

          ${skill.mapa_foco.comentarios ? `
            <div class="text-xs bg-black/30 p-2.5 rounded-lg border border-amber-500/20">
              <strong class="text-amber-300 block mb-0.5">Comentários Pedagógicos:</strong>
              <p class="text-slate-300 leading-relaxed">${skill.mapa_foco.comentarios}</p>
            </div>
          ` : ''}
        </div>
      ` : ''}

      <!-- Modal Footer Actions -->
      <div class="pt-3 border-t border-slate-700 flex justify-between items-center gap-3">
        <button onclick="copyToClipboard('${skill.codigo}')" class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 flex items-center space-x-1.5 transition">
          <i data-lucide="copy" class="w-3.5 h-3.5"></i>
          <span>Copiar Código</span>
        </button>

        <button 
          onclick="toggleBasketSkill('${skill.codigo}'); openSkillModal('${skill.codigo}');" 
          class="px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 ${
            isInBasket 
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30' 
              : 'bg-gradient-to-r from-cyan-500 to-emerald-400 text-black hover:opacity-90 shadow-md glow-cyan'
          }"
        >
          <i data-lucide="${isInBasket ? 'trash' : 'plus-circle'}" class="w-4 h-4"></i>
          <span>${isInBasket ? 'Remover do Plano' : 'Adicionar ao Plano de Aula'}</span>
        </button>
      </div>
    `;

    skillModal.classList.remove('hidden');
    lucide.createIcons();
  } catch (err) {
    alert('Erro ao carregar detalhes da habilidade.');
  }
}

// Basket Management
function toggleBasketSkill(codigo) {
  const idx = basket.indexOf(codigo);
  if (idx > -1) {
    basket.splice(idx, 1);
  } else {
    basket.push(codigo);
  }
  localStorage.setItem('bncc_basket', JSON.stringify(basket));
  updateBasketUI();
  renderSkills({ items: currentSkills, total: currentSkills.length, page: currentPage, total_pages: totalPages });
}

function updateBasketUI() {
  basketBadge.textContent = basket.length;
  if (basket.length === 0) {
    basketSkillsList.innerHTML = `<p class="text-xs text-slate-500 italic">Nenhuma habilidade adicionada ainda.</p>`;
    return;
  }

  basketSkillsList.innerHTML = basket.map(cod => `
    <div class="flex items-center justify-between p-2.5 rounded-lg bg-black/40 border border-slate-700/60">
      <span class="font-mono text-xs font-bold text-cyan-400">${cod}</span>
      <button onclick="toggleBasketSkill('${cod}')" class="text-rose-400 hover:text-rose-300 p-1">
        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
      </button>
    </div>
  `).join('');
  lucide.createIcons();
}

// Copy Helper
function copyToClipboard(text) {
  navigator.clipboard.writeText(text);
  alert(`Código ${text} copiado para a área de transferência!`);
}

// Event Listeners Setup
function setupEventListeners() {
  // Live Search with Debounce
  const handleSearch = debounce(() => {
    filterState.q = searchInput.value.trim();
    btnClearSearch.classList.toggle('hidden', !filterState.q);
    fetchSkills(1);
  }, 300);

  searchInput.addEventListener('input', handleSearch);
  btnClearSearch.addEventListener('click', () => {
    searchInput.value = '';
    filterState.q = '';
    btnClearSearch.classList.add('hidden');
    fetchSkills(1);
  });

  // Select Filters
  filterEtapa.addEventListener('change', (e) => {
    filterState.etapa = e.target.value;
    fetchSkills(1);
  });

  filterComponente.addEventListener('change', (e) => {
    filterState.componente = e.target.value;
    fetchSkills(1);
  });

  filterAno.addEventListener('change', (e) => {
    filterState.ano = e.target.value;
    fetchSkills(1);
  });

  // Toggles
  toggleFoco.addEventListener('click', () => {
    filterState.apenas_foco = !filterState.apenas_foco;
    toggleFoco.classList.toggle('bg-amber-500', filterState.apenas_foco);
    toggleFoco.classList.toggle('text-black', filterState.apenas_foco);
    fetchSkills(1);
  });

  toggleComp.addEventListener('click', () => {
    filterState.apenas_computacao = !filterState.apenas_computacao;
    toggleComp.classList.toggle('bg-cyan-500', filterState.apenas_computacao);
    toggleComp.classList.toggle('text-black', filterState.apenas_computacao);
    fetchSkills(1);
  });

  // Reset Filters
  btnResetFilters.addEventListener('click', () => {
    searchInput.value = '';
    filterEtapa.value = '';
    filterComponente.value = '';
    filterAno.value = '';
    filterState = { q: '', etapa: '', componente: '', ano: '', apenas_foco: false, apenas_computacao: false };
    toggleFoco.classList.remove('bg-amber-500', 'text-black');
    toggleComp.classList.remove('bg-cyan-500', 'text-black');
    btnClearSearch.classList.add('hidden');
    fetchSkills(1);
  });

  // Pagination
  btnPrevPage.addEventListener('click', () => {
    if (currentPage > 1) fetchSkills(currentPage - 1);
  });

  btnNextPage.addEventListener('click', () => {
    if (currentPage < totalPages) fetchSkills(currentPage + 1);
  });

  // Modal Closures
  btnCloseModal.addEventListener('click', () => skillModal.classList.add('hidden'));
  skillModal.addEventListener('click', (e) => {
    if (e.target === skillModal) skillModal.classList.add('hidden');
  });

  // Basket Drawer
  btnOpenBasket.addEventListener('click', () => basketDrawer.classList.remove('hidden'));
  btnCloseBasket.addEventListener('click', () => basketDrawer.classList.add('hidden'));
  basketDrawer.addEventListener('click', (e) => {
    if (e.target === basketDrawer) basketDrawer.classList.add('hidden');
  });

  btnClearBasket.addEventListener('click', () => {
    if (confirm('Deseja remover todas as habilidades da cesta?')) {
      basket = [];
      localStorage.removeItem('bncc_basket');
      updateBasketUI();
      renderSkills({ items: currentSkills, total: currentSkills.length, page: currentPage, total_pages: totalPages });
    }
  });

  // Analytics Modal
  btnOpenAnalytics.addEventListener('click', () => {
    analyticsModal.classList.remove('hidden');
    if (!chartsInitialized) {
      initAnalyticsCharts();
      chartsInitialized = true;
    }
  });
  btnCloseAnalytics.addEventListener('click', () => analyticsModal.classList.add('hidden'));
  analyticsModal.addEventListener('click', (e) => {
    if (e.target === analyticsModal) analyticsModal.classList.add('hidden');
  });

  // Export / Print Lesson Plan
  btnExportPrint.addEventListener('click', handleExportPrint);
}

// Initialize Charts
function initAnalyticsCharts() {
  if (!statsData) return;

  // Chart Etapas (Doughnut)
  const ctxEtapas = document.getElementById('chart-etapas').getContext('2d');
  new Chart(ctxEtapas, {
    type: 'doughnut',
    data: {
      labels: Object.keys(statsData.por_etapa),
      datasets: [{
        data: Object.values(statsData.por_etapa),
        backgroundColor: ['#00e5ff', '#4edea3', '#a855f7', '#ffd700'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { color: '#dae2fd', font: { family: 'Inter', size: 11 } } }
      }
    }
  });

  // Chart Foco por Componente (Polar Area / Bar)
  const ctxFoco = document.getElementById('chart-foco').getContext('2d');
  new Chart(ctxFoco, {
    type: 'polarArea',
    data: {
      labels: Object.keys(statsData.em_foco_por_componente),
      datasets: [{
        data: Object.values(statsData.em_foco_por_componente),
        backgroundColor: ['#ffd700', '#f43f5e', '#00e5ff', '#4edea3', '#a855f7'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { color: '#dae2fd', font: { family: 'Inter', size: 11 } } }
      }
    }
  });

  // Chart Componentes (Horizontal Bar)
  const ctxComp = document.getElementById('chart-componentes').getContext('2d');
  const compLabels = Object.keys(statsData.por_componente);
  const compValues = Object.values(statsData.por_componente);

  new Chart(ctxComp, {
    type: 'bar',
    data: {
      labels: compLabels,
      datasets: [{
        label: 'Quantidade de Habilidades',
        data: compValues,
        backgroundColor: '#00e5ff',
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { ticks: { color: '#849396', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
        y: { ticks: { color: '#849396' }, grid: { color: 'rgba(255,255,255,0.05)' } }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}

// Print and Export Handler
async function handleExportPrint() {
  if (basket.length === 0) {
    alert('Adicione ao menos uma habilidade à cesta para gerar o plano de aula.');
    return;
  }

  const title = document.getElementById('plan-title').value || 'Plano de Aula Alinhado à BNCC';
  const grade = document.getElementById('plan-grade').value || 'Ensino Fundamental';
  const duration = document.getElementById('plan-duration').value || '50 min';
  const methodology = document.getElementById('plan-methodology').value || 'Encaminhamento pedagógico a definir.';

  // Fetch full details of basket skills
  const skillsDetails = await Promise.all(
    basket.map(cod => fetch(`/api/skill/${cod}`).then(r => r.json()))
  );

  const printWindow = window.open('', '_blank');
  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>${title}</title>
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #111; line-height: 1.6; }
        h1 { font-size: 22px; color: #004ac6; margin-bottom: 4px; }
        .meta { font-size: 13px; color: #555; margin-bottom: 20px; border-bottom: 2px solid #eee; padding-bottom: 12px; }
        .skill-box { border: 1px solid #ddd; border-left: 4px solid #004ac6; padding: 12px; margin-bottom: 12px; border-radius: 4px; }
        .skill-code { font-weight: bold; color: #004ac6; font-size: 14px; }
        .section-title { font-size: 16px; font-weight: bold; margin-top: 24px; margin-bottom: 8px; color: #222; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
      </style>
    </head>
    <body>
      <h1>${title}</h1>
      <div class="meta">
        <strong>Ano/Turma:</strong> ${grade} | <strong>Duração:</strong> ${duration} | <strong>Data:</strong> ${new Date().toLocaleDateString('pt-BR')}
      </div>

      <div class="section-title">Habilidades da BNCC Trabalhadas</div>
      ${skillsDetails.map(s => `
        <div class="skill-box">
          <div class="skill-code">${s.codigo} - ${s.componente || s.area || ''} (${s.etapa})</div>
          <p style="margin: 6px 0 0 0; font-size: 13px;">${s.habilidade}</p>
          ${s.unidade_tematica ? `<div style="font-size: 11px; color: #666; margin-top: 4px;"><strong>Unidade:</strong> ${s.unidade_tematica}</div>` : ''}
          ${s.objeto_conhecimento ? `<div style="font-size: 11px; color: #666;"><strong>Objeto:</strong> ${s.objeto_conhecimento}</div>` : ''}
        </div>
      `).join('')}

      <div class="section-title">Metodologia e Procedimentos</div>
      <p style="font-size: 13px; white-space: pre-line;">${methodology}</p>
    </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 500);
}

// Start on DOM Load
document.addEventListener('DOMContentLoaded', init);
