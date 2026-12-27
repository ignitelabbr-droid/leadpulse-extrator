const $ = (id) => document.getElementById(id);
const IS_LOCALHOST = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const SAVED_API = localStorage.getItem('leadpulse_api_url') || '';
const API_BASE = (SAVED_API || window.LEADPULSE_API_URL || (IS_LOCALHOST ? '' : 'http://localhost:3456')).replace(/\/+$/, '');
const apiUrl = (path) => `${API_BASE}${path}`;

const STORAGE_KEYS = {
  theme: 'leadpulse_theme',
  waTemplate: 'leadpulse_wa_template',
  recentCities: 'leadpulse_recent_cities'
};

const VIEW_META = {
  extract: {
    title: 'Nova Extração',
    subtitle: 'Configure o segmento e a região para capturar leads qualificados do Google Maps'
  },
  leads: {
    title: 'Base de Leads',
    subtitle: 'Filtre, pesquise, chame no WhatsApp ou exporte sua base deduplicada'
  },
  history: {
    title: 'Histórico de Extrações',
    subtitle: 'Acompanhe buscas anteriores e repita qualquer extração com 1 clique'
  }
};

const PLATFORM_NAMES = [
  ['trinks.com', 'Trinks'],
  ['booksy.com', 'Booksy'],
  ['appbarber.com', 'AppBarber'],
  ['fresha.com', 'Fresha'],
  ['gendo.com', 'Gendo'],
  ['belasis.com', 'Belasis'],
  ['avec.app', 'Avec'],
  ['avecsalao.com', 'Avec'],
  ['salao99.com', 'Salão99'],
  ['bestbarber', 'BestBarber'],
  ['cashbarber', 'CashBarber'],
  ['doctoralia.com', 'Doctoralia'],
  ['boaconsulta.com', 'BoaConsulta'],
  ['feegow', 'Feegow'],
  ['iclinic.com', 'iClinic'],
  ['clinicorp.com', 'Clinicorp'],
  ['simplesdental', 'Simples Dental'],
  ['calendly.com', 'Calendly'],
  ['linktr.ee', 'Linktree'],
  ['bio.site', 'Bio.site'],
  ['wa.me', 'Agendar via Zap'],
  ['whatsapp.com', 'Agendar via Zap']
];

const state = {
  currentView: 'extract',
  leads: [],
  filteredPage: 1,
  pageSize: 25,
  selectedIds: new Set(),
  liveFeed: [],
  timerInterval: null,
  runStartTime: null,
  waTemplate: localStorage.getItem(STORAGE_KEYS.waTemplate) || ''
};

const els = {
  sidebar: $('sidebar'),
  btnMobileMenu: $('btnMobileMenu'),
  navItems: document.querySelectorAll('.nav-item'),
  navLeadsBadge: $('navLeadsBadge'),
  navJobsBadge: $('navJobsBadge'),
  sidebarLiveCard: $('sidebarLiveCard'),
  sidebarLiveText: $('sidebarLiveText'),
  sidebarProgressFill: $('sidebarProgressFill'),
  btnThemeToggle: $('btnThemeToggle'),
  themeLabel: $('themeLabel'),

  pageTitle: $('pageTitle'),
  pageSubtitle: $('pageSubtitle'),
  statusBadge: $('statusBadge'),
  statusBadgeText: $('statusBadgeText'),
  btnWaTemplate: $('btnWaTemplate'),
  btnExportXlsx: $('btnExportXlsx'),
  btnExportCsv: $('btnExportCsv'),

  statTotal: $('statTotal'),
  statWhatsapp: $('statWhatsapp'),
  statWhatsappPct: $('statWhatsappPct'),
  statInstagram: $('statInstagram'),
  statInstagramPct: $('statInstagramPct'),
  statBooking: $('statBooking'),
  statBookingPct: $('statBookingPct'),
  barWhatsapp: $('barWhatsapp'),
  barInstagram: $('barInstagram'),
  barBooking: $('barBooking'),

  extractForm: $('extractForm'),
  nicheCards: $('nicheCards'),
  nicheSelect: $('nicheSelect'),
  cityInput: $('cityInput'),
  recentCities: $('recentCities'),
  maxResultsInput: $('maxResultsInput'),
  customQueryInput: $('customQueryInput'),
  enrichCheckbox: $('enrichCheckbox'),
  deepSearchCheckbox: $('deepSearchCheckbox'),
  headlessCheckbox: $('headlessCheckbox'),
  btnStart: $('btnStart'),
  btnStop: $('btnStop'),

  elapsedTimer: $('elapsedTimer'),
  progressStepTag: $('progressStepTag'),
  progressTrack: $('progressTrack'),
  progressText: $('progressText'),
  progressPercent: $('progressPercent'),
  progressBarFill: $('progressBarFill'),
  runAddedCount: $('runAddedCount'),
  runDupCount: $('runDupCount'),
  liveLeadsFeed: $('liveLeadsFeed'),
  btnGoToLeads: $('btnGoToLeads'),
  logBox: $('logBox'),
  btnClearLog: $('btnClearLog'),

  filteredCount: $('filteredCount'),
  btnClearFilters: $('btnClearFilters'),
  btnClearAll: $('btnClearAll'),
  searchFilter: $('searchFilter'),
  nicheFilter: $('nicheFilter'),
  cityFilter: $('cityFilter'),
  onlyWhatsappFilter: $('onlyWhatsappFilter'),
  onlyInstagramFilter: $('onlyInstagramFilter'),
  onlyBookingFilter: $('onlyBookingFilter'),
  bulkBar: $('bulkBar'),
  selectedCount: $('selectedCount'),
  btnBulkDelete: $('btnBulkDelete'),
  btnBulkCancel: $('btnBulkCancel'),
  selectAllCheckbox: $('selectAllCheckbox'),
  leadsTableBody: $('leadsTableBody'),
  paginationBar: $('paginationBar'),
  paginationInfo: $('paginationInfo'),
  btnPrevPage: $('btnPrevPage'),
  btnNextPage: $('btnNextPage'),

  jobsTableBody: $('jobsTableBody'),

  drawerBackdrop: $('drawerBackdrop'),
  leadDrawer: $('leadDrawer'),
  drawerNiche: $('drawerNiche'),
  drawerName: $('drawerName'),
  drawerBody: $('drawerBody'),
  btnCloseDrawer: $('btnCloseDrawer'),

  waModalBackdrop: $('waModalBackdrop'),
  waModal: $('waModal'),
  waTemplateInput: $('waTemplateInput'),
  btnCloseWaModal: $('btnCloseWaModal'),
  btnSaveWaTemplate: $('btnSaveWaTemplate'),
  btnResetWaTemplate: $('btnResetWaTemplate'),

  toastContainer: $('toastContainer')
};

