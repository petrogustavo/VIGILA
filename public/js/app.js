// public/js/app.js
// SPA sin frameworks: router por hash + fetch a nuestra propia API (/api/*),
// que a su vez consulta en vivo los datasets oficiales de SECOP II.

const app = document.getElementById('app');

const EJEMPLOS = [
  'mantenimiento de colegios en Bogotá',
  'contratos superiores a 500 millones',
  'compra de computadores',
  'interventoría vías',
  'suministro de alimentos',
];

function fmtCOP(v) {
  const n = Number(v);
  if (v === null || v === undefined || v === '' || Number.isNaN(n)) return 'No disponible';
  return n.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
}
function fmtFecha(v) {
  if (!v) return 'No disponible';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleDateString('es-CO', { year: 'numeric', month: 'short', day: 'numeric' });
}
function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}


const STORAGE_KEYS = { tracked: 'vigila-tracked-v1', compare: 'vigila-compare-v1' };

function readStore(key, fallback = []) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') || fallback; } catch (_) { return fallback; }
}
function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; }
}
function processSnapshot(p, contrato = null) {
  return {
    estado: p.estado || null,
    valorEstimado: p.valorEstimado || null,
    valorAdjudicado: p.valorAdjudicado || null,
    proveedor: p.proveedorAdjudicado || contrato?.proveedor || null,
    nitProveedor: p.nitProveedorAdjudicado || contrato?.nitProveedor || null,
    fechaAdjudicacion: p.fechaAdjudicacion || null,
    modalidad: p.modalidad || null,
    valorContrato: contrato?.valorContrato || null,
    valorPagado: contrato?.valorPagado || null,
    estadoContrato: contrato?.estado || null,
    fechaInicioContrato: contrato?.fechaInicio || null,
    fechaFinContrato: contrato?.fechaFin || null,
  };
}
function saveTracked(p) {
  if (!p?.idProceso) return false;
  const list = readStore(STORAGE_KEYS.tracked);
  const item = {
    id: String(p.idProceso),
    objeto: p.objeto || 'Proceso sin nombre',
    entidad: p.entidad || 'Entidad no disponible',
    urlProceso: p.urlProceso || null,
    snapshot: processSnapshot(p),
    lastCheckedAt: new Date().toISOString(),
    changes: [],
  };
  const index = list.findIndex(x => x.id === item.id);
  if (index >= 0) list[index] = { ...list[index], ...item, changes: list[index].changes || [] };
  else list.unshift(item);
  return writeStore(STORAGE_KEYS.tracked, list.slice(0, 100));
}
function toggleCompare(p) {
  if (!p?.idProceso) return { ok: false, message: 'Este registro no tiene identificador de proceso.' };
  const list = readStore(STORAGE_KEYS.compare);
  const id = String(p.idProceso);
  const index = list.findIndex(x => x.id === id);
  if (index >= 0) {
    list.splice(index, 1);
    writeStore(STORAGE_KEYS.compare, list);
    return { ok: true, added: false, count: list.length };
  }
  if (list.length >= 3) return { ok: false, message: 'Puedes comparar hasta 3 procesos a la vez. Quita uno para agregar otro.' };
  list.push(id);
  writeStore(STORAGE_KEYS.compare, list);
  return { ok: true, added: true, count: list.length };
}
function wireProcessActions(container) {
  container.querySelectorAll('[data-track-process]').forEach(button => {
    button.addEventListener('click', () => {
      const card = button.closest('[data-process-card]');
      let p;
      try { p = JSON.parse(decodeURIComponent(card.dataset.processCard)); } catch (_) { return; }
      if (saveTracked(p)) {
        button.textContent = '✓ En seguimiento';
        button.classList.add('is-active');
      } else button.textContent = 'No se pudo guardar';
    });
  });
  container.querySelectorAll('[data-compare-process]').forEach(button => {
    button.addEventListener('click', () => {
      const card = button.closest('[data-process-card]');
      let p;
      try { p = JSON.parse(decodeURIComponent(card.dataset.processCard)); } catch (_) { return; }
      const result = toggleCompare(p);
      if (!result.ok) { button.title = result.message; button.textContent = 'Límite alcanzado'; return; }
      button.textContent = result.added ? '✓ En comparador' : '+ Comparar';
      button.classList.toggle('is-active', result.added);
      updateCompareNav();
    });
  });
}
function updateCompareNav() {
  const link = document.getElementById('compare-nav');
  if (link) {
    const count = readStore(STORAGE_KEYS.compare).length;
    link.textContent = count ? `Comparar (${count})` : 'Comparar';
  }
}

const apiCache = new Map();
async function api(path) {
  const now = Date.now();
  const cached = apiCache.get(path);
  if (cached && cached.expiresAt > now) return cached.promise || cached.data;
  const promise = (async () => {
    const res = await fetch(path, { headers: { Accept: 'application/json' } });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
    apiCache.set(path, { data, expiresAt: Date.now() + 30_000 });
    if (apiCache.size > 40) apiCache.delete(apiCache.keys().next().value);
    return data;
  })();
  apiCache.set(path, { promise, expiresAt: now + 30_000 });
  try { return await promise; } catch (error) { apiCache.delete(path); throw error; }
}


// ---------------- Preferencias visuales ----------------
const THEME_KEY = 'vigila-theme';

function systemTheme() {
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme, save = false) {
  const selected = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = selected;
  const button = document.getElementById('theme-toggle');
  const icon = document.getElementById('theme-toggle-icon');
  const label = document.getElementById('theme-toggle-label');
  if (button) {
    button.setAttribute('aria-checked', String(selected === 'dark'));
    button.setAttribute('aria-pressed', String(selected === 'dark'));
    button.setAttribute('aria-label', selected === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    button.title = selected === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
  }
  if (icon) icon.innerHTML = `<i data-lucide="${selected === 'dark' ? 'sun' : 'moon'}"></i>`;
  if (label) label.textContent = selected === 'dark' ? 'Claro' : 'Oscuro';
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.content = selected === 'dark' ? '#121712' : '#f7f8f5';
  if (save) {
    try { localStorage.setItem(THEME_KEY, selected); } catch (_) {}
  }
  refreshIcons(icon || app);
}

function refreshIcons(root = app) {
  if (window.lucide && root) window.lucide.createIcons({ root });
}

function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch (_) {}
  applyTheme(saved || systemTheme());
  const button = document.getElementById('theme-toggle');
  if (button) button.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next, true);
  });
  if (window.matchMedia) {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const followSystem = () => {
      let preference = null;
      try { preference = localStorage.getItem(THEME_KEY); } catch (_) {}
      if (!preference) applyTheme(systemTheme());
    };
    if (media.addEventListener) media.addEventListener('change', followSystem);
    else if (media.addListener) media.addListener(followSystem);
  }
}

initTheme();

// ---------------- Router ----------------

function parseHash() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const [route, queryStr] = hash.split('?');
  const params = new URLSearchParams(queryStr || '');
  return { route: route.replace(/\/$/, '') || '/', params };
}

window.addEventListener('hashchange', render);
window.addEventListener('DOMContentLoaded', render);

