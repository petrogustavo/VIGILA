import { OPEN_DATASETS, getDataset } from "../../src/catalog.js";
import { json } from "../../src/domain.js";

const HOST = "https://www.datos.gov.co";
const schemaCache = new Map();
const rowsCache = new Map();

async function schemaFor(id, appToken) {
  if (schemaCache.has(id)) return schemaCache.get(id);
  const response = await fetch(`${HOST}/api/views/${id}.json`, {
    headers: { Accept: "application/json", ...(appToken ? { "X-App-Token": appToken } : {}) }
  });
  if (!response.ok) throw new Error(`No se pudo consultar el esquema del conjunto (${response.status}).`);
  const metadata = await response.json();
  const fields = (metadata.columns || [])
    .filter(column => column.fieldName && column.fieldName !== ":id")
    .map(column => ({ field: column.fieldName, label: column.name || column.fieldName, type: column.dataTypeName || "text" }));
  schemaCache.set(id, fields);
  return fields;
}

async function requestRows(id, params, appToken) {
  const url = new URL(`${HOST}/resource/${id}.json`);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, String(value)));
  const response = await fetch(url, { headers: { Accept: "application/json", ...(appToken ? { "X-App-Token": appToken } : {}) } });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Datos Abiertos respondió ${response.status}: ${detail.slice(0, 220)}`);
  }
  return response.json();
}

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const key = params.get("dataset") || "";
  if (!key) return json({ conjuntos: Object.entries(OPEN_DATASETS).map(([datasetKey, value]) => ({ key: datasetKey, ...value })) });
  const definition = getDataset(key);
  if (!definition) return json({ error: "Conjunto de datos no reconocido.", conjuntos: Object.keys(OPEN_DATASETS) }, 400);
  const page = Math.max(1, Math.min(10000, Number.parseInt(params.get("page") || "1", 10) || 1));
  const pageSize = Math.max(10, Math.min(100, Number.parseInt(params.get("pageSize") || "30", 10) || 30));
  const q = (params.get("q") || "").trim().slice(0, 180);
  try {
    const fields = await schemaFor(definition.id, env.SOCRATA_APP_TOKEN);
    const query = { "$limit": pageSize, "$offset": (page - 1) * pageSize, "$order": ":id DESC" };
    if (q) query["$q"] = q;
    const cacheKey = `${definition.id}:${JSON.stringify(query)}`;
    let rows = rowsCache.get(cacheKey);
    if (!rows) {
      rows = await requestRows(definition.id, query, env.SOCRATA_APP_TOKEN);
      rowsCache.set(cacheKey, rows);
      if (rowsCache.size > 100) rowsCache.delete(rowsCache.keys().next().value);
    }
    return json({
      conjunto: { key, id: definition.id, label: definition.label, group: definition.group, description: definition.description, official: definition.official },
      pagina: page, tamanoPagina: pageSize, resultados: rows, campos: fields,
      hayMas: rows.length === pageSize,
      fuente: "Portal Nacional de Datos Abiertos · datos.gov.co",
      consultadoEn: new Date().toISOString(),
      nota: "Los registros se presentan desde el conjunto publicado por la entidad responsable. VIGILA no certifica ni altera los datos originales."
    });
  } catch (error) {
    return json({ error: "No fue posible consultar este conjunto de Datos Abiertos.", detalle: error.message, conjunto: definition.label }, 502);
  }
}

export async function onRequestCatalog() {
  return json({ conjuntos: Object.entries(OPEN_DATASETS).map(([key, value]) => ({ key, ...value })) });
}