/* ===== Utilidades ===== */
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  els.toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s';
    setTimeout(() => el.remove(), 220);
  }, 2600);
}

async function copyText(text, label = 'Copiado') {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    showToast(`${label} copiado!`, 'success');
  } catch {
    showToast('Não foi possível copiar automaticamente.', 'error');
  }
}

function formatIgHandle(url) {
  try {
    const u = new URL(url);
    const seg = u.pathname.split('/').filter(Boolean)[0];
    return seg ? `@${seg}` : 'Instagram';
  } catch {
    return 'Instagram';
  }
}

function formatBookingLabel(url) {
  if (!url) return '';
  const lower = url.toLowerCase();
  for (const [domain, label] of PLATFORM_NAMES) {
    if (lower.includes(domain)) return label;
  }
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Agendar';
  }
}

function buildWhatsAppHref(lead) {
  if (!lead.whatsapp_link) return '';
  const tpl = (state.waTemplate || '').trim();
  if (!tpl) return lead.whatsapp_link;

  const filled = tpl
    .replace(/\{nome\}/gi, lead.name || '')
    .replace(/\{nicho\}/gi, lead.niche || '')
    .replace(/\{cidade\}/gi, lead.city || '');

  try {
    const u = new URL(lead.whatsapp_link);
    u.searchParams.set('text', filled);
    return u.toString();
  } catch {
    return lead.whatsapp_link;
  }
}

function pct(part, total) {
  if (!total) return '0%';
  return `${Math.round((part / total) * 100)}%`;
}

/* ===== Tema Claro (Swiss Paper) / Escuro (Swiss Noir) ===== */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(STORAGE_KEYS.theme, theme);
  els.themeLabel.textContent = theme === 'dark' ? 'Modo Claro' : 'Modo Escuro';
}

applyTheme(localStorage.getItem(STORAGE_KEYS.theme) || 'light');

els.btnThemeToggle.addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(cur === 'dark' ? 'light' : 'dark');
});

/* ===== Navegação por Views ===== */
function switchView(viewName) {
  state.currentView = viewName;
  els.navItems.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `view-${viewName}`);
  });
  const meta = VIEW_META[viewName] || VIEW_META.extract;
  els.pageTitle.textContent = meta.title;
  els.pageSubtitle.textContent = meta.subtitle;
  els.sidebar.classList.remove('open');
}

els.navItems.forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

els.btnGoToLeads.addEventListener('click', () => switchView('leads'));
els.btnMobileMenu.addEventListener('click', () => els.sidebar.classList.toggle('open'));

/* ===== Cidades Recentes ===== */
function getRecentCities() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.recentCities) || '[]');
  } catch {
    return [];
  }
}

function saveRecentCity(city) {
  if (!city) return;
  const list = [city, ...getRecentCities().filter((c) => c.toLowerCase() !== city.toLowerCase())].slice(0, 6);
  localStorage.setItem(STORAGE_KEYS.recentCities, JSON.stringify(list));
  renderRecentCities();
}

