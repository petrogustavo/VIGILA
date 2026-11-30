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
  if (route === '/datos') return viewDatos(params);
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
    location.hash = `#/datos?q=${encodeURIComponent(q)}`;
  });
  updateCompareNav();
  loadHomePulse();
  document.querySelectorAll('.chip[data-q]').forEach((chip) => {
    chip.addEventListener('click', () => {
      location.hash = `#/datos?q=${encodeURIComponent(chip.dataset.q)}`;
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
  const q = params.get('q') || '';
  const page = parseInt(params.get('page') || '1', 10);

  app.innerHTML = `
    <form id="search-form" class="search-box">
      <input type="text" name="q" value="${esc(q)}" placeholder="¿Qué quieres investigar?" />
      <button type="submit">Buscar</button>
    </form>
    <details class="filters-wrap">
      <summary style="cursor:pointer;color:var(--text-dim);font-size:0.85rem;margin-bottom:10px;">Filtros avanzados</summary>
      <div class="filters" id="filters">
        <div><label>Entidad</label><input name="entidad" value="${esc(params.get('entidad') || '')}" /></div>
        <div><label>Departamento</label><input name="departamento" value="${esc(params.get('departamento') || '')}" /></div>
        <div><label>NIT entidad</label><input name="nit" value="${esc(params.get('nit') || '')}" /></div>
        <div><label>Modalidad</label><input name="modalidad" value="${esc(params.get('modalidad') || '')}" /></div>
        <div><label>Estado</label><input name="estado" value="${esc(params.get('estado') || '')}" /></div>
        <div><label>Año</label><input name="anio" type="number" value="${esc(params.get('anio') || '')}" /></div>
        <div><label>Valor mínimo (COP)</label><input name="valorMin" type="number" value="${esc(params.get('valorMin') || '')}" /></div>
        <div><label>Valor máximo (COP)</label><input name="valorMax" type="number" value="${esc(params.get('valorMax') || '')}" /></div>
        <div class="filters-actions">
          <button type="button" class="btn-secondary" id="clear-filters">Limpiar</button>
          <button type="submit" class="primary" style="background:var(--accent);color:#06101f;border:none;border-radius:8px;padding:8px 16px;font-weight:700;">Aplicar filtros</button>
        </div>
      </div>
    </details>
    <div id="results"></div>
  `;

  showSkeleton(document.getElementById('results'), 'cards', 4, 'Buscando procesos en SECOP II');
  const form = document.getElementById('search-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submitSearch();
  });
  document.getElementById('filters').addEventListener('submit', (e) => {
    e.preventDefault();
    submitSearch();
  });
  document.getElementById('clear-filters').addEventListener('click', () => {
    location.hash = `#/buscar?q=${encodeURIComponent(q)}`;
  });

  function submitSearch() {
    const fd = new FormData(document.querySelector('.filters') ? document.getElementById('filters') : form);
    const qVal = form.q.value;
    const p = new URLSearchParams();
    if (qVal) p.set('q', qVal);
    for (const [k, v] of fd.entries()) if (v) p.set(k, v);
    location.hash = `#/buscar?${p.toString()}`;
  }

  loadResults();

  async function loadResults() {
    const qs = new URLSearchParams(params);
    qs.set('page', String(page));
    try {
      const data = await api(`/api/buscar?${qs.toString()}`);
      renderResults(data);
    } catch (err) {
      clearSkeleton(document.getElementById('results'));
      document.getElementById('results').innerHTML = `<div class="error-box">No se pudo consultar SECOP II: ${esc(err.message)}</div>`;
    }
  }

  function renderResults(data) {
    const box = document.getElementById('results');
    clearSkeleton(box);
    if (!data.resultados || data.resultados.length === 0) {
      box.innerHTML = `<div class="loading">No se encontraron procesos con esos criterios. Intenta con otras palabras o quita filtros.</div>`;
      return;
    }
    box.innerHTML = `
      <p class="result-count">${data.resultados.length} resultados · página ${data.pagina} · fuente: ${esc(data.fuente)}</p>
      <div class="results-overview"><div><span class="section-kicker">Lectura de resultados</span><strong>${data.resultados.length} procesos en esta página</strong><small>La muestra visible, no el total nacional.</small></div><div class="results-meter"><i style="width:${Math.min(100, data.resultados.length / data.tamanoPagina * 100)}%"></i></div></div>
      ${(() => { const tracked = new Set(readStore(STORAGE_KEYS.tracked).map(x => x.id)); const compared = new Set(readStore(STORAGE_KEYS.compare)); return data.resultados.map(p => cardProceso(p, tracked, compared)).join(''); })()}
      <div class="pagination">
        ${page > 1 ? `<button class="btn-secondary" id="prev-page">← Anterior</button>` : ''}
        ${data.resultados.length === data.tamanoPagina ? `<button class="btn-secondary" id="next-page">Siguiente →</button>` : ''}
      </div>
    `;
    wireProcessActions(box);
    const prev = document.getElementById('prev-page');
    const next = document.getElementById('next-page');
    if (prev) prev.addEventListener('click', () => gotoPage(page - 1));
    if (next) next.addEventListener('click', () => gotoPage(page + 1));
  }

  function gotoPage(p) {
    const qs = new URLSearchParams(params);
    qs.set('page', String(p));
    location.hash = `#/buscar?${qs.toString()}`;
  }
}

function cardProceso(p, trackedIds = null, comparedIds = null) {
  const badges = [];
  if (p.estado) badges.push(`<span class="badge info">${esc(p.estado)}</span>`);
  if (p.modalidad) badges.push(`<span class="badge">${esc(p.modalidad)}</span>`);
  if (p.adjudicado === 'Si' || p.adjudicado === true) badges.push(`<span class="badge ok">Adjudicado</span>`);
  const packed = encodeURIComponent(JSON.stringify(p));
  const id = String(p.idProceso);
  const isTracked = trackedIds ? trackedIds.has(id) : readStore(STORAGE_KEYS.tracked).some(x => x.id === id);
  const isCompared = comparedIds ? comparedIds.has(id) : readStore(STORAGE_KEYS.compare).includes(id);
  return `
    <article class="card process-card" data-process-card="${packed}">
      <div class="process-card-top"><span class="section-kicker">Proceso público</span><span class="process-id">${esc(p.idProceso || 'ID N/D')}</span></div>
      <h3>${esc(p.objeto || 'Objeto no disponible')}</h3>
      <div class="meta">${esc(p.entidad || 'Entidad no disponible')} · ${esc(p.ciudad || p.departamento || '')}</div>
      <div class="value">${fmtCOP(p.valorEstimado || p.valorAdjudicado)}</div>
      <div class="badges">${badges.join('')}</div>
      <div class="meta">Publicado: ${fmtFecha(p.fechaPublicacion)}</div>
      <div class="card-actions process-actions">
        <a class="btn-link" href="#/proceso/${encodeURIComponent(p.idProceso)}">Abrir ficha ↗</a>
        <button class="btn-quiet ${isCompared ? 'is-active' : ''}" type="button" data-compare-process>${isCompared ? '✓ En comparador' : '+ Comparar'}</button>
        <button class="btn-quiet ${isTracked ? 'is-active' : ''}" type="button" data-track-process>${isTracked ? '✓ En seguimiento' : '☆ Seguir'}</button>
      </div>
    </article>
  `;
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

  app.innerHTML = `
    <div class="expediente-header">
      <span class="section-kicker">Ficha de contratación pública</span>
      <h1>${esc((proceso && proceso.objeto) || (contrato && contrato.objeto) || 'Expediente')}</h1>
      <p class="meta">${esc((proceso && proceso.entidad) || (contrato && contrato.entidad) || '')}</p>
      <div class="expediente-actions">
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

  document.getElementById('btn-pdf-ficha').addEventListener('click', () => {
    const previousTitle = document.title;
    const processId = proceso?.idProceso || contrato?.idProceso || id;
    document.title = `VIGILA - Expediente ${processId}`;
    window.print();
    window.addEventListener('afterprint', () => { document.title = previousTitle; }, { once: true });
  });

  initVeeduriaPanel(proceso);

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
  const q = params.get('q') || '';
  app.innerHTML = `
    <h1>Perfil de contratista</h1>
    <form id="form-contratista" class="search-box">
      <input type="text" name="q" value="${esc(q)}" placeholder="Nombre o NIT del contratista" />
      <button type="submit">Buscar</button>
    </form>
    <div id="perfil-contratista"></div>
  `;
  document.getElementById('form-contratista').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = new FormData(e.target).get('q');
    location.hash = `#/contratista?q=${encodeURIComponent(v)}`;
  });
  if (q) loadPerfilContratista(q);

  async function loadPerfilContratista(q) {
    const box = document.getElementById('perfil-contratista');
    showSkeleton(box, 'cards', 3, 'Consultando contratos en SECOP II');
    try {
      const data = await api(`/api/contratista?q=${encodeURIComponent(q)}`);
      clearSkeleton(box);
      box.innerHTML = `
        <section class="section">
          <h2>${esc(q)}</h2>
          <div class="kv">
            <div><span class="label">Contratos encontrados</span><span class="value">${data.totalContratosEncontrados}</span></div>
            <div><span class="label">Valor acumulado</span><span class="value">${fmtCOP(data.valorAcumulado)}</span></div>
          </div>
          <p class="source-note">Estos datos no deben interpretarse automáticamente como evidencia de corrupción o comportamiento indebido. Fuente: ${esc(data.fuente)}</p>
        </section>
        <section class="section">
          <h2>Entidades contratantes</h2>
          <table class="entity-table">
            <thead><tr><th>Entidad</th><th>N° contratos</th></tr></thead>
            <tbody>${data.entidades.slice(0, 15).map((e) => `<tr><td>${esc(e.entidad)}</td><td>${e.numContratos}</td></tr>`).join('')}</tbody>
          </table>
        </section>
        <section class="section">
          <h2>Contratos recientes</h2>
          ${data.contratos.map((c) => cardProceso({
            idProceso: c.idProceso, objeto: c.objeto, entidad: c.entidad, ciudad: c.ciudad,
            departamento: c.departamento, valorEstimado: c.valorContrato, valorAdjudicado: c.valorContrato,
            estado: c.estado, modalidad: c.modalidad, fechaPublicacion: c.fechaFirma,
            proveedorAdjudicado: c.proveedor, nitProveedorAdjudicado: c.nitProveedor, urlProceso: c.urlProceso
          })).join('')}
        </section>
      `;
      wireProcessActions(box);
    } catch (err) {
      clearSkeleton(box);
      box.innerHTML = `<div class="error-box">${esc(err.message)}</div>`;
    }
  }
}

