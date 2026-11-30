import { query, warmUpFieldMap } from "../../src/socrata.js";
import { getFieldMap } from "../../src/fields.js";
import { soqlEscape, json } from "../../src/domain.js";

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const page = Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1);
  const pageSize = Math.min(50, Math.max(10, Number.parseInt(params.get("pageSize") || "30", 10) || 30));
  const q = (params.get("q") || "").trim().slice(0, 120);
  try {
    if (!getFieldMap("contratos")) await warmUpFieldMap("contratos", env.SOCRATA_APP_TOKEN);
    const map = getFieldMap("contratos") || {};
    if (!map.proveedor) return json({ error: "No fue posible resolver el campo de proveedor." }, 502);
    const select = [`${map.proveedor} as contratista`, map.nitProveedor ? `${map.nitProveedor} as nit` : null, "count(*) as contratos", map.valorContrato ? `sum(${map.valorContrato}) as valor_total` : null].filter(Boolean).join(", ");
    const soql = { $select: select, $group: [map.proveedor, map.nitProveedor].filter(Boolean).join(","), $order: "contratos DESC", $limit: String(pageSize), $offset: String((page - 1) * pageSize) };
    if (q) soql.$where = `upper(${map.proveedor}) like upper('%${soqlEscape(q)}%')`;
    const rows = await query("contratos", soql, { cacheTtlMs: 120_000, appToken: env.SOCRATA_APP_TOKEN });
    return json({ resultados: rows.filter(row => row.contratista), pagina: page, tamanoPagina: pageSize, hayMas: rows.length === pageSize, fuente: "SECOP II · Contratos electrónicos · Datos Abiertos Colombia" });
  } catch (error) {
    return json({ error: "No fue posible consultar el directorio de contratistas.", detalle: error.message }, 502);
  }
}