function render() {
  updateCompareNav();
  const { route, params } = parseHash();
  if (route === '/' ) return viewHome();
  if (route === '/buscar') return viewBuscar(params);
  if (route === '/datos') return viewBuscar(params);
  if (route.startsWith('/proceso/')) return viewProceso(decodeURIComponent(route.split('/proceso/')[1]));
  if (route === '/contratista') return viewContratista(params);
  if (route === '/entidad') return viewEntidad(params);
  if (route === '/alertas' || route === '/vigilancias') return viewAlertas();
  if (route === '/comparar') return viewComparar();
  if (route === '/acerca') return viewAcerca();
  app.innerHTML = `<div class="error-box">Página no encontrada.</div>`;
}

// ---------------- Vistas ----------------


function skeletonMarkup(type = 'cards', count = 3) {
  const line = (width = '100%') => `<span class="skeleton-line" style="--skeleton-width:${width}"></span>`;
  if (type === 'stats') return `<div class="skeleton-stats" aria-hidden="true">${Array.from({length:3},()=>`<div class="skeleton-stat"><span class="skeleton-line" style="--skeleton-width:55%"></span><span class="skeleton-line skeleton-line-lg" style="--skeleton-width:72%"></span><span class="skeleton-line" style="--skeleton-width:42%"></span></div>`).join('')}</div><div class="skeleton-panel" aria-hidden="true"><span class="skeleton-line" style="--skeleton-width:38%"></span>${Array.from({length:5},(_,i)=>`<div class="skeleton-chart-row">${line('24%')}<span class="skeleton-track"><i style="width:${82-i*11}%"></i></span>${line('8%')}</div>`).join('')}</div>`;
  if (type === 'detail') return `<div class="skeleton-detail" aria-hidden="true"><div class="skeleton-heading">${line('22%')}${line('78%')}${line('36%')}</div><div class="skeleton-panel"><span class="skeleton-line" style="--skeleton-width:20%"></span><div class="skeleton-stats">${Array.from({length:4},()=>`<div class="skeleton-stat">${line('45%')}${line('78%')}</div>`).join('')}</div></div><div class="skeleton-panel">${line('28%')}${line('96%')}${line('88%')}${line('72%')}</div></div>`;
  if (type === 'compare') return `<div class="skeleton-compare" aria-hidden="true">${Array.from({length:Math.max(2,count)},()=>`<div class="skeleton-panel">${line('45%')}${line('88%')}${line('72%')}${line('94%')}${line('64%')}</div>`).join('')}</div>`;
  return `<div class="skeleton-list" aria-hidden="true">${Array.from({length:count},()=>`<div class="skeleton-card"><div class="skeleton-card-head">${line('22%')}${line('38%')}</div>${line('92%')}${line('76%')}<div class="skeleton-card-foot">${line('18%')}${line('24%')}${line('16%')}</div></div>`).join('')}</div>`;
}

function loadingMarkup(type = 'cards', count = 3, label = 'Cargando información') {
  return `<div class="skeleton-loading">${skeletonMarkup(type, count)}<span class="sr-only">${label}…</span></div>`;
}

function showSkeleton(target, type = 'cards', count = 3, label = 'Cargando información') {
  if (!target) return;
  target.setAttribute('aria-busy', 'true');
  target.setAttribute('aria-label', label);
  target.innerHTML = loadingMarkup(type, count, label);
}

function clearSkeleton(target) {
  if (target) target.removeAttribute('aria-busy');
}

