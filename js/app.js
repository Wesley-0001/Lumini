/* =============================================
   APP.JS — Lógica Principal
   CarreiraPro
============================================= */

// ─── STATE ──────────────────────────────────
let currentUser = null;
let currentPage = '';
let currentEvalEmployeeId = null;
let starRating = 0;
let chartStatus = null;
let chartPie = null;
let chartEval = null;

// ─── STORAGE HELPERS ────────────────────────
// As funções get/save agora são definidas pelo firebase-db.js
// e ficam em window.getEmployees, window.saveEmployees, etc.
// As chamadas no código funcionam normalmente pois são globais.
function loadData(key, fallback) {
  // Mantido apenas para compatibilidade — não usa mais localStorage
  return fallback;
}
function saveData(key, value) {
  // Mantido apenas para compatibilidade — não usa mais localStorage
}

// ─── INIT ────────────────────────────────────
// O Firebase inicializa o app via window.bootApp() após carregar os dados
window.bootApp = function() {
  // Checar sessão salva
  const saved = sessionStorage.getItem('cp_user');
  if (saved) {
    currentUser = JSON.parse(saved);
    startApp();
  }
};

// ─── REFRESH página atual (chamado pelo listener em tempo real) ──
window.refreshCurrentPage = function() {
  if (!currentUser || !currentPage) return;
  const refreshable = [
    'admin-dashboard','admin-employees','admin-evaluations',
    'admin-matrix','admin-reports','supervisor-home',
    'supervisor-employees','supervisor-promo-history',
    'supervisor-excecoes','manager-excecoes',
    'manager-promo-approvals','boss-dashboard','boss-promo-approvals'
  ];
  if (refreshable.includes(currentPage)) {
    navigateTo(currentPage);
  }
};

// ─── LOGIN ────────────────────────────────────
function doLogin() {
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const pass  = document.getElementById('login-password').value.trim();
  const errEl = document.getElementById('login-error');

  const user = DEMO_USERS.find(u => u.email.toLowerCase() === email && u.password === pass);
  if (!user) {
    errEl.classList.remove('hidden');
    return;
  }
  errEl.classList.add('hidden');
  currentUser = user;
  sessionStorage.setItem('cp_user', JSON.stringify(user));
  startApp();
}

function startApp() {
  document.getElementById('page-login').classList.remove('active');
  document.getElementById('page-login').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');

  // Aplicar tema por usuário
  applyUserTheme();

  // Iniciais do avatar
  const initials = currentUser.name.split(' ').slice(0, 2).map(n => n[0]).join('');
  document.getElementById('user-initials').textContent = initials;
  document.getElementById('user-menu-name').textContent = currentUser.name;
  document.getElementById('user-menu-role').textContent =
    currentUser.role === 'admin'   ? 'Administrador' :
    currentUser.role === 'manager' ? 'Gerente de Produção' :
    currentUser.role === 'boss'    ? 'Diretor Geral' : 'Supervisor';

  // Exibir menus
  if (currentUser.role === 'admin') {
    document.getElementById('menu-admin').classList.remove('hidden');
    navigateTo('admin-dashboard');
  } else if (currentUser.role === 'boss') {
    document.getElementById('menu-boss').classList.remove('hidden');
    navigateTo('boss-dashboard');
  } else if (currentUser.role === 'manager') {
    document.getElementById('menu-manager').classList.remove('hidden');
    navigateTo('supervisor-home');
  } else {
    document.getElementById('menu-supervisor').classList.remove('hidden');
    navigateTo('supervisor-home');
  }

  updateNotifBadge();

  // Inicializa sistema de notificações
  initNotifications();
  // Badges de exceções
  updateExcecoesBadges();
}

function applyUserTheme() {
  // Remove todos os temas anteriores
  document.body.classList.remove('theme-sup1','theme-sup2','theme-sup3','theme-sup4','theme-admin','theme-samuel','theme-carlos');

  if (!currentUser) return;

  const themeMap = {
    'sup1@lumini':   'theme-sup1',   // Daniel  — preto #000000
    'sup2@lumini':   'theme-sup2',   // Kauê    — azul escuro #272F6D
    'sup3@lumini':   'theme-sup3',   // Toni    — azul claro #BFDBF7
    'sup4@lumini':   'theme-sup4',   // Helcio  — azul céu #2F9ACF
    'admin@lumini':  'theme-admin',  // Wesley  — Lumini brand
    'admin2@lumini': 'theme-admin',  // Gustavo — mesmo tema admin
    'samuel@lumini': 'theme-samuel', // Samuel  — roxo #5D36C5
    'carlos@lumini': 'theme-carlos'  // Carlos  — dourado #B45309
  };

  const theme = themeMap[currentUser.email.toLowerCase()];
  if (theme) document.body.classList.add(theme);
}

function doLogout() {
  sessionStorage.removeItem('cp_user');
  document.body.classList.remove('theme-sup1','theme-sup2','theme-sup3','theme-sup4','theme-admin','theme-samuel','theme-carlos');
  if (_notifCheckInterval) { clearInterval(_notifCheckInterval); _notifCheckInterval = null; }
  currentUser = null;
  location.reload();
}

// Expõe currentUser/currentPage globalmente para o listener Firebase
Object.defineProperty(window, 'currentUser', { get: () => currentUser, set: v => { currentUser = v; } });
Object.defineProperty(window, 'currentPage',  { get: () => currentPage,  set: v => { currentPage  = v; } });

function togglePass() {
  const inp = document.getElementById('login-password');
  inp.type = inp.type === 'password' ? 'text' : 'password';
}



// ─── NAVIGATION ──────────────────────────────
function navigateTo(page) {
  document.querySelectorAll('.page-section').forEach(s => s.classList.add('hidden'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const section = document.getElementById('page-' + page);
  if (section) section.classList.remove('hidden');

  document.querySelectorAll(`[data-page="${page}"]`).forEach(n => n.classList.add('active'));

  currentPage = page;
  closeSidebar();
  window.scrollTo(0, 0);

  // Render de cada página
  const renders = {
    'admin-dashboard':            renderAdminDashboard,
    'admin-employees':            renderEmployeesTable,
    'admin-careers':              renderCareers,
    'admin-supervisors':          renderSupervisorsOverview,
    'admin-evaluations':          renderEvaluationsList,
    'admin-matrix':               renderMatrix,
    'admin-reports':              renderReports,
    'supervisor-home':            renderSupervisorHome,
    'supervisor-employees':       renderSupervisorTeam,
    'supervisor-promo-history':   renderSupervisorPromoPage,
    'supervisor-excecoes':        renderSupExcecoes,
    'manager-excecoes':           renderMgrExcecoes,
    'manager-promo-approvals':    renderMgrPromoApprovals,
    'boss-dashboard':             renderBossDashboard,
    'boss-promo-approvals':       renderBossPromoApprovals,
  };
  if (renders[page]) renders[page]();
}

function goBack() {
  if (currentUser.role === 'boss') navigateTo('boss-dashboard');
  else if (currentUser.role === 'supervisor' || currentUser.role === 'manager') navigateTo('supervisor-home');
  else navigateTo('admin-evaluations');
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
}
function toggleUserMenu() {
  document.getElementById('user-menu').classList.toggle('hidden');
}
document.addEventListener('click', (e) => {
  const menu = document.getElementById('user-menu');
  if (menu && !menu.classList.contains('hidden')) {
    if (!e.target.closest('.topbar-right')) menu.classList.add('hidden');
  }
});

// ─── UTILS ───────────────────────────────────
function calcTenure(admissionDate) {
  const now = new Date();
  const adm = new Date(admissionDate);
  let months = (now.getFullYear() - adm.getFullYear()) * 12 + (now.getMonth() - adm.getMonth());
  if (months < 0) months = 0;
  return months;
}

function tenureText(months) {
  const y = Math.floor(months / 12);
  const m = months % 12;
  const parts = [];
  if (y > 0) parts.push(`${y} ano${y > 1 ? 's' : ''}`);
  if (m > 0) parts.push(`${m} mês${m > 1 ? 'es' : ''}`);
  return parts.length ? parts.join(' e ') : 'Recém admitido';
}

function getStatusInfo(employee) {
  const months = calcTenure(employee.admission);

  // Sem solicitação de promoção ainda
  if (!employee.desiredRole || employee.status === 'registered') {
    return { label: '📋 Cadastrado', cls: 'status-registered', pct: 0, months };
  }

  const pct = Math.min(100, Math.round((months / employee.minMonths) * 100));
  if (employee.status === 'promoted')        return { label: '⭐ Promovido',             cls: 'status-promoted',       pct, months };
  if (employee.status === 'approved')        return { label: '✅ Aprovado',               cls: 'status-approved',       pct, months };
  if (employee.status === 'pending_carlos')         return { label: '👑 Aguardando Diretor',        cls: 'status-pending-carlos',        pct, months };
  if (employee.status === 'pending_samuel')         return { label: '⏳ Aguardando Gerente',        cls: 'status-pending-samuel',        pct, months };
  if (employee.status === 'pending_samuel_return')  return { label: '↩️ Retorno do Diretor',        cls: 'status-pending-samuel-return',  pct, months };
  if (months >= employee.minMonths)          return { label: '🟡 Apto para Avaliação',   cls: 'status-ready',          pct: 100, months };
  return { label: '🔴 Em Período', cls: 'status-period', pct, months };
}

function getProgressColor(pct) {
  if (pct >= 100) return 'green';
  if (pct >= 50)  return 'yellow';
  return 'red';
}

function getInitials(name) {
  return name.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase();
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

function updateNotifBadge() {
  const employees = getEmployees();
  let count = 0;
  if (currentUser.role === 'boss') {
    count = employees.filter(e => e.status === 'pending_carlos').length;
  } else if (currentUser.role === 'manager') {
    count = employees.filter(e => ['pending_samuel','pending_samuel_return'].includes(e.status)).length;
  } else if (currentUser.role === 'supervisor') {
    count = employees.filter(e => e.supervisor === currentUser.email && calcTenure(e.admission) >= e.minMonths && e.status === 'ready').length;
  } else {
    count = employees.filter(e => calcTenure(e.admission) >= e.minMonths && e.status === 'ready').length;
  }
  const badge = document.getElementById('badge-count');
  badge.textContent = count;
  badge.style.display = count > 0 ? 'flex' : 'none';
  // Atualiza badges específicos de promoção
  updatePromoApprovalBadges();
}

function uuid() {
  return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
}

// Expõe para o listener em tempo real do Firebase (definido após as funções)

// ─── ADMIN DASHBOARD ─────────────────────────
function renderAdminDashboard() {
  const employees   = getEmployees();
  const evaluations = getEvaluations();

  // ── KPIs ──
  const total    = employees.length;
  const apt      = employees.filter(e => e.minMonths && calcTenure(e.admission) >= e.minMonths).length;
  const pending  = employees.filter(e => e.status === 'ready').length;
  const promoted = employees.filter(e => ['promoted','approved','pending_samuel','pending_samuel_return','pending_carlos'].includes(e.status)).length;

  document.getElementById('stat-total').textContent    = total;
  document.getElementById('stat-apt').textContent      = apt;
  document.getElementById('stat-pending').textContent  = pending;
  document.getElementById('stat-promoted').textContent = promoted;

  // ── Lista de aguardando avaliação ──
  const eligible = employees.filter(e => e.status === 'ready');
  const listEl   = document.getElementById('recent-eligible-list');
  if (listEl) {
    if (!eligible.length) {
      listEl.innerHTML = `<div class="empty-state"><i class="fas fa-check-circle"></i><p>Nenhum funcionário aguardando avaliação</p></div>`;
    } else {
      listEl.innerHTML = eligible.map(e => {
        const months = calcTenure(e.admission);
        const supUser = DEMO_USERS.find(u => u.email === e.supervisor);
        return `<div class="recent-item">
          <div class="recent-avatar">${getInitials(e.name)}</div>
          <div class="recent-info">
            <div class="recent-name">${e.name}</div>
            <div class="recent-detail">${e.currentRole}${e.desiredRole ? ' → ' + e.desiredRole : ''} · ${supUser ? supUser.name : e.supervisor}</div>
          </div>
          <span class="recent-badge">${tenureText(months)}</span>
        </div>`;
      }).join('');
    }
  }

  // ══════════════════════════════════════════════════════
  // GRÁFICOS INTERATIVOS: Por Equipe (rosca) ↔ Por Cargo (barras)
  // Clicar na rosca ou na legenda filtra o gráfico de barras
  // ══════════════════════════════════════════════════════

  const teamMap = {
    'sup1@lumini':   { name: 'Daniel', color: '#1a1a1a' },
    'sup2@lumini':   { name: 'Kauê',   color: '#272F6D' },
    'sup3@lumini':   { name: 'Toni',   color: '#7aaed4' },
    'sup4@lumini':   { name: 'Helcio', color: '#2F9ACF' },
    'samuel@lumini': { name: 'Samuel', color: '#5D36C5' }
  };

  // Contagem por equipe
  const teamCounts = {};
  employees.forEach(e => {
    const k = e.supervisor || 'outro';
    teamCounts[k] = (teamCounts[k] || 0) + 1;
  });
  const teamKeys   = Object.keys(teamCounts);
  const teamLabels = teamKeys.map(k => (teamMap[k] || {name: k}).name);
  const teamData   = teamKeys.map(k => teamCounts[k]);
  const teamBgs    = teamKeys.map(k => (teamMap[k] || {color:'#9CA3AF'}).color);

  // Estado de seleção (null = todos)
  window._selectedTeam = window._selectedTeam || null;

  // ── Função que reconstrói o gráfico de barras ──
  function buildRoleChart(filterKey) {
    const source = filterKey
      ? employees.filter(e => e.supervisor === filterKey)
      : employees;

    const counts = {};
    source.forEach(e => {
      const r = e.currentRole || 'Sem Cargo';
      counts[r] = (counts[r] || 0) + 1;
    });
    const sorted  = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const labels  = sorted.map(([r]) => r);
    const data    = sorted.map(([, n]) => n);

    // Cor base: se filtrado usa a cor da equipe, senão paleta
    const palette = ['#566EEB','#2F9ACF','#16A34A','#D97706','#DC2626',
                     '#7C3AED','#0891B2','#BE185D','#059669','#B45309',
                     '#1D4ED8','#9333EA','#C2410C','#0F766E','#6D28D9'];
    const baseColor = filterKey ? (teamMap[filterKey] || {color:'#566EEB'}).color : null;
    const bgColors  = labels.map((_, i) =>
      baseColor
        ? baseColor + (i === 0 ? 'FF' : Math.max(60, 255 - i * 28).toString(16).padStart(2,'0'))
        : palette[i % palette.length]
    );

    // Título dinâmico
    const titleEl  = document.getElementById('chart-role-title');
    const filterEl = document.getElementById('chart-role-filter-tag');
    if (titleEl) {
      if (filterKey) {
        const nm = (teamMap[filterKey] || {name: filterKey}).name;
        const cl = (teamMap[filterKey] || {color:'#566EEB'}).color;
        titleEl.textContent = `Cargos — Equipe ${nm}`;
        if (filterEl) filterEl.innerHTML = `
          <span class="role-filter-tag" style="background:${cl}20;color:${cl};border-color:${cl}40">
            <i class="fas fa-filter"></i> ${nm}
            <button onclick="window._clearTeamFilter()" title="Limpar filtro">✕</button>
          </span>`;
      } else {
        titleEl.textContent = 'Funcionários por Cargo';
        if (filterEl) filterEl.innerHTML = '';
      }
    }

    if (window._chartByRole) { window._chartByRole.destroy(); window._chartByRole = null; }
    const ctx = document.getElementById('chart-by-role');
    if (!ctx) return;

    window._chartByRole = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Funcionários',
          data,
          backgroundColor: bgColors,
          hoverBackgroundColor: bgColors.map(c => c.slice(0,7) + 'BB'),
          borderRadius: 7,
          borderSkipped: false,
          borderWidth: 0
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 400, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1F2937',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              title: ctx => ctx[0].label,
              label: ctx => ` ${ctx.parsed.x} funcionário${ctx.parsed.x !== 1 ? 's' : ''}`
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { stepSize: 1, font: { size: 11 }, color: '#9CA3AF' },
            grid: { color: '#F3F4F6' },
            border: { display: false }
          },
          y: {
            ticks: {
              font: { size: 11, weight: '500' },
              color: '#374151',
              callback: function(val, i) {
                const lbl = this.getLabelForValue(val);
                return lbl.length > 22 ? lbl.slice(0, 20) + '…' : lbl;
              }
            },
            grid: { display: false },
            border: { display: false }
          }
        }
      }
    });
  }

  // ── Função que atualiza destaque na rosca e legenda ──
  function highlightTeam(filterKey) {
    window._selectedTeam = filterKey;
    buildRoleChart(filterKey);

    // Atualiza opacidade das fatias da rosca
    if (window._chartByTeam) {
      const ds = window._chartByTeam.data.datasets[0];
      ds.backgroundColor = teamKeys.map((k, i) =>
        !filterKey || k === filterKey ? teamBgs[i] : teamBgs[i] + '40'
      );
      ds.borderWidth = teamKeys.map((k, i) =>
        filterKey && k === filterKey ? 4 : 2
      );
      window._chartByTeam.update('none');
    }

    // Atualiza destaque na legenda
    document.querySelectorAll('.team-legend-item').forEach((el, i) => {
      if (!filterKey || teamKeys[i] === filterKey) {
        el.classList.remove('legend-dim');
        el.classList.toggle('legend-active', !!filterKey && teamKeys[i] === filterKey);
      } else {
        el.classList.add('legend-dim');
        el.classList.remove('legend-active');
      }
    });
  }

  // Expõe função de limpar filtro globalmente
  window._clearTeamFilter = function() {
    highlightTeam(null);
  };

  // ── Rosca ──
  if (window._chartByTeam) { window._chartByTeam.destroy(); window._chartByTeam = null; }
  const teamCtx = document.getElementById('chart-by-team');
  if (teamCtx) {
    window._chartByTeam = new Chart(teamCtx, {
      type: 'doughnut',
      data: {
        labels: teamLabels,
        datasets: [{
          data: teamData,
          backgroundColor: teamBgs,
          borderWidth: 2,
          borderColor: '#fff',
          hoverOffset: 12
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        layout: { padding: 6 },
        animation: { duration: 350 },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1F2937',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: ctx => ` ${ctx.label}: ${ctx.parsed} funcionário${ctx.parsed !== 1 ? 's' : ''}`
            }
          }
        },
        onClick(evt, elements) {
          if (!elements.length) { highlightTeam(null); return; }
          const idx = elements[0].index;
          const key = teamKeys[idx];
          highlightTeam(window._selectedTeam === key ? null : key);
        }
      }
    });
  }

  // ── Legenda interativa ──
  const legendEl = document.getElementById('chart-team-legend');
  if (legendEl) {
    const maxTeam = Math.max(...teamData, 1);
    legendEl.innerHTML = teamKeys.map((k, i) => {
      const pct = Math.round((teamData[i] / maxTeam) * 100);
      const color = teamBgs[i];
      return `
      <div class="team-legend-item" onclick="window._legendTeamClick('${k}')" title="Filtrar por ${teamLabels[i]}">
        <span class="team-legend-dot" style="background:${color}"></span>
        <span class="team-legend-name">${teamLabels[i]}</span>
        <span class="team-legend-count-bar">
          <span class="team-legend-count-fill" style="width:${pct}%;background:${color}"></span>
        </span>
        <span class="team-legend-val" style="color:${color}">${teamData[i]}</span>
      </div>`;
    }).join('');
  }

  // Clique na legenda
  window._legendTeamClick = function(key) {
    highlightTeam(window._selectedTeam === key ? null : key);
  };

  // ── Constrói gráfico de barras com filtro atual ──
  buildRoleChart(window._selectedTeam);
  // Reseta seleção ao recarregar o dashboard
  window._selectedTeam = null;

  // ── Gráfico 3: Por Status (barras — mantido) ──
  const statusPeriod   = employees.filter(e => !e.minMonths || calcTenure(e.admission) < e.minMonths).length;
  const statusReady    = employees.filter(e => e.status === 'ready').length;
  const statusApproved = employees.filter(e => e.status === 'approved').length;
  const statusPromoted = employees.filter(e => e.status === 'promoted').length;
  const statusPSamuel  = employees.filter(e => ['pending_samuel','pending_samuel_return'].includes(e.status)).length;
  const statusPCarlos  = employees.filter(e => e.status === 'pending_carlos').length;
  const statusReg      = employees.filter(e => e.status === 'registered' && (!e.minMonths || calcTenure(e.admission) < e.minMonths)).length;

  if (chartStatus) { chartStatus.destroy(); chartStatus = null; }
  const ctx = document.getElementById('chart-status');
  if (ctx) {
    chartStatus = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Cadastrado', 'Em Período', 'Apto p/ Aval.', 'Ag. Samuel', 'Ag. Carlos', 'Aprovado', 'Promovido'],
        datasets: [{
          label: 'Funcionários',
          data: [statusReg, statusPeriod, statusReady, statusPSamuel, statusPCarlos, statusApproved, statusPromoted],
          backgroundColor: ['#E0E7FF','#FEE2E2','#FEF3C7','#FDE68A','#DDD6FE','#DCFCE7','#EDE9FE'],
          borderColor:     ['#6366F1','#DC2626','#D97706','#B45309','#7C3AED','#16A34A','#5D36C5'],
          borderWidth: 2,
          borderRadius: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: ctx => ` ${ctx.parsed.y} funcionário${ctx.parsed.y !== 1 ? 's' : ''}`
            }
          }
        },
        scales: {
          y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#F3F4F6' } },
          x: { grid: { display: false }, ticks: { font: { size: 11 } } }
        }
      }
    });
  }

  // Renderiza seção de histórico de promoções (admin vê todos)
  renderPromoHistory('', null);
}

