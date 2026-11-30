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
  if (!v || Number.isNaN(n)) return 'No disponible';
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

async function api(path) {
  const res = await fetch(path);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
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
    button.setAttribute('aria-pressed', String(selected === 'dark'));
    button.setAttribute('aria-label', selected === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    button.title = selected === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
  }
  if (icon) icon.textContent = selected === 'dark' ? '☀' : '☾';
  if (label) label.textContent = selected === 'dark' ? 'Claro' : 'Oscuro';
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.content = selected === 'dark' ? '#121712' : '#f7f8f5';
  if (save) {
    try { localStorage.setItem(THEME_KEY, selected); } catch (_) {}
  }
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
  const { route, params } = parseHash();
  if (route === '/' ) return viewHome();
  if (route === '/buscar') return viewBuscar(params);
  if (route.startsWith('/proceso/')) return viewProceso(decodeURIComponent(route.split('/proceso/')[1]));
  if (route === '/contratista') return viewContratista(params);
  if (route === '/entidad') return viewEntidad(params);
  if (route === '/alertas') return viewAlertas();
  if (route === '/acerca') return viewAcerca();
  app.innerHTML = `<div class="error-box">Página no encontrada.</div>`;
}

// ---------------- Vistas ----------------

function viewHome() {
  app.innerHTML = `
    <section class="hero">
      <span class="eyebrow">Veeduría ciudadana · Colombia</span>
      <h1>Lo público merece estar <em>a la vista.</em></h1>
      <p>Explora la contratación del Estado, sigue el rastro de los recursos y entiende la información de SECOP sin perderte en los datos.</p>
      <form id="home-search" class="search-box">
        <input type="text" name="q" placeholder="Busca contratos, obras, compras o servicios…" aria-label="Qué quieres investigar" />
        <button type="submit">Explorar <span aria-hidden="true">↗</span></button>
      </form>
      <div class="chips" aria-label="Búsquedas sugeridas">
        ${EJEMPLOS.map((e) => `<button type="button" class="chip" data-q="${esc(e)}">${esc(e)}</button>`).join('')}
      </div>
    </section>

    <section class="home-intro">
      <div>
        <span class="section-kicker">Una mirada más clara</span>
        <h2>Investiga desde donde quieras empezar.</h2>
      </div>
      <p>Información pública, organizada para que cualquier persona pueda consultarla y hacer mejores preguntas.</p>
    </section>

    <section class="home-tools" aria-label="Herramientas de investigación">
      <a class="tool-card" href="#/buscar">
        <span class="tool-icon" aria-hidden="true">⌕</span>
        <h3>Explorar procesos</h3>
        <p>Encuentra procesos de contratación por palabra clave, entidad, ubicación, modalidad o valor.</p>
        <span class="tool-arrow">Abrir buscador ↗</span>
      </a>
      <a class="tool-card" href="#/entidad">
        <span class="tool-icon" aria-hidden="true">▦</span>
        <h3>Consultar entidades</h3>
        <p>Revisa la actividad contractual de una entidad pública y conoce sus procesos publicados.</p>
        <span class="tool-arrow">Ver entidades ↗</span>
      </a>
      <a class="tool-card" href="#/contratista">
        <span class="tool-icon" aria-hidden="true">◎</span>
        <h3>Consultar contratistas</h3>
        <p>Explora contratos asociados a un proveedor y las entidades con las que ha contratado.</p>
        <span class="tool-arrow">Ver contratistas ↗</span>
      </a>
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
  document.getElementById('home-search').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = new FormData(e.target).get('q');
    location.hash = `#/buscar?q=${encodeURIComponent(q)}`;
  });
  document.querySelectorAll('.chip[data-q]').forEach((chip) => {
    chip.addEventListener('click', () => {
      location.hash = `#/buscar?q=${encodeURIComponent(chip.dataset.q)}`;
    });
  });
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
    <div id="results"><div class="loading">Buscando en SECOP II…</div></div>
  `;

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
      document.getElementById('results').innerHTML = `<div class="error-box">No se pudo consultar SECOP II: ${esc(err.message)}</div>`;
    }
  }

  function renderResults(data) {
    const box = document.getElementById('results');
    if (!data.resultados || data.resultados.length === 0) {
      box.innerHTML = `<div class="loading">No se encontraron procesos con esos criterios. Intenta con otras palabras o quita filtros.</div>`;
      return;
    }
    box.innerHTML = `
      <p class="result-count">${data.resultados.length} resultados · página ${data.pagina} · fuente: ${esc(data.fuente)}</p>
      ${data.resultados.map(cardProceso).join('')}
      <div class="pagination">
        ${page > 1 ? `<button class="btn-secondary" id="prev-page">← Anterior</button>` : ''}
        ${data.resultados.length === data.tamanoPagina ? `<button class="btn-secondary" id="next-page">Siguiente →</button>` : ''}
      </div>
    `;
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

function cardProceso(p) {
  const badges = [];
  if (p.estado) badges.push(`<span class="badge info">${esc(p.estado)}</span>`);
  if (p.modalidad) badges.push(`<span class="badge">${esc(p.modalidad)}</span>`);
  if (p.adjudicado === 'Si' || p.adjudicado === true) badges.push(`<span class="badge ok">Adjudicado</span>`);

  return `
    <article class="card">
      <h3>${esc(p.objeto || 'Objeto no disponible')}</h3>
      <div class="meta">${esc(p.entidad || 'Entidad no disponible')} · ${esc(p.ciudad || p.departamento || '')}</div>
      <div class="value">${fmtCOP(p.valorEstimado || p.valorAdjudicado)}</div>
      <div class="badges">${badges.join('')}</div>
      <div class="meta">Proceso: ${esc(p.idProceso || 'N/D')} · Publicado: ${fmtFecha(p.fechaPublicacion)}</div>
      <div class="card-actions">
        <a class="btn-link" href="#/proceso/${encodeURIComponent(p.idProceso)}">Ver expediente</a>
      </div>
    </article>
  `;
}

async function viewProceso(id) {
  app.innerHTML = `<div class="loading">Cargando expediente…</div>`;
  let data;
  try {
    data = await api(`/api/proceso?id=${encodeURIComponent(id)}`);
  } catch (err) {
    app.innerHTML = `<div class="error-box">No se pudo cargar el expediente: ${esc(err.message)}</div>`;
    return;
  }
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
    box.innerHTML = `<div class="loading">Consultando contratos en SECOP II…</div>`;
    try {
      const data = await api(`/api/contratista?q=${encodeURIComponent(q)}`);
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
          ${data.contratos.map((c) => `
            <article class="card">
              <h3>${esc(c.objeto || 'Objeto no disponible')}</h3>
              <div class="meta">${esc(c.entidad)} · Firmado: ${fmtFecha(c.fechaFirma)}</div>
              <div class="value">${fmtCOP(c.valorContrato)}</div>
              ${c.idProceso ? `<div class="card-actions"><a class="btn-link" href="#/proceso/${encodeURIComponent(c.idProceso)}">Ver expediente</a></div>` : ''}
            </article>
          `).join('')}
        </section>
      `;
    } catch (err) {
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
    box.innerHTML = `<div class="loading">Consultando procesos en SECOP II…</div>`;
    try {
      const data = await api(`/api/entidad?q=${encodeURIComponent(q)}`);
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
    } catch (err) {
      box.innerHTML = `<div class="error-box">${esc(err.message)}</div>`;
    }
  }
}

function viewAlertas() {
  app.innerHTML = `
    <h1>Alertas</h1>
    <section class="section">
      <p>Función en preparación. La idea: podrás <strong>seguir una entidad, un contratista o una palabra clave</strong> y
      recibir un aviso cuando aparezcan nuevos procesos que coincidan.</p>
      <p class="meta">
        Está pensada como una tabla <code>seguimientos(usuario_id, tipo, valor, creado_en)</code> más un job periódico
        que vuelve a ejecutar la búsqueda guardada contra <code>/api/buscar</code> y compara resultados nuevos contra
        los ya vistos. Ver el README del proyecto para más detalle de esta arquitectura futura.
      </p>
    </section>
  `;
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
      <p class="meta">Cobertura actual: SECOP II (procesos y contratos electrónicos desde 2015). Ver el README del
      proyecto para el estado de la integración con SECOP I y la Tienda Virtual del Estado Colombiano.</p>
    </section>
  `;
}