function viewHome() {
  app.innerHTML = `
    <section class="hero hero-live grid grid-cols-1 lg:grid-cols-2 gap-8">
      <div class="hero-main">
        <span class="eyebrow">Veeduría ciudadana · Colombia</span>
        <h1>Lo público merece estar <em>a la vista.</em></h1>
        <p>Los datos de contratación del Estado, convertidos en herramientas para entender, comparar y hacer seguimiento.</p>
        <form id="home-search" class="search-box">
          <input type="text" name="q" placeholder="Busca contratos, obras, compras o servicios…" aria-label="Qué quieres investigar" />
          <button type="submit">Explorar <span aria-hidden="true">↗</span></button>
        </form>
        <div class="chips" aria-label="Búsquedas sugeridas">
          ${EJEMPLOS.map((e) => `<button type="button" class="chip" data-q="${esc(e)}">${esc(e)}</button>`).join('')}
        </div>
      </div>
      <aside class="hero-art" aria-label="Datos públicos en movimiento">
        <div class="art-orbit orbit-one"></div><div class="art-orbit orbit-two"></div>
        <div class="art-core"><span class="art-mark">V.</span><strong>DATOS<br/>ABIERTOS</strong><small>SECOP II · COLOMBIA</small></div>
        <span class="art-tag tag-top">01 / EXPLORAR</span>
        <span class="art-tag tag-bottom">02 / COMPARAR</span>
        <span class="art-spark spark-one">✳</span><span class="art-spark spark-two">+</span>
      </aside>
    </section>

    <section class="home-intro">
      <div>
        <span class="section-kicker">Una mirada más clara</span>
        <h2>Investiga desde donde quieras empezar.</h2>
      </div>
      <p>Información pública, organizada para que cualquier persona pueda consultarla y hacer mejores preguntas.</p>
    </section>

    <section class="home-tools grid grid-cols-1 md:grid-cols-3 gap-4" aria-label="Herramientas de investigación">
      <a class="tool-card" href="#/datos">
        <span class="tool-icon" aria-hidden="true"><i data-lucide="search"></i></span>
        <h3>Explorar procesos</h3>
        <p>Encuentra procesos de contratación por palabra clave, entidad, ubicación, modalidad o valor.</p>
        <span class="tool-arrow">Abrir buscador ↗</span>
      </a>
      <a class="tool-card" href="#/entidad">
        <span class="tool-icon" aria-hidden="true"><i data-lucide="landmark"></i></span>
        <h3>Consultar entidades</h3>
        <p>Revisa la actividad contractual de una entidad pública y conoce sus procesos publicados.</p>
        <span class="tool-arrow">Ver entidades ↗</span>
      </a>
      <a class="tool-card" href="#/contratista">
        <span class="tool-icon" aria-hidden="true"><i data-lucide="building-2"></i></span>
        <h3>Consultar contratistas</h3>
        <p>Explora contratos asociados a un proveedor y las entidades con las que ha contratado.</p>
        <span class="tool-arrow">Ver contratistas ↗</span>
      </a>
    </section>

    <section class="insight-panel" id="home-pulse">
      <div class="insight-heading">
        <div><span class="section-kicker">Una ventana a los datos</span><h2>El pulso de la contratación.</h2><p>Una muestra de los procesos publicados más recientemente en SECOP II.</p></div>
        <span class="freshness"><i></i> Consulta al abrir</span>
      </div>
      <div id="pulse-content" class="pulse-content"></div>
      <p class="insight-footnote">La muestra refleja solo los registros devueltos por esta consulta. No representa el total de la contratación pública colombiana.</p>
    </section>
    <section class="feature-strip">
      <a href="#/comparar" class="feature-link"><span class="feature-symbol"><i data-lucide="scale"></i></span><span><strong>Compara procesos</strong><small>Contrasta valores, entidades y modalidades.</small></span><b>↗</b></a>
      <a href="#/alertas" class="feature-link"><span class="feature-symbol"><i data-lucide="radar"></i></span><span><strong>Activa tu radar</strong><small>Guarda procesos y revisa cambios publicados.</small></span><b>↗</b></a>
      <a href="#/acerca" class="feature-link"><span class="feature-symbol"><i data-lucide="book-open-check"></i></span><span><strong>Investiga con contexto</strong><small>Conoce las fuentes y los límites de los datos.</small></span><b>↗</b></a>
    </section>
    <section class="section" style="margin-top:18px;">
      <span class="section-kicker">Transparencia ante todo</span>
      <h2 style="margin-top:9px;">Datos para investigar, no para prejuzgar.</h2>
      <p class="meta" style="max-width:760px;font-size:.88rem;">VIGILA presenta información pública como punto de partida para la participación ciudadana. Los datos pueden estar incompletos o cambiar; verifica siempre los documentos y registros en SECOP antes de sacar conclusiones.</p>
      <div class="card-actions">
        <a class="btn-link" href="#/acerca">Conoce cómo funciona VIGILA ↗</a>
        <a class="btn-link" href="#/alertas">Ver seguimientos ↗</a>
      </div>
    </section>
  `;
  refreshIcons(app);
  document.getElementById('home-search').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = new FormData(e.target).get('q');
    location.hash = `#/buscar?q=${encodeURIComponent(q)}`;
  });
  updateCompareNav();
  loadHomePulse();
  document.querySelectorAll('.chip[data-q]').forEach((chip) => {
    chip.addEventListener('click', () => {
      location.hash = `#/buscar?q=${encodeURIComponent(chip.dataset.q)}`;
    });
  });

  async function loadHomePulse() {
    const box = document.getElementById('pulse-content');
    showSkeleton(box, 'stats', 3, 'Cargando estadísticas de contratación');
    try {
      const data = await api('/api/buscar?page=1&pageSize=20');
      const rows = data.resultados || [];
      const amount = rows.reduce((sum, row) => sum + (Number(row.valorEstimado || row.valorAdjudicado) || 0), 0);
      const departments = {};
      rows.forEach(row => {
        const name = row.departamento || 'Sin departamento informado';
        departments[name] = (departments[name] || 0) + 1;
      });
      const top = Object.entries(departments).sort((a,b) => b[1]-a[1]).slice(0,5);
      clearSkeleton(box);
      const max = Math.max(1, ...top.map(([,count]) => count));
      box.innerHTML = `
        <div class="pulse-stat-grid">
          <div class="pulse-stat"><small>Registros consultados</small><strong>${rows.length}</strong><span>procesos recientes</span></div>
          <div class="pulse-stat"><small>Suma estimada</small><strong>${fmtCOP(amount)}</strong><span>solo esta muestra</span></div>
          <div class="pulse-stat"><small>Departamentos</small><strong>${Object.keys(departments).length}</strong><span>con datos en la muestra</span></div>
        </div>
        <div class="department-chart"><div class="chart-title"><strong>Distribución territorial</strong><span>Procesos por departamento · muestra visible</span></div>
          ${top.map(([name,count]) => `<div class="department-row"><span>${esc(name)}</span><div class="department-track"><i style="width:${Math.round(count/max*100)}%"></i></div><b>${count}</b></div>`).join('') || '<p class="meta">No hay departamentos disponibles en esta consulta.</p>'}
        </div>
        <div class="pulse-source">Fuente: ${esc(data.fuente || 'SECOP II · Datos Abiertos Colombia')} · Consultado ${new Date().toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'})}</div>
      `;
    } catch (error) {
      box.innerHTML = `<div class="pulse-error">No pudimos consultar los datos en este momento. Puedes seguir explorando desde el buscador. <a href="#/buscar">Abrir buscador ↗</a></div>`;
    }
  }
}

function viewBuscar(params) {
  const q = (params.get('q') || '').trim();
  app.innerHTML = `
    <section class="page-heading compact-page-heading">
      <span class="section-kicker">Explorador de contratación pública</span>
      <h1>Procesos</h1>
      <p>Busca procesos publicados en SECOP II. Abre cualquiera para consultar su expediente completo.</p>
    </section>
    <form id="search-form" class="search-box feed-search">
      <input type="search" name="q" value="${esc(q)}" placeholder="Busca por objeto, entidad, palabra clave o número de proceso…" aria-label="Buscar procesos" />
      <button type="submit">Buscar</button>
    </form>
    <div class="feed-caption"><span id="feed-count">Cargando procesos…</span><span>Información pública · SECOP II</span></div>
    <div id="process-feed" class="compact-feed"></div>
  `;
  const form = document.getElementById('search-form');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const value = new FormData(form).get('q') || '';
    location.hash = '#/buscar' + (value ? '?q=' + encodeURIComponent(value) : '');
  });
  mountInfiniteFeed({
    box: document.getElementById('process-feed'),
    endpoint: '/api/buscar',
    query: q,
    rows: data => data.resultados || [],
    hasMore: (data, rows) => rows.length === (data.tamanoPagina || 20),
    renderRow: renderProcessRow,
    emptyTitle: 'No encontramos procesos',
    emptyText: 'Prueba con el nombre de una entidad, el objeto del contrato, una palabra clave o el número del proceso.'
  });
}

function renderProcessRow(p) {
  const id = p.idProceso || p.idContrato || '';
  return `<a class="compact-row process-compact-row" href="#/proceso/${encodeURIComponent(id)}">
    <div class="compact-row-main">
      <div class="compact-row-top"><span class="compact-row-id">${esc(id || 'Proceso público')}</span>${p.estado ? `<span class="compact-status">${esc(p.estado)}</span>` : ''}</div>
      <h3>${esc(p.objeto || 'Objeto no disponible')}</h3>
      <p>${esc(p.entidad || 'Entidad no disponible')}${p.departamento ? ' · ' + esc(p.departamento) : ''}</p>
    </div>
    <div class="compact-row-side"><strong>${fmtCOP(p.valorEstimado || p.valorAdjudicado || p.valorContrato)}</strong><span>${fmtFecha(p.fechaPublicacion || p.fechaFirma)}</span><span class="compact-open">Ver expediente ↗</span></div>
  </a>`;
}

function renderEntityRow(row) {
  return `<a class="compact-row directory-row" href="#/entidad?q=${encodeURIComponent(row.entidad)}">
    <div class="compact-row-main"><h3>${esc(row.entidad)}</h3><p>Entidad pública · SECOP II</p></div>
    <div class="compact-row-side"><strong>${Number(row.procesos || 0).toLocaleString('es-CO')}</strong><span>procesos publicados</span><span class="compact-open">Consultar ↗</span></div>
  </a>`;
}

function renderContractorDirectoryRow(row) {
  return `<a class="compact-row directory-row" href="#/contratista?q=${encodeURIComponent(row.contratista)}">
    <div class="compact-row-main"><h3>${esc(row.contratista)}</h3><p>${row.nit ? 'NIT ' + esc(row.nit) : 'Proveedor registrado en SECOP II'}</p></div>
    <div class="compact-row-side"><strong>${Number(row.contratos || 0).toLocaleString('es-CO')}</strong><span>contratos publicados</span><span class="compact-open">Consultar ↗</span></div>
  </a>`;
}