// ─── PROMO HISTORY DASHBOARD ─────────────────
function renderPromoHistory(prefix, filteredEmployees) {
  // prefix: '' (admin) ou 'sup-' (supervisor)
  // filteredEmployees: lista já filtrada pela equipe, ou null para todos
  const employees   = filteredEmployees || getEmployees();
  const evaluations = getEvaluations();

  // Todo mundo começa como Ajudante → quem NÃO é mais Ajudante foi promovido
  const ENTRY_ROLE = 'Ajudante de Produção';

  // Promovidos = cargo atual diferente de Ajudante (já evoluíram)
  const promoted = employees.filter(e => e.currentRole !== ENTRY_ROLE);
  // Ainda Ajudantes
  const stillEntry = employees.filter(e => e.currentRole === ENTRY_ROLE);
  // Aprovados aguardando efetivação formal
  const approved = employees.filter(e => ['approved','pending_samuel','pending_samuel_return','pending_carlos'].includes(e.status));
  // Taxa de promoção
  const total = employees.length;
  const taxaPct = total > 0 ? Math.round((promoted.length / total) * 100) : 0;

  // ── KPIs ──
  const kpisEl = document.getElementById(prefix + 'promo-kpis');
  if (kpisEl) {
    kpisEl.innerHTML = `
      <div class="promo-kpi">
        <div class="promo-kpi-icon" style="background:#DCFCE7;color:#16A34A">🚀</div>
        <div class="promo-kpi-val">${promoted.length}</div>
        <div class="promo-kpi-label">Promovidos</div>
      </div>
      <div class="promo-kpi">
        <div class="promo-kpi-icon" style="background:#FFF7ED;color:#F97316">⏳</div>
        <div class="promo-kpi-val">${stillEntry.length}</div>
        <div class="promo-kpi-label">Ainda Ajudantes</div>
      </div>
      <div class="promo-kpi">
        <div class="promo-kpi-icon" style="background:#DBEAFE;color:#2563EB">✅</div>
        <div class="promo-kpi-val">${approved.length}</div>
        <div class="promo-kpi-label">Aprovados</div>
      </div>
      <div class="promo-kpi">
        <div class="promo-kpi-icon" style="background:#EDE9FE;color:#7C3AED">📊</div>
        <div class="promo-kpi-val">${taxaPct}%</div>
        <div class="promo-kpi-label">Taxa de Promoção</div>
      </div>
    `;
  }

  // ── Gráfico destino: contar cargos de destino dos promovidos ──
  const destCount = {};
  promoted.forEach(e => {
    const role = e.currentRole;
    destCount[role] = (destCount[role] || 0) + 1;
  });
  // Ordenar por maior quantidade
  const destSorted = Object.entries(destCount).sort((a, b) => b[1] - a[1]);
  const maxDest = destSorted.length ? destSorted[0][1] : 1;

  const roleColors = {
    'Operador de Calandra 1': '#2563EB',
    'Operador de Calandra 2': '#1E40AF',
    'Operador de Calandra 3': '#1E3A8A',
    'Revisor 1':              '#D97706',
    'Revisor 2':              '#B45309',
    'Revisor 3':              '#92400E',
    'Impressor Digital 1':    '#7C3AED',
    'Impressor Digital 2':    '#6D28D9',
    'Impressor Digital 3':    '#5B21B6',
  };

  const destEl = document.getElementById(prefix + 'promo-dest-chart');
  if (destEl) {
    if (!destSorted.length) {
      destEl.innerHTML = `<div class="empty-state" style="padding:20px"><i class="fas fa-chart-bar"></i><p>Nenhuma promoção registrada ainda</p></div>`;
    } else {
      destEl.innerHTML = destSorted.map(([role, count]) => {
        const pct = Math.round((count / maxDest) * 100);
        const color = roleColors[role] || '#566EEB';
        return `
          <div class="promo-bar-row">
            <div class="promo-bar-label" title="${role}">${role}</div>
            <div class="promo-bar-track">
              <div class="promo-bar-fill" style="width:${pct}%;background:${color}"></div>
            </div>
            <div class="promo-bar-count" style="color:${color}">${count}</div>
          </div>`;
      }).join('');
    }
  }

  // ── Linha do tempo: últimas promoções (avaliações recomendadas) ──
  // Combina: avaliações recomendadas + funcionários com status approved/promoted
  const timelineItems = [];

  // Por avaliações históricas
  evaluations
    .filter(ev => ev.result === 'recommended')
    .forEach(ev => {
      const emp = employees.find(e => e.id === ev.employeeId);
      if (!emp) return;
      timelineItems.push({
        name:    emp.name,
        from:    ENTRY_ROLE,
        to:      ev.desiredRole || emp.desiredRole || emp.currentRole,
        date:    ev.date || ev.createdAt || null,
        pct:     ev.percent,
        sup:     ev.supervisorName || '',
        source: 'eval'
      });
    });

  // Funcionários promovidos sem avaliação registrada (cargo atual ≠ Ajudante)
  promoted.forEach(emp => {
    const hasEval = evaluations.some(ev => ev.employeeId === emp.id && ev.result === 'recommended');
    if (!hasEval) {
      timelineItems.push({
        name:   emp.name,
        from:   ENTRY_ROLE,
        to:     emp.currentRole,
        date:   emp.admission || null,
        pct:    null,
        sup:    '',
        source: 'current'
      });
    }
  });

  // Ordenar por data decrescente
  timelineItems.sort((a, b) => {
    if (!a.date) return 1;
    if (!b.date) return -1;
    return new Date(b.date) - new Date(a.date);
  });

  const timelineEl = document.getElementById(prefix + 'promo-timeline');
  if (timelineEl) {
    if (!timelineItems.length) {
      timelineEl.innerHTML = `<div class="empty-state" style="padding:20px"><i class="fas fa-history"></i><p>Nenhuma promoção registrada ainda</p></div>`;
    } else {
      timelineEl.innerHTML = timelineItems.slice(0, 8).map((item, i) => {
        const dateStr = item.date ? formatDate(item.date.split('T')[0]) : '—';
        const color   = roleColors[item.to] || '#566EEB';
        return `
          <div class="promo-tl-item">
            <div class="promo-tl-dot" style="background:${color}"></div>
            <div class="promo-tl-content">
              <div class="promo-tl-name">${item.name}</div>
              <div class="promo-tl-path">
                <span class="promo-tl-from">Ajudante</span>
                <i class="fas fa-arrow-right" style="color:${color};font-size:10px"></i>
                <span class="promo-tl-to" style="color:${color}">${item.to}</span>
              </div>
              ${item.pct !== null ? `<div class="promo-tl-meta">${item.pct}% critérios · ${dateStr}${item.sup ? ' · ' + item.sup : ''}</div>` : `<div class="promo-tl-meta">Admitido em ${dateStr}</div>`}
            </div>
          </div>`;
      }).join('');
    }
  }

  // ── Tabela detalhada ──
  const tableEl = document.getElementById(prefix + 'promo-detail-table');
  const countEl = document.getElementById(prefix + 'promo-table-count');
  if (countEl) countEl.textContent = `${promoted.length} registro${promoted.length !== 1 ? 's' : ''}`;

  if (tableEl) {
    if (!promoted.length) {
      tableEl.innerHTML = `<div class="empty-state" style="padding:24px"><i class="fas fa-users"></i><p>Nenhum funcionário promovido ainda. Quando houver promoções, o histórico aparecerá aqui.</p></div>`;
    } else {
      // Monta tabela responsiva
      const rows = promoted.map(emp => {
        const months  = calcTenure(emp.admission);
        const lastEval = evaluations.filter(ev => ev.employeeId === emp.id).pop();
        const dateStr  = emp.admission ? formatDate(emp.admission) : '—';
        const supUser  = DEMO_USERS.find(u => u.email === emp.supervisor);
        const supName  = supUser ? supUser.name : emp.supervisor || '—';
        const color    = roleColors[emp.currentRole] || '#566EEB';
        const evalInfo = lastEval
          ? `<span style="color:${lastEval.result==='recommended'?'#16A34A':'#D97706'};font-weight:600">${lastEval.percent}%</span>`
          : `<span style="color:#9CA3AF">—</span>`;

        return `<tr>
          <td>
            <div style="display:flex;align-items:center;gap:10px">
              <div class="recent-avatar" style="background:linear-gradient(135deg,${color},${color}cc)">${getInitials(emp.name)}</div>
              <div>
                <div style="font-weight:600;font-size:13px">${emp.name}</div>
                <div style="font-size:11px;color:#6B7280">${emp.sector}</div>
              </div>
            </div>
          </td>
          <td>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <span class="promo-table-from">Ajudante</span>
              <i class="fas fa-arrow-right" style="color:${color};font-size:10px"></i>
              <span class="promo-table-to" style="border-color:${color};color:${color}">${emp.currentRole}</span>
            </div>
          </td>
          <td>${tenureText(months)}</td>
          <td><span style="font-size:12px;color:#374151">${supName}</span></td>
          <td>${evalInfo}</td>
          <td>
            <span class="status-badge ${
              emp.status === 'promoted' ? 'status-promoted' :
              emp.status === 'approved' ? 'status-approved' :
              emp.status === 'pending_carlos' ? 'status-pending-carlos' :
              emp.status === 'pending_samuel' ? 'status-pending-samuel' : 'status-ready'}">
              ${emp.status === 'promoted' ? '⭐ Promovido' : emp.status === 'approved' ? '✅ Aprovado' : emp.status === 'pending_carlos' ? '👑 Ag. Diretor' : emp.status === 'pending_samuel' ? '⏳ Ag. Samuel' : '🟢 Em processo'}
            </span>
          </td>
        </tr>`;
      }).join('');

      tableEl.innerHTML = `
        <div class="table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>Funcionário</th>
                <th>Trajetória</th>
                <th>Tempo de Casa</th>
                <th>Supervisor</th>
                <th>% Avaliação</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    }
  }
}

// ─── EMPLOYEES TABLE ─────────────────────────
function renderEmployeesTable() {
  const employees = getEmployees();
  const search = document.getElementById('search-employees')?.value?.toLowerCase() || '';
  const filtered = search ? employees.filter(e =>
    e.name.toLowerCase().includes(search) ||
    e.sector.toLowerCase().includes(search) ||
    e.currentRole.toLowerCase().includes(search)
  ) : employees;

  const tbody = document.getElementById('employees-tbody');
  if (!tbody) return;

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="fas fa-search"></i><p>Nenhum funcionário encontrado</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(e => {
    const months = calcTenure(e.admission);
    const si = getStatusInfo(e);
    const pct = si.pct;
    const color = getProgressColor(pct);

    return `<tr>
      <td>
        <div class="emp-name-cell">
          <div class="emp-table-avatar">${getInitials(e.name)}</div>
          <div>
            <div class="emp-table-name">${e.name}</div>
            <div class="emp-table-sector">${e.sector}</div>
          </div>
        </div>
      </td>
      <td><span style="font-size:13px">${e.currentRole}</span><br><span style="color:#6B7280;font-size:12px">${e.desiredRole ? '→ ' + e.desiredRole : '<em>Sem solicitação</em>'}</span></td>
      <td><strong>${tenureText(months)}</strong>${e.minMonths ? `<br><span style="color:#6B7280;font-size:12px">mín. ${e.minMonths}m</span>` : ''}</td>
      <td>
        ${e.desiredRole
          ? `<div class="progress-container"><div class="progress-bar"><div class="progress-fill ${color}" style="width:${pct}%"></div></div><span class="progress-pct">${pct}%</span></div>`
          : `<span class="no-promo-tag"><i class="fas fa-minus"></i> Sem solicitação</span>`
        }
      </td>
      <td><span class="status-badge ${si.cls}">${si.label}</span></td>
      <td>
        <div class="actions-cell">
          <button class="btn-primary btn-sm" onclick="viewEmployee('${e.id}')"><i class="fas fa-eye"></i></button>
          ${!e.desiredRole ? `<button class="btn-outline btn-sm" style="color:#16A34A;border-color:#16A34A" onclick="openPromoRequest('${e.id}')"><i class="fas fa-arrow-up"></i></button>` : ''}
          <button class="btn-outline btn-sm" onclick="openEditEmployee('${e.id}')"><i class="fas fa-edit"></i></button>
          <button class="btn-danger btn-sm" onclick="deleteEmployee('${e.id}')"><i class="fas fa-trash"></i></button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

// ─── TABS DO MODAL ──────────────────────────────────────
function switchTab(tab) {
  ['cadastro','promocao'].forEach(t => {
    document.getElementById('tab-' + t).classList.toggle('active', t === tab);
    document.getElementById('tab-body-' + t).classList.toggle('hidden', t !== tab);
  });
}

function openAddEmployee() {
  document.getElementById('modal-employee-title').textContent = 'Novo Funcionário';
  document.getElementById('emp-id').value = '';
  document.getElementById('emp-name').value = '';
  document.getElementById('emp-sector').value = '';
  document.getElementById('emp-current-role').value = '';
  document.getElementById('emp-desired-role').value = '';
  document.getElementById('emp-admission').value = '';
  document.getElementById('emp-min-months').value = '';
  document.getElementById('emp-promo-obs').value = '';
  document.getElementById('emp-supervisor').value = 'sup1@lumini';
  document.getElementById('emp-promo-status-box').classList.add('hidden');
  switchTab('cadastro');
  openModal('modal-employee');
}

function openEditEmployee(id) {
  const employees = getEmployees();
  const e = employees.find(x => x.id === id);
  if (!e) return;
  document.getElementById('modal-employee-title').textContent = 'Editar Funcionário';
  document.getElementById('emp-id').value = e.id;
  document.getElementById('emp-name').value = e.name;
  document.getElementById('emp-sector').value = e.sector;
  document.getElementById('emp-current-role').value = e.currentRole;
  document.getElementById('emp-desired-role').value = e.desiredRole || '';
  document.getElementById('emp-admission').value = e.admission;
  document.getElementById('emp-min-months').value = e.minMonths || '';
  document.getElementById('emp-promo-obs').value = e.promoObs || '';
  document.getElementById('emp-supervisor').value = e.supervisor;
  // Mostrar status box se já tem cargo desejado
  if (e.desiredRole) {
    document.getElementById('emp-promo-status-box').classList.remove('hidden');
    const radios = document.querySelectorAll('input[name="promo-status"]');
    radios.forEach(r => r.checked = (r.value === e.status));
  } else {
    document.getElementById('emp-promo-status-box').classList.add('hidden');
  }
  switchTab('cadastro');
  openModal('modal-employee');
}

function saveEmployee() {
  const id      = document.getElementById('emp-id').value;
  const name    = document.getElementById('emp-name').value.trim();
  const sector  = document.getElementById('emp-sector').value.trim();
  const curr    = document.getElementById('emp-current-role').value.trim();
  const adm     = document.getElementById('emp-admission').value;
  const sup     = document.getElementById('emp-supervisor').value;
  const desired = document.getElementById('emp-desired-role').value.trim();
  const minRaw  = document.getElementById('emp-min-months').value;
  const min     = minRaw ? parseInt(minRaw) : null;
  const promoObs = document.getElementById('emp-promo-obs').value.trim();

  if (!name || !sector || !curr || !adm) {
    alert('Preencha: Nome, Setor, Cargo Atual e Data de Admissão!');
    return;
  }

  let employees = getEmployees();

  // Calcular status
  let status = 'registered'; // sem solicitação de promoção ainda
  if (desired && min) {
    const months = calcTenure(adm);
    // Verificar radio de status manual (apenas na edição)
    const radioSel = document.querySelector('input[name="promo-status"]:checked');
    if (radioSel && id) {
      status = radioSel.value;
    } else {
      status = months >= min ? 'ready' : 'period';
    }
  }

  if (id) {
    employees = employees.map(e => e.id === id
      ? { ...e, name, sector, currentRole: curr, desiredRole: desired, admission: adm, minMonths: min, supervisor: sup, status, promoObs }
      : e);
  } else {
    employees.push({ id: uuid(), name, sector, currentRole: curr, desiredRole: desired || null, admission: adm, minMonths: min, supervisor: sup, status, promoObs, skills: {} });
  }
  saveEmployees(employees);
  closeModal('modal-employee');
  renderEmployeesTable();
  updateNotifBadge();
}

function deleteEmployee(id) {
  if (!confirm('Excluir este funcionário? Esta ação não pode ser desfeita.')) return;
  let employees = getEmployees().filter(e => e.id !== id);
  saveEmployees(employees);
  renderEmployeesTable();
  updateNotifBadge();
}

// ─── SOLICITAÇÃO DE PROMOÇÃO ─────────────────
function openPromoRequest(empId) {
  const e = getEmployees().find(x => x.id === empId);
  if (!e) return;
  const months  = calcTenure(e.admission);
  const careers = getCareers();

  document.getElementById('promo-emp-id').value = empId;
  document.getElementById('promo-obs').value    = e.promoObs || '';

  // ── Preenche o <select> com cargos cadastrados (exceto o cargo atual) ──
  const sel = document.getElementById('promo-desired-role');
  sel.innerHTML = '<option value="">Selecione um cargo...</option>';

  // Agrupa por nível para ordenar
  const sorted = [...careers].sort((a, b) => (a.level || 0) - (b.level || 0));
  sorted.forEach(c => {
    if (c.name === e.currentRole) return; // oculta cargo atual
    const opt = document.createElement('option');
    opt.value       = c.name;
    opt.textContent = `${c.name}  (mín. ${c.minMonths} ${c.minMonths === 1 ? 'mês' : 'meses'})`;
    opt.dataset.min = c.minMonths;
    if (c.name === e.desiredRole) opt.selected = true;
    sel.appendChild(opt);
  });

  // Preenche meses conforme seleção atual
  _applyPromoMonths(e.desiredRole, e.minMonths, careers);

  // Exibe ou oculta botão de excluir
  const btnCancelar = document.getElementById('btn-cancelar-promo');
  if (btnCancelar) btnCancelar.style.display = e.desiredRole ? 'inline-flex' : 'none';

  document.getElementById('promo-request-emp-header').innerHTML = `
    <div class="mini-avatar">${getInitials(e.name)}</div>
    <div>
      <div class="mini-name">${e.name}</div>
      <div class="mini-role">Cargo atual: ${e.currentRole}</div>
      <div class="mini-tenure">⏱️ ${tenureText(months)} de empresa</div>
    </div>
  `;
  openModal('modal-promo-request');
}

// Preenche o campo de meses automaticamente ao trocar o cargo
function onPromoRoleChange(roleName) {
  const careers = getCareers();
  _applyPromoMonths(roleName, null, careers);
}

function _applyPromoMonths(roleName, fallbackMonths, careers) {
  const monthsEl = document.getElementById('promo-min-months');
  const badgeEl  = document.getElementById('promo-months-badge');
  const hintEl   = document.getElementById('promo-months-hint');
  if (!monthsEl) return;

  if (!roleName) {
    monthsEl.value       = '';
    monthsEl.style.color = '';
    if (badgeEl) badgeEl.classList.add('hidden');
    if (hintEl)  hintEl.textContent = '';
    return;
  }

  const career = careers.find(c => c.name === roleName);
  if (career) {
    monthsEl.value       = career.minMonths;
    monthsEl.style.color = '#16A34A';
    if (badgeEl) badgeEl.classList.remove('hidden');
    if (hintEl)  hintEl.textContent = `✅ ${career.minMonths} meses exigidos para "${career.name}"`;
  } else {
    // Cargo não cadastrado na trilha — mantém o valor anterior se houver
    monthsEl.value       = fallbackMonths || '';
    monthsEl.style.color = '';
    if (badgeEl) badgeEl.classList.add('hidden');
    if (hintEl)  hintEl.textContent = '';
  }
}

/* Excluir direto pelo card (botão lixeira) */
function confirmarExcluirPromo(empId, nome) {
  if (!confirm(`Excluir a solicitação de promoção de ${nome}?\n\nO funcionário voltará ao status inicial.`)) return;
  _excluirPromo(empId, nome);
}

/* Excluir pelo modal */
function cancelarPromoRequest() {
  const empId = document.getElementById('promo-emp-id').value;
  if (!empId) return;
  const e = getEmployees().find(x => x.id === empId);
  if (!e) return;
  if (!confirm(`Excluir a solicitação de promoção de ${e.name}?\n\nO funcionário voltará para o status inicial, sem cargo desejado nem tempo mínimo definido.`)) return;
  closeModal('modal-promo-request');
  _excluirPromo(empId, e.name);
}

/* Lógica compartilhada de exclusão */
function _excluirPromo(empId, nome) {
  const employees = getEmployees();
  const idx = employees.findIndex(e => e.id === empId);
  if (idx === -1) return;

  employees[idx].desiredRole            = '';
  employees[idx].minMonths              = null;
  employees[idx].promoObs               = '';
  employees[idx].status                 = 'registered';
  // Limpa banners de rejeição ao excluir a solicitação
  employees[idx].promoSamuelRejected    = false;
  employees[idx].promoSamuelMotivoRecusa = '';
  employees[idx].promoSamuelRespondedAt = null;
  employees[idx].promoCarlosRejected    = false;
  employees[idx].promoCarlosMotivoRecusa = '';
  employees[idx].promoCarlosAt          = null;

  saveEmployees(employees);

  if (currentPage === 'supervisor-home')           renderSupervisorHome();
  else if (currentPage === 'supervisor-employees') renderSupervisorTeam();
  else                                             renderEmployeesTable();

  updateNotifBadge();
  showToast('🗑️', 'Solicitação excluída', `A solicitação de promoção de ${nome} foi removida.`, 'warn');
}

function savePromoRequest() {
  const empId   = document.getElementById('promo-emp-id').value;
  const sel     = document.getElementById('promo-desired-role');
  const desired = sel.value.trim();
  const min     = parseInt(document.getElementById('promo-min-months').value);
  const obs     = document.getElementById('promo-obs').value.trim();

  if (!desired) {
    sel.focus();
    sel.style.borderColor = '#DC2626';
    setTimeout(() => sel.style.borderColor = '', 1500);
    showToast('⚠️', 'Campo obrigatório', 'Selecione o cargo desejado para continuar.', 'warn');
    return;
  }
  if (!min || min < 1) {
    showToast('⚠️', 'Tempo mínimo inválido', 'O tempo mínimo deve ser maior que zero.', 'warn');
    return;
  }

  let employees = getEmployees();
  const idx = employees.findIndex(e => e.id === empId);
  if (idx === -1) return;

  const months = calcTenure(employees[idx].admission);
  const status = months >= min ? 'ready' : 'period';

  // Limpa banners de rejeição ao salvar nova solicitação
  employees[idx] = {
    ...employees[idx],
    desiredRole: desired, minMonths: min, promoObs: obs, status,
    promoSamuelRejected: false, promoSamuelMotivoRecusa: '',
    promoSamuelRespondedAt: null,
    promoCarlosRejected: false, promoCarlosMotivoRecusa: '',
    promoCarlosAt: null
  };
  saveEmployees(employees);
  closeModal('modal-promo-request');

  // Rerender página atual
  if (currentPage === 'supervisor-home')    renderSupervisorHome();
  else if (currentPage === 'supervisor-employees') renderSupervisorTeam();
  else renderEmployeesTable();

  updateNotifBadge();

  // Se já está apto, mostra toast imediato
  if (status === 'ready') {
    showToast('🟡', 'Funcionário Apto!', `${employees[idx].name} já atingiu ${months} meses e está pronto para avaliação.`, 'warn');
  }

  // Feedback visual
  alert(`✅ Solicitação registrada!\n${employees[idx].name} → ${desired}\nStatus: ${status === 'ready' ? 'Apto para Avaliação' : 'Em Período'}`);
}

function viewEmployee(id) {
  const employees = getEmployees();
  const evaluations = getEvaluations();
  const e = employees.find(x => x.id === id);
  if (!e) return;

  const months = calcTenure(e.admission);
  const si = getStatusInfo(e);
  const evals = evaluations.filter(ev => ev.employeeId === id);
  const lastEval = evals[evals.length - 1];

  let evalHtml = lastEval ? `
    <div class="score-item"><div class="score-label">Última Avaliação</div><div class="score-value">${formatDate(lastEval.date)}</div></div>
    <div class="score-item"><div class="score-label">Resultado</div><div class="score-value">${lastEval.percent}% critérios</div></div>
    <div class="score-item"><div class="score-label">Nota Geral</div><div class="score-value">${'★'.repeat(lastEval.stars)}${'☆'.repeat(5 - lastEval.stars)}</div></div>
    <div class="score-item"><div class="score-label">Avaliador</div><div class="score-value">${lastEval.supervisorName}</div></div>
  ` : `<p style="color:#6B7280;font-size:13px">Nenhuma avaliação realizada ainda.</p>`;

  document.getElementById('modal-employee-view-body').innerHTML = `
    <div style="display:flex;align-items:center;gap:16px;padding:0 0 16px;border-bottom:1px solid #E5E7EB;margin-bottom:16px">
      <div class="emp-avatar" style="width:60px;height:60px;font-size:20px">${getInitials(e.name)}</div>
      <div>
        <div style="font-size:18px;font-weight:700;color:#111827">${e.name}</div>
        <div style="font-size:13px;color:#6B7280">${e.currentRole} → ${e.desiredRole}</div>
        <div style="margin-top:6px"><span class="status-badge ${si.cls}">${si.label}</span></div>
      </div>
    </div>
    <div class="eval-card-scores" style="margin-bottom:16px">
      <div class="score-item"><div class="score-label">Setor</div><div class="score-value">${e.sector}</div></div>
      <div class="score-item"><div class="score-label">Admissão</div><div class="score-value">${formatDate(e.admission)}</div></div>
      <div class="score-item"><div class="score-label">Tempo de Casa</div><div class="score-value">${tenureText(months)}</div></div>
      <div class="score-item"><div class="score-label">Mínimo Exigido</div><div class="score-value">${e.minMonths} meses</div></div>
    </div>
    <h4 style="font-size:14px;font-weight:700;color:#1E3A5F;margin-bottom:10px"><i class="fas fa-clipboard-check" style="color:#F97316"></i> Histórico de Avaliações</h4>
    <div class="eval-card-scores">${evalHtml}</div>
  `;
  openModal('modal-employee-view');
}

// ─── CAREERS ─────────────────────────────────
function renderCareers() {
  const careers = getCareers().sort((a, b) => a.level - b.level);
  renderCareerTrail(careers);

  const tbody = document.getElementById('careers-tbody');
  if (!tbody) return;

  const trailTag = (name) => {
    const n = name.toLowerCase();
    if (n === 'ajudante de produção')      return `<span class="tag" style="background:#EDE9FE;color:#7C3AED">🔰 Entrada</span>`;
    if (n.includes('calandra'))            return `<span class="tag" style="background:#EEF1FD;color:#566EEB">⚙️ Calandra</span>`;
    if (n.includes('revisor'))             return `<span class="tag" style="background:#DCFCE7;color:#16A34A">🔍 Revisão</span>`;
    if (n.includes('impressor digital'))   return `<span class="tag" style="background:#EDE9FE;color:#7C3AED">💻 Imp. Digital</span>`;
    if (n.includes('impressor'))           return `<span class="tag" style="background:#FEF3C7;color:#D97706">🖨️ Impressão</span>`;
    return `<span class="tag">📋 Geral</span>`;
  };

  const levelLabel = (level) => {
    if (level === 0) return '<span style="color:#7C3AED;font-weight:700">Entrada</span>';
    if (level === 1) return '<span style="color:#566EEB;font-weight:700">Nível 1 — 3m</span>';
    if (level === 2) return '<span style="color:#D97706;font-weight:700">Nível 2 — 9m</span>';
    if (level === 3) return '<span style="color:#16A34A;font-weight:700">Nível 3 — 16m</span>';
    return `Nível ${level}`;
  };

  tbody.innerHTML = careers.map(c => `
    <tr>
      <td>
        <strong>${c.name}</strong><br>
        <div style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap">
          ${trailTag(c.name)}
          <span style="font-size:11px;color:#6B7280">${levelLabel(c.level)}</span>
        </div>
      </td>
      <td>${c.minMonths ? c.minMonths + ' meses' : '—'}</td>
      <td><div class="competencies-list">${c.competencies.slice(0,3).map(cp => `<span class="tag">${cp}</span>`).join('')}${c.competencies.length > 3 ? `<span class="tag" style="background:#F3F4F6;color:#6B7280">+${c.competencies.length - 3} mais</span>` : ''}</div></td>
      <td>
        <div class="actions-cell">
          <button class="btn-outline btn-sm" onclick="openEditCareer('${c.id}')"><i class="fas fa-edit"></i></button>
          <button class="btn-danger btn-sm" onclick="deleteCareer('${c.id}')"><i class="fas fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join('');
}

function renderCareerTrail(careers) {
  const flow = document.getElementById('career-trail-flow');
  if (!flow) return;

  // Agrupa por trilha baseado no nome do cargo
  const entry    = careers.filter(c => c.level === 0);
  const calandra = careers.filter(c => c.name.toLowerCase().includes('calandra')).sort((a,b) => a.level - b.level);
  const revisor  = careers.filter(c => c.name.toLowerCase().includes('revisor')).sort((a,b) => a.level - b.level);
  const impressor = careers.filter(c => c.name.toLowerCase().includes('impressor') && !c.name.toLowerCase().includes('digital')).sort((a,b) => a.level - b.level);
  const impressorDigital = careers.filter(c => c.name.toLowerCase().includes('impressor digital')).sort((a,b) => a.level - b.level);

  const trailColors = {
    calandra:        { bg: '#566EEB', label: '⚙️ Trilha Calandra' },
    revisor:         { bg: '#16A34A', label: '🔍 Trilha Revisão' },
    impressor:       { bg: '#D97706', label: '🖨️ Trilha Impressão' },
    impressorDigital:{ bg: '#7C3AED', label: '💻 Trilha Impressão Digital' },
  };

  function nodeHtml(c, color) {
    const minLabel = c.minMonths ? `${c.minMonths}m` : 'Entrada';
    return `<div class="trail-node">
      <div class="trail-circle" style="background:linear-gradient(135deg,${color},${color}cc)">${c.level === 0 ? '🔰' : c.level}</div>
      <div class="trail-label">${c.name}</div>
      <div class="trail-months">${minLabel}</div>
    </div>`;
  }

  function arrowHtml(color) {
    return `<div class="trail-arrow" style="background:${color};opacity:0.4"></div>`;
  }

  function trailHtml(nodes, key) {
    const col = trailColors[key];
    if (!nodes.length) return '';
    let h = `<div class="trail-group">
      <div class="trail-group-label" style="background:${col.bg}">${col.label}</div>
      <div class="trail-group-nodes">`;
    nodes.forEach((c, i) => {
      h += nodeHtml(c, col.bg);
      if (i < nodes.length - 1) h += arrowHtml(col.bg);
    });
    h += `</div></div>`;
    return h;
  }

  let html = `<div class="trail-full">`;

  // Entrada (Ajudante)
  if (entry.length) {
    html += `<div class="trail-entry">`;
    html += nodeHtml(entry[0], '#272F6D');
    html += `</div>`;
    html += `<div class="trail-split-arrow">
      <div class="split-line"></div>
      <div class="split-branches">
        <div class="split-branch-left"></div>
        <div class="split-branch-right"></div>
      </div>
      <div class="split-labels">
        <span style="color:#566EEB">Calandra / Revisão</span>
        <span style="color:#D97706">Impressão</span>
      </div>
    </div>`;
  }

  // Trilhas
  html += `<div class="trail-branches-grid">`;
  html += trailHtml(calandra, 'calandra');
  html += trailHtml(revisor, 'revisor');
  html += trailHtml(impressor, 'impressor');
  html += trailHtml(impressorDigital, 'impressorDigital');
  html += `</div>`;

  html += `</div>`;
  flow.innerHTML = html;
}

function openAddCareer() {
  document.getElementById('modal-career-title').textContent = 'Novo Cargo';
  document.getElementById('career-id').value = '';
  document.getElementById('career-name').value = '';
  document.getElementById('career-level').value = '';
  document.getElementById('career-months').value = '';
  document.getElementById('career-competencies').value = '';
  openModal('modal-career');
}

function openEditCareer(id) {
  const c = getCareers().find(x => x.id === id);
  if (!c) return;
  document.getElementById('modal-career-title').textContent = 'Editar Cargo';
  document.getElementById('career-id').value = c.id;
  document.getElementById('career-name').value = c.name;
  document.getElementById('career-level').value = c.level;
  document.getElementById('career-months').value = c.minMonths;
  document.getElementById('career-competencies').value = c.competencies.join('\n');
  openModal('modal-career');
}

function saveCareer() {
  const id     = document.getElementById('career-id').value;
  const name   = document.getElementById('career-name').value.trim();
  const level  = parseInt(document.getElementById('career-level').value);
  const months = parseInt(document.getElementById('career-months').value);
  const compTxt = document.getElementById('career-competencies').value;
  const competencies = compTxt.split('\n').map(s => s.trim()).filter(Boolean);

  if (!name || !level || !months) { alert('Preencha todos os campos obrigatórios!'); return; }

  let careers = getCareers();
  if (id) {
    careers = careers.map(c => c.id === id ? { ...c, name, level, minMonths: months, competencies } : c);
  } else {
    careers.push({ id: uuid(), name, level, minMonths: months, competencies });
  }
  saveCareers(careers);
  closeModal('modal-career');
  renderCareers();
}

function deleteCareer(id) {
  if (!confirm('Excluir este cargo da trilha?')) return;
  saveCareers(getCareers().filter(c => c.id !== id));
  renderCareers();
}

// ─── EVALUATIONS LIST ────────────────────────
function renderEvaluationsList() {
  const evaluations = getEvaluations();
  const container = document.getElementById('evaluations-list');
  if (!container) return;

  if (!evaluations.length) {
    container.innerHTML = `<div class="empty-state"><i class="fas fa-clipboard"></i><p>Nenhuma avaliação realizada ainda.</p></div>`;
    return;
  }

  const sorted = [...evaluations].sort((a, b) => new Date(b.date) - new Date(a.date));

  container.innerHTML = sorted.map(ev => {
    const resultMap = {
      recommended: { cls: 'status-approved', label: '✅ Recomendado para Promoção' },
      developing:  { cls: 'status-ready',    label: '⚠️ Requer Desenvolvimento' },
      not_recommended: { cls: 'status-period', label: '❌ Não Recomendado' }
    };
    const r = resultMap[ev.result] || resultMap['developing'];

    return `<div class="eval-card">
      <div class="eval-card-header">
        <div class="eval-card-info">
          <div class="eval-card-name">${ev.employeeName}</div>
          <div class="eval-card-meta">${ev.currentRole} → ${ev.desiredRole} | Avaliado por: ${ev.supervisorName} | ${formatDate(ev.date)}</div>
        </div>
        <span class="status-badge ${r.cls}">${r.label}</span>
      </div>
      <div class="eval-card-scores">
        <div class="score-item"><div class="score-label">% Critérios</div><div class="score-value">${ev.percent}%</div></div>
        <div class="score-item"><div class="score-label">Nota Geral</div><div class="score-value">${'★'.repeat(ev.stars)}${'☆'.repeat(5 - ev.stars)}</div></div>
        <div class="score-item"><div class="score-label">Téc. (${ev.sections.tecnica.filter(Boolean).length}/${ev.sections.tecnica.length})</div><div class="score-value">${Math.round(ev.sections.tecnica.filter(Boolean).length/ev.sections.tecnica.length*100)}%</div></div>
        <div class="score-item"><div class="score-label">Comport. (${ev.sections.comportamento.filter(Boolean).length}/${ev.sections.comportamento.length})</div><div class="score-value">${Math.round(ev.sections.comportamento.filter(Boolean).length/ev.sections.comportamento.length*100)}%</div></div>
      </div>
      ${ev.strengths ? `<div class="eval-card-obs"><div class="obs-label">Pontos Fortes</div>${ev.strengths}</div>` : ''}
      ${ev.improvements ? `<div class="eval-card-obs"><div class="obs-label">Pontos a Desenvolver</div>${ev.improvements}</div>` : ''}
    </div>`;
  }).join('');
}

function printEvaluations() { window.print(); }

// ─── SUPERVISORS OVERVIEW (Admin + Gerente) ──────────────────────
const SUP_COLORS = {
  'sup1@lumini':   { bg: '#000000', light: '#E8E8E8', text: '#fff' },
  'sup2@lumini':   { bg: '#272F6D', light: '#EAEBF5', text: '#fff' },
  'sup3@lumini':   { bg: '#7aaed4', light: '#EAF4FD', text: '#fff' },
  'sup4@lumini':   { bg: '#2F9ACF', light: '#E8F6FC', text: '#fff' },
  'samuel@lumini': { bg: '#5D36C5', light: '#EDE9F9', text: '#fff' },
};

// Cache para filtragem
let _supOvData = [];

function renderSupervisorsOverview() {
  const employees   = getEmployees();
  const evaluations = getEvaluations();
  const kpisEl      = document.getElementById('sup-overview-kpis');
  const container   = document.getElementById('supervisors-overview-list');
  if (!container) return;

  const supervisors = DEMO_USERS.filter(u => u.role === 'supervisor' || u.role === 'manager');

  // Monta dados completos de cada supervisor
  _supOvData = supervisors.map(sup => {
    const email      = sup.email.toLowerCase();
    const team       = employees.filter(e => e.supervisor === email);
    const comSolic   = team.filter(e => e.desiredRole);                         // com solicitação de promoção
    const semSolic   = team.filter(e => !e.desiredRole);                        // sem solicitação ainda
    const aptos      = team.filter(e => e.minMonths && calcTenure(e.admission) >= e.minMonths);
    const avaliados  = team.filter(e => evaluations.some(ev => ev.employeeId === e.id));
    const semAval    = team.filter(e => !evaluations.some(ev => ev.employeeId === e.id));
    const pendentes  = team.filter(e => e.status === 'ready');
    const promovidos = team.filter(e => e.status === 'promoted');
    const aprovados  = team.filter(e => ['approved','pending_samuel','pending_carlos'].includes(e.status));
    const emPeriodo  = team.filter(e => e.status === 'period' || (e.minMonths && calcTenure(e.admission) < e.minMonths && e.desiredRole));
    const pctAval    = aptos.length > 0 ? Math.round((avaliados.length / aptos.length) * 100) : 0;
    const pctSolic   = team.length > 0  ? Math.round((comSolic.length  / team.length)  * 100) : 0;

    // Score de eficiência (0-100): combina % avaliados + % com solicitação
    const efficiency = Math.round((pctAval * 0.6) + (pctSolic * 0.4));

    return { sup, email, team, comSolic, semSolic, aptos, avaliados, semAval,
             pendentes, promovidos, aprovados, emPeriodo,
             pctAval, pctSolic, efficiency };
  });

  // ── KPIs Globais ──
  if (kpisEl) {
    const totalEmp   = employees.length;
    const totalAval  = employees.filter(e => evaluations.some(ev => ev.employeeId === e.id)).length;
    const totalPend  = employees.filter(e => e.status === 'ready').length;
    const totalProm  = employees.filter(e => ['promoted','approved','pending_samuel','pending_carlos'].includes(e.status)).length;
    const totalSemS  = employees.filter(e => !e.desiredRole).length;
    const globalEff  = _supOvData.length > 0
      ? Math.round(_supOvData.reduce((s, d) => s + d.efficiency, 0) / _supOvData.length) : 0;

    kpisEl.innerHTML = `
      <div class="sov-kpi-card">
        <div class="sov-kpi-icon" style="background:#EEF1FD;color:#566EEB"><i class="fas fa-users"></i></div>
        <div class="sov-kpi-val">${totalEmp}</div>
        <div class="sov-kpi-label">Total de Funcionários</div>
      </div>
      <div class="sov-kpi-card">
        <div class="sov-kpi-icon" style="background:#DCFCE7;color:#16A34A"><i class="fas fa-clipboard-check"></i></div>
        <div class="sov-kpi-val">${totalAval}</div>
        <div class="sov-kpi-label">Já Avaliados</div>
      </div>
      <div class="sov-kpi-card">
        <div class="sov-kpi-icon" style="background:#FEF3C7;color:#D97706"><i class="fas fa-hourglass-half"></i></div>
        <div class="sov-kpi-val">${totalPend}</div>
        <div class="sov-kpi-label">Aguardam Avaliação</div>
      </div>
      <div class="sov-kpi-card">
        <div class="sov-kpi-icon" style="background:#FEE2E2;color:#DC2626"><i class="fas fa-user-slash"></i></div>
        <div class="sov-kpi-val">${totalSemS}</div>
        <div class="sov-kpi-label">Sem Solicitação</div>
      </div>
      <div class="sov-kpi-card">
        <div class="sov-kpi-icon" style="background:#EDE9F9;color:#7C3AED"><i class="fas fa-star"></i></div>
        <div class="sov-kpi-val">${totalProm}</div>
        <div class="sov-kpi-label">Promovidos/Aprovados</div>
      </div>
      <div class="sov-kpi-card ${globalEff >= 70 ? 'kpi-green' : globalEff >= 40 ? 'kpi-yellow' : 'kpi-red'}">
        <div class="sov-kpi-icon"><i class="fas fa-chart-line"></i></div>
        <div class="sov-kpi-val">${globalEff}%</div>
        <div class="sov-kpi-label">Eficiência Geral</div>
      </div>`;
  }

  renderSupCards(_supOvData);
}

function renderSupCards(data) {
  const container = document.getElementById('supervisors-overview-list');
  if (!container) return;

  if (!data.length) {
    container.innerHTML = `<div class="empty-state"><i class="fas fa-user-tie"></i><p>Nenhum supervisor encontrado.</p></div>`;
    return;
  }

  container.innerHTML = data.map(d => {
    const { sup, email, team, comSolic, semSolic, aptos, avaliados, semAval,
            pendentes, promovidos, aprovados, emPeriodo, pctAval, pctSolic, efficiency } = d;
    const color    = SUP_COLORS[email] || { bg: '#566EEB', light: '#EEF1FD', text: '#fff' };
    const initials = sup.name.split(' ').slice(0,2).map(n => n[0]).join('').toUpperCase();
    const bodyId   = 'sovbody-' + email.replace(/[@.]/g, '');

    // Badge de eficiência
    const effCls   = efficiency >= 70 ? 'eff-high' : efficiency >= 40 ? 'eff-mid' : 'eff-low';
    const effLabel = efficiency >= 70 ? '🟢 Alta'  : efficiency >= 40 ? '🟡 Média' : '🔴 Baixa';

    // Barra de progresso de avaliações
    const barColor = pctAval >= 70 ? '#16A34A' : pctAval >= 40 ? '#D97706' : '#DC2626';

    // Linhas dos funcionários
    const empRows = team.length === 0
      ? `<div class="empty-state" style="padding:20px"><i class="fas fa-users"></i><p>Nenhum funcionário nesta equipe</p></div>`
      : team.map(e => {
          const months  = calcTenure(e.admission);
          const hasEval = getEvaluations().some(ev => ev.employeeId === e.id);
          const lastEval= getEvaluations().filter(ev => ev.employeeId === e.id).slice(-1)[0];
          const pct     = e.minMonths ? Math.min(100, Math.round(months / e.minMonths * 100)) : 0;

          let tag = '';
          if (e.status === 'promoted')       tag = `<span class="sov-tag sov-tag-promoted">⭐ Promovido</span>`;
          else if (e.status === 'approved')  tag = `<span class="sov-tag sov-tag-approved">✅ Aprovado</span>`;
          else if (hasEval && lastEval) {
            const rMap = { recommended:'✅ Recom.', developing:'⚠️ Em Dev.', not_recommended:'❌ Não Recom.' };
            tag = `<span class="sov-tag sov-tag-eval">${rMap[lastEval.result]||'Avaliado'} · ${lastEval.percent}%</span>`;
          } else if (e.status === 'ready')   tag = `<span class="sov-tag sov-tag-pending">⏳ Aguarda Aval.</span>`;
          else if (!e.desiredRole)           tag = `<span class="sov-tag sov-tag-none">📋 Sem Solicitação</span>`;
          else                               tag = `<span class="sov-tag sov-tag-period">🕐 Em Período · ${pct}%</span>`;

          const desiredText = e.desiredRole ? `→ ${e.desiredRole}` : '<span style="color:#9CA3AF;font-style:italic">sem cargo desejado</span>';

          return `<div class="sov-emp-row">
            <div class="sov-emp-avatar" style="background:${color.bg}">${getInitials(e.name)}</div>
            <div class="sov-emp-info">
              <div class="sov-emp-name">${e.name}</div>
              <div class="sov-emp-role">${e.currentRole} ${desiredText}</div>
            </div>
            <div class="sov-emp-right">
              <span class="sov-emp-tenure"><i class="fas fa-calendar-alt"></i> ${tenureText(months)}</span>
              ${tag}
            </div>
          </div>`;
        }).join('');

    return `
    <div class="sov-card" data-sup-name="${sup.name.toLowerCase()}" data-sup-email="${email}">

      <!-- Header do card -->
      <div class="sov-card-header" style="border-left:5px solid ${color.bg}">
        <div class="sov-avatar" style="background:${color.bg}">${initials}</div>
        <div class="sov-header-info">
          <div class="sov-header-name">${sup.name}
            <span class="sov-role-badge">${sup.role === 'manager' ? 'Gerente' : 'Supervisor'}</span>
          </div>
          <div class="sov-header-email"><i class="fas fa-envelope"></i> ${email}</div>
        </div>
        <div class="sov-eff-badge ${effCls}">${effLabel}<br><small>eficiência</small></div>
      </div>

      <!-- Pills de métricas -->
      <div class="sov-metrics-row">
        <div class="sov-metric">
          <div class="sov-metric-val" style="color:${color.bg}">${team.length}</div>
          <div class="sov-metric-label">👥 Equipe</div>
        </div>
        <div class="sov-metric">
          <div class="sov-metric-val" style="color:#16A34A">${avaliados.length}</div>
          <div class="sov-metric-label">✅ Avaliados</div>
        </div>
        <div class="sov-metric">
          <div class="sov-metric-val" style="color:#DC2626">${semAval.length}</div>
          <div class="sov-metric-label">❌ Não Aval.</div>
        </div>
        <div class="sov-metric">
          <div class="sov-metric-val" style="color:#D97706">${pendentes.length}</div>
          <div class="sov-metric-label">⏳ Pendentes</div>
        </div>
        <div class="sov-metric">
          <div class="sov-metric-val" style="color:#7C3AED">${promovidos.length + aprovados.length}</div>
          <div class="sov-metric-label">⭐ Promov.</div>
        </div>
        <div class="sov-metric">
          <div class="sov-metric-val" style="color:#6B7280">${semSolic.length}</div>
          <div class="sov-metric-label">📋 Sem Solic.</div>
        </div>
        <div class="sov-metric">
          <div class="sov-metric-val" style="color:#0EA5E9">${emPeriodo.length}</div>
          <div class="sov-metric-label">🕐 Em Período</div>
        </div>
        <div class="sov-metric">
          <div class="sov-metric-val" style="color:#16A34A">${pctSolic}%</div>
          <div class="sov-metric-label">📈 c/ Solic.</div>
        </div>
      </div>

      <!-- Barras de progresso -->
      <div class="sov-progress-section">
        <div class="sov-prog-row">
          <span class="sov-prog-label">Taxa de Avaliação</span>
          <div class="sov-prog-bar"><div class="sov-prog-fill" style="width:${pctAval}%;background:${barColor}"></div></div>
          <span class="sov-prog-pct" style="color:${barColor}">${pctAval}%</span>
        </div>
        <div class="sov-prog-row">
          <span class="sov-prog-label">Solicitações Abertas</span>
          <div class="sov-prog-bar"><div class="sov-prog-fill" style="width:${pctSolic}%;background:${color.bg}"></div></div>
          <span class="sov-prog-pct" style="color:${color.bg}">${pctSolic}%</span>
        </div>
      </div>

      <!-- Lista de funcionários (expansível) -->
      <div class="sov-toggle-btn" onclick="toggleSovCard('${bodyId}', this)">
        <i class="fas fa-chevron-down"></i>
        <span>Ver ${team.length} funcionário${team.length !== 1 ? 's' : ''} da equipe</span>
      </div>
      <div id="${bodyId}" class="sov-emp-list hidden">
        <div class="sov-emp-list-header">
          <span>Funcionário</span><span>Cargo</span><span>Tempo</span><span>Status</span>
        </div>
        ${empRows}
      </div>
    </div>`;
  }).join('');
}

function toggleSovCard(bodyId, btn) {
  const body = document.getElementById(bodyId);
  if (!body) return;
  const isOpen = !body.classList.contains('hidden');
  body.classList.toggle('hidden', isOpen);
  const icon = btn.querySelector('i');
  const span = btn.querySelector('span');
  if (isOpen) {
    icon.className = 'fas fa-chevron-down';
    span.textContent = span.textContent.replace('Ocultar', 'Ver');
  } else {
    icon.className = 'fas fa-chevron-up';
    span.textContent = span.textContent.replace('Ver', 'Ocultar');
  }
}

// Filtragem e ordenação do painel de supervisores
function filterSupOverview() {
  const search = (document.getElementById('sup-ov-search')?.value || '').toLowerCase();
  const sort   = document.getElementById('sup-ov-sort')?.value || 'name';

  let data = [..._supOvData];

  // Filtra por nome do supervisor ou funcionário
  if (search) {
    data = data.filter(d =>
      d.sup.name.toLowerCase().includes(search) ||
      d.email.includes(search) ||
      d.team.some(e => e.name.toLowerCase().includes(search))
    );
  }

  // Ordena
  if (sort === 'name')       data.sort((a, b) => a.sup.name.localeCompare(b.sup.name));
  if (sort === 'team')       data.sort((a, b) => b.team.length - a.team.length);
  if (sort === 'pending')    data.sort((a, b) => b.pendentes.length - a.pendentes.length);
  if (sort === 'efficiency') data.sort((a, b) => b.efficiency - a.efficiency);

  renderSupCards(data);
}

function toggleSupCard(bodyId, btn) {
  toggleSovCard(bodyId, btn);
}

// ─── MATRIX ──────────────────────────────────
function renderMatrix() {
  const allEmployees = getEmployees();

  // Se supervisor ou gerente: filtra apenas sua equipe
  const employees = currentUser && (currentUser.role === 'supervisor' || currentUser.role === 'manager')
    ? allEmployees.filter(e => e.supervisor === currentUser.email.toLowerCase())
    : allEmployees;

  const sectorFilter = document.getElementById('matrix-sector-filter')?.value || '';
  const skills = DEMO_MATRIX_SKILLS;

  // Rebuild sector filter com setores visíveis
  const sectors = [...new Set(employees.map(e => e.sector))];
  const sel = document.getElementById('matrix-sector-filter');
  if (sel) {
    const currentVal = sel.value;
    sel.innerHTML = '<option value="">Todos os Setores</option>';
    sectors.forEach(s => {
      const o = document.createElement('option');
      o.value = s; o.textContent = s;
      if (s === currentVal) o.selected = true;
      sel.appendChild(o);
    });
  }

  const filtered = sectorFilter ? employees.filter(e => e.sector === sectorFilter) : employees;
  const container = document.getElementById('matrix-container');
  if (!container) return;

  const levelIcons = ['⬜', '🟡', '🟢', '⭐'];
  const levelCls   = ['level-0', 'level-1', 'level-2', 'level-3'];
  const levelLabels = ['Não Treinado', 'Em Treinamento', 'Competente', 'Referência'];

  let html = `<table class="matrix-table">
    <thead>
      <tr>
        <th>Funcionário / Habilidade</th>
        ${skills.map(s => `<th>${s}</th>`).join('')}
      </tr>
    </thead>
    <tbody>`;

  filtered.forEach(e => {
    html += `<tr><td>${e.name}<br><span style="font-size:11px;color:#6B7280;font-weight:400">${e.sector}</span></td>`;
    skills.forEach(s => {
      const level = (e.skills && e.skills[s] !== undefined) ? e.skills[s] : 0;
      html += `<td>
        <div class="matrix-cell ${levelCls[level]}" 
             onclick="cycleMatrixCell('${e.id}','${s}')" 
             title="${levelLabels[level]}">
          ${levelIcons[level]}
        </div>
      </td>`;
    });
    html += `</tr>`;
  });

  html += `</tbody></table>`;
  container.innerHTML = html;
}

function cycleMatrixCell(empId, skill) {
  let employees = getEmployees();
  const idx = employees.findIndex(e => e.id === empId);
  if (idx === -1) return;
  if (!employees[idx].skills) employees[idx].skills = {};
  const cur = employees[idx].skills[skill] !== undefined ? employees[idx].skills[skill] : 0;
  employees[idx].skills[skill] = (cur + 1) % 4;
  saveEmployees(employees);
  renderMatrix();
}

// ─── REPORTS ─────────────────────────────────
function renderReports() {
  const employees  = getEmployees();
  const evaluations = getEvaluations();

  // Pie chart
  const period   = employees.filter(e => calcTenure(e.admission) < e.minMonths).length;
  const ready    = employees.filter(e => calcTenure(e.admission) >= e.minMonths && e.status === 'ready').length;
  const approved = employees.filter(e => e.status === 'approved').length;
  const promoted = employees.filter(e => e.status === 'promoted').length;

  if (chartPie) { chartPie.destroy(); chartPie = null; }
  const piCtx = document.getElementById('chart-pie-status');
  if (piCtx) {
    chartPie = new Chart(piCtx, {
      type: 'doughnut',
      data: {
        labels: ['Em Período', 'Apto p/ Avaliação', 'Aprovado', 'Promovido'],
        datasets: [{
          data: [period, ready, approved, promoted],
          backgroundColor: ['#FEE2E2', '#FEF3C7', '#DCFCE7', '#EDE9FE'],
          borderColor: ['#DC2626', '#D97706', '#16A34A', '#7C3AED'],
          borderWidth: 2
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { padding: 16, font: { size: 12 } } } } }
    });
  }

  // Eval results chart
  const rec = evaluations.filter(e => e.result === 'recommended').length;
  const dev = evaluations.filter(e => e.result === 'developing').length;
  const nr  = evaluations.filter(e => e.result === 'not_recommended').length;

  if (chartEval) { chartEval.destroy(); chartEval = null; }
  const evCtx = document.getElementById('chart-eval-result');
  if (evCtx) {
    chartEval = new Chart(evCtx, {
      type: 'bar',
      data: {
        labels: ['Recomendado', 'Requer Dev.', 'Não Recomendado'],
        datasets: [{
          data: [rec, dev, nr],
          backgroundColor: ['#DCFCE7', '#FEF3C7', '#FEE2E2'],
          borderColor: ['#16A34A', '#D97706', '#DC2626'],
          borderWidth: 2,
          borderRadius: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#F3F4F6' } }, x: { grid: { display: false } } }
      }
    });
  }

  // Report table
  const tbody = document.getElementById('report-tbody');
  if (!tbody) return;

  tbody.innerHTML = employees.map(e => {
    const months = calcTenure(e.admission);
    const si = getStatusInfo(e);
    const evals = evaluations.filter(ev => ev.employeeId === e.id);
    const last  = evals[evals.length - 1];
    const resultMap = { recommended: '✅ Recomendado', developing: '⚠️ Em Desenvolvimento', not_recommended: '❌ Não Recomendado' };

    return `<tr>
      <td><div class="emp-name-cell"><div class="emp-table-avatar">${getInitials(e.name)}</div><div><div class="emp-table-name">${e.name}</div><div class="emp-table-sector">${e.sector}</div></div></div></td>
      <td>${e.currentRole}</td>
      <td>${e.desiredRole}</td>
      <td>${tenureText(months)}</td>
      <td>${last ? formatDate(last.date) : '—'}</td>
      <td>${last ? `${last.percent}% (${last.stars}★)` : '—'}</td>
      <td><span class="status-badge ${si.cls}">${si.label}</span></td>
    </tr>`;
  }).join('');
}

// ─── SUPERVISOR HOME ─────────────────────────
function renderSupervisorHome() {
  const employees = getEmployees().filter(e => e.supervisor === currentUser.email);
  const eligible  = employees.filter(e => calcTenure(e.admission) >= e.minMonths && e.status === 'ready');

  document.getElementById('supervisor-greeting').textContent = `Olá, ${currentUser.name}!`;
  document.getElementById('sup-stat-total').textContent = employees.length;
  document.getElementById('sup-stat-pending').textContent = eligible.length;

  const alertEl = document.getElementById('supervisor-alert');
  const alertTxt = document.getElementById('supervisor-alert-text');
  if (eligible.length > 0) {
    alertEl.classList.remove('hidden');
    alertTxt.textContent = `${eligible.length} funcionário${eligible.length > 1 ? 's' : ''} aguardam sua avaliação!`;
  } else {
    alertEl.classList.add('hidden');
  }

  // Eligible list
  const elList = document.getElementById('sup-eligible-list');
  if (eligible.length) {
    elList.innerHTML = eligible.map(e => buildEmployeeCard(e, true)).join('');
  } else {
    elList.innerHTML = `<div class="empty-state"><i class="fas fa-check-circle"></i><p>Nenhum funcionário aguardando avaliação no momento.</p></div>`;
  }

  // All employees
  const allList = document.getElementById('sup-all-list');
  const others = employees.filter(e => !eligible.includes(e));
  allList.innerHTML = others.length ? others.map(e => buildEmployeeCard(e, false)).join('') : `<div class="empty-state"><i class="fas fa-users"></i><p>Nenhum outro funcionário cadastrado.</p></div>`;

  // Banner de exceções (supervisor: suas próprias | gerente: todas pendentes)
  const bannerEl = document.getElementById('sup-excecao-banner');
  if (bannerEl) {
    if (currentUser.role === 'manager') {
      // Gerente vê quantas promoções pendentes de SAMUEL primeiro
      const promosPendentes = getEmployees().filter(e => e.status === 'pending_samuel');
      const excPendentes    = getExcecoes().filter(ex => ex.status === 'pending');
      if (promosPendentes.length > 0) {
        bannerEl.className = 'promo-shortcut-banner';
        bannerEl.style.background = 'linear-gradient(135deg, #5D36C5, #7C3AED)';
        bannerEl.onclick = () => navigateTo('manager-promo-approvals');
        bannerEl.innerHTML = `
          <i class="fas fa-user-check"></i>
          <div>
            <strong>🎯 ${promosPendentes.length} Promoç${promosPendentes.length > 1 ? 'ões aguardam' : 'ão aguarda'} sua revisão</strong>
            <span>Avaliações concluídas pelos supervisores — clique para analisar</span>
          </div>
          <i class="fas fa-chevron-right"></i>`;
      } else if (excPendentes.length > 0) {
        bannerEl.className = 'promo-shortcut-banner';
        bannerEl.style.background = 'linear-gradient(135deg, #92400E, #D97706)';
        bannerEl.onclick = () => navigateTo('manager-excecoes');
        bannerEl.innerHTML = `
          <i class="fas fa-shield-alt"></i>
          <div>
            <strong>⚠️ ${excPendentes.length} Solicitação${excPendentes.length > 1 ? 'ões' : ''} aguardam sua resposta</strong>
            <span>Supervisores solicitaram avaliação antecipada — clique para analisar</span>
          </div>
          <i class="fas fa-chevron-right"></i>`;
      } else {
        bannerEl.className = 'promo-shortcut-banner hidden';
        bannerEl.innerHTML = '';
      }
    } else {
      // Supervisor vê status das próprias solicitações
      const minhasExcecoes = getExcecoes().filter(ex => ex.supervisorEmail === currentUser.email);
      const excAprovadas   = minhasExcecoes.filter(ex => ex.status === 'approved');
      const excPendentes   = minhasExcecoes.filter(ex => ex.status === 'pending');
      if (excAprovadas.length > 0) {
        bannerEl.className = 'promo-shortcut-banner';
        bannerEl.style.background = 'linear-gradient(135deg, #15803D, #16A34A)';
        bannerEl.onclick = () => navigateTo('supervisor-excecoes');
        bannerEl.innerHTML = `
          <i class="fas fa-unlock"></i>
          <div>
            <strong>✅ ${excAprovadas.length} Exceção${excAprovadas.length > 1 ? 'ões' : ''} Aprovada${excAprovadas.length > 1 ? 's' : ''}!</strong>
            <span>O gerente autorizou avaliação antecipada — clique para ver</span>
          </div>
          <i class="fas fa-chevron-right"></i>`;
      } else if (excPendentes.length > 0) {
        bannerEl.className = 'promo-shortcut-banner';
        bannerEl.style.background = 'linear-gradient(135deg, #92400E, #D97706)';
        bannerEl.onclick = () => navigateTo('supervisor-excecoes');
        bannerEl.innerHTML = `
          <i class="fas fa-hourglass-half"></i>
          <div>
            <strong>⏳ ${excPendentes.length} Solicitação${excPendentes.length > 1 ? 'ões' : ''} Aguardando</strong>
            <span>Aguardando resposta do gerente Samuel</span>
          </div>
          <i class="fas fa-chevron-right"></i>`;
      } else {
        bannerEl.className = 'promo-shortcut-banner hidden';
        bannerEl.innerHTML = '';
      }
    }
  }
}

function renderSupervisorTeam() {
  const employees = getEmployees().filter(e => e.supervisor === currentUser.email);
  const list = document.getElementById('sup-team-list');
  if (!list) return;
  if (!employees.length) {
    list.innerHTML = `<div class="empty-state"><i class="fas fa-users"></i><p>Nenhum funcionário na sua equipe.</p></div>`;
    return;
  }
  list.innerHTML = employees.map(e => buildEmployeeCard(e, calcTenure(e.admission) >= e.minMonths && e.status === 'ready')).join('');
}

function renderSupervisorPromoPage() {
  // Filtra apenas a equipe do supervisor logado
  const myTeam = getEmployees().filter(e => e.supervisor === currentUser.email);
  renderPromoHistory('page-', myTeam);
}

function buildEmployeeCard(e, canEvaluate) {
  const months = calcTenure(e.admission);
  const si = getStatusInfo(e);
  const pct = si.pct;
  const color = getProgressColor(pct);
  const cardCls = e.status === 'promoted' ? 'promoted' : (e.status === 'approved' || e.status === 'pending_carlos' || e.status === 'pending_samuel' ? 'approved' : (canEvaluate ? 'ready' : 'period'));

  // Banners de retorno — mostra AMBOS quando Carlos reprovou e Samuel comunicou
  const rejectionBanner = (() => {
    let banners = '';

    // Mensagem do Samuel ao supervisor (sempre a primeira — é quem fala diretamente)
    if (e.promoSamuelRejected && e.promoSamuelMotivoRecusa) {
      banners += `<div class="emp-rejection-banner samuel">
        <div class="emp-rejection-icon">⏳</div>
        <div class="emp-rejection-body">
          <div class="emp-rejection-title">Mensagem do Gerente Samuel</div>
          <div class="emp-rejection-motivo">"${e.promoSamuelMotivoRecusa}"</div>
          ${e.promoSamuelRespondedAt ? `<div class="emp-rejection-date"><i class="fas fa-calendar-alt"></i> ${formatDate(e.promoSamuelRespondedAt.split('T')[0])}</div>` : ''}
        </div>
      </div>`;
    }

    // Se o motivo veio do Carlos (reprovação em cadeia: Carlos → Samuel → Supervisor)
    if (e.promoCarlosRejected && e.promoCarlosMotivoRecusa) {
      banners += `<div class="emp-rejection-banner carlos">
        <div class="emp-rejection-icon">👑</div>
        <div class="emp-rejection-body">
          <div class="emp-rejection-title">Motivo original do Diretor Carlos</div>
          <div class="emp-rejection-motivo">"${e.promoCarlosMotivoRecusa}"</div>
          ${e.promoCarlosAt ? `<div class="emp-rejection-date"><i class="fas fa-calendar-alt"></i> ${formatDate(e.promoCarlosAt.split('T')[0])}</div>` : ''}
        </div>
      </div>`;
    }

    return banners;
  })();

  return `<div class="emp-card ${cardCls}">
    <div class="emp-card-header">
      <div class="emp-avatar">${getInitials(e.name)}</div>
      <div class="emp-meta">
        <div class="emp-name">${e.name}</div>
        <div class="emp-role">${e.currentRole} <span style="color:#F97316">→</span> ${e.desiredRole}</div>
        <div class="emp-tenure"><i class="fas fa-calendar-alt"></i> ${tenureText(months)} de casa</div>
      </div>
      <span class="status-badge ${si.cls}">${si.label}</span>
    </div>
    ${rejectionBanner}
    <div class="emp-card-body">
      <div class="emp-card-info">
        <div class="emp-info-item">
          <div class="emp-info-label">Setor</div>
          <div class="emp-info-value">${e.sector}</div>
        </div>
        <div class="emp-info-item">
          <div class="emp-info-label">Admissão</div>
          <div class="emp-info-value">${formatDate(e.admission)}</div>
        </div>
        <div class="emp-info-item">
          <div class="emp-info-label">Mínimo Exigido</div>
          <div class="emp-info-value">${e.minMonths ? e.minMonths + ' meses' : '—'}</div>
        </div>
        <div class="emp-info-item">
          <div class="emp-info-label">Progresso</div>
          <div class="emp-info-value">${pct}%</div>
        </div>
      </div>
      <div class="progress-container">
        <div class="progress-bar">
          <div class="progress-fill ${color}" style="width:${pct}%"></div>
        </div>
        <span class="progress-pct">${pct}%</span>
      </div>
      <div class="emp-card-actions">
        ${!e.desiredRole
          ? `<button class="btn-primary" style="background:linear-gradient(135deg,#16A34A,#15803d)" onclick="openPromoRequest('${e.id}')"><i class="fas fa-arrow-circle-up"></i> Solicitar Promoção</button>`
          : (() => {
              const notReady = e.minMonths && months < e.minMonths;
              const remaining = e.minMonths ? e.minMonths - months : 0;
              if (notReady) {
                // Verifica se já tem exceção aprovada ou pendente
                const excecoes     = getExcecoes();
                const aprovada     = excecoes.find(ex => ex.empId === e.id && ex.status === 'approved');
                const pendente     = excecoes.find(ex => ex.empId === e.id && ex.status === 'pending');
                // Bloqueado em pipeline de aprovação
                if (e.status === 'pending_samuel') {
                  return `<button class="btn-blocked" disabled style="border-color:#D97706;color:#92400E;background:#FEF3C7">
                    <i class="fas fa-hourglass-half"></i> Aguardando Gerente Samuel...
                  </button>`;
                }
                if (e.status === 'pending_samuel_return') {
                  return `<button class="btn-blocked" disabled style="border-color:#DC2626;color:#7F1D1D;background:#FFF1F2">
                    <i class="fas fa-undo-alt"></i> Aguardando Samuel comunicar retorno...
                  </button>`;
                }
                if (e.status === 'pending_carlos') {
                  return `<button class="btn-blocked" disabled style="border-color:#7C3AED;color:#5B21B6;background:#F5F3FF">
                    <i class="fas fa-crown"></i> Aguardando Diretor Carlos...
                  </button>`;
                }
                if (aprovada) {
                  return `<button class="btn-primary" style="background:linear-gradient(135deg,#16A34A,#15803d)" onclick="openEvaluation('${e.id}')">
                    <i class="fas fa-unlock"></i> Avaliar (Exceção Aprovada)
                  </button>`;
                } else if (pendente) {
                  return `<button class="btn-blocked" disabled>
                    <i class="fas fa-hourglass-half"></i> Aguardando Gerente...
                  </button>`;
                } else {
                  return `
                  <button class="btn-blocked" disabled style="margin-bottom:6px">
                    <i class="fas fa-lock"></i> Bloqueado · faltam ${remaining} mês${remaining > 1 ? 'es' : ''}
                  </button>
                  <button class="btn-excecao-inline" onclick="abrirModalExcecao('${e.id}')">
                    <i class="fas fa-paper-plane"></i> Solicitar Exceção ao Gerente
                  </button>`;
                }
              } else if (e.status === 'pending_samuel') {
                return `<button class="btn-blocked" disabled style="border-color:#D97706;color:#92400E;background:#FEF3C7">
                  <i class="fas fa-hourglass-half"></i> Aguardando Gerente Samuel...
                </button>`;
              } else if (e.status === 'pending_samuel_return') {
                return `<button class="btn-blocked" disabled style="border-color:#DC2626;color:#7F1D1D;background:#FFF1F2">
                  <i class="fas fa-undo-alt"></i> Aguardando Samuel comunicar retorno...
                </button>`;
              } else if (e.status === 'pending_carlos') {
                return `<button class="btn-blocked" disabled style="border-color:#7C3AED;color:#5B21B6;background:#F5F3FF">
                  <i class="fas fa-crown"></i> Aguardando Diretor Carlos...
                </button>`;
              } else if (canEvaluate) {
                return `<button class="btn-primary" onclick="openEvaluation('${e.id}')"><i class="fas fa-clipboard-check"></i> Avaliar Agora</button>`;
              } else {
                return `<button class="btn-outline" onclick="openEvaluation('${e.id}')"><i class="fas fa-eye"></i> Ver / Reavaliar</button>`;
              }
            })()
        }
        ${currentUser.role === 'admin' ? `<button class="btn-outline btn-sm" onclick="openEditEmployee('${e.id}')"><i class="fas fa-edit"></i></button>` : ''}
        ${e.desiredRole && (currentUser.role === 'supervisor' || currentUser.role === 'manager' || currentUser.role === 'admin')
          ? `<button class="btn-outline btn-sm btn-del-promo" title="Excluir solicitação de promoção" onclick="confirmarExcluirPromo('${e.id}', '${e.name.replace(/'/g,"\\'")}')"><i class="fas fa-trash-alt"></i></button>`
          : ''}
      </div>
    </div>
  </div>`;
}

// ─── EVALUATION FORM ─────────────────────────
function openEvaluation(empId) {
  const employees = getEmployees();
  const e = employees.find(x => x.id === empId);
  if (!e) return;

  // ── Barreira: tempo mínimo não atingido ──
  if (e.minMonths) {
    const months = calcTenure(e.admission);
    if (months < e.minMonths) {
      // Libera se tiver exceção aprovada pelo gerente
      const excecaoAprovada = getExcecoes().find(
        ex => ex.empId === empId && ex.status === 'approved'
      );
      if (!excecaoAprovada) {
        const remaining = e.minMonths - months;
        showToast('🔒', 'Avaliação bloqueada',
          `${e.name} ainda precisa de ${remaining} mês${remaining > 1 ? 'es' : ''} para atingir o tempo mínimo (${e.minMonths} meses).`,
          'error'
        );
        return;
      }
      // Se tem exceção aprovada, mostra aviso e continua
      showToast('✅', 'Exceção aprovada pelo Gerente', `Avaliação de ${e.name} liberada por exceção.`, 'success');
    }
  }

  currentEvalEmployeeId = empId;
  starRating = 0;

  // Header
  const months = calcTenure(e.admission);
  document.getElementById('eval-employee-header').innerHTML = `
    <div class="eval-emp-avatar">${getInitials(e.name)}</div>
    <div class="eval-emp-info">
      <div class="eval-emp-name">${e.name}</div>
      <div class="eval-emp-career">${e.currentRole} → ${e.desiredRole}</div>
      <span class="eval-emp-tenure"><i class="fas fa-calendar-alt"></i> ${tenureText(months)} de casa</span>
      <div class="eval-emp-date">Data da Avaliação: ${new Date().toLocaleDateString('pt-BR')}</div>
    </div>
  `;

  // Render question sections
  renderEvalSection('section-tecnica',       EVAL_QUESTIONS.tecnica,       'tecnica');
  renderEvalSection('section-comportamento', EVAL_QUESTIONS.comportamento, 'comportamento');
  renderEvalSection('section-seguranca',     EVAL_QUESTIONS.seguranca,     'seguranca');
  renderEvalSection('section-potencial',     EVAL_QUESTIONS.potencial,     'potencial');

  // Reset stars & fields
  setStars(0);
  document.getElementById('eval-strengths').value = '';
  document.getElementById('eval-improvements').value = '';
  document.getElementById('eval-observations').value = '';
  updateResultPreview();

  navigateTo('evaluation-form');
}

function renderEvalSection(containerId, questions, sectionKey) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = questions.map((q, i) => `
    <div class="eval-question">
      <div class="question-text">${i + 1}. ${q}</div>
      <div class="question-options">
        <label class="radio-btn yes-btn" id="q-${sectionKey}-${i}-yes" onclick="selectAnswer('${sectionKey}', ${i}, true)">
          <input type="radio" name="q-${sectionKey}-${i}" value="yes"/>
          ✅ Sim
        </label>
        <label class="radio-btn no-btn" id="q-${sectionKey}-${i}-no" onclick="selectAnswer('${sectionKey}', ${i}, false)">
          <input type="radio" name="q-${sectionKey}-${i}" value="no"/>
          ❌ Não
        </label>
      </div>
      <div class="question-obs">
        <input type="text" id="obs-${sectionKey}-${i}" placeholder="Observação (opcional)..." />
      </div>
    </div>
  `).join('');
}

function selectAnswer(section, idx, isYes) {
  const yes = document.getElementById(`q-${section}-${idx}-yes`);
  const no  = document.getElementById(`q-${section}-${idx}-no`);
  if (yes && no) {
    yes.classList.toggle('selected', isYes);
    no.classList.toggle('selected', !isYes);
  }
  updateResultPreview();
}

function updateResultPreview() {
  const sections = ['tecnica', 'comportamento', 'seguranca', 'potencial'];
  let total = 0, yes = 0;

  sections.forEach(sec => {
    const questions = EVAL_QUESTIONS[sec];
    questions.forEach((_, i) => {
      total++;
      const yesBtn = document.getElementById(`q-${sec}-${i}-yes`);
      if (yesBtn && yesBtn.classList.contains('selected')) yes++;
    });
  });

  const pct = total > 0 ? Math.round((yes / total) * 100) : 0;

  const bar = document.getElementById('result-bar-fill');
  if (bar) bar.style.width = pct + '%';

  let resultHtml = '';
  if (pct >= 75) {
    if (bar) bar.style.background = '#16A34A';
    resultHtml = `<span class="result-badge recommended">✅ Recomendado para Promoção</span>`;
  } else if (pct >= 50) {
    if (bar) bar.style.background = '#D97706';
    resultHtml = `<span class="result-badge developing">⚠️ Requer Desenvolvimento</span>`;
  } else {
    if (bar) bar.style.background = '#DC2626';
    resultHtml = `<span class="result-badge not-recommended">❌ Não Recomendado no Momento</span>`;
  }

  const previewEl = document.getElementById('eval-result-preview');
  if (previewEl) {
    previewEl.querySelector('.result-info').innerHTML = `
      <span>${pct}% de critérios atendidos (${yes}/${total})</span>
      ${resultHtml}
    `;
  }
}

function setStars(val) {
  starRating = val;
  document.querySelectorAll('.star').forEach((s, i) => {
    s.classList.toggle('active', i < val);
  });
  document.getElementById('star-label').textContent = STAR_LABELS[val] || 'Selecione';
}

function submitEvaluation(e) {
  e.preventDefault();

  const sections = ['tecnica', 'comportamento', 'seguranca', 'potencial'];
  const sectionData = {};
  let total = 0, yes = 0;

  sections.forEach(sec => {
    const questions = EVAL_QUESTIONS[sec];
    const answers = questions.map((_, i) => {
      const yesBtn = document.getElementById(`q-${sec}-${i}-yes`);
      return yesBtn ? yesBtn.classList.contains('selected') : false;
    });
    sectionData[sec] = answers;
    total += answers.length;
    yes   += answers.filter(Boolean).length;
  });

  if (yes === 0) {
    alert('Por favor, responda pelo menos algumas perguntas antes de enviar.');
    return;
  }

  const pct = Math.round((yes / total) * 100);
  let result = 'not_recommended';
  if (pct >= 75) result = 'recommended';
  else if (pct >= 50) result = 'developing';

  const employees = getEmployees();
  const emp = employees.find(x => x.id === currentEvalEmployeeId);

  const evaluation = {
    id: uuid(),
    employeeId: currentEvalEmployeeId,
    employeeName: emp.name,
    currentRole: emp.currentRole,
    desiredRole: emp.desiredRole,
    supervisorEmail: currentUser.email,
    supervisorName: currentUser.name,
    date: new Date().toISOString().split('T')[0],
    sections: sectionData,
    stars: starRating,
    strengths:    document.getElementById('eval-strengths').value.trim(),
    improvements: document.getElementById('eval-improvements').value.trim(),
    observations: document.getElementById('eval-observations').value.trim(),
    percent: pct,
    result
  };

  // Salvar avaliação
  const evaluations = getEvaluations();
  evaluations.push(evaluation);
  saveEvaluations(evaluations);

  // Atualizar status do funcionário — fluxo hierárquico:
  // recommended → pending_samuel → (Samuel aprova) → pending_carlos → (Carlos aprova) → promoted
  let newStatus = emp.status;
  if (result === 'recommended')     newStatus = 'pending_samuel';
  else if (result === 'developing') newStatus = 'ready';
  else if (result === 'not_recommended') newStatus = 'ready'; // não recomendado → volta a apto

  // Monta o patch de atualização do funcionário
  const empPatch = { status: newStatus };
  // Se não foi recomendado, limpa flags de rejeição para não confundir o supervisor
  if (result !== 'recommended') {
    empPatch.promoCarlosRejected     = false;
    empPatch.promoCarlosMotivoRecusa = '';
    empPatch.promoSamuelRejected     = false;
    empPatch.promoSamuelMotivoRecusa = '';
  }

  const updatedEmployees = employees.map(x => x.id === currentEvalEmployeeId ? { ...x, ...empPatch } : x);
  saveEmployees(updatedEmployees);
  updateNotifBadge();

  // Remove do cache de notificados para renotificar se necessário no futuro
  const notified = JSON.parse(localStorage.getItem('cp_notified_ids') || '[]');
  localStorage.setItem('cp_notified_ids', JSON.stringify(notified.filter(id => id !== currentEvalEmployeeId)));

  // Mostrar modal de sucesso
  const resultMap = {
    recommended:     { title: '🎉 Recomendado para Promoção!', msg: `${emp.name} foi recomendado! Aguardando revisão do Gerente Samuel.`, badge: `<span class="status-badge status-pending-samuel" style="font-size:15px;padding:10px 20px">⏳ AGUARDANDO SAMUEL</span>` },
    developing:      { title: '📋 Avaliação Registrada', msg: `${emp.name} precisa de mais desenvolvimento.`, badge: `<span class="status-badge status-ready" style="font-size:15px;padding:10px 20px">⚠️ REQUER DESENVOLVIMENTO</span>` },
    not_recommended: { title: '📋 Avaliação Registrada', msg: `${emp.name} não está pronto no momento.`, badge: `<span class="status-badge status-period" style="font-size:15px;padding:10px 20px">❌ NÃO RECOMENDADO NO MOMENTO</span>` }
  };

  const r = resultMap[result];
  document.getElementById('success-title').textContent = r.title;
  document.getElementById('success-message').textContent = `${r.msg} (${pct}% critérios atendidos)`;
  document.getElementById('success-badge-container').innerHTML = r.badge;
  document.getElementById('modal-eval-success').classList.remove('hidden');
}

function closeEvalSuccess() {
  document.getElementById('modal-eval-success').classList.add('hidden');
  if (currentUser.role === 'boss') navigateTo('boss-dashboard');
  else if (currentUser.role === 'supervisor') navigateTo('supervisor-home');
  else navigateTo('admin-evaluations');
}

// ─── MODALS ───────────────────────────────────
function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }
function closeModalOverlay(e, id) {
  if (e.target === document.getElementById(id)) closeModal(id);
}

// ─── KEYBOARD ────────────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    ['modal-employee', 'modal-career', 'modal-employee-view', 'modal-notif-permission'].forEach(m => {
      const el = document.getElementById(m);
      if (el && !el.classList.contains('hidden')) closeModal(m);
    });
  }
  if (e.key === 'Enter' && currentPage === 'login') doLogin();
});

// ═══════════════════════════════════════════════════════
//  SISTEMA DE EXCEÇÕES — Supervisor → Gerente
// ═══════════════════════════════════════════════════════

/* ─── Abre modal de solicitar exceção ─── */
function abrirModalExcecao(empId) {
  const emp = getEmployees().find(e => e.id === empId);
  if (!emp) return;

  const months    = calcTenure(emp.admission);
  const remaining = emp.minMonths - months;

  document.getElementById('excecao-emp-id').value = empId;
  document.getElementById('excecao-justificativa').value = '';
  document.getElementById('excecao-emp-info').innerHTML = `
    <div class="excecao-emp-card">
      <div class="excecao-emp-avatar">${getInitials(emp.name)}</div>
      <div class="excecao-emp-data">
        <div class="excecao-emp-name">${emp.name}</div>
        <div class="excecao-emp-role">${emp.currentRole} → ${emp.desiredRole || '—'}</div>
        <div class="excecao-emp-meta">
          <span class="excecao-tag red"><i class="fas fa-clock"></i> ${tenureText(months)} de casa</span>
          <span class="excecao-tag orange"><i class="fas fa-lock"></i> Faltam ${remaining} mês${remaining > 1 ? 'es' : ''}</span>
        </div>
      </div>
    </div>`;
  openModal('modal-excecao');
}

/* ─── Envia solicitação ─── */
function enviarSolicitacaoExcecao() {
  const empId  = document.getElementById('excecao-emp-id').value;
  const just   = document.getElementById('excecao-justificativa').value.trim();

  if (!just) {
    showToast('⚠️', 'Justificativa obrigatória', 'Explique o motivo da solicitação.', 'warn');
    return;
  }

  const emp       = getEmployees().find(e => e.id === empId);
  const excecoes  = getExcecoes();
  const months    = calcTenure(emp.admission);

  // Verifica se já existe solicitação pendente para esse funcionário
  const jaExiste = excecoes.find(ex => ex.empId === empId && ex.status === 'pending');
  if (jaExiste) {
    showToast('⚠️', 'Solicitação já enviada', 'Aguarde a resposta do gerente.', 'warn');
    closeModal('modal-excecao');
    return;
  }

  const nova = {
    id:             uuid(),
    empId,
    empName:        emp.name,
    empRole:        emp.currentRole,
    empDesired:     emp.desiredRole || '—',
    empMonths:      months,
    empMinMonths:   emp.minMonths,
    supervisorEmail: currentUser.email,
    supervisorName:  currentUser.name,
    justificativa:  just,
    status:         'pending',   // pending | approved | rejected
    createdAt:      new Date().toISOString(),
    respondedAt:    null,
    resposta:       ''
  };

  excecoes.push(nova);
  saveExcecoes(excecoes);
  closeModal('modal-excecao');
  updateExcecoesBadges();

  showToast('✅', 'Solicitação enviada!', `O gerente Samuel foi notificado sobre ${emp.name}.`, 'success');
  if (currentPage === 'supervisor-excecoes') renderSupExcecoes();
}

/* ─── Página do Supervisor: minhas solicitações ─── */
function renderSupExcecoes() {
  const excecoes = getExcecoes().filter(ex => ex.supervisorEmail === currentUser.email);
  const el = document.getElementById('sup-excecoes-list');
  if (!el) return;

  if (!excecoes.length) {
    el.innerHTML = `
      <div class="excecao-info-box" style="margin-bottom:20px">
        <i class="fas fa-info-circle"></i>
        <span>Quando um funcionário não tiver o tempo mínimo de casa, aparecerá o botão <strong>"Solicitar Exceção ao Gerente"</strong> no card dele. Após aprovação, você poderá avaliá-lo normalmente.</span>
      </div>
      <div class="empty-state" style="padding:40px"><i class="fas fa-paper-plane"></i><p>Nenhuma solicitação enviada ainda.</p></div>`;
    return;
  }

  // Pílulas de resumo
  const pendentes  = excecoes.filter(ex => ex.status === 'pending').length;
  const aprovadas  = excecoes.filter(ex => ex.status === 'approved').length;
  const recusadas  = excecoes.filter(ex => ex.status === 'rejected').length;
  const pillsHtml = `
    <div class="excecoes-summary-pills">
      <div class="exc-pill pending"><span class="exc-pill-count">${pendentes}</span> Aguardando</div>
      <div class="exc-pill approved"><span class="exc-pill-count">${aprovadas}</span> Aprovadas</div>
      <div class="exc-pill rejected"><span class="exc-pill-count">${recusadas}</span> Recusadas</div>
    </div>`;

  // Mais recentes primeiro
  const sorted = [...excecoes].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  el.innerHTML = pillsHtml + sorted.map(ex => {
    const statusMap = {
      pending:  { cls: 'excecao-pending',  icon: '⏳', label: 'Aguardando Gerente' },
      approved: { cls: 'excecao-approved', icon: '✅', label: 'Aprovado' },
      rejected: { cls: 'excecao-rejected', icon: '❌', label: 'Recusado' }
    };
    const s = statusMap[ex.status];
    const date = new Date(ex.createdAt).toLocaleDateString('pt-BR');

    return `
    <div class="excecao-card ${s.cls}">
      <div class="excecao-card-header">
        <div class="excecao-card-avatar">${getInitials(ex.empName)}</div>
        <div class="excecao-card-info">
          <div class="excecao-card-name">${ex.empName}</div>
          <div class="excecao-card-role">${ex.empRole} → ${ex.empDesired}</div>
          <div class="excecao-card-meta">${ex.empMonths} meses de casa · mín. ${ex.empMinMonths} meses · enviado em ${date}</div>
        </div>
        <span class="excecao-status-badge ${s.cls}">${s.icon} ${s.label}</span>
      </div>
      <div class="excecao-card-body">
        <div class="excecao-section-label"><i class="fas fa-comment-alt"></i> Sua justificativa</div>
        <div class="excecao-text">${ex.justificativa}</div>
        ${ex.resposta ? `
          <div class="excecao-section-label" style="margin-top:12px"><i class="fas fa-reply"></i> Resposta do Gerente</div>
          <div class="excecao-text ${ex.status === 'approved' ? 'resposta-ok' : 'resposta-no'}">${ex.resposta}</div>
        ` : ''}
        ${(() => {
          if (ex.status !== 'approved') return '';
          // Busca o funcionário para verificar o status atual
          const excEmp = getEmployees().find(e => e.id === ex.empId);
          if (!excEmp) return '';
          // Se já está no pipeline (aguardando Samuel ou Carlos), não mostrar botão de avaliar
          if (excEmp.status === 'pending_samuel') {
            return `<button class="btn-blocked" disabled style="margin-top:12px;width:100%;border-color:#D97706;color:#92400E;background:#FEF3C7">
              <i class="fas fa-hourglass-half"></i> Avaliação enviada — Aguardando Gerente Samuel
            </button>`;
          }
          if (excEmp.status === 'pending_carlos') {
            return `<button class="btn-blocked" disabled style="margin-top:12px;width:100%;border-color:#7C3AED;color:#5B21B6;background:#F5F3FF">
              <i class="fas fa-crown"></i> Aguardando aprovação do Diretor Carlos
            </button>`;
          }
          if (excEmp.status === 'promoted') {
            return `<div style="margin-top:12px;padding:10px 14px;background:#DCFCE7;color:#166534;border-radius:8px;font-size:13px;font-weight:600">
              <i class="fas fa-trophy"></i> Funcionário promovido!
            </div>`;
          }
          // Disponível para avaliar
          return `<button class="btn-primary" style="margin-top:12px;width:100%" onclick="openEvaluationFromExcecao('${ex.empId}')">
            <i class="fas fa-clipboard-check"></i> Avaliar Agora (Exceção Aprovada)
          </button>`;
        })()}
      </div>
    </div>`;
  }).join('');
}

/* ─── Página do Gerente: aprovar/recusar ─── */
function renderMgrExcecoes() {
  const todas    = getExcecoes();
  const el       = document.getElementById('mgr-excecoes-list');
  if (!el) return;

  if (!todas.length) {
    el.innerHTML = `<div class="empty-state" style="padding:40px"><i class="fas fa-shield-alt"></i><p>Nenhuma solicitação recebida ainda.</p></div>`;
    return;
  }

  const pendentes  = todas.filter(ex => ex.status === 'pending');
  const aprovadas  = todas.filter(ex => ex.status === 'approved');
  const recusadas  = todas.filter(ex => ex.status === 'rejected');
  const respondidas = todas.filter(ex => ex.status !== 'pending');
  const sorted     = [...respondidas].sort((a, b) => new Date(b.respondedAt) - new Date(a.respondedAt));

  let html = `
    <div class="excecoes-summary-pills">
      <div class="exc-pill pending"><span class="exc-pill-count">${pendentes.length}</span> Pendentes</div>
      <div class="exc-pill approved"><span class="exc-pill-count">${aprovadas.length}</span> Aprovadas</div>
      <div class="exc-pill rejected"><span class="exc-pill-count">${recusadas.length}</span> Recusadas</div>
    </div>`;

  // ── Pendentes ──
  if (pendentes.length) {
    html += `<h3 class="section-title" style="color:#D97706"><i class="fas fa-hourglass-half"></i> Aguardando sua resposta (${pendentes.length})</h3>`;
    html += pendentes.map(ex => {
      const date = new Date(ex.createdAt).toLocaleDateString('pt-BR');
      const remaining = ex.empMinMonths - ex.empMonths;
      return `
      <div class="excecao-card excecao-pending">
        <div class="excecao-card-header">
          <div class="excecao-card-avatar">${getInitials(ex.empName)}</div>
          <div class="excecao-card-info">
            <div class="excecao-card-name">${ex.empName}</div>
            <div class="excecao-card-role">${ex.empRole} → ${ex.empDesired}</div>
            <div class="excecao-card-meta">
              ${ex.empMonths} meses de casa · mín. ${ex.empMinMonths} meses
              · <strong style="color:#DC2626">faltam ${remaining} mês${remaining > 1 ? 'es' : ''}</strong>
              · Supervisor: <strong>${ex.supervisorName}</strong> · ${date}
            </div>
          </div>
          <span class="excecao-status-badge excecao-pending">⏳ Pendente</span>
        </div>
        <div class="excecao-card-body">
          <div class="excecao-section-label"><i class="fas fa-comment-alt"></i> Justificativa do Supervisor</div>
          <div class="excecao-text">${ex.justificativa}</div>
          <div class="excecao-section-label" style="margin-top:14px"><i class="fas fa-reply"></i> Sua resposta (opcional)</div>
          <textarea id="resp-${ex.id}" class="excecao-textarea" placeholder="Ex: Aprovado, o funcionário demonstrou excelente desempenho..."></textarea>
          <div class="excecao-actions">
            <button class="btn-excecao-reject" onclick="responderExcecao('${ex.id}', 'rejected')">
              <i class="fas fa-times"></i> Recusar
            </button>
            <button class="btn-excecao-approve" onclick="responderExcecao('${ex.id}', 'approved')">
              <i class="fas fa-check"></i> Aprovar Exceção
            </button>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  // ── Respondidas ──
  if (sorted.length) {
    html += `<h3 class="section-title" style="margin-top:24px"><i class="fas fa-history"></i> Já respondidas</h3>`;
    html += sorted.map(ex => {
      const statusMap = {
        approved: { cls: 'excecao-approved', icon: '✅', label: 'Aprovado' },
        rejected: { cls: 'excecao-rejected', icon: '❌', label: 'Recusado' }
      };
      const s    = statusMap[ex.status];
      const date = ex.respondedAt ? new Date(ex.respondedAt).toLocaleDateString('pt-BR') : '—';
      return `
      <div class="excecao-card ${s.cls}" style="opacity:0.8">
        <div class="excecao-card-header">
          <div class="excecao-card-avatar">${getInitials(ex.empName)}</div>
          <div class="excecao-card-info">
            <div class="excecao-card-name">${ex.empName}</div>
            <div class="excecao-card-role">${ex.empRole} → ${ex.empDesired}</div>
            <div class="excecao-card-meta">Supervisor: ${ex.supervisorName} · Respondido em ${date}</div>
          </div>
          <span class="excecao-status-badge ${s.cls}">${s.icon} ${s.label}</span>
        </div>
        ${ex.resposta ? `<div class="excecao-card-body"><div class="excecao-text ${ex.status === 'approved' ? 'resposta-ok' : 'resposta-no'}">${ex.resposta}</div></div>` : ''}
      </div>`;
    }).join('');
  }

  el.innerHTML = html;
}

/* ─── Gerente aprova ou recusa ─── */
function responderExcecao(excecaoId, decisao) {
  const excecoes = getExcecoes();
  const idx      = excecoes.findIndex(ex => ex.id === excecaoId);
  if (idx === -1) return;

  // Recusa requer motivo obrigatório
  const resposta = document.getElementById('resp-' + excecaoId)?.value.trim() || '';
  if (decisao === 'rejected' && !resposta) {
    showToast('⚠️', 'Motivo obrigatório', 'Escreva o motivo da recusa antes de confirmar.', 'warn');
    document.getElementById('resp-' + excecaoId)?.focus();
    return;
  }

  excecoes[idx].status      = decisao;
  excecoes[idx].resposta    = resposta;
  excecoes[idx].respondedAt = new Date().toISOString();
  saveExcecoes(excecoes);
  updateExcecoesBadges();

  const label = decisao === 'approved' ? '✅ Exceção aprovada!' : '❌ Exceção recusada';
  const type  = decisao === 'approved' ? 'success' : 'error';
  showToast(decisao === 'approved' ? '✅' : '❌', label,
    `${excecoes[idx].empName} — decisão registrada com sucesso.`, type);

  renderMgrExcecoes();
}

/* ─── Abre avaliação via exceção aprovada ─── */
function openEvaluationFromExcecao(empId) {
  // Marca temporariamente que tem exceção aprovada para pular a barreira
  sessionStorage.setItem('cp_excecao_emp', empId);
  openEvaluation(empId);
}

/* ─── Atualiza badges de promoção (Samuel e Carlos) ─── */
function updatePromoApprovalBadges() {
  const employees = getEmployees();
  const forSamuel = employees.filter(e => e.status === 'pending_samuel').length;
  const forCarlos = employees.filter(e => e.status === 'pending_carlos').length;

  const samuelBadge = document.getElementById('badge-promo-samuel');
  if (samuelBadge) {
    samuelBadge.textContent = forSamuel || '';
    samuelBadge.style.display = forSamuel ? 'inline-flex' : 'none';
  }

  const carlosBadge = document.getElementById('badge-promo-carlos');
  if (carlosBadge) {
    carlosBadge.textContent = forCarlos || '';
    carlosBadge.style.display = forCarlos ? 'inline-flex' : 'none';
  }
}

/* ─── Atualiza badges de contagem no menu ─── */
function updateExcecoesBadges() {
  // Expõe para o listener do Firebase
  window.updateNotifBadge     = updateNotifBadge;
  window.updateExcecoesBadges = updateExcecoesBadges;

  const excecoes  = getExcecoes();
  const pending   = excecoes.filter(ex => ex.status === 'pending');

  // Badge do gerente: quantas pendentes
  const mgrBadge = document.getElementById('badge-excecoes-mgr');
  if (mgrBadge) {
    mgrBadge.textContent = pending.length || '';
    mgrBadge.style.display = pending.length ? 'inline-flex' : 'none';
  }

  // Badge do supervisor: quantas respondidas (novas) ainda não vistas
  if (currentUser && (currentUser.role === 'supervisor' || currentUser.role === 'manager')) {
    const minhasRespondidas = excecoes.filter(
      ex => ex.supervisorEmail === currentUser.email && ex.status !== 'pending'
    );
    const supBadge = document.getElementById('badge-excecoes-sup');
    if (supBadge) {
      supBadge.textContent = minhasRespondidas.length || '';
      supBadge.style.display = minhasRespondidas.length ? 'inline-flex' : 'none';
    }
  }

  // Atualiza badges de promoção hierárquica
  updatePromoApprovalBadges();
}

// ═══════════════════════════════════════════════════════
//  FLUXO HIERÁRQUICO DE PROMOÇÕES
//  Supervisor → avaliação → pending_samuel
//  Samuel revisa → encaminha → pending_carlos
//  Carlos aprova → promoted | recusa → ready
// ═══════════════════════════════════════════════════════

/* ─── Helper: monta relatório completo de um funcionário ─── */
function buildPromoReport(emp) {
  const employees   = getEmployees();
  const evaluations = getEvaluations();
  const months      = calcTenure(emp.admission);
  const supUser     = DEMO_USERS.find(u => u.email === emp.supervisor);
  const evals       = evaluations.filter(ev => ev.employeeId === emp.id);
  const lastEval    = evals.length ? evals[evals.length - 1] : null;

  // Calcular faltas (dado não existe no sistema — usamos N/D)
  const admDate     = formatDate(emp.admission);
  const pctBar      = lastEval ? lastEval.percent : 0;
  const pctColor    = pctBar >= 75 ? '#16A34A' : pctBar >= 50 ? '#D97706' : '#DC2626';
  const starIcons   = lastEval ? '⭐'.repeat(lastEval.stars || 0) + '☆'.repeat(5 - (lastEval.stars || 0)) : 'Não informado';

  const secLabels   = { tecnica: '📋 Técnica', comportamento: '🤝 Comportamento', seguranca: '🔒 Segurança', potencial: '📈 Potencial' };
  let secHtml = '';
  if (lastEval && lastEval.sections) {
    Object.entries(lastEval.sections).forEach(([sec, answers]) => {
      const yes = answers.filter(Boolean).length;
      const tot = answers.length;
      const pct = Math.round((yes / tot) * 100);
      secHtml += `<div class="promo-report-sec">
        <span class="promo-report-sec-label">${secLabels[sec] || sec}</span>
        <div class="promo-report-sec-bar">
          <div class="promo-report-sec-fill" style="width:${pct}%;background:${pct>=75?'#16A34A':pct>=50?'#D97706':'#DC2626'}"></div>
        </div>
        <span class="promo-report-sec-pct">${yes}/${tot} (${pct}%)</span>
      </div>`;
    });
  }

  return `
  <div class="promo-report">
    <div class="promo-report-header">
      <div class="promo-report-avatar">${getInitials(emp.name)}</div>
      <div class="promo-report-info">
        <div class="promo-report-name">${emp.name}</div>
        <div class="promo-report-role">${emp.currentRole} <i class="fas fa-arrow-right" style="color:#6366F1;font-size:11px"></i> <strong>${emp.desiredRole || '—'}</strong></div>
        <div class="promo-report-meta">
          <span class="promo-report-tag blue"><i class="fas fa-users"></i> ${supUser ? supUser.name : emp.supervisor}</span>
          <span class="promo-report-tag green"><i class="fas fa-calendar"></i> Admitido: ${admDate}</span>
          <span class="promo-report-tag purple"><i class="fas fa-clock"></i> ${tenureText(months)} de casa</span>
          <span class="promo-report-tag orange"><i class="fas fa-briefcase"></i> Mín. exigido: ${emp.minMonths} meses</span>
        </div>
      </div>
    </div>

    <div class="promo-report-body">
      <!-- Coluna 1: Avaliação -->
      <div class="promo-report-col">
        <div class="promo-report-section-title"><i class="fas fa-star"></i> Resultado da Avaliação</div>
        ${lastEval ? `
          <div class="promo-report-score" style="border-color:${pctColor}">
            <div class="promo-report-score-pct" style="color:${pctColor}">${pctBar}%</div>
            <div class="promo-report-score-label">Critérios Atendidos</div>
            <div class="promo-report-stars">${starIcons}</div>
            <div class="promo-report-date"><i class="fas fa-calendar-alt"></i> Avaliado em ${formatDate(lastEval.date)}</div>
          </div>
          <div class="promo-report-sections">${secHtml}</div>
        ` : `<div class="promo-report-noeval">Nenhuma avaliação registrada</div>`}
      </div>

      <!-- Coluna 2: Observações e histórico -->
      <div class="promo-report-col">
        <div class="promo-report-section-title"><i class="fas fa-comment-alt"></i> Justificativa da Promoção</div>
        <div class="promo-report-obs">${emp.promoObs || '<em style="color:#9CA3AF">Não informada</em>'}</div>

        ${lastEval && lastEval.strengths ? `
          <div class="promo-report-section-title" style="margin-top:12px"><i class="fas fa-plus-circle" style="color:#16A34A"></i> Pontos Fortes</div>
          <div class="promo-report-obs" style="border-left-color:#16A34A">${lastEval.strengths}</div>
        ` : ''}

        ${lastEval && lastEval.improvements ? `
          <div class="promo-report-section-title" style="margin-top:12px"><i class="fas fa-exclamation-circle" style="color:#D97706"></i> A Desenvolver</div>
          <div class="promo-report-obs" style="border-left-color:#D97706">${lastEval.improvements}</div>
        ` : ''}

        ${lastEval && lastEval.observations ? `
          <div class="promo-report-section-title" style="margin-top:12px"><i class="fas fa-clipboard"></i> Observações Gerais</div>
          <div class="promo-report-obs">${lastEval.observations}</div>
        ` : ''}

        <div class="promo-report-section-title" style="margin-top:12px"><i class="fas fa-history"></i> Histórico de Avaliações</div>
        <div class="promo-report-eval-history">
          ${evals.length ? evals.map(ev => `
            <div class="promo-report-eval-row">
              <span class="promo-report-eval-date">${formatDate(ev.date)}</span>
              <div class="promo-report-eval-bar">
                <div style="width:${ev.percent}%;background:${ev.percent>=75?'#16A34A':ev.percent>=50?'#D97706':'#DC2626'};height:8px;border-radius:4px"></div>
              </div>
              <span class="promo-report-eval-pct" style="color:${ev.percent>=75?'#16A34A':ev.percent>=50?'#D97706':'#DC2626'}">${ev.percent}%</span>
            </div>`).join('') : '<span style="color:#9CA3AF;font-size:13px">Sem histórico</span>'}
        </div>
      </div>
    </div>
  </div>`;
}

/* ─── SAMUEL: Lista pendentes para revisão ─── */
function renderMgrPromoApprovals() {
  const el = document.getElementById('mgr-promo-list');
  if (!el) return;

  const employees  = getEmployees();
  // Pendentes vindos do supervisor (avaliação recomendada)
  const pending    = employees.filter(e => e.status === 'pending_samuel');
  // Retornos do Carlos: reprovado pelo diretor, aguardando Samuel comunicar ao supervisor
  const carlosReturn = employees.filter(e => e.status === 'pending_samuel_return');
  const forwarded  = employees.filter(e => e.status === 'pending_carlos');
  const rejected   = employees.filter(e => e.promoSamuelRejected && e.status === 'ready');

  const totalUrgent = pending.length + carlosReturn.length;

  // Pílulas de resumo
  const pillsHtml = `
    <div class="promo-approval-pills">
      <div class="exc-pill pending"><span class="exc-pill-count">${pending.length}</span> Aguardando Revisão</div>
      <div class="exc-pill" style="background:#FEF2F2;color:#DC2626;border:1px solid #FECACA"><span class="exc-pill-count" style="color:#DC2626">${carlosReturn.length}</span> Retornos do Diretor</div>
      <div class="exc-pill" style="background:#F3E8FF;color:#6D28D9;border:1px solid #DDD6FE"><span class="exc-pill-count" style="color:#6D28D9">${forwarded.length}</span> Enviados ao Diretor</div>
      <div class="exc-pill rejected"><span class="exc-pill-count">${rejected.length}</span> Recusados por Samuel</div>
    </div>`;

  if (!totalUrgent && !forwarded.length && !rejected.length) {
    el.innerHTML = pillsHtml + `<div class="empty-state" style="padding:40px"><i class="fas fa-check-circle" style="color:#16A34A"></i><p>Nenhuma promoção aguardando sua revisão.</p></div>`;
    return;
  }

  let html = pillsHtml;

  // ── Retornos do Carlos (URGENTE — Samuel comunica ao supervisor) ──
  if (carlosReturn.length) {
    html += `
      <div class="samuel-return-alert">
        <i class="fas fa-exclamation-triangle"></i>
        <div>
          <strong>Retorno do Diretor Carlos</strong>
          <span>O Diretor reprovouse estas promoções. Você precisa comunicar ao supervisor com seu próprio recado explicando o motivo.</span>
        </div>
      </div>`;
    html += `<h3 class="section-title" style="color:#DC2626;margin-bottom:16px"><i class="fas fa-undo-alt"></i> Retornados pelo Diretor — comunicar ao supervisor (${carlosReturn.length})</h3>`;
    html += carlosReturn.map(emp => `
      <div class="promo-approval-card samuel-return-card" id="pac-ret-${emp.id}">
        <div class="promo-approval-card-title">
          <div class="promo-approval-avatar" style="background:#FEE2E2;color:#DC2626">${getInitials(emp.name)}</div>
          <div>
            <div class="promo-approval-name">${emp.name}</div>
            <div class="promo-approval-role">${emp.currentRole} → <strong>${emp.desiredRole}</strong></div>
          </div>
          <span class="promo-approval-stage-badge" style="background:#FEE2E2;color:#DC2626">↩️ Reprovado pelo Diretor</span>
        </div>
        <!-- Motivo do Carlos -->
        <div class="carlos-motivo-box">
          <div class="carlos-motivo-label"><i class="fas fa-crown"></i> Motivo da reprovação pelo Diretor Carlos:</div>
          <div class="carlos-motivo-text">"${emp.promoCarlosMotivoRecusa}"</div>
          ${emp.promoCarlosAt ? `<div class="carlos-motivo-date"><i class="fas fa-calendar-alt"></i> ${formatDate(emp.promoCarlosAt.split('T')[0])}</div>` : ''}
        </div>
        <div class="promo-approval-actions">
          <div class="promo-approval-reject-wrap">
            <label style="font-size:12px;font-weight:600;color:#374151;margin-bottom:6px;display:block">
              <i class="fas fa-comment-alt"></i> Sua mensagem ao supervisor (obrigatório):
            </label>
            <textarea id="samuel-ret-motivo-${emp.id}" class="excecao-textarea" placeholder="Explique ao supervisor o motivo pelo qual o Diretor não aprovou esta promoção..."></textarea>
          </div>
          <div class="promo-approval-btns">
            <button class="btn-boss-reject" style="flex:1" onclick="samuelComunicarRetorno('${emp.id}')">
              <i class="fas fa-paper-plane"></i> Comunicar ao Supervisor
            </button>
          </div>
        </div>
      </div>`).join('');
  }

  // ── Pendentes (supervisores enviaram para Samuel) ──
  if (pending.length) {
    html += `<h3 class="section-title" style="color:#D97706;margin-bottom:16px;margin-top:${carlosReturn.length ? '28px' : '0'}"><i class="fas fa-hourglass-half"></i> Aguardando sua revisão (${pending.length})</h3>`;
    html += pending.map(emp => `
      <div class="promo-approval-card" id="pac-${emp.id}">
        <div class="promo-approval-card-title">
          <div class="promo-approval-avatar">${getInitials(emp.name)}</div>
          <div>
            <div class="promo-approval-name">${emp.name}</div>
            <div class="promo-approval-role">${emp.currentRole} → <strong>${emp.desiredRole}</strong></div>
          </div>
          <span class="promo-approval-stage-badge pending-samuel">⏳ Aguarda Samuel</span>
        </div>
        ${buildPromoReport(emp)}
        <div class="promo-approval-actions">
          <div class="promo-approval-reject-wrap">
            <textarea id="samuel-motivo-${emp.id}" class="excecao-textarea" placeholder="Motivo da recusa (obrigatório para recusar)..."></textarea>
          </div>
          <div class="promo-approval-btns">
            <button class="btn-excecao-reject" onclick="samueldecide('${emp.id}','rejected')">
              <i class="fas fa-times"></i> Recusar
            </button>
            <button class="btn-excecao-approve" onclick="samueldecide('${emp.id}','forward')">
              <i class="fas fa-paper-plane"></i> Enviar ao Diretor Geral
            </button>
          </div>
        </div>
      </div>`).join('');
  }

  // ── Já encaminhados ao Diretor ──
  if (forwarded.length) {
    html += `<h3 class="section-title" style="margin-top:24px;color:#7C3AED"><i class="fas fa-paper-plane"></i> Enviados ao Diretor (${forwarded.length})</h3>`;
    html += forwarded.map(emp => `
      <div class="promo-approval-card" style="opacity:0.8;border-left:4px solid #7C3AED">
        <div class="promo-approval-card-title">
          <div class="promo-approval-avatar" style="background:#EDE9FE;color:#7C3AED">${getInitials(emp.name)}</div>
          <div>
            <div class="promo-approval-name">${emp.name}</div>
            <div class="promo-approval-role">${emp.currentRole} → <strong>${emp.desiredRole}</strong></div>
          </div>
          <span class="promo-approval-stage-badge pending-carlos">👑 Aguarda Carlos</span>
        </div>
        ${buildPromoReport(emp)}
      </div>`).join('');
  }

  // ── Já recusados por Samuel ──
  if (rejected.length) {
    html += `<h3 class="section-title" style="margin-top:24px;color:#6B7280"><i class="fas fa-ban"></i> Recusados por Samuel (${rejected.length})</h3>`;
    html += rejected.map(emp => `
      <div class="promo-approval-card" style="opacity:0.75;border-left:4px solid #9CA3AF">
        <div class="promo-approval-card-title">
          <div class="promo-approval-avatar" style="background:#F3F4F6;color:#6B7280">${getInitials(emp.name)}</div>
          <div>
            <div class="promo-approval-name">${emp.name}</div>
            <div class="promo-approval-role">${emp.currentRole} → <strong>${emp.desiredRole || '—'}</strong></div>
          </div>
          <span class="promo-approval-stage-badge" style="background:#F3F4F6;color:#6B7280">❌ Recusado</span>
        </div>
        <div style="padding:12px 16px;font-size:13px;color:#374151;border-top:1px solid #F3F4F6">
          <div style="font-weight:600;color:#6B7280;margin-bottom:4px"><i class="fas fa-comment-slash"></i> Motivo:</div>
          <div style="font-style:italic">"${emp.promoSamuelMotivoRecusa}"</div>
          ${emp.promoSamuelRespondedAt ? `<div style="color:#9CA3AF;font-size:11px;margin-top:4px"><i class="fas fa-calendar-alt"></i> ${formatDate(emp.promoSamuelRespondedAt.split('T')[0])}</div>` : ''}
        </div>
      </div>`).join('');
  }

  el.innerHTML = html;
}

/* ─── Samuel comunica retorno do Carlos ao supervisor ─── */
function samuelComunicarRetorno(empId) {
  const motivo = document.getElementById('samuel-ret-motivo-' + empId)?.value.trim();
  if (!motivo) {
    showToast('⚠️', 'Mensagem obrigatória', 'Escreva sua mensagem ao supervisor antes de comunicar.', 'warn');
    document.getElementById('samuel-ret-motivo-' + empId)?.focus();
    return;
  }
  const employees = getEmployees();
  const idx = employees.findIndex(e => e.id === empId);
  if (idx === -1) return;

  // Samuel encaminha de volta ao supervisor com sua própria mensagem
  employees[idx].status                  = 'ready';
  employees[idx].promoSamuelRejected     = true;
  employees[idx].promoSamuelMotivoRecusa = motivo;      // mensagem de Samuel ao supervisor
  employees[idx].promoSamuelRespondedAt  = new Date().toISOString();
  // promoCarlosRejected permanece true para o supervisor ver que veio do Carlos também
  saveEmployees(employees);
  updateNotifBadge();
  updatePromoApprovalBadges();
  showToast('📨', 'Comunicado ao supervisor!', `Supervisor foi notificado sobre a reprovação de ${employees[idx].name}.`, 'success');
  renderMgrPromoApprovals();
}

/* ─── Samuel decide: recusar ou encaminhar ao Carlos ─── */
function samueldecide(empId, decisao) {
  const employees = getEmployees();
  const idx = employees.findIndex(e => e.id === empId);
  if (idx === -1) return;

  if (decisao === 'rejected') {
    const motivo = document.getElementById('samuel-motivo-' + empId)?.value.trim();
    if (!motivo) {
      showToast('⚠️', 'Motivo obrigatório', 'Informe o motivo da recusa para continuar.', 'warn');
      document.getElementById('samuel-motivo-' + empId)?.focus();
      return;
    }
    employees[idx].status = 'ready';
    employees[idx].promoSamuelRejected = true;
    employees[idx].promoSamuelMotivoRecusa = motivo;
    employees[idx].promoSamuelRespondedAt  = new Date().toISOString();
    saveEmployees(employees);
    updateNotifBadge();
    updatePromoApprovalBadges();
    showToast('❌', 'Promoção recusada', `${employees[idx].name} voltou para avaliação do supervisor.`, 'error');
  } else {
    // forward → pending_carlos
    employees[idx].status = 'pending_carlos';
    employees[idx].promoSamuelRejected    = false;
    employees[idx].promoSamuelRespondedAt = new Date().toISOString();
    saveEmployees(employees);
    updateNotifBadge();
    updatePromoApprovalBadges();
    showToast('👑', 'Encaminhado!', `${employees[idx].name} foi enviado para aprovação final do Diretor Carlos.`, 'success');
  }

  renderMgrPromoApprovals();
}

/* ─── CARLOS: Lista pendentes para aprovação final ─── */
function renderBossPromoApprovals() {
  const el = document.getElementById('boss-promo-list');
  if (!el) return;

  const employees = getEmployees();
  const pending   = employees.filter(e => e.status === 'pending_carlos');
  const promoted  = employees.filter(e => e.status === 'promoted' && e.promoCarlosAt);
  const rejected  = employees.filter(e => e.promoCarlosRejected && e.promoCarlosMotivoRecusa && e.status !== 'promoted' && e.status !== 'pending_carlos');

  const pillsHtml = `
    <div class="promo-approval-pills">
      <div class="exc-pill pending"><span class="exc-pill-count">${pending.length}</span> Aguardando Decisão</div>
      <div class="exc-pill approved"><span class="exc-pill-count">${promoted.length}</span> Aprovados</div>
      <div class="exc-pill rejected"><span class="exc-pill-count">${rejected.length}</span> Reprovados</div>
    </div>`;

  if (!pending.length && !promoted.length && !rejected.length) {
    el.innerHTML = pillsHtml + `<div class="empty-state" style="padding:40px"><i class="fas fa-trophy" style="color:#B45309"></i><p>Nenhuma promoção aguardando decisão final.</p></div>`;
    return;
  }

  let html = pillsHtml;

  // ── Pendentes ──
  if (pending.length) {
    html += `<h3 class="section-title" style="color:#B45309;margin-bottom:16px"><i class="fas fa-crown"></i> Aguardando sua decisão final (${pending.length})</h3>`;
    html += pending.map(emp => `
      <div class="promo-approval-card boss-card" id="bac-${emp.id}">
        <div class="promo-approval-card-title">
          <div class="promo-approval-avatar boss-avatar">${getInitials(emp.name)}</div>
          <div>
            <div class="promo-approval-name">${emp.name}</div>
            <div class="promo-approval-role">${emp.currentRole} → <strong>${emp.desiredRole}</strong></div>
          </div>
          <span class="promo-approval-stage-badge pending-carlos">👑 Decisão Final</span>
        </div>
        ${buildPromoReport(emp)}
        <div class="promo-approval-actions boss-actions">
          <div class="promo-approval-reject-wrap">
            <textarea id="carlos-motivo-${emp.id}" class="excecao-textarea" placeholder="Motivo da recusa (obrigatório se for reprovar)..."></textarea>
          </div>
          <div class="promo-approval-btns">
            <button class="btn-boss-reject" onclick="carlosdecide('${emp.id}','rejected')">
              <i class="fas fa-ban"></i> Reprovar
            </button>
            <button class="btn-boss-approve" onclick="carlosdecide('${emp.id}','approved')">
              <i class="fas fa-trophy"></i> Aprovar Promoção
            </button>
          </div>
        </div>
      </div>`).join('');
  }

  // ── Já aprovados pelo Carlos ──
  if (promoted.length) {
    html += `<h3 class="section-title" style="margin-top:24px;color:#16A34A"><i class="fas fa-trophy"></i> Aprovados pelo Diretor (${promoted.length})</h3>`;
    html += promoted.map(emp => `
      <div class="promo-approval-card" style="opacity:0.8;border-left:4px solid #16A34A">
        <div class="promo-approval-card-title">
          <div class="promo-approval-avatar" style="background:#DCFCE7;color:#16A34A">${getInitials(emp.name)}</div>
          <div>
            <div class="promo-approval-name">${emp.name}</div>
            <div class="promo-approval-role">${emp.currentRole} → <strong>${emp.desiredRole}</strong></div>
          </div>
          <span class="promo-approval-stage-badge" style="background:#DCFCE7;color:#166534">⭐ Promovido</span>
        </div>
        <div style="padding:12px 16px;font-size:13px;color:#374151">
          <i class="fas fa-calendar-check" style="color:#16A34A"></i>
          Aprovado em ${formatDate(emp.promoCarlosAt?.split('T')[0] || '')}
          ${emp.promoCarlosObs ? ` · <em>"${emp.promoCarlosObs}"</em>` : ''}
        </div>
      </div>`).join('');
  }

  // ── Reprovados pelo Carlos ──
  if (rejected.length) {
    html += `<h3 class="section-title" style="margin-top:24px;color:#DC2626"><i class="fas fa-ban"></i> Reprovados pelo Diretor (${rejected.length})</h3>`;
    html += rejected.map(emp => `
      <div class="promo-approval-card" style="opacity:0.85;border-left:4px solid #DC2626">
        <div class="promo-approval-card-title">
          <div class="promo-approval-avatar" style="background:#FEE2E2;color:#DC2626">${getInitials(emp.name)}</div>
          <div>
            <div class="promo-approval-name">${emp.name}</div>
            <div class="promo-approval-role">${emp.currentRole} → <strong>${emp.desiredRole || '—'}</strong></div>
          </div>
          <span class="promo-approval-stage-badge" style="background:#FEE2E2;color:#DC2626">❌ Reprovado</span>
        </div>
        <div style="padding:12px 16px;font-size:13px;color:#374151;border-top:1px solid #FEE2E2">
          <div style="font-weight:600;color:#DC2626;margin-bottom:6px"><i class="fas fa-comment-slash"></i> Motivo da reprovação:</div>
          <div style="background:#FFF1F2;padding:10px 14px;border-radius:8px;border-left:3px solid #DC2626;font-style:italic">"${emp.promoCarlosMotivoRecusa}"</div>
          ${emp.promoCarlosAt ? `<div style="margin-top:8px;color:#9CA3AF;font-size:12px"><i class="fas fa-calendar-alt"></i> Reprovado em ${formatDate(emp.promoCarlosAt.split('T')[0])}</div>` : ''}
          <div style="margin-top:8px;color:#6B7280;font-size:12px"><i class="fas fa-redo"></i> Supervisor pode reavaliar</div>
        </div>
      </div>`).join('');
  }

  el.innerHTML = html;
}

/* ─── Carlos decide: aprovar (promoted) ou reprovar (volta ao supervisor) ─── */
function carlosdecide(empId, decisao) {
  const employees = getEmployees();
  const idx = employees.findIndex(e => e.id === empId);
  if (idx === -1) return;

  if (decisao === 'rejected') {
    const motivo = document.getElementById('carlos-motivo-' + empId)?.value.trim();
    if (!motivo) {
      showToast('⚠️', 'Motivo obrigatório', 'Informe o motivo da reprovação para continuar.', 'warn');
      document.getElementById('carlos-motivo-' + empId)?.focus();
      return;
    }
    // Carlos reprova → vai para Samuel primeiro (hierarquia mantida)
    // Samuel precisa comunicar ao supervisor com seu próprio recado
    employees[idx].status                 = 'pending_samuel_return';
    employees[idx].promoCarlosRejected     = true;
    employees[idx].promoCarlosMotivoRecusa = motivo;
    employees[idx].promoCarlosAt           = new Date().toISOString();
    // Limpa flags de Samuel para ele poder escrever nova mensagem ao supervisor
    employees[idx].promoSamuelRejected     = false;
    employees[idx].promoSamuelMotivoRecusa = '';
    employees[idx].promoSamuelRespondedAt  = null;
    saveEmployees(employees);
    updateNotifBadge();
    updatePromoApprovalBadges();
    showToast('↩️', 'Reprovado — Enviado ao Samuel', `${employees[idx].name} foi reprovado. Samuel será notificado para comunicar ao supervisor.`, 'error');
  } else {
    // Promover de fato
    employees[idx].status              = 'promoted';
    employees[idx].promoCarlosAt       = new Date().toISOString();
    employees[idx].promoCarlosObs      = document.getElementById('carlos-motivo-' + empId)?.value.trim() || '';
    employees[idx].promoCarlosRejected = false;
    saveEmployees(employees);
    updateNotifBadge();
    updatePromoApprovalBadges();
    showToast('⭐', 'Promoção aprovada!', `${employees[idx].name} foi oficialmente promovido!`, 'success');
  }

  renderBossPromoApprovals();
}

/* ─── CARLOS: Dashboard Boss ─── */
function renderBossDashboard() {
  const employees   = getEmployees();
  const evaluations = getEvaluations();

  // Atualiza saudação
  const greetEl = document.getElementById('boss-greeting');
  if (greetEl) greetEl.textContent = 'Carlos';

  // ── KPIs ──────────────────────────────────────────────
  const total      = employees.length;
  const promoted   = employees.filter(e => e.status === 'promoted').length;
  const inPipeline = employees.filter(e => ['pending_samuel','pending_carlos'].includes(e.status)).length;
  const forCarlos  = employees.filter(e => e.status === 'pending_carlos').length;
  const ready      = employees.filter(e => e.status === 'ready').length;
  const evalRate   = total > 0 ? Math.round((evaluations.length / total) * 100) : 0;

  const kpisEl = document.getElementById('boss-kpis');
  if (kpisEl) {
    kpisEl.innerHTML = `
      <div class="boss-kpi-card" style="border-top:4px solid #B45309">
        <div class="boss-kpi-icon" style="background:#FEF3C7;color:#B45309"><i class="fas fa-users"></i></div>
        <div class="boss-kpi-val">${total}</div>
        <div class="boss-kpi-label">Total de Colaboradores</div>
      </div>
      <div class="boss-kpi-card" style="border-top:4px solid #7C3AED">
        <div class="boss-kpi-icon" style="background:#EDE9FE;color:#7C3AED"><i class="fas fa-paper-plane"></i></div>
        <div class="boss-kpi-val">${inPipeline}</div>
        <div class="boss-kpi-label">Em Processo de Promoção</div>
      </div>
      <div class="boss-kpi-card${forCarlos > 0 ? ' boss-kpi-urgent' : ''}" style="border-top:4px solid #DC2626">
        <div class="boss-kpi-icon" style="background:#FEE2E2;color:#DC2626"><i class="fas fa-crown"></i></div>
        <div class="boss-kpi-val">${forCarlos}</div>
        <div class="boss-kpi-label">Aguardam Sua Decisão</div>
      </div>
      <div class="boss-kpi-card" style="border-top:4px solid #16A34A">
        <div class="boss-kpi-icon" style="background:#DCFCE7;color:#16A34A"><i class="fas fa-trophy"></i></div>
        <div class="boss-kpi-val">${promoted}</div>
        <div class="boss-kpi-label">Promovidos</div>
      </div>
      <div class="boss-kpi-card" style="border-top:4px solid #0891B2">
        <div class="boss-kpi-icon" style="background:#E0F2FE;color:#0891B2"><i class="fas fa-chart-line"></i></div>
        <div class="boss-kpi-val">${evalRate}%</div>
        <div class="boss-kpi-label">Taxa de Avaliação</div>
      </div>
      <div class="boss-kpi-card" style="border-top:4px solid #D97706">
        <div class="boss-kpi-icon" style="background:#FEF3C7;color:#D97706"><i class="fas fa-clock"></i></div>
        <div class="boss-kpi-val">${ready}</div>
        <div class="boss-kpi-label">Aptos p/ Avaliação</div>
      </div>`;
  }

  // ── Banner urgente ──────────────────────────────────
  const bannerEl = document.getElementById('boss-pending-banner');
  if (bannerEl) {
    if (forCarlos > 0) {
      bannerEl.classList.remove('hidden');
      bannerEl.innerHTML = `
        <div class="boss-banner-icon"><i class="fas fa-crown"></i></div>
        <div class="boss-banner-text">
          <strong>${forCarlos} promoç${forCarlos > 1 ? 'ões aguardam' : 'ão aguarda'} sua decisão final</strong>
          <span>Clique para revisar e aprovar ou reprovar</span>
        </div>
        <button class="boss-banner-btn" onclick="navigateTo('boss-promo-approvals')">
          Ver Promoções <i class="fas fa-arrow-right"></i>
        </button>`;
    } else {
      bannerEl.classList.add('hidden');
    }
  }

  // ══════════════════════════════════════════════════════
  // GRÁFICOS INTERATIVOS: Rosca (equipe) ↔ Barras (cargos)
  // ══════════════════════════════════════════════════════

  const bossTeamMap = {
    'sup1@lumini':   { name: 'Daniel (EQ1)', color: '#1a1a1a' },
    'sup2@lumini':   { name: 'Kauê (EQ2)',   color: '#272F6D' },
    'sup3@lumini':   { name: 'Toni (EQ3)',   color: '#7aaed4' },
    'sup4@lumini':   { name: 'Hélcio (EQ4)', color: '#2F9ACF' },
    'samuel@lumini': { name: 'Samuel (Ger.)',  color: '#5D36C5' }
  };

  // Contagem por equipe
  const bossTeamCounts = {};
  employees.forEach(e => {
    const k = e.supervisor || 'outro';
    bossTeamCounts[k] = (bossTeamCounts[k] || 0) + 1;
  });
  const bossTeamKeys   = Object.keys(bossTeamCounts);
  const bossTeamLabels = bossTeamKeys.map(k => (bossTeamMap[k] || { name: k }).name);
  const bossTeamData   = bossTeamKeys.map(k => bossTeamCounts[k]);
  const bossTeamBgs    = bossTeamKeys.map(k => (bossTeamMap[k] || { color: '#9CA3AF' }).color);

  // Estado de seleção
  window._bossSelectedTeam = window._bossSelectedTeam || null;

  // ── Reconstrói gráfico de barras de cargos ──
  function buildBossRoleChart(filterKey) {
    const source = filterKey
      ? employees.filter(e => e.supervisor === filterKey)
      : employees;

    const counts = {};
    source.forEach(e => {
      const r = e.currentRole || 'Sem Cargo';
      counts[r] = (counts[r] || 0) + 1;
    });
    const sorted    = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const lbls      = sorted.map(([r]) => r);
    const vals      = sorted.map(([, n]) => n);
    const palette   = ['#B45309','#D97706','#F59E0B','#16A34A','#2F9ACF',
                       '#272F6D','#7C3AED','#0891B2','#DC2626','#5D36C5',
                       '#BE185D','#059669','#1D4ED8','#9333EA','#C2410C'];
    const baseColor = filterKey ? (bossTeamMap[filterKey] || { color: '#B45309' }).color : null;
    const bgColors  = lbls.map((_, i) =>
      baseColor
        ? baseColor + (i === 0 ? 'FF' : Math.max(60, 255 - i * 28).toString(16).padStart(2, '0'))
        : palette[i % palette.length]
    );

    // Título dinâmico
    const titleEl  = document.getElementById('boss-role-title');
    const filterEl = document.getElementById('boss-role-filter-tag');
    if (titleEl) {
      if (filterKey) {
        const nm = (bossTeamMap[filterKey] || { name: filterKey }).name;
        const cl = (bossTeamMap[filterKey] || { color: '#B45309' }).color;
        titleEl.innerHTML = `<i class="fas fa-briefcase"></i> Cargos — ${nm}`;
        if (filterEl) filterEl.innerHTML = `
          <span class="boss-role-filter-tag" style="background:${cl}20;color:${cl};border:1px solid ${cl}40">
            <i class="fas fa-filter"></i> ${nm}
            <button onclick="window._bossClearTeamFilter()" title="Limpar">✕</button>
          </span>`;
      } else {
        titleEl.innerHTML = `<i class="fas fa-briefcase"></i> Funcionários por Cargo`;
        if (filterEl) filterEl.innerHTML = '';
      }
    }

    if (window._bossRoleChart) { window._bossRoleChart.destroy(); window._bossRoleChart = null; }
    const ctxRole = document.getElementById('chart-boss-roles');
    if (!ctxRole) return;

    window._bossRoleChart = new Chart(ctxRole, {
      type: 'bar',
      data: {
        labels: lbls,
        datasets: [{
          label: 'Funcionários',
          data: vals,
          backgroundColor: bgColors,
          hoverBackgroundColor: bgColors.map(c => c.slice(0, 7) + 'BB'),
          borderRadius: 7,
          borderSkipped: false,
          borderWidth: 0
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 400, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1F2937',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              title: c => c[0].label,
              label: c => ` ${c.parsed.x} funcionário${c.parsed.x !== 1 ? 's' : ''}`
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { stepSize: 1, font: { size: 11 }, color: '#9CA3AF' },
            grid: { color: '#F3F4F6' },
            border: { display: false }
          },
          y: {
            ticks: {
              font: { size: 11, weight: '500' },
              color: '#374151',
              callback: function(val, i) {
                const lbl = this.getLabelForValue(val);
                return lbl.length > 22 ? lbl.slice(0, 20) + '…' : lbl;
              }
            },
            grid: { display: false },
            border: { display: false }
          }
        }
      }
    });
  }

  // ── Destaque interativo na rosca e legenda ──
  function highlightBossTeam(filterKey) {
    window._bossSelectedTeam = filterKey;
    buildBossRoleChart(filterKey);

    if (window._bossTeamChart) {
      const ds = window._bossTeamChart.data.datasets[0];
      ds.backgroundColor = bossTeamKeys.map((k, i) =>
        !filterKey || k === filterKey ? bossTeamBgs[i] : bossTeamBgs[i] + '30'
      );
      ds.borderWidth = bossTeamKeys.map((k) =>
        filterKey && k === filterKey ? 4 : 2
      );
      window._bossTeamChart.update('none');
    }

    document.querySelectorAll('.boss-legend-item').forEach((el, i) => {
      if (!filterKey || bossTeamKeys[i] === filterKey) {
        el.classList.remove('boss-legend-dim');
        el.classList.toggle('boss-legend-active', !!filterKey && bossTeamKeys[i] === filterKey);
      } else {
        el.classList.add('boss-legend-dim');
        el.classList.remove('boss-legend-active');
      }
    });
  }

  window._bossClearTeamFilter = function() { highlightBossTeam(null); };
  window._bossLegendClick = function(key) {
    highlightBossTeam(window._bossSelectedTeam === key ? null : key);
  };

  // ── Destrói charts antigos ──
  if (window._bossTeamChart)  { window._bossTeamChart.destroy();  window._bossTeamChart  = null; }
  if (window._bossRoleChart)  { window._bossRoleChart.destroy();  window._bossRoleChart  = null; }
  if (window._bossStatusChart){ window._bossStatusChart.destroy(); window._bossStatusChart = null; }

  // ── Rosca: por equipe ──
  const ctxTeams = document.getElementById('chart-boss-teams');
  if (ctxTeams) {
    window._bossTeamChart = new Chart(ctxTeams, {
      type: 'doughnut',
      data: {
        labels: bossTeamLabels,
        datasets: [{
          data: bossTeamData,
          backgroundColor: bossTeamBgs,
          borderWidth: 2,
          borderColor: '#fff',
          hoverOffset: 14
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        layout: { padding: 4 },
        animation: { duration: 350 },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1F2937',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: c => ` ${c.label}: ${c.parsed} funcionário${c.parsed !== 1 ? 's' : ''}`
            }
          }
        },
        onClick(evt, elements) {
          if (!elements.length) { highlightBossTeam(null); return; }
          const idx = elements[0].index;
          const key = bossTeamKeys[idx];
          highlightBossTeam(window._bossSelectedTeam === key ? null : key);
        }
      }
    });
  }

  // ── Legenda interativa ──
  const legendEl = document.getElementById('boss-team-legend');
  if (legendEl) {
    const maxTeam = Math.max(...bossTeamData, 1);
    legendEl.innerHTML = bossTeamKeys.map((k, i) => {
      const pct   = Math.round((bossTeamData[i] / maxTeam) * 100);
      const color = bossTeamBgs[i];
      return `
        <div class="boss-legend-item" onclick="window._bossLegendClick('${k}')" title="Filtrar: ${bossTeamLabels[i]}">
          <span class="boss-legend-dot" style="background:${color}"></span>
          <span class="boss-legend-name">${bossTeamLabels[i]}</span>
          <span class="boss-legend-bar">
            <span class="boss-legend-fill" style="width:${pct}%;background:${color}"></span>
          </span>
          <span class="boss-legend-val" style="color:${color}">${bossTeamData[i]}</span>
        </div>`;
    }).join('');
  }

  // ── Constrói gráfico de barras de cargos (estado atual) ──
  buildBossRoleChart(window._bossSelectedTeam);
  window._bossSelectedTeam = null;

  // ── Gráfico de status geral ──
  const statusLabels = ['Cadastrado','Em Período','Apto p/ Aval.','Ag. Samuel','Ag. Carlos','Aprovado','Promovido'];
  const statusData   = [
    employees.filter(e => e.status === 'registered').length,
    employees.filter(e => e.minMonths && calcTenure(e.admission) < e.minMonths && e.desiredRole).length,
    employees.filter(e => e.status === 'ready').length,
    employees.filter(e => e.status === 'pending_samuel').length,
    employees.filter(e => e.status === 'pending_carlos').length,
    employees.filter(e => e.status === 'approved').length,
    employees.filter(e => e.status === 'promoted').length
  ];
  const statusColors = ['#6366F1','#DC2626','#D97706','#B45309','#7C3AED','#16A34A','#5D36C5'];

  const ctxStatus = document.getElementById('chart-boss-status');
  if (ctxStatus) {
    window._bossStatusChart = new Chart(ctxStatus, {
      type: 'doughnut',
      data: {
        labels: statusLabels,
        datasets: [{
          data: statusData,
          backgroundColor: statusColors.map(c => c + 'CC'),
          borderColor: statusColors,
          borderWidth: 2,
          hoverOffset: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '55%',
        plugins: {
          legend: { position: 'right', labels: { boxWidth: 12, font: { size: 11 }, padding: 10 } },
          tooltip: { callbacks: { label: c => ` ${c.label}: ${c.parsed}` } }
        }
      }
    });
  }

  // ── Pipeline de promoções (lista resumo) ──
  const pipelineEl = document.getElementById('boss-pipeline-list');
  if (pipelineEl) {
    const pipeline = employees.filter(e => ['pending_samuel','pending_carlos'].includes(e.status));
    if (!pipeline.length) {
      pipelineEl.innerHTML = `<div class="boss-pipeline-empty"><i class="fas fa-check-circle"></i> Nenhuma promoção em andamento</div>`;
    } else {
      pipelineEl.innerHTML = pipeline.map(e => {
        const supUser = DEMO_USERS.find(u => u.email === e.supervisor);
        const stg = e.status === 'pending_carlos'
          ? { icon: '👑', cls: 'pending-carlos', label: 'Ag. Carlos' }
          : { icon: '⏳', cls: 'pending-samuel', label: 'Ag. Samuel' };
        return `
          <div class="boss-pipeline-item">
            <div class="boss-pipeline-avatar">${getInitials(e.name)}</div>
            <div class="boss-pipeline-info">
              <div class="boss-pipeline-name">${e.name}</div>
              <div class="boss-pipeline-detail">${e.currentRole} → <strong>${e.desiredRole}</strong></div>
              <div class="boss-pipeline-sup"><i class="fas fa-user-tie" style="font-size:10px;color:#9CA3AF"></i> ${supUser ? supUser.name : '—'}</div>
            </div>
            <span class="promo-approval-stage-badge ${stg.cls}" style="font-size:11px;padding:4px 10px">${stg.icon} ${stg.label}</span>
          </div>`;
      }).join('');
    }
  }

  // ── Histórico de Promoções (reutiliza renderPromoHistory com prefixo 'boss-') ──
  renderPromoHistory('boss-', null);

  // ══════════════════════════════════════════════════════
  // GRÁFICOS INTERATIVOS DE HISTÓRICO: Rosca (supervisores) ↔ Barras (cargos)
  // Mesmo comportamento da tela de Admin — clicar no supervisor filtra os cargos
  // ══════════════════════════════════════════════════════

  // Estado de seleção para os gráficos do histórico
  window._bossHistoSelectedTeam = null;

  // ── Função que reconstrói o gráfico de barras de cargos (histórico) ──
  function buildBossHistoRoleChart(filterKey) {
    const source = filterKey
      ? employees.filter(e => e.supervisor === filterKey)
      : employees;

    const counts = {};
    source.forEach(e => {
      const r = e.currentRole || 'Sem Cargo';
      counts[r] = (counts[r] || 0) + 1;
    });
    const sorted    = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const lbls      = sorted.map(([r]) => r);
    const vals      = sorted.map(([, n]) => n);
    const palette   = ['#B45309','#D97706','#F59E0B','#16A34A','#2F9ACF',
                       '#272F6D','#7C3AED','#0891B2','#DC2626','#5D36C5',
                       '#BE185D','#059669','#1D4ED8','#9333EA','#C2410C'];
    const baseColor = filterKey ? (bossTeamMap[filterKey] || { color: '#B45309' }).color : null;
    const bgColors  = lbls.map((_, i) =>
      baseColor
        ? baseColor + (i === 0 ? 'FF' : Math.max(60, 255 - i * 28).toString(16).padStart(2, '0'))
        : palette[i % palette.length]
    );

    // Título dinâmico
    const titleEl  = document.getElementById('boss-promo-role-title');
    const filterEl = document.getElementById('boss-promo-role-filter-tag');
    if (titleEl) {
      if (filterKey) {
        const nm = (bossTeamMap[filterKey] || { name: filterKey }).name;
        const cl = (bossTeamMap[filterKey] || { color: '#B45309' }).color;
        titleEl.innerHTML = `<i class="fas fa-id-badge"></i> Cargos — ${nm}`;
        if (filterEl) filterEl.innerHTML = `
          <span class="boss-role-filter-tag" style="background:${cl}20;color:${cl};border:1px solid ${cl}40">
            <i class="fas fa-filter"></i> ${nm}
            <button onclick="window._bossHistoClearFilter()" title="Limpar">✕</button>
          </span>`;
      } else {
        titleEl.innerHTML = `<i class="fas fa-id-badge"></i> Funcionários por Cargo`;
        if (filterEl) filterEl.innerHTML = '';
      }
    }

    if (window._bossHistoRoleChart) { window._bossHistoRoleChart.destroy(); window._bossHistoRoleChart = null; }
    const ctxHistoRole = document.getElementById('chart-boss-promo-roles');
    if (!ctxHistoRole) return;

    window._bossHistoRoleChart = new Chart(ctxHistoRole, {
      type: 'bar',
      data: {
        labels: lbls,
        datasets: [{
          label: 'Funcionários',
          data: vals,
          backgroundColor: bgColors,
          hoverBackgroundColor: bgColors.map(c => c.slice(0, 7) + 'BB'),
          borderRadius: 7,
          borderSkipped: false,
          borderWidth: 0
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 400, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1F2937',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              title: c => c[0].label,
              label: c => ` ${c.parsed.x} funcionário${c.parsed.x !== 1 ? 's' : ''}`
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { stepSize: 1, font: { size: 11 }, color: '#9CA3AF' },
            grid: { color: '#F3F4F6' },
            border: { display: false }
          },
          y: {
            ticks: {
              font: { size: 11, weight: '500' },
              color: '#374151',
              callback: function(val, i) {
                const lbl = this.getLabelForValue(val);
                return lbl.length > 22 ? lbl.slice(0, 20) + '…' : lbl;
              }
            },
            grid: { display: false },
            border: { display: false }
          }
        }
      }
    });
  }

  // ── Destaque interativo na rosca e legenda (histórico) ──
  function highlightBossHistoTeam(filterKey) {
    window._bossHistoSelectedTeam = filterKey;
    buildBossHistoRoleChart(filterKey);

    if (window._bossHistoTeamChart) {
      const ds = window._bossHistoTeamChart.data.datasets[0];
      ds.backgroundColor = bossTeamKeys.map((k, i) =>
        !filterKey || k === filterKey ? bossTeamBgs[i] : bossTeamBgs[i] + '30'
      );
      ds.borderWidth = bossTeamKeys.map((k) =>
        filterKey && k === filterKey ? 4 : 2
      );
      window._bossHistoTeamChart.update('none');
    }

    document.querySelectorAll('.boss-histo-legend-item').forEach((el, i) => {
      if (!filterKey || bossTeamKeys[i] === filterKey) {
        el.classList.remove('boss-legend-dim');
        el.classList.toggle('boss-legend-active', !!filterKey && bossTeamKeys[i] === filterKey);
      } else {
        el.classList.add('boss-legend-dim');
        el.classList.remove('boss-legend-active');
      }
    });
  }

  window._bossHistoClearFilter = function() { highlightBossHistoTeam(null); };
  window._bossHistoLegendClick = function(key) {
    highlightBossHistoTeam(window._bossHistoSelectedTeam === key ? null : key);
  };

  // ── Destrói chart antigo de histórico ──
  if (window._bossHistoTeamChart) { window._bossHistoTeamChart.destroy(); window._bossHistoTeamChart = null; }
  if (window._bossHistoRoleChart) { window._bossHistoRoleChart.destroy(); window._bossHistoRoleChart = null; }

  // ── Rosca: por supervisor (histórico) ──
  const ctxHistoTeams = document.getElementById('chart-boss-promo-teams');
  if (ctxHistoTeams) {
    window._bossHistoTeamChart = new Chart(ctxHistoTeams, {
      type: 'doughnut',
      data: {
        labels: bossTeamLabels,
        datasets: [{
          data: bossTeamData,
          backgroundColor: bossTeamBgs,
          borderWidth: 2,
          borderColor: '#fff',
          hoverOffset: 14
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        layout: { padding: 4 },
        animation: { duration: 350 },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1F2937',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: c => ` ${c.label}: ${c.parsed} funcionário${c.parsed !== 1 ? 's' : ''}`
            }
          }
        },
        onClick(evt, elements) {
          if (!elements.length) { highlightBossHistoTeam(null); return; }
          const idx = elements[0].index;
          const key = bossTeamKeys[idx];
          highlightBossHistoTeam(window._bossHistoSelectedTeam === key ? null : key);
        }
      }
    });
  }

  // ── Legenda interativa (histórico) ──
  const histoLegendEl = document.getElementById('boss-promo-team-legend');
  if (histoLegendEl) {
    const maxTeam = Math.max(...bossTeamData, 1);
    histoLegendEl.innerHTML = bossTeamKeys.map((k, i) => {
      const pct   = Math.round((bossTeamData[i] / maxTeam) * 100);
      const color = bossTeamBgs[i];
      return `
        <div class="boss-legend-item boss-histo-legend-item" onclick="window._bossHistoLegendClick('${k}')" title="Filtrar por: ${bossTeamLabels[i]}">
          <span class="boss-legend-dot" style="background:${color}"></span>
          <span class="boss-legend-name">${bossTeamLabels[i]}</span>
          <span class="boss-legend-bar">
            <span class="boss-legend-fill" style="width:${pct}%;background:${color}"></span>
          </span>
          <span class="boss-legend-val" style="color:${color}">${bossTeamData[i]}</span>
        </div>`;
    }).join('');
  }

  // ── Constrói gráfico de barras de cargos (histórico - estado inicial) ──
  buildBossHistoRoleChart(null);
}

// ═══════════════════════════════════════════════════════
//  ESTAMPAS FLUTUANTES — Login
// ═══════════════════════════════════════════════════════

// Mapeia referência → imagem
const STAMP_DATA = {
  'AD0901':  { img: 'images/stamp-ad0901.jpg'  },
  'AD1341':  { img: 'images/stamp-ad1341.jpg'  },
  'AD2279':  { img: 'images/stamp-ad2279.jpg'  },
  'TEX0469': { img: 'images/stamp-tex0469.jpg' },
  'TEX1566': { img: 'images/stamp-tex1566.jpg' },
  'NT8479':  { img: 'images/stamp-nt8479.jpg'  },
};

// Inicializa cliques nas estampas ao carregar a página
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.stamp-float').forEach(card => {
    card.addEventListener('click', () => {
      const ref = card.dataset.ref;
      openStampModal(ref);
    });
  });
});