function renderRecentCities() {
  const cities = getRecentCities();
  if (!cities.length) {
    els.recentCities.innerHTML = '';
    return;
  }
  els.recentCities.innerHTML = cities
    .map((c) => `<button type="button" class="city-chip" data-city="${escapeHtml(c)}">${escapeHtml(c)}</button>`)
    .join('');
}

els.recentCities.addEventListener('click', (e) => {
  const chip = e.target.closest('.city-chip');
  if (!chip) return;
  els.cityInput.value = chip.dataset.city;
  els.cityInput.focus();
});

renderRecentCities();

/* ===== Niche Cards & Qty Presets ===== */
function selectNicheCard(niche) {
  els.nicheSelect.value = niche;
  els.nicheCards.querySelectorAll('.niche-card').forEach((card) => {
    card.classList.toggle('active', card.dataset.niche === niche);
  });
}

els.nicheCards.addEventListener('click', (e) => {
  const card = e.target.closest('.niche-card');
  if (!card) return;
  selectNicheCard(card.dataset.niche);
});

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const qty = Number(btn.dataset.qty);
    els.maxResultsInput.value = qty;
    document.querySelectorAll('.preset-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });
});

els.maxResultsInput.addEventListener('input', () => {
  const val = Number(els.maxResultsInput.value);
  document.querySelectorAll('.preset-btn').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.qty) === val);
  });
});

/* ===== Timer da Extração ===== */
function startTimer() {
  if (state.timerInterval) return;
  if (!state.runStartTime) state.runStartTime = Date.now();
  state.timerInterval = setInterval(() => {
    const diff = Math.floor((Date.now() - state.runStartTime) / 1000);
    const mm = String(Math.floor(diff / 60)).padStart(2, '0');
    const ss = String(diff % 60).padStart(2, '0');
    els.elapsedTimer.textContent = `${mm}:${ss}`;
  }, 1000);
}

function stopTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
  state.runStartTime = null;
}

/* ===== Logs & Live Feed ===== */
function appendLog(entry) {
  const empty = els.logBox.querySelector('.log-empty');
  if (empty) empty.remove();

  const msg = String(entry.message || '');
  let cls = 'log-line';
  if (msg.includes('[+ Novo]') || msg.startsWith('Concluído')) cls += ' new';
  else if (msg.includes('[Duplicado')) cls += ' dup';
  else if (msg.includes('Erro') || msg.includes('[Aviso]')) cls += ' err';

  const div = document.createElement('div');
  div.className = cls;
  div.innerHTML = `<span class="log-time">[${escapeHtml(entry.time)}]</span>${escapeHtml(msg)}`;
  els.logBox.appendChild(div);
  els.logBox.scrollTop = els.logBox.scrollHeight;
}

els.btnClearLog.addEventListener('click', () => {
  els.logBox.innerHTML = '<div class="log-empty">Log limpo.</div>';
});

function pushLiveLeadCard(lead) {
  state.liveFeed.unshift(lead);
  if (state.liveFeed.length > 8) state.liveFeed.pop();
  renderLiveFeed();
}

function renderLiveFeed() {
  if (!state.liveFeed.length) {
    els.liveLeadsFeed.innerHTML =
      '<div class="empty-feed">Quando a extração começar, os estabelecimentos encontrados aparecerão aqui ao vivo.</div>';
    return;
  }

  els.liveLeadsFeed.innerHTML = state.liveFeed
    .map(
      (lead) => `
      <div class="live-lead-item" data-open-lead="${lead.id}">
        <div style="min-width:0">
          <div class="live-lead-title">${escapeHtml(lead.name)}</div>
          <div class="live-lead-sub">${escapeHtml(lead.phone || 'Sem telefone')} • ${escapeHtml(lead.city || '')}</div>
        </div>
        <div class="live-lead-tags">
          ${lead.is_whatsapp ? '<span class="dot-badge wa">Zap</span>' : ''}
          ${lead.instagram ? '<span class="dot-badge ig">IG</span>' : ''}
          ${lead.booking_link ? `<span class="dot-badge book">${escapeHtml(formatBookingLabel(lead.booking_link))}</span>` : ''}
        </div>
      </div>
    `
    )
    .join('');
}

els.liveLeadsFeed.addEventListener('click', (e) => {
  const item = e.target.closest('[data-open-lead]');
  if (!item) return;
  const id = Number(item.dataset.openLead);
  const lead = state.leads.find((l) => l.id === id) || state.liveFeed.find((l) => l.id === id);
  if (lead) openLeadDrawer(lead);
});