function renderContractRow(c) {
  return renderProcessRow({
    idProceso: c.idProceso, objeto: c.objeto, entidad: c.entidad,
    departamento: c.departamento, valorContrato: c.valorContrato,
    estado: c.estado, fechaFirma: c.fechaFirma, modalidad: c.modalidad
  });
}

function mountInfiniteFeed({ box, endpoint, query = '', rows, hasMore, renderRow, emptyTitle, emptyText, onCount }) {
  let page = 1;
  let loading = false;
  let more = true;
  let total = 0;
  const pageSize = 20;
  const sentinel = document.createElement('div');
  sentinel.className = 'feed-sentinel';
  sentinel.innerHTML = '<span class="feed-loading">Cargando…</span>';
  box.replaceChildren(sentinel);
  const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) loadNext();
      }, { rootMargin: '500px 0px' })
    : null;

  async function loadNext() {
    if (loading || !more || !box.isConnected) return;
    loading = true;
    sentinel.innerHTML = '<span class="feed-loading">Cargando más resultados…</span>';
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (query) qs.set('q', query);
      const data = await api(endpoint + '?' + qs.toString());
      if (!box.isConnected) return;
      const resultRows = rows(data) || [];
      if (page === 1) box.querySelectorAll('.feed-empty').forEach(node => node.remove());
      if (resultRows.length) {
        const fragment = document.createElement('div');
        fragment.innerHTML = resultRows.map(renderRow).join('');
        box.insertBefore(fragment, sentinel);
        total += resultRows.length;
        page += 1;
        more = hasMore ? hasMore(data, resultRows) : resultRows.length === pageSize;
        if (onCount) onCount(total, data);
      } else if (page === 1) {
        sentinel.outerHTML = `<section class="feed-empty"><h2>${esc(emptyTitle || 'Sin resultados')}</h2><p>${esc(emptyText || 'Prueba otra búsqueda.')}</p></section>`;
        more = false;
        return;
      } else {
        more = false;
      }
      if (!more) {
        sentinel.innerHTML = '<span class="feed-end">Has llegado al final de los resultados disponibles.</span>';
        observer?.disconnect();
      } else {
        sentinel.innerHTML = observer ? '<span class="feed-loading">Desplázate para ver más</span>' : '<button type="button" class="btn-secondary" data-feed-more>Cargar más</button>';
        if (observer) observer.observe(sentinel);
        else sentinel.querySelector('[data-feed-more]')?.addEventListener('click', loadNext, { once: true });
      }
    } catch (error) {
      observer?.unobserve(sentinel);
      sentinel.innerHTML = `<span class="feed-error">${esc(error.message)}</span><button type="button" class="btn-secondary" data-feed-retry>Reintentar</button>`;
      sentinel.querySelector('[data-feed-retry]')?.addEventListener('click', loadNext, { once: true });
    } finally {
      loading = false;
    }
  }
  loadNext();
}

function cardProceso(p) {
  return renderProcessRow(p);
}