function openStampModal(ref) {
  const data = STAMP_DATA[ref];
  if (!data) return;
  document.getElementById('stamp-modal-img').src = data.img;
  document.getElementById('stamp-modal-img').alt = 'Estampa ' + ref;
  document.getElementById('stamp-modal-ref').textContent = ref;
  document.getElementById('stamp-modal-overlay').classList.remove('hidden');
}

function closeStampModal() {
  document.getElementById('stamp-modal-overlay').classList.add('hidden');
}

// Fechar com ESC
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeStampModal();
});

// ═══════════════════════════════════════════════════════
//  SISTEMA DE NOTIFICAÇÕES
// ═══════════════════════════════════════════════════════

let _notifCheckInterval = null;

/* ─── Inicialização após login ─── */
function initNotifications() {
  updateNotifConfigLabel();

  // Se já tem permissão concedida → começa a checar imediatamente
  if (Notification.permission === 'granted') {
    startNotifInterval();
  }

  // Se nunca perguntamos → mostra modal de permissão após 3s
  const asked = localStorage.getItem('cp_notif_asked');
  if (!asked && Notification.permission === 'default') {
    setTimeout(() => openModal('modal-notif-permission'), 3000);
  }
}

/* ─── Pede permissão ao navegador ─── */
function requestNotifPermission() {
  closeModal('modal-notif-permission');
  localStorage.setItem('cp_notif_asked', '1');

  if (!('Notification' in window)) {
    showToast('⚠️', 'Não suportado', 'Seu navegador não suporta notificações.', 'warn');
    return;
  }

  Notification.requestPermission().then(perm => {
    updateNotifConfigLabel();
    if (perm === 'granted') {
      showToast('✅', 'Notificações ativadas!', 'Você receberá alertas quando um funcionário estiver apto.', 'success');
      startNotifInterval();
      // Dispara verificação imediata
      checkAndNotifyEligible(true);
    } else {
      showToast('🔕', 'Notificações bloqueadas', 'Você pode ativar depois nas configurações do navegador.', 'warn');
    }
  });
}

