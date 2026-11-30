// src/socrata.js (versión Cloudflare — usa fetch en vez de https.request)
//
// En Cloudflare Workers/Pages Functions no existe http.createServer ni
// https.request: todo corre sobre el estándar fetch(). El resto de la
// lógica (resolución de columnas, caché) es idéntica a la versión Node.

import { DATASETS, resolveFieldMap } from './fields.js';
import { cacheGet, cacheSet } from './cache.js';

const HOST = 'https://www.datos.gov.co';

async function soqlRequest(datasetId, params, appToken) {
  const qs = new URLSearchParams(params).toString();
  const url = `${HOST}/resource/${datasetId}.json?${qs}`;

  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      ...(appToken ? { 'X-App-Token': appToken } : {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Socrata respondió ${res.status}: ${text.slice(0, 500)}`);
  }
  return res.json();
}

/**
 * Consulta un dataset lógico ('procesos' | 'contratos') con caché y con
 * resolución automática de nombres de columna.
 * @param {string} datasetKey
 * @param {Record<string,string>} soqlParams
 * @param {{cacheTtlMs?: number, appToken?: string}} opts
 */
export async function query(datasetKey, soqlParams, opts = {}) {
  const { cacheTtlMs = 60_000, appToken } = opts;
  const def = DATASETS[datasetKey];
  if (!def) throw new Error(`Dataset lógico desconocido: ${datasetKey}`);

  const cacheKey = `soql:${datasetKey}:${JSON.stringify(soqlParams)}`;
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  const rows = await soqlRequest(def.id, soqlParams, appToken);
  resolveFieldMap(datasetKey, rows);
  cacheSet(cacheKey, rows, cacheTtlMs);
  return rows;
}

// Consulta un dataset registrado por su ID. El llamador debe validar el ID
// contra la allowlist de src/catalogo.js antes de llegar aquí.
export async function queryRawDataset(datasetId, soqlParams, opts = {}) {
  const { cacheTtlMs = 45000, appToken } = opts;
  if (!/^[a-z0-9]{4}-[a-z0-9]{4}$/.test(String(datasetId))) {
    throw new Error("Identificador de conjunto inválido.");
  }
  const cacheKey = `soql:raw:${datasetId}:${JSON.stringify(soqlParams)}`;
  const cached = cacheGet(cacheKey);
  if (cached) return cached;
  const rows = await soqlRequest(datasetId, soqlParams, appToken);
  cacheSet(cacheKey, rows, cacheTtlMs);
  return rows;
}

export async function warmUpFieldMap(datasetKey, appToken) {
  try {
    await query(datasetKey, { $limit: '1' }, { cacheTtlMs: 3600_000, appToken });
  } catch (e) {
    console.warn(`[socrata] no se pudo precalentar el mapeo de columnas de "${datasetKey}": ${e.message}`);
  }
}

export { DATASETS };