async function viewProceso(id) {
  app.innerHTML = loadingMarkup('detail', 1, 'Cargando expediente');
  app.setAttribute('aria-busy', 'true');
  let data;
  try {
    data = await api(`/api/proceso?id=${encodeURIComponent(id)}`);
  } catch (err) {
    app.removeAttribute('aria-busy');
    app.innerHTML = `<div class="error-box">No se pudo cargar el expediente: ${esc(err.message)}</div>`;
    return;
  }
  app.removeAttribute('aria-busy');
  const { proceso, contrato, cronologia } = data;
  const registroProceso = data.registroProceso || null;
  const registroContrato = data.registroContrato || null;

  app.innerHTML = `
    <div class="expediente-header">
      <span class="section-kicker">Ficha de contratación pública</span>
      <h1>${esc((proceso && proceso.objeto) || (contrato && contrato.objeto) || 'Expediente')}</h1>
      <p class="meta">${esc((proceso && proceso.entidad) || (contrato && contrato.entidad) || '')}</p>
      <div class="expediente-actions">
        <button class="btn-quiet" id="track-this-process" type="button">☆ Seguir</button>
        <button class="btn-quiet" id="compare-this-process" type="button">+ Comparar</button>
        <button class="btn-download" id="btn-pdf-ficha" type="button">↓ Descargar ficha PDF</button>
        ${(proceso?.urlProceso || contrato?.urlProceso) ? `<a class="btn-official" href="${esc(proceso?.urlProceso || contrato?.urlProceso)}" target="_blank" rel="noopener">Abrir expediente oficial ↗</a>` : ''}
      </div>
    </div>

    <section class="section">
      <h2>Resumen</h2>
      <div class="kv">
        <div><span class="label">Entidad</span><span class="value">${esc(proceso?.entidad || contrato?.entidad || 'N/D')}</span></div>
        <div><span class="label">NIT entidad</span><span class="value">${esc(proceso?.nitEntidad || contrato?.nitEntidad || 'N/D')}</span></div>
        <div><span class="label">Contratista</span><span class="value">${esc(contrato?.proveedor || proceso?.proveedorAdjudicado || 'No adjudicado / N/D')}</span></div>
        <div><span class="label">NIT contratista</span><span class="value">${esc(contrato?.nitProveedor || proceso?.nitProveedorAdjudicado || 'N/D')}</span></div>
        <div><span class="label">Valor estimado</span><span class="value">${fmtCOP(proceso?.valorEstimado)}</span></div>
        <div><span class="label">Valor del contrato</span><span class="value">${fmtCOP(contrato?.valorContrato || proceso?.valorAdjudicado)}</span></div>
        <div><span class="label">Modalidad</span><span class="value">${esc(proceso?.modalidad || contrato?.modalidad || 'N/D')}</span></div>
        <div><span class="label">Estado</span><span class="value">${esc(contrato?.estado || proceso?.estado || 'N/D')}</span></div>
        <div><span class="label">Fecha de publicación</span><span class="value">${fmtFecha(proceso?.fechaPublicacion)}</span></div>
        <div><span class="label">Fecha de firma</span><span class="value">${fmtFecha(contrato?.fechaFirma)}</span></div>
        <div><span class="label">Ubicación</span><span class="value">${esc(proceso?.ciudad || contrato?.ciudad || '')}, ${esc(proceso?.departamento || contrato?.departamento || '')}</span></div>
        <div><span class="label">N° de proceso</span><span class="value">${esc(proceso?.idProceso || contrato?.idProceso || 'N/D')}</span></div>
      </div>
      ${(proceso?.urlProceso || contrato?.urlProceso) ? `<div class="source-note">Fuente oficial: <a href="${esc(proceso?.urlProceso || contrato?.urlProceso)}" target="_blank" rel="noopener">Ver en SECOP →</a></div>` : ''}
    </section>

    <section class="section">
      <h2>Cronología</h2>
      ${cronologia.length ? `
        <div class="timeline">
          ${cronologia.map((e) => `
            <div class="timeline-item">
              <div class="t-date">${fmtFecha(e.fecha)}</div>
              <div class="t-title">${esc(e.titulo)}</div>
              ${e.detalle ? `<div class="t-detail">${esc(e.detalle)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      ` : `<p class="meta">No hay eventos con fecha disponibles en la fuente pública para este proceso.</p>`}
    </section>

    ${contrato ? `
    <section class="section">
      <h2>Contrato</h2>
      <div class="kv">
        <div><span class="label">Número</span><span class="value">${esc(contrato.idContrato || 'N/D')}</span></div>
        <div><span class="label">Valor</span><span class="value">${fmtCOP(contrato.valorContrato)}</span></div>
        <div><span class="label">Valor pagado</span><span class="value">${fmtCOP(contrato.valorPagado)}</span></div>
        <div><span class="label">Fecha inicio</span><span class="value">${fmtFecha(contrato.fechaInicio)}</span></div>
        <div><span class="label">Fecha fin</span><span class="value">${fmtFecha(contrato.fechaFin)}</span></div>
        <div><span class="label">Tipo de contrato</span><span class="value">${esc(contrato.tipoContrato || 'N/D')}</span></div>
      </div>
    </section>
    ` : `<section class="section"><h2>Contrato</h2><p class="meta">Aún no hay un contrato electrónico asociado a este proceso en la fuente pública (puede que el proceso no haya sido adjudicado todavía, o que el contrato se haya gestionado en SECOP I).</p></section>`}

    <section class="section raw-source-section">
      <h2>Todos los datos publicados</h2>
      <p class="meta">Aquí puedes desplegar los campos originales que la entidad publicó en Datos Abiertos. Se cargan al abrirlos para que la ficha inicial siga siendo ligera.</p>
      ${registroProceso ? `<details class="raw-source-details" data-raw-record="proceso"><summary>Registro original del proceso · ${Object.keys(registroProceso).length} campos</summary><div class="raw-source-grid"></div></details>` : ''}
      ${registroContrato ? `<details class="raw-source-details" data-raw-record="contrato"><summary>Registro original del contrato · ${Object.keys(registroContrato).length} campos</summary><div class="raw-source-grid"></div></details>` : ''}
      ${!registroProceso && !registroContrato ? '<p class="meta">La fuente no entregó campos originales para este registro.</p>' : ''}
    </section>

    <section class="section">
      <h2>Documentos del expediente</h2>
      <p class="meta">Desde el expediente oficial puedes abrir y descargar los archivos originales publicados por la entidad: estudios previos, pliegos, anexos, adendas, informes y demás documentos disponibles.</p>
      ${(proceso?.urlProceso || contrato?.urlProceso) ? `
        <a class="btn-download" href="${esc(proceso?.urlProceso || contrato?.urlProceso)}" target="_blank" rel="noopener">Ver y descargar documentos originales ↗</a>
        <p class="document-hint">Los PDF originales pertenecen al expediente de SECOP. VIGILA no los copia ni modifica; el botón de arriba abre directamente la fuente oficial. También puedes descargar una ficha PDF de resumen desde esta página.</p>
      ` : `<p class="meta">No se encontró un enlace directo al expediente en SECOP para este registro. Puedes descargar la ficha de resumen de VIGILA, pero no hay un enlace oficial disponible para los documentos originales.</p>`}
    </section>

    <div id="veeduria-case"></div>

    <section class="section">
      <h2>Análisis con IA</h2>
      <p class="meta">Genera una explicación en lenguaje sencillo a partir de estos mismos datos públicos. No es una acusación de irregularidad: para eso, siempre debe consultarse el documento oficial.</p>
      <button class="primary" id="btn-analizar">Analizar expediente</button>
      <div id="analisis-resultado" style="margin-top:14px;"></div>
    </section>
  `;

  const rawRecords = { proceso: registroProceso, contrato: registroContrato };
  app.querySelectorAll('[data-raw-record]').forEach(details => {
    details.addEventListener('toggle', () => {
      if (!details.open || details.dataset.loaded) return;
      const record = rawRecords[details.dataset.rawRecord] || {};
      const grid = details.querySelector('.raw-source-grid');
      grid.innerHTML = Object.entries(record).map(([key, value]) => `<div class="raw-source-field"><span class="label">${esc(key.replaceAll('_', ' '))}</span><span class="value">${esc(formatDataValue(value))}</span></div>`).join('');
      details.dataset.loaded = 'true';
    });
  });

  document.getElementById('btn-pdf-ficha').addEventListener('click', () => {
    const previousTitle = document.title;
    const processId = proceso?.idProceso || contrato?.idProceso || id;
    document.title = `VIGILA - Expediente ${processId}`;
    window.print();
    window.addEventListener('afterprint', () => { document.title = previousTitle; }, { once: true });
  });

  initVeeduriaPanel(proceso);

  const trackButton = document.getElementById('track-this-process');
  const compareButton = document.getElementById('compare-this-process');
  const processForActions = proceso || (contrato ? {
    idProceso: contrato.idProceso, objeto: contrato.objeto, entidad: contrato.entidad,
    valorAdjudicado: contrato.valorContrato, estado: contrato.estado,
    modalidad: contrato.modalidad, urlProceso: contrato.urlProceso
  } : null);
  if (trackButton && processForActions?.idProceso) trackButton.addEventListener('click', () => {
    if (saveTracked(processForActions)) {
      trackButton.textContent = '✓ En seguimiento';
      trackButton.classList.add('is-active');
    }
  });
  if (compareButton && processForActions?.idProceso) compareButton.addEventListener('click', () => {
    const result = toggleCompare(processForActions);
    if (result.ok) {
      compareButton.textContent = result.added ? '✓ En comparador' : '+ Comparar';
      compareButton.classList.toggle('is-active', result.added);
      updateCompareNav();
    } else compareButton.title = result.message;
  });

  document.getElementById('btn-analizar').addEventListener('click', async (e) => {
    e.target.disabled = true;
    e.target.textContent = 'Analizando…';
    const box = document.getElementById('analisis-resultado');
    box.innerHTML = `<div class="loading">Analizando expediente…</div>`;
    try {
      const res = await fetch('/api/analizar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proceso, contrato }),
      });
      const analisis = await res.json();
      box.innerHTML = renderAnalisis(analisis);
    } catch (err) {
      box.innerHTML = `<div class="error-box">No se pudo generar el análisis: ${esc(err.message)}</div>`;
    } finally {
      e.target.disabled = false;
      e.target.textContent = 'Analizar expediente';
    }
  });
}


function initVeeduriaPanel(proceso) {
  if (!proceso?.idProceso) return;
  const key = 'vigila-case-notes-v1';
  const all = readStore(key, {});
  const saved = all[String(proceso.idProceso)] || { note: '', checks: {} };
  const checks = [
    ['documentos', 'Revisé los documentos y anexos publicados'],
    ['planeacion', 'Contrasté el objeto con la necesidad y el PAA'],
    ['presupuesto', 'Revisé valores, rubros y compromisos disponibles'],
    ['ejecucion', 'Contrasté fechas y datos de ejecución publicados'],
    ['territorio', 'Verifiqué el avance o entrega en el territorio']
  ];
  const host = document.getElementById('veeduria-case');
  if (!host) return;
  host.innerHTML = `<section class="section citizen-case"><span class="section-kicker">Herramientas de control ciudadano</span><h2>Mi revisión de veeduría</h2><p class="meta">Tus notas y lista de verificación se guardan únicamente en este navegador. No se envían a la entidad ni constituyen una denuncia.</p><div class="checklist">${checks.map(([id, label]) => `<label><input type="checkbox" data-case-check="${id}" ${saved.checks?.[id] ? 'checked' : ''}><span>${label}</span></label>`).join('')}</div><label class="case-note-label" for="case-note">Notas y observaciones</label><textarea id="case-note" rows="5" placeholder="Registra hechos verificables, fechas, documentos consultados y preguntas pendientes…">${esc(saved.note || '')}</textarea><div class="card-actions"><button class="primary" id="save-case-note" type="button">Guardar revisión</button><span class="meta" id="case-save-status">Borrador local</span></div></section>`;
  document.getElementById('save-case-note').addEventListener('click', () => {
    const next = readStore(key, {});
    next[String(proceso.idProceso)] = {
      note: document.getElementById('case-note').value,
      checks: Object.fromEntries(checks.map(([id]) => [id, host.querySelector('[data-case-check="' + id + '"]').checked])),
      updatedAt: new Date().toISOString()
    };
    if (writeStore(key, next)) document.getElementById('case-save-status').textContent = 'Guardado en este dispositivo · ' + fmtFecha(next[String(proceso.idProceso)].updatedAt);
    else document.getElementById('case-save-status').textContent = 'No se pudo guardar en este navegador';
  });
}

function renderAnalisis(a) {
  if (a.fuente === 'claude') {
    return `<div class="ai-box ai-analysis">${esc(a.texto)}</div>`;
  }
  return `
    <div class="ai-box">
      <p><strong>¿Qué se está contratando?</strong><br/>${esc(a.queSeContrata)}</p>
      <p><strong>¿Quién contrata?</strong><br/>${esc(a.quienContrata)}</p>
      <p><strong>¿Quién es el contratista?</strong><br/>${esc(a.contratista)}</p>
      <p><strong>¿Cuánto vale?</strong><br/>
        Inicial: ${esc(a.valores.inicial)} → Actual: ${esc(a.valores.final)}
        ${a.valores.variacionPorcentual !== null ? ` (variación: ${esc(a.valores.variacionPorcentual)}%)` : ''}
      </p>
      <p><strong>Aspectos para revisar</strong></p>
      ${a.puntosRevision.map((p) => `<div class="review-item">${esc(p)}</div>`).join('')}
      <p class="meta" style="margin-top:10px;">${esc(a.aviso)}</p>
    </div>
  `;
}

function viewContratista(params) {
  const q = (params.get('q') || '').trim();
  app.innerHTML = `
    <section class="page-heading compact-page-heading">
      <span class="section-kicker">Directorio de proveedores</span><h1>Contratistas</h1>
      <p>Consulta proveedores que aparecen en contratos publicados. Busca por nombre o NIT y revisa su actividad contractual.</p>
    </section>
    <form id="form-contratista" class="search-box feed-search">
      <input type="search" name="q" value="${esc(q)}" placeholder="Nombre o NIT del contratista…" aria-label="Buscar contratista" />
      <button type="submit">Buscar</button>
    </form>
    <div class="feed-caption"><span>${q ? 'Contratos asociados a la búsqueda' : 'Proveedores con más contratos registrados'}</span><span>SECOP II · Datos públicos</span></div>
    <div id="contractor-feed" class="compact-feed"></div>
  `;
  document.getElementById('form-contratista').addEventListener('submit', event => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('q') || '';
    location.hash = '#/contratista' + (value ? '?q=' + encodeURIComponent(value) : '');
  });
  const box = document.getElementById('contractor-feed');
  if (q) {
    mountInfiniteFeed({
      box, endpoint: '/api/contratista', query: q,
      rows: data => data.contratos || [],
      hasMore: data => data.hayMas,
      renderRow: renderContractRow,
      emptyTitle: 'No encontramos contratos para esta búsqueda',
      emptyText: 'Comprueba el nombre o NIT. También puedes buscar una parte del nombre del proveedor.'
    });
  } else {
    mountInfiniteFeed({
      box, endpoint: '/api/contratistas',
      rows: data => data.resultados || [],
      hasMore: data => data.hayMas,
      renderRow: renderContractorDirectoryRow,
      emptyTitle: 'El directorio no tiene resultados disponibles',
      emptyText: 'Intenta buscar por nombre o NIT de un proveedor.'
    });
  }
}

function viewEntidad(params) {
  const q = (params.get('q') || '').trim();
  app.innerHTML = `
    <section class="page-heading compact-page-heading">
      <span class="section-kicker">Directorio institucional</span><h1>Entidades públicas</h1>
      <p>Encuentra alcaldías, ministerios, hospitales, universidades y demás entidades que publican contratación en SECOP.</p>
    </section>
    <form id="form-entidad" class="search-box feed-search">
      <input type="search" name="q" value="${esc(q)}" placeholder="Nombre de la entidad pública…" aria-label="Buscar entidad" />
      <button type="submit">Buscar</button>
    </form>
    <div class="feed-caption"><span>${q ? 'Procesos de la entidad consultada' : 'Entidades con más procesos publicados'}</span><span>SECOP II · Datos públicos</span></div>
    <div id="entity-feed" class="compact-feed"></div>
  `;
  document.getElementById('form-entidad').addEventListener('submit', event => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('q') || '';
    location.hash = '#/entidad' + (value ? '?q=' + encodeURIComponent(value) : '');
  });
  const box = document.getElementById('entity-feed');
  if (q) {
    mountInfiniteFeed({
      box, endpoint: '/api/entidad', query: q,
      rows: data => data.procesos || [],
      hasMore: data => data.hayMas,
      renderRow: renderProcessRow,
      emptyTitle: 'No encontramos procesos de esta entidad',
      emptyText: 'Revisa el nombre, prueba una parte del nombre oficial o busca por una palabra distintiva.'
    });
  } else {
    mountInfiniteFeed({
      box, endpoint: '/api/entidades',
      rows: data => data.resultados || [],
      hasMore: data => data.hayMas,
      renderRow: renderEntityRow,
      emptyTitle: 'No se pudo cargar el directorio',
      emptyText: 'Prueba escribir el nombre de una entidad en el buscador.'
    });
  }
}