/* ─── Dispensar modal ─── */
function dismissNotifPermission() {
  closeModal('modal-notif-permission');
  localStorage.setItem('cp_notif_asked', '1');
}

/* ─── Abre config (toggle: se negado instrui, se padrão pede, se concedido informa) ─── */
function openNotifConfig() {
  if (!('Notification' in window)) {
    showToast('⚠️', 'Não suportado', 'Seu navegador não suporta notificações push.', 'warn');
    return;
  }
  if (Notification.permission === 'denied') {
    showToast('🔕', 'Notificações bloqueadas', 'Para ativar, vá em Configurações do navegador → Permissões do site.', 'warn');
    return;
  }
  if (Notification.permission === 'granted') {
    showToast('🔔', 'Notificações ativas!', 'Você já está recebendo alertas automáticos. Verificação a cada 1h.', 'success');
    return;
  }
  // permission === 'default'
  openModal('modal-notif-permission');
}

/* ─── Atualiza label do botão da sidebar ─── */
function updateNotifConfigLabel() {
  const label = document.getElementById('notif-config-label');
  const btn   = document.getElementById('notif-config-btn');
  if (!label || !('Notification' in window)) return;

  if (Notification.permission === 'granted') {
    label.textContent = 'Notificações Ativas ✅';
    if (btn) btn.style.color = 'var(--green)';
  } else if (Notification.permission === 'denied') {
    label.textContent = 'Notificações Bloqueadas 🔕';
    if (btn) btn.style.color = 'var(--gray-400)';
  } else {
    label.textContent = 'Ativar Notificações 🔔';
    if (btn) btn.style.color = '';
  }
}