/* ===== Estado da Extração & KPIs ===== */
function renderRunState(run) {
  const running = Boolean(run.running);
  els.btnStart.disabled = running;
  els.btnStop.disabled = !running;
  els.statusBadge.className = `status-pill ${running ? 'running' : 'idle'}`;
  els.statusBadgeText.textContent = running ? 'EXTRAINDO' : 'PRONTO';
  els.sidebarLiveCard.classList.toggle('hidden', !running);

  if (running) {
    startTimer();
  } else {
    stopTimer();
  }

  if (els.progressTrack) {
    els.progressTrack.classList.toggle('scanning', running);
  }
  if (els.progressStepTag) {
    els.progressStepTag.textContent = running ? 'RUNNING' : run.current > 0 ? 'DONE' : 'STANDBY';
    els.progressStepTag.classList.toggle('active', running);
  }

  const pctVal = run.total > 0 && run.current > 0 ? Math.min(100, Math.round((run.current / run.total) * 100)) : running ? 8 : 0;
  els.progressBarFill.style.width = `${pctVal}%`;
  els.sidebarProgressFill.style.width = `${pctVal}%`;
  els.progressPercent.textContent = `${pctVal}%`;
  els.runAddedCount.textContent = run.added || 0;
  els.runDupCount.textContent = run.duplicates || 0;

  if (running) {
    const label = run.current > 0 ? `Extraindo ${run.current} de ${run.total}...` : `Buscando "${run.query}"...`;
    els.progressText.textContent = label;
    els.sidebarLiveText.textContent = label;
  } else if (run.current > 0) {
    els.progressText.textContent = `Última extração concluída (${run.current} processados).`;
  } else {
    els.progressText.textContent = 'Pronto para iniciar uma nova extração.';
  }

  if (Array.isArray(run.logs) && run.logs.length > 0 && els.logBox.children.length <= 1) {
    els.logBox.innerHTML = '';
    run.logs.forEach(appendLog);
  }
}