async function viewAlertas() {
  app.innerHTML = `
    <section class="page-heading">
      <span class="section-kicker">Tu tablero ciudadano</span>
      <h1>Radar de seguimiento</h1>
      <p>Guarda procesos y vuelve a consultar sus datos públicos para detectar cambios entre revisiones.</p>
    </section>
    <section class="radar-summary" id="radar-summary">
      <div><span>Procesos guardados</span><strong id="tracked-count">—</strong></div>
      <div><span>Cambios detectados</span><strong id="change-count">—</strong></div>
      <div><span>Última revisión</span><strong id="last-check">—</strong></div>
    </section>
    <div class="radar-toolbar">
      <p class="meta">El radar compara los datos disponibles ahora con la última revisión guardada en este navegador. No funciona en segundo plano ni envía notificaciones externas.</p>
      <button class="primary" id="refresh-radar" type="button">↻ Revisar cambios</button>
    </div>
    <div id="radar-list"></div>
  `;
  renderRadarList();
  document.getElementById('refresh-radar').addEventListener('click', refreshRadar);

  function renderRadarList() {
    const list = readStore(STORAGE_KEYS.tracked);
    const totalChanges = list.reduce((sum, item) => sum + (item.changes?.length || 0), 0);
    document.getElementById('tracked-count').textContent = list.length;
    document.getElementById('change-count').textContent = totalChanges;
    const latest = list.map(x => x.lastCheckedAt).filter(Boolean).sort().pop();
    document.getElementById('last-check').textContent = latest ? fmtFecha(latest) : 'Sin revisar';
    const box = document.getElementById('radar-list');
    if (!list.length) {
      box.innerHTML = `<section class="empty-state"><div class="empty-orbit">◎</div><h2>Tu radar está vacío.</h2><p>Abre el expediente de un proceso y pulsa «Seguir» para guardarlo en este dispositivo.</p><a class="btn-link" href="#/buscar">Explorar procesos ↗</a></section>`;
      return;
    }
    box.innerHTML = list.map(item => `
      <article class="card radar-card">
        <div class="radar-card-head"><div><span class="section-kicker">En seguimiento</span><h3>${esc(item.objeto)}</h3><p class="meta">${esc(item.entidad)} · ID ${esc(item.id)}</p></div><span class="radar-pulse" aria-label="Guardado"></span></div>
        <div class="radar-changes">${item.lastError ? `<p class="error-box">No se pudo revisar en la última consulta: ${esc(item.lastError)}</p>` : ''}${item.changes?.length ? item.changes.slice(0,5).map(change => `<div class="change-row"><span class="change-dot"></span><div><strong>${esc(change.label)}</strong><small>${esc(change.before || 'Sin dato')} → ${esc(change.after || 'Sin dato')}</small><time>${fmtFecha(change.at)}</time></div></div>`).join('') : '<p class="meta">Todavía no se han detectado cambios entre revisiones.</p>'}</div>
        <div class="card-actions"><a class="btn-link" href="#/proceso/${encodeURIComponent(item.id)}">Abrir ficha ↗</a><button class="btn-quiet" type="button" data-remove-track="${esc(item.id)}">Quitar del radar</button></div>
      </article>`).join('');
    box.querySelectorAll('[data-remove-track]').forEach(button => button.addEventListener('click', () => {
      const next = readStore(STORAGE_KEYS.tracked).filter(x => x.id !== button.dataset.removeTrack);
      writeStore(STORAGE_KEYS.tracked, next);
      renderRadarList();
    }));
  }

  async function refreshRadar() {
    const button = document.getElementById('refresh-radar');
    const list = readStore(STORAGE_KEYS.tracked);
    if (!list.length) return;
    button.disabled = true;
    button.textContent = 'Revisando…';
    let changedCount = 0;
    try {
      for (const item of list) {
        try {
          const data = await api(`/api/proceso?id=${encodeURIComponent(item.id)}`);
          const p = data.proceso || {};
          const current = processSnapshot(p, data.contrato);
          const previous = item.snapshot || {};
          const labels = { estado:'Estado', valorEstimado:'Valor estimado', valorAdjudicado:'Valor adjudicado', proveedor:'Proveedor adjudicado', nitProveedor:'NIT del proveedor', fechaAdjudicacion:'Fecha de adjudicación', modalidad:'Modalidad', valorContrato:'Valor del contrato', valorPagado:'Valor pagado', estadoContrato:'Estado del contrato', fechaInicioContrato:'Inicio del contrato', fechaFinContrato:'Fin del contrato' };
          const changes = [];
          for (const [key,label] of Object.entries(labels)) {
            const before = previous[key] == null ? '' : String(previous[key]);
            const after = current[key] == null ? '' : String(current[key]);
            if (previous[key] !== null && previous[key] !== undefined && before !== after) changes.push({ label, before, after, at: new Date().toISOString() });
          }
          if (changes.length) changedCount += changes.length;
          item.changes = [...changes, ...(item.changes || [])].slice(0, 20);
          item.snapshot = current;
          item.lastCheckedAt = new Date().toISOString();
        } catch (error) {
          item.lastError = error.message;
        }
      }
      writeStore(STORAGE_KEYS.tracked, list);
      renderRadarList();
      const summary = document.getElementById('radar-summary');
      summary?.classList.add('radar-updated');
      const msg = document.createElement('p');
      msg.className = 'source-note';
      msg.textContent = changedCount ? `Revisión terminada: ${changedCount} cambio(s) detectado(s). Verifica cada dato en SECOP.` : 'Revisión terminada: no se detectaron cambios en los campos comparados.';
      document.getElementById('radar-list').prepend(msg);
    } finally {
      button.disabled = false;
      button.textContent = '↻ Revisar cambios';
    }
  }
}