/* ─── Inicia verificação periódica (a cada 1 hora) ─── */
function startNotifInterval() {
  if (_notifCheckInterval) clearInterval(_notifCheckInterval);
  _notifCheckInterval = setInterval(() => {
    checkAndNotifyEligible(false);
  }, 60 * 60 * 1000); // 1 hora
}

/* ─── Verifica elegíveis e dispara notificações ─── */
function checkAndNotifyEligible(showAll) {
  if (!currentUser) return;
  const employees  = getEmployees();
  const notified   = JSON.parse(localStorage.getItem('cp_notified_ids') || '[]');

  // Filtra pela equipe do usuário (supervisor/gerente) ou todos (admin)
  const myEmp = (currentUser.role === 'admin')
    ? employees
    : employees.filter(e => e.supervisor === currentUser.email);

  // Funcionários que acabaram de ficar elegíveis (status ready, minMonths OK)
  const newEligible = myEmp.filter(e => {
    if (!e.minMonths) return false;
    const months = calcTenure(e.admission);
    const isReady = months >= e.minMonths && e.status !== 'promoted' && e.status !== 'approved';
    const alreadyNotified = notified.includes(e.id);
    return isReady && (showAll || !alreadyNotified);
  });

  if (newEligible.length === 0) {
    if (showAll) showToast('✅', 'Tudo em dia!', 'Nenhum funcionário aguardando avaliação no momento.', 'success');
    return;
  }

  // Registra como notificados
  const allNotified = [...new Set([...notified, ...newEligible.map(e => e.id)])];
  localStorage.setItem('cp_notified_ids', JSON.stringify(allNotified));

  // ── Notificação nativa do navegador ──
  if (Notification.permission === 'granted') {
    if (newEligible.length === 1) {
      const e = newEligible[0];
      new Notification('🟡 Lumini – Avaliação Pendente', {
        body: `${e.name} atingiu ${calcTenure(e.admission)} meses e está apto para avaliação!`,
        icon: 'images/logo-black.png',
        tag:  'lumini-notif-' + e.id
      });
    } else {
      new Notification(`🟡 Lumini – ${newEligible.length} funcionários aptos`, {
        body: newEligible.slice(0, 3).map(e => `• ${e.name}`).join('\n') + (newEligible.length > 3 ? `\n...e mais ${newEligible.length - 3}` : ''),
        icon: 'images/logo-black.png',
        tag:  'lumini-notif-batch'
      });
    }
  }

  // ── Toasts in-app ── (mostra no máx. 3)
  newEligible.slice(0, 3).forEach((e, i) => {
    setTimeout(() => {
      const months = calcTenure(e.admission);
      showToast(
        '🟡',
        'Funcionário Apto para Avaliação',
        `${e.name} – ${months} mês${months > 1 ? 'es' : ''} de casa (mín. ${e.minMonths}m)`,
        'warn'
      );
    }, i * 600);
  });

  if (newEligible.length > 3) {
    setTimeout(() => {
      showToast('🔔', `+ ${newEligible.length - 3} funcionários aptos`, 'Acesse o painel para ver todos.', 'warn');
    }, 3 * 600);
  }
}

/* ─── Toast in-app ─── */
let _toastCounter = 0;
function showToast(icon, title, msg, type = 'info') {
  const container = document.getElementById('notif-toast-container');
  if (!container) return;

  const id = 'toast-' + (++_toastCounter);
  const borderColor = type === 'success' ? 'var(--green)'
    : type === 'warn'    ? 'var(--orange)'
    : type === 'error'   ? 'var(--red)'
    : 'var(--blue-mid)';

  const el = document.createElement('div');
  el.className = 'notif-toast';
  el.id = id;
  el.style.borderLeftColor = borderColor;
  el.innerHTML = `
    <div class="toast-icon">${icon}</div>
    <div class="toast-body">
      <div class="toast-title">${title}</div>
      <div class="toast-msg">${msg}</div>
    </div>
    <button class="toast-close" onclick="dismissToast('${id}')"><i class="fas fa-times"></i></button>
    <div class="toast-progress" style="background:${borderColor}"></div>
  `;
  container.appendChild(el);

  // Auto-remove após 6s
  setTimeout(() => dismissToast(id), 6000);
}

function dismissToast(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('toast-hide');
  setTimeout(() => el.remove(), 320);
}