function viewEntidad(params) {
  const q = params.get('q') || '';
  app.innerHTML = `
    <h1>Perfil de entidad pública</h1>
    <form id="form-entidad" class="search-box">
      <input type="text" name="q" value="${esc(q)}" placeholder="Nombre de la entidad" />
      <button type="submit">Buscar</button>
    </form>
    <div id="perfil-entidad"></div>
  `;
  document.getElementById('form-entidad').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = new FormData(e.target).get('q');
    location.hash = `#/entidad?q=${encodeURIComponent(v)}`;
  });
  if (q) loadPerfilEntidad(q);

  async function loadPerfilEntidad(q) {
    const box = document.getElementById('perfil-entidad');
    showSkeleton(box, 'cards', 3, 'Consultando procesos en SECOP II');
    try {
      const data = await api(`/api/entidad?q=${encodeURIComponent(q)}`);
      clearSkeleton(box);
      box.innerHTML = `
        <section class="section">
          <h2>${esc(q)}</h2>
          <div class="kv">
            <div><span class="label">Procesos encontrados</span><span class="value">${data.totalProcesosEncontrados}</span></div>
            <div><span class="label">Valor acumulado</span><span class="value">${fmtCOP(data.valorEstimadoAcumulado)}</span></div>
          </div>
          <p class="source-note">Fuente: ${esc(data.fuente)}</p>
        </section>
        <section class="section">
          <h2>Por modalidad</h2>
          <table class="entity-table">
            <thead><tr><th>Modalidad</th><th>N° procesos</th></tr></thead>
            <tbody>${Object.entries(data.porModalidad).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join('')}</tbody>
          </table>
        </section>
        <section class="section">
          <h2>Procesos recientes</h2>
          ${data.procesos.map(cardProceso).join('')}
        </section>
      `;
      wireProcessActions(box);
    } catch (err) {
      clearSkeleton(box);
      box.innerHTML = `<div class="error-box">${esc(err.message)}</div>`;
    }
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
      box.innerHTML = `<section class="empty-state"><div class="empty-orbit">◎</div><h2>Tu radar está vacío.</h2><p>En los resultados de búsqueda, pulsa «Seguir» en los procesos que quieras revisar después.</p><a class="btn-link" href="#/buscar">Explorar procesos ↗</a></section>`;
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
    document.getElementById('compare-content').innerHTML = `<section class="empty-state"><div class="empty-orbit">⇄</div><h2>Compara antes de decidir.</h2><p>En el buscador, selecciona dos o tres procesos con el botón «Comparar».</p><a class="btn-link" href="#/buscar">Buscar procesos ↗</a></section>`;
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
  const dataset = params.get('dataset') || 'secop2_procesos';
  const q = params.get('q') || '';
  const page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1);
  const mode = params.get('mode') || 'pages';
  const known = DATA_CATALOG.some(item => item.key === dataset) ? dataset : 'secop2_procesos';
  app.innerHTML = `
    <section class="data-heading">
      <div><span class="section-kicker"><i data-lucide="database" class="inline-icon"></i> Consulta pública · Datos abiertos oficiales</span><h1>Explora la contratación del Estado.</h1><p>Busca registros originales de SECOP I, SECOP II y conjuntos integrados. Filtra, revisa campos y abre la fuente oficial.</p></div>
      <a class="btn-link" href="https://www.colombiacompra.gov.co/transparencia/datos-abiertos/conjuntos-de-datos-abiertos" target="_blank" rel="noopener">Catálogo oficial ↗</a>
    </section>
    <section class="data-search-panel">
      <form id="data-search-form" class="data-search-form">
        <label for="dataset-select">Conjunto de datos</label>
        <select id="dataset-select" name="dataset">
          ${DATA_CATALOG.map(item => `<option value="${item.key}" ${item.key===known?'selected':''}>${esc(item.label)}</option>`).join('')}
        </select>
        <label for="dataset-query">Buscar en los registros</label>
        <div class="search-box"><input id="dataset-query" name="q" value="${esc(q)}" placeholder="Palabras clave, entidad, objeto, referencia…" /><button type="submit">Consultar</button></div>
      </form>
      <div class="data-mode-row"><span class="meta">Navegación</span><div class="segmented"><button type="button" data-data-mode="pages" class="${mode==='pages'?'is-active':''}">Por páginas</button><button type="button" data-data-mode="infinite" class="${mode==='infinite'?'is-active':''}">Scroll continuo</button></div></div>
    </section>
    <section class="data-results-head"><div><span class="section-kicker">Fuente original</span><h2 id="dataset-title">${esc(DATA_CATALOG.find(x=>x.key===known).label)}</h2><p id="dataset-description">${esc(DATA_CATALOG.find(x=>x.key===known).desc)}</p></div><span class="badge info">Datos.gov.co</span></section>
    <div id="dataset-results">${loadingMarkup('cards',4,'Consultando conjunto de datos')}</div>
  `;
  refreshIcons(app);
  document.getElementById('data-search-form').addEventListener('submit', event => {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    const next = new URLSearchParams({ dataset: fd.get('dataset'), mode, page:'1' });
    if (fd.get('q')) next.set('q', fd.get('q'));
    location.hash = '#/datos?' + next.toString();
  });
  document.querySelectorAll('[data-data-mode]').forEach(button => button.addEventListener('click', () => {
    const next = new URLSearchParams({ dataset:known, mode:button.dataset.dataMode, page:'1' });
    if (q) next.set('q',q);
    location.hash = '#/datos?' + next.toString();
  }));
  let loadedCount = 0;
  let autoLoads = 0;
  let loadingPage = false;
  const MAX_DOM_RECORDS = 100;
  loadPage(page, mode === 'infinite');

  async function loadPage(pageNumber, append = false) {
    if (loadingPage || (append && loadedCount >= MAX_DOM_RECORDS)) return;
    loadingPage = true;
    const box = document.getElementById('dataset-results');
    if (!append) showSkeleton(box,'cards',4,'Consultando registros originales');
    try {
      const qs = new URLSearchParams({ dataset:known, page:String(pageNumber), pageSize:'20' });
      if (q) qs.set('q',q);
      const data = await api('/api/datasets?' + qs.toString());
      if (!append) box.innerHTML = '';
      const remaining = Math.max(0, MAX_DOM_RECORDS - loadedCount);
      const rows = (data.resultados || []).slice(0, remaining);
      loadedCount += rows.length;
      if (!rows.length && !append) {
        box.innerHTML = '<div class="empty-state"><h2>No encontramos registros.</h2><p>Prueba otra palabra o consulta otro conjunto.</p></div>';
        return;
      }
      const html = rows.map((record,index) => {
        const entries = Object.entries(record);
        const preview = entries.slice(0,7);
        const rest = entries.slice(7);
        return `<article class="data-record"><div class="data-record-top"><span class="section-kicker">Registro ${(pageNumber-1)*20+index+1}</span><span class="data-row-id">${esc(record.id || record.numero_de_proceso || record.id_del_proceso || 'Registro público')}</span></div><div class="data-record-grid">${preview.map(([key,value])=>`<div><span class="label">${esc(key.replaceAll('_',' '))}</span><span class="value">${esc(formatDataValue(value))}</span></div>`).join('')}</div>${rest.length?`<details class="data-all-fields" data-lazy-fields><summary>Ver todos los campos (${entries.length})</summary><div class="data-record-grid"></div></details>`:''}<details class="data-raw" data-lazy-json><summary>Ver registro original (JSON)</summary><pre></pre></details></article>`;
      }).join('');
      box.insertAdjacentHTML('beforeend',html);
      const newCards = box.querySelectorAll('.data-record:not([data-lazy-bound])');
      newCards.forEach((card, cardIndex) => {
        card.dataset.lazyBound = 'true';
        const record = rows[cardIndex];
        const fields = card.querySelector('[data-lazy-fields]');
        if (fields) fields.addEventListener('toggle', () => {
          if (!fields.open || fields.dataset.loaded) return;
          const grid = fields.querySelector('.data-record-grid');
          grid.innerHTML = Object.entries(record).slice(7).map(([key,value]) => `<div><span class="label">${esc(key.replaceAll('_',' '))}</span><span class="value">${esc(formatDataValue(value))}</span></div>`).join('');
          fields.dataset.loaded = 'true';
        });
        const raw = card.querySelector('[data-lazy-json]');
        if (raw) raw.addEventListener('toggle', () => {
          if (!raw.open || raw.dataset.loaded) return;
          raw.querySelector('pre').textContent = JSON.stringify(record, null, 2);
          raw.dataset.loaded = 'true';
        });
      });
      const foot = document.createElement('div');
      foot.className='data-pagination';
      const capped = mode === 'infinite' && (loadedCount >= MAX_DOM_RECORDS || !data.hayMas);
      const pagination = mode === 'pages'
        ? `${pageNumber > 1 ? '<button class="btn-secondary" data-page-prev>← Anterior</button>' : ''}${data.hayMas ? '<button class="btn-secondary" data-page-next>Siguiente →</button>' : ''}`
        : capped ? '<span class="meta">Límite de 100 registros por consulta. Ajusta la búsqueda para acotar resultados.</span>' : '<button class="btn-secondary" data-load-more>Cargar más registros ↓</button>';
      foot.innerHTML = `<span class="meta">Página ${pageNumber} · ${loadedCount} registros cargados · ${esc(data.conjunto.label)}</span><div class="pagination">${pagination}</div><p class="source-note">${esc(data.nota)} <a href="${esc(data.conjunto.official)}" target="_blank" rel="noopener">Abrir conjunto oficial ↗</a> · Consulta: ${fmtFecha(data.consultadoEn)}</p>`;
      box.appendChild(foot);
      foot.querySelector('[data-page-prev]')?.addEventListener('click',()=>goto(pageNumber-1));
      foot.querySelector('[data-page-next]')?.addEventListener('click',()=>goto(pageNumber+1));
      foot.querySelector('[data-load-more]')?.addEventListener('click',(event)=>{event.currentTarget.disabled=true;foot.remove();loadPage(pageNumber+1,true);});
      if (mode==='infinite' && data.hayMas && loadedCount < MAX_DOM_RECORDS && autoLoads < 2) {
        const button=foot.querySelector('[data-load-more]');
        if (button && 'IntersectionObserver' in window) {
          const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();autoLoads += 1;button.click();}},{rootMargin:'240px'});
          observer.observe(button);
        }
      }
      refreshIcons(app);
    } catch(error) {
      box.innerHTML = `<div class="error-box">${esc(error.message)}</div>`;
    } finally {
      loadingPage = false;
    }
  }
  function goto(nextPage) {
    const next = new URLSearchParams({dataset:known,mode,page:String(nextPage)});
    if(q) next.set('q',q);
    location.hash='#/datos?'+next.toString();
  }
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