async function viewComparar() {
  const ids = readStore(STORAGE_KEYS.compare);
  app.innerHTML = `
    <section class="page-heading">
      <span class="section-kicker">Herramienta de análisis</span>
      <h1>Comparador de procesos</h1>
      <p>Contrasta hasta tres procesos con los campos publicados en SECOP II.</p>
    </section>
    <div class="compare-toolbar"><span class="meta" id="compare-status">${ids.length} de 3 procesos seleccionados</span><div class="process-actions"><button class="btn-quiet" id="export-compare" type="button">↓ Guardar comparación PDF</button><button class="btn-quiet" id="clear-compare" type="button">Limpiar selección</button></div></div>
    <div id="compare-content"></div>
  `;
  showSkeleton(document.getElementById('compare-content'), 'compare', Math.max(2, ids.length), 'Preparando comparación');
  document.getElementById('export-compare').addEventListener('click', () => window.print());
  document.getElementById('clear-compare').addEventListener('click', () => {
    writeStore(STORAGE_KEYS.compare, []);
    updateCompareNav();
    viewComparar();
  });
  if (!ids.length) {
    document.getElementById('compare-content').innerHTML = `<section class="empty-state"><div class="empty-orbit">⇄</div><h2>Compara antes de decidir.</h2><p>Abre el expediente de cada proceso y pulsa «Comparar». Puedes contrastar hasta tres procesos.</p><a class="btn-link" href="#/buscar">Buscar procesos ↗</a></section>`;
    return;
  }
  const results = await Promise.all(ids.map(async id => {
    try { return (await api(`/api/proceso?id=${encodeURIComponent(id)}`)); }
    catch (error) { return { error: error.message, proceso: { idProceso: id } }; }
  }));
  clearSkeleton(document.getElementById('compare-content'));
  const items = results.map(result => ({ ...(result.proceso || {}), contrato: result.contrato, error: result.error }));
  const fields = [
    ['Entidad','entidad'],['Objeto','objeto'],['Departamento','departamento'],['Ciudad','ciudad'],
    ['Modalidad','modalidad'],['Estado','estado'],['Valor estimado','valorEstimado',true],
    ['Valor adjudicado','valorAdjudicado',true],['Contratista','proveedorAdjudicado'],
    ['Valor del contrato','contrato.valorContrato',true],['Valor pagado','contrato.valorPagado',true],
    ['Estado del contrato','contrato.estado'],['Fecha de inicio','contrato.fechaInicio'],['Fecha de fin','contrato.fechaFin'],
    ['Fecha de publicación','fechaPublicacion'],['Fecha de adjudicación','fechaAdjudicacion']
  ];
  document.getElementById('compare-content').innerHTML = `
    <div class="compare-grid" style="--compare-count:${items.length}">
      <div class="compare-label-column"><div class="compare-label-head">Dato</div>${fields.map(([label]) => `<div class="compare-label">${label}</div>`).join('')}</div>
      ${items.map(item => `
        <div class="compare-column">
          <div class="compare-column-head"><span class="section-kicker">Proceso ${esc(item.idProceso || 'N/D')}</span><h3>${esc(item.objeto || 'No disponible')}</h3><a href="#/proceso/${encodeURIComponent(item.idProceso)}">Abrir expediente ↗</a><button class="btn-quiet" type="button" data-remove-compare="${esc(item.idProceso)}">Quitar</button></div>
          ${fields.map(([label,key,money]) => {
            const value = key.startsWith('contrato.') ? key.split('.').slice(1).reduce((obj, part) => obj?.[part], item.contrato) : (key === 'proveedorAdjudicado' ? (item.contrato?.proveedor || item[key]) : item[key]);
            return `<div class="compare-value">${money ? fmtCOP(value) : esc(value || 'Sin dato')}</div>`;
          }).join('')}
          ${item.error ? `<p class="error-box">${esc(item.error)}</p>` : ''}
        </div>`).join('')}
    </div>
    <p class="source-note">La comparación organiza datos publicados; no determina por sí sola si dos contratos son equivalentes, eficientes o irregulares. Comprueba los documentos y el contexto de cada proceso.</p>
  `;
  document.querySelectorAll('[data-remove-compare]').forEach(button => button.addEventListener('click', () => {
    const next = readStore(STORAGE_KEYS.compare).filter(id => id !== button.dataset.removeCompare);
    writeStore(STORAGE_KEYS.compare, next);
    updateCompareNav();
    viewComparar();
  }));
}