function animateNumber(el, target) {
  if (!el) return;
  const from = parseInt(el.textContent, 10) || 0;
  const to = Number(target) || 0;
  if (from === to) {
    el.textContent = to;
    return;
  }
  const duration = 320;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(from + (to - from) * eased);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function renderStats(stats) {
  const total = stats.total || 0;
  const wa = stats.with_whatsapp || 0;
  const ig = stats.with_instagram || 0;
  const book = stats.with_booking || 0;

  animateNumber(els.statTotal, total);
  els.navLeadsBadge.textContent = total;
  animateNumber(els.statWhatsapp, wa);
  els.statWhatsappPct.textContent = pct(wa, total);
  animateNumber(els.statInstagram, ig);
  els.statInstagramPct.textContent = pct(ig, total);
  animateNumber(els.statBooking, book);
  els.statBookingPct.textContent = pct(book, total);
  if (els.barWhatsapp) els.barWhatsapp.style.width = pct(wa, total);
  if (els.barInstagram) els.barInstagram.style.width = pct(ig, total);
  if (els.barBooking) els.barBooking.style.width = pct(book, total);

  const currentCity = els.cityFilter.value;
  const cities = stats.cities || [];
  els.cityFilter.innerHTML =
    '<option value="all">Todas as cidades</option>' +
    cities.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  if (cities.includes(currentCity)) {
    els.cityFilter.value = currentCity;
  }
}

/* ===== Filtros, Tabela & Paginação ===== */
function getFilterQueryString() {
  const params = new URLSearchParams();
  if (els.searchFilter.value.trim()) params.set('search', els.searchFilter.value.trim());
  if (els.nicheFilter.value !== 'all') params.set('niche', els.nicheFilter.value);
  if (els.cityFilter.value !== 'all') params.set('city', els.cityFilter.value);
  if (els.onlyWhatsappFilter.checked) params.set('onlyWhatsapp', '1');
  if (els.onlyInstagramFilter.checked) params.set('onlyWithInstagram', '1');
  if (els.onlyBookingFilter.checked) params.set('onlyWithBooking', '1');
  return params.toString();
}

function updateClearFiltersBtn() {
  const hasAny = Boolean(getFilterQueryString());
  els.btnClearFilters.classList.toggle('hidden', !hasAny);
}

function updateBulkBar() {
  const count = state.selectedIds.size;
  els.selectedCount.textContent = count;
  els.bulkBar.classList.toggle('hidden', count === 0);
}

function renderLeadsTable() {
  const leads = state.leads;
  els.filteredCount.textContent = leads.length;
  updateClearFiltersBtn();

  if (!leads.length) {
    els.leadsTableBody.innerHTML =
      '<tr><td colspan="7" class="empty-state-cell">Nenhum lead encontrado com os filtros atuais.</td></tr>';
    els.paginationBar.classList.add('hidden');
    els.selectAllCheckbox.checked = false;
    return;
  }

  const totalPages = Math.max(1, Math.ceil(leads.length / state.pageSize));
  if (state.filteredPage > totalPages) state.filteredPage = totalPages;

  const startIdx = (state.filteredPage - 1) * state.pageSize;
  const pageLeads = leads.slice(startIdx, startIdx + state.pageSize);

  els.leadsTableBody.innerHTML = pageLeads
    .map((lead) => {
      const checked = state.selectedIds.has(lead.id) ? 'checked' : '';
      const waHref = buildWhatsAppHref(lead);

      const phoneHtml = lead.phone
        ? `<div class="phone-cell">
            <span class="phone-copy-row">
              <span>${escapeHtml(lead.phone)}</span>
              <button class="copy-mini-btn" data-copy="${escapeHtml(lead.phone)}" data-copy-label="Telefone" title="Copiar telefone">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              </button>
            </span>
            ${
              waHref
                ? `<a class="pill-link pill-wa" href="${escapeHtml(waHref)}" target="_blank" rel="noopener">WhatsApp ↗</a>`
                : `<span class="muted">Telefone fixo</span>`
            }
          </div>`
        : '<span class="muted">—</span>';

      const socials = [];
      if (lead.instagram) {
        socials.push(
          `<a class="pill-link pill-ig" href="${escapeHtml(lead.instagram)}" target="_blank" rel="noopener">${escapeHtml(formatIgHandle(lead.instagram))} ↗</a>`
        );
      }
      if (lead.facebook) {
        socials.push(
          `<a class="pill-link pill-fb" href="${escapeHtml(lead.facebook)}" target="_blank" rel="noopener">Facebook ↗</a>`
        );
      }
      if (lead.tiktok) {
        socials.push(
          `<a class="pill-link pill-tt" href="${escapeHtml(lead.tiktok)}" target="_blank" rel="noopener">TikTok ↗</a>`
        );
      }
      const socialHtml = socials.length
        ? `<div class="social-stack">${socials.join('')}</div>`
        : '<span class="muted">—</span>';

      const bookingHtml = lead.booking_link
        ? `<a class="pill-link pill-book" href="${escapeHtml(lead.booking_link)}" target="_blank" rel="noopener">${escapeHtml(formatBookingLabel(lead.booking_link))} ↗</a>`
        : '<span class="muted">—</span>';

      return `
        <tr>
          <td class="col-check">
            <input type="checkbox" class="row-check" data-id="${lead.id}" ${checked} />
          </td>
          <td>
            <button type="button" class="lead-name-btn" data-open-lead="${lead.id}">${escapeHtml(lead.name)}</button>
            <div class="lead-tags">
              ${lead.niche ? `<span class="tag-pill">${escapeHtml(lead.niche)}</span>` : ''}
              ${lead.city ? `<span class="tag-pill">${escapeHtml(lead.city)}</span>` : ''}
            </div>
          </td>
          <td>${phoneHtml}</td>
          <td>${socialHtml}</td>
          <td>${bookingHtml}</td>
          <td>
            <div class="address-text" title="${escapeHtml(lead.address || '')}">
              ${lead.address ? escapeHtml(lead.address) : '<span class="muted">—</span>'}
            </div>
          </td>
          <td class="col-actions">
            <div class="row-actions">
              <button class="action-btn" data-open-lead="${lead.id}" title="Ver detalhes">Ver</button>
              <button class="action-btn del" data-delete-id="${lead.id}" title="Excluir lead">✕</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  // Paginação
  if (leads.length > state.pageSize) {
    els.paginationBar.classList.remove('hidden');
    const endIdx = Math.min(startIdx + state.pageSize, leads.length);
    els.paginationInfo.textContent = `Mostrando ${startIdx + 1}–${endIdx} de ${leads.length} leads (página ${state.filteredPage} de ${totalPages})`;
    els.btnPrevPage.disabled = state.filteredPage <= 1;
    els.btnNextPage.disabled = state.filteredPage >= totalPages;
  } else {
    els.paginationBar.classList.add('hidden');
  }

  els.selectAllCheckbox.checked = pageLeads.length > 0 && pageLeads.every((l) => state.selectedIds.has(l.id));
  updateBulkBar();
}

/* ===== Drawer de Detalhes do Lead ===== */
function openLeadDrawer(lead) {
  els.drawerNiche.textContent = `${lead.niche || 'Lead'}${lead.city ? ' • ' + lead.city : ''}`;
  els.drawerName.textContent = lead.name || 'Sem nome';

  const waHref = buildWhatsAppHref(lead);

  els.drawerBody.innerHTML = `
    <div class="detail-card">
      <span class="detail-label">Telefone / WhatsApp</span>
      <span class="detail-value">${escapeHtml(lead.phone || 'Não informado')}</span>
      <div class="detail-actions">
        ${waHref ? `<a class="btn btn-success btn-sm" href="${escapeHtml(waHref)}" target="_blank" rel="noopener">Abrir WhatsApp ↗</a>` : ''}
        ${lead.phone ? `<button class="btn btn-secondary btn-sm" data-copy="${escapeHtml(lead.phone)}" data-copy-label="Telefone">Copiar número</button>` : ''}
      </div>
    </div>

    <div class="detail-card">
      <span class="detail-label">Link de Agendamento</span>
      <span class="detail-value">${lead.booking_link ? escapeHtml(lead.booking_link) : '<span class="muted">Não encontrado</span>'}</span>
      ${
        lead.booking_link
          ? `<div class="detail-actions">
              <a class="btn btn-primary btn-sm" href="${escapeHtml(lead.booking_link)}" target="_blank" rel="noopener">Abrir ${escapeHtml(formatBookingLabel(lead.booking_link))} ↗</a>
              <button class="btn btn-secondary btn-sm" data-copy="${escapeHtml(lead.booking_link)}" data-copy-label="Link de agendamento">Copiar link</button>
            </div>`
          : ''
      }
    </div>

    <div class="detail-card">
      <span class="detail-label">Redes Sociais</span>
      <div class="detail-actions">
        ${lead.instagram ? `<a class="pill-link pill-ig" href="${escapeHtml(lead.instagram)}" target="_blank" rel="noopener">${escapeHtml(formatIgHandle(lead.instagram))} ↗</a>` : ''}
        ${lead.facebook ? `<a class="pill-link pill-fb" href="${escapeHtml(lead.facebook)}" target="_blank" rel="noopener">Facebook ↗</a>` : ''}
        ${lead.tiktok ? `<a class="pill-link pill-tt" href="${escapeHtml(lead.tiktok)}" target="_blank" rel="noopener">TikTok ↗</a>` : ''}
        ${!lead.instagram && !lead.facebook && !lead.tiktok ? '<span class="muted">Nenhuma rede social encontrada</span>' : ''}
      </div>
    </div>

    <div class="detail-card">
      <span class="detail-label">Endereço</span>
      <span class="detail-value">${escapeHtml(lead.address || 'Não informado')}</span>
      <div class="detail-actions">
        ${lead.address ? `<button class="btn btn-secondary btn-sm" data-copy="${escapeHtml(lead.address)}" data-copy-label="Endereço">Copiar endereço</button>` : ''}
        ${lead.maps_url ? `<a class="btn btn-ghost btn-sm" href="${escapeHtml(lead.maps_url)}" target="_blank" rel="noopener">Ver no Google Maps ↗</a>` : ''}
      </div>
    </div>

    ${
      lead.website
        ? `<div class="detail-card">
            <span class="detail-label">Site Oficial</span>
            <span class="detail-value">${escapeHtml(lead.website)}</span>
            <div class="detail-actions">
              <a class="btn btn-ghost btn-sm" href="${escapeHtml(lead.website)}" target="_blank" rel="noopener">Abrir site ↗</a>
            </div>
          </div>`
        : ''
    }

    <div class="detail-card">
      <span class="detail-label">Metadados</span>
      <span class="detail-value muted">Busca: ${escapeHtml(lead.search_query || '—')} • Extraído em ${escapeHtml(lead.created_at || '—')}</span>
    </div>
  `;

  els.drawerBackdrop.classList.remove('hidden');
  els.leadDrawer.classList.remove('hidden');
}

function closeLeadDrawer() {
  els.drawerBackdrop.classList.add('hidden');
  els.leadDrawer.classList.add('hidden');
}

els.btnCloseDrawer.addEventListener('click', closeLeadDrawer);
els.drawerBackdrop.addEventListener('click', closeLeadDrawer);
els.drawerBody.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-copy]');
  if (btn) copyText(btn.dataset.copy, btn.dataset.copyLabel);
});

/* ===== Modal Mensagem WhatsApp ===== */
function openWaModal() {
  els.waTemplateInput.value = state.waTemplate;
  els.waModalBackdrop.classList.remove('hidden');
  els.waModal.classList.remove('hidden');
}

function closeWaModal() {
  els.waModalBackdrop.classList.add('hidden');
  els.waModal.classList.add('hidden');
}

els.btnWaTemplate.addEventListener('click', openWaModal);
els.btnCloseWaModal.addEventListener('click', closeWaModal);
els.waModalBackdrop.addEventListener('click', closeWaModal);

els.btnSaveWaTemplate.addEventListener('click', () => {
  state.waTemplate = els.waTemplateInput.value.trim();
  localStorage.setItem(STORAGE_KEYS.waTemplate, state.waTemplate);
  closeWaModal();
  renderLeadsTable();
  showToast('Mensagem do WhatsApp salva!', 'success');
});

els.btnResetWaTemplate.addEventListener('click', () => {
  state.waTemplate = '';
  els.waTemplateInput.value = '';
  localStorage.removeItem(STORAGE_KEYS.waTemplate);
  closeWaModal();
  renderLeadsTable();
  showToast('Mensagem automática removida.', 'info');
});

/* ===== Histórico ===== */
function renderJobs(jobs) {
  els.navJobsBadge.textContent = (jobs || []).length;
  if (!jobs || !jobs.length) {
    els.jobsTableBody.innerHTML =
      '<tr><td colspan="7" class="empty-state-cell">Nenhuma extração realizada ainda.</td></tr>';
    return;
  }

  const statusLabels = {
    running: 'Em andamento',
    completed: 'Concluída',
    stopped: 'Interrompida',
    error: 'Erro'
  };

  els.jobsTableBody.innerHTML = jobs
    .map(
      (j) => `
      <tr>
        <td style="white-space:nowrap">${escapeHtml(j.started_at)}</td>
        <td><strong>${escapeHtml(j.query)}</strong></td>
        <td><span class="tag-pill">${escapeHtml(statusLabels[j.status] || j.status)}</span></td>
        <td>${j.found_count || 0}</td>
        <td style="color:#34d399;font-weight:700">${j.new_count || 0}</td>
        <td>${j.duplicate_count || 0}</td>
        <td class="col-actions">
          <button class="action-btn" data-repeat-niche="${escapeHtml(j.niche)}" data-repeat-city="${escapeHtml(j.city)}" data-repeat-max="${j.max_results || 30}">
            Repetir
          </button>
        </td>
      </tr>
    `
    )
    .join('');
}

els.jobsTableBody.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-repeat-niche]');
  if (!btn) return;
  const niche = btn.dataset.repeatNiche;
  const city = btn.dataset.repeatCity;
  const max = btn.dataset.repeatMax;
  if (niche && niche !== 'Personalizado') selectNicheCard(niche);
  if (city && city !== 'Personalizado') els.cityInput.value = city;
  if (max) els.maxResultsInput.value = max;
  switchView('extract');
  showToast('Busca carregada! Clique em Iniciar Extração.', 'info');
});

/* ===== API & SSE ===== */
async function fetchLeads() {
  try {
    const qs = getFilterQueryString();
    const res = await fetch(apiUrl(`/api/leads${qs ? '?' + qs : ''}`));
    if (!res.ok) return;
    const data = await res.json();
    state.leads = data.leads || [];
    renderLeadsTable();
  } catch {
    // Backend offline (ex: painel na Vercel aguardando motor local ou nuvem)
  }
}

async function fetchInitialStatus() {
  try {
    const res = await fetch(apiUrl('/api/status'));
    if (!res.ok) return;
    const data = await res.json();
    renderRunState(data.run || {});
    renderStats(data.stats || {});
    renderJobs(data.jobs || []);
  } catch {
    els.statusBadgeText.textContent = 'MOTOR OFFLINE';
    els.progressText.textContent =
      'Motor extrator desconectado. Inicie o iniciar.bat local ou conecte uma URL de servidor (Railway/Render).';
  }
}

function connectSSE() {
  const evtSource = new EventSource(apiUrl('/api/events'));

  evtSource.addEventListener('state', (e) => {
    renderRunState(JSON.parse(e.data));
  });

  evtSource.addEventListener('log', (e) => {
    appendLog(JSON.parse(e.data));
  });

  evtSource.addEventListener('progress_collect', (e) => {
    const p = JSON.parse(e.data);
    const txt = `Coletando lista no Maps: ${p.collected}/${p.target}...`;
    els.progressText.textContent = txt;
    els.sidebarLiveText.textContent = txt;
  });

  evtSource.addEventListener('progress', (e) => {
    const p = JSON.parse(e.data);
    const pctVal = p.total > 0 ? Math.min(100, Math.round((p.current / p.total) * 100)) : 0;
    els.progressBarFill.style.width = `${pctVal}%`;
    els.sidebarProgressFill.style.width = `${pctVal}%`;
    els.progressPercent.textContent = `${pctVal}%`;
    els.progressText.textContent = `Extraindo ${p.current}/${p.total}: ${p.name}`;
    els.sidebarLiveText.textContent = `${p.current}/${p.total} • ${p.name}`;
    els.runAddedCount.textContent = p.added || 0;
    els.runDupCount.textContent = p.duplicates || 0;
  });

  evtSource.addEventListener('lead', (e) => {
    const lead = JSON.parse(e.data);
    pushLiveLeadCard(lead);
    fetchLeads();
  });

  evtSource.addEventListener('stats', (e) => {
    renderStats(JSON.parse(e.data));
  });

  evtSource.addEventListener('jobs', (e) => {
    renderJobs(JSON.parse(e.data));
  });
}

/* ===== Eventos de Formulário & Ações ===== */
els.extractForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.logBox.innerHTML = '';
  state.liveFeed = [];
  renderLiveFeed();
  state.runStartTime = Date.now();
  els.elapsedTimer.textContent = '00:00';

  const city = els.cityInput.value.trim();
  if (city) saveRecentCity(city);

  const payload = {
    niche: els.nicheSelect.value,
    city,
    customQuery: els.customQueryInput.value.trim(),
    maxResults: Number(els.maxResultsInput.value) || 30,
    enrichWebsites: els.enrichCheckbox.checked,
    deepSearch: els.deepSearchCheckbox.checked,
    headless: els.headlessCheckbox.checked
  };

  const res = await fetch(apiUrl('/api/extract/start'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'Erro ao iniciar extração.', 'error');
    return;
  }
  showToast(`Extração iniciada: ${data.query}`, 'success');
});

els.btnStop.addEventListener('click', async () => {
  await fetch(apiUrl('/api/extract/stop'), { method: 'POST' });
  showToast('Parando extração com segurança...', 'info');
});

els.btnExportXlsx.addEventListener('click', () => {
  const qs = getFilterQueryString();
  window.location.href = apiUrl(`/api/export/xlsx${qs ? '?' + qs : ''}`);
  showToast('Gerando planilha Excel (.xlsx)...', 'success');
});

els.btnExportCsv.addEventListener('click', () => {
  const qs = getFilterQueryString();
  window.location.href = apiUrl(`/api/export/csv${qs ? '?' + qs : ''}`);
  showToast('Gerando arquivo CSV...', 'success');
});

els.btnClearAll.addEventListener('click', async () => {
  if (!confirm('Tem certeza que deseja apagar TODOS os leads salvos na base local?')) return;
  const res = await fetch(apiUrl('/api/leads'), { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json();
    showToast(err.error || 'Não foi possível limpar a base.', 'error');
    return;
  }
  state.selectedIds.clear();
  fetchLeads();
  showToast('Base de leads limpa.', 'info');
});

els.btnClearFilters.addEventListener('click', () => {
  els.searchFilter.value = '';
  els.nicheFilter.value = 'all';
  els.cityFilter.value = 'all';
  els.onlyWhatsappFilter.checked = false;
  els.onlyInstagramFilter.checked = false;
  els.onlyBookingFilter.checked = false;
  state.filteredPage = 1;
  fetchLeads();
});

els.leadsTableBody.addEventListener('click', async (e) => {
  const copyBtn = e.target.closest('[data-copy]');
  if (copyBtn) {
    copyText(copyBtn.dataset.copy, copyBtn.dataset.copyLabel);
    return;
  }

  const openBtn = e.target.closest('[data-open-lead]');
  if (openBtn) {
    const id = Number(openBtn.dataset.openLead);
    const lead = state.leads.find((l) => l.id === id);
    if (lead) openLeadDrawer(lead);
    return;
  }

  const delBtn = e.target.closest('[data-delete-id]');
  if (delBtn) {
    const id = Number(delBtn.dataset.deleteId);
    await fetch(apiUrl(`/api/leads/${id}`), { method: 'DELETE' });
    state.selectedIds.delete(id);
    fetchLeads();
    showToast('Lead removido.', 'info');
    return;
  }

  const check = e.target.closest('.row-check');
  if (check) {
    const id = Number(check.dataset.id);
    if (check.checked) state.selectedIds.add(id);
    else state.selectedIds.delete(id);
    updateBulkBar();
  }
});

els.selectAllCheckbox.addEventListener('change', () => {
  const checks = els.leadsTableBody.querySelectorAll('.row-check');
  checks.forEach((c) => {
    const id = Number(c.dataset.id);
    c.checked = els.selectAllCheckbox.checked;
    if (c.checked) state.selectedIds.add(id);
    else state.selectedIds.delete(id);
  });
  updateBulkBar();
});

els.btnBulkCancel.addEventListener('click', () => {
  state.selectedIds.clear();
  renderLeadsTable();
});

els.btnBulkDelete.addEventListener('click', async () => {
  const ids = Array.from(state.selectedIds);
  if (!ids.length) return;
  if (!confirm(`Excluir ${ids.length} lead(s) selecionado(s)?`)) return;
  await Promise.all(ids.map((id) => fetch(apiUrl(`/api/leads/${id}`), { method: 'DELETE' })));
  state.selectedIds.clear();
  fetchLeads();
  showToast(`${ids.length} lead(s) excluído(s).`, 'info');
});

els.btnPrevPage.addEventListener('click', () => {
  if (state.filteredPage > 1) {
    state.filteredPage -= 1;
    renderLeadsTable();
  }
});

els.btnNextPage.addEventListener('click', () => {
  state.filteredPage += 1;
  renderLeadsTable();
});

let searchTimer;
els.searchFilter.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.filteredPage = 1;
    fetchLeads();
  }, 220);
});

[
  els.nicheFilter,
  els.cityFilter,
  els.onlyWhatsappFilter,
  els.onlyInstagramFilter,
  els.onlyBookingFilter
].forEach((el) =>
  el.addEventListener('change', () => {
    state.filteredPage = 1;
    fetchLeads();
  })
);

// Tecla ESC fecha drawer e modal
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeLeadDrawer();
    closeWaModal();
  }
});

// Inicialização
fetchInitialStatus();
fetchLeads();
connectSSE();
