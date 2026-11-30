import { getDataset } from "../../src/catalogo.js";
import { queryRawDataset } from "../../src/socrata.js";
import { json } from "../../src/domain.js";

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const dataset = getDataset(params.get("dataset") || "");
  if (!dataset) return json({ error: "Conjunto de datos no reconocido. Consulta /api/catalogo." }, 400);

  const q = (params.get("q") || "").trim().slice(0, 180);
  const page = Math.min(1000, Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1));
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(params.get("pageSize") || "25", 10) || 25));
  const soql = {
    $limit: String(pageSize),
    $offset: String((page - 1) * pageSize),
    $order: ":id DESC"
  };
  if (q) soql.$q = q;

  try {
    const rows = await queryRawDataset(dataset.id, soql, {
      cacheTtlMs: 45000,
      appToken: env.SOCRATA_APP_TOKEN
    });
    return json({
      conjunto: dataset,
      pagina: page,
      tamanoPagina: pageSize,
      resultados: rows,
      columnas: rows.length ? Object.keys(rows[0]) : [],
      hayMas: rows.length === pageSize,
      fuente: "datos.gov.co · Agencia Nacional de Contratación Pública - Colombia Compra Eficiente",
      urlFuente: "https://www.datos.gov.co/resource/" + dataset.id + ".json",
      consultadoEn: new Date().toISOString(),
      nota: "Se conservan los campos originales entregados por el conjunto. La paginación por desplazamiento puede ser más lenta en páginas muy profundas."
    });
  } catch (error) {
    console.error("VIGILA dataset query error:", dataset.key, error);
    return json({
      error: "No fue posible consultar este conjunto de datos en este momento.",
      detalle: error.message,
      conjunto: dataset.label
    }, 502);
  }
}