const DATA_CATALOG = [
  { key:'secop2_procesos', label:'SECOP II · Procesos de contratación', group:'SECOP II', desc:'Procesos en desarrollo, adjudicados y publicados.' },
  { key:'secop2_contratos', label:'SECOP II · Contratos electrónicos', group:'SECOP II', desc:'Contratos electrónicos y datos de ejecución publicados.' },
  { key:'secop2_adiciones', label:'SECOP II · Adiciones', group:'SECOP II', desc:'Registros de adiciones contractuales.' },
  { key:'secop2_contactos', label:'SECOP II · Contactos de entidades y proveedores', group:'SECOP II', desc:'Contactos y membresías publicados.' },
  { key:'secop1_procesos', label:'SECOP I · Procesos de compra pública', group:'SECOP I', desc:'Procesos registrados en SECOP I.' },
  { key:'secop1_historico', label:'SECOP I · Procesos históricos', group:'SECOP I', desc:'Registros históricos de SECOP I.' },
  { key:'secop2_proveedores', label:'SECOP II · Proveedores registrados', group:'SECOP II', desc:'Información básica de proveedores registrados.' },
  { key:'secop2_rubros', label:'SECOP II · Rubros presupuestales', group:'SECOP II', desc:'Rubros y posiciones presupuestales asociados a compromisos.' },
  { key:'secop2_compromisos', label:'SECOP II · Compromisos presupuestales', group:'SECOP II', desc:'Compromisos presupuestales vinculados a contratos.' },
  { key:'secop2_garantias', label:'SECOP II · Garantías', group:'SECOP II', desc:'Garantías publicadas en SECOP II.' },
  { key:'secop2_facturas', label:'SECOP II · Facturas', group:'SECOP II', desc:'Facturas y registros de pago publicados.' },
  { key:'secop2_paa', label:'SECOP II · Plan Anual de Adquisiciones', group:'Planeación', desc:'Encabezados de planes anuales de adquisiciones.' },
  { key:'secop2_paa_detalle', label:'SECOP II · PAA detalle', group:'Planeación', desc:'Detalle de las adquisiciones planeadas.' },
  { key:'secop1_proponentes', label:'SECOP I · Proponentes', group:'SECOP I', desc:'Proponentes y calificaciones por proceso.' },
  { key:'secop1_adiciones', label:'SECOP I · Adiciones', group:'SECOP I', desc:'Adiciones en valor y plazo de contratos.' },
  { key:'secop1_sanciones', label:'SECOP I · Multas y sanciones', group:'SECOP I', desc:'Registros de multas y sanciones publicados.' },
  { key:'secop1_paa', label:'SECOP I · Plan Anual de Adquisiciones', group:'Planeación', desc:'Encabezados de planes anuales de SECOP I.' },
  { key:'tvec_ordenes', label:'TVEC · Órdenes de compra consolidadas', group:'TVEC', desc:'Compras por acuerdos marco en la Tienda Virtual del Estado.' },
  { key:'tvec_items', label:'TVEC · Ítems de órdenes de compra', group:'TVEC', desc:'Detalle de ítems relacionados con órdenes de compra.' },
  { key:'secop2_cdps', label:'SECOP II · Solicitudes de CDP', group:'SECOP II', desc:'Solicitudes de certificados de disponibilidad presupuestal.' },
  { key:'integrado', label:'SECOP integrado · Procesos con contrato', group:'Integrado', desc:'Procesos SECOP I y II que finalizaron con contrato.' }
];

function viewDatos(params) {
  viewBuscar(params);
}

function formatDataValue(value) {
  if (value === null || value === undefined || value === '') return 'Sin dato';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function viewAcerca() {
  app.innerHTML = `
    <h1>¿Cómo funciona?</h1>
    <section class="section">
      <p>Esta plataforma <strong>no reemplaza al SECOP</strong>. Organiza, presenta y ayuda a analizar información
      que ya es pública, consultándola en vivo desde <a href="https://www.datos.gov.co" target="_blank" rel="noopener">Datos Abiertos Colombia</a>.</p>
      <p>La fuente oficial de cualquier proceso siempre es el propio SECOP: usa el botón "Ver en SECOP" en cada
      expediente para verificar la información directamente en la fuente.</p>
      <p>El análisis con IA se genera automáticamente a partir de estos mismos datos públicos y usa un lenguaje
      prudente: nunca afirma que existe corrupción, fraude o irregularidad; solo señala datos que podrían ser
      relevantes para que el ciudadano los revise por su cuenta.</p>
      <p class="meta">Cobertura de consulta: conjuntos públicos seleccionados de SECOP I, SECOP II, SECOP Integrado y TVEC. La ficha transaccional y los documentos completos siguen en las plataformas oficiales.</p>
    </section>
  `;
}
