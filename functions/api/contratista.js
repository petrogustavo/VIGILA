// functions/api/contratista.js  ->  GET /api/contratista?q=...
import { query, warmUpFieldMap } from '../../src/socrata.js';
import { getFieldMap } from '../../src/fields.js';
import { toSimpleContrato, soqlEscape, json } from '../../src/domain.js';

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const appToken = env.SOCRATA_APP_TOKEN;
  const q = params.get('q')?.trim();
  if (!q) return json({ error: 'Falta el parámetro q (nombre o NIT del contratista)' }, 400);
  const page = Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1);
  const pageSize = Math.min(50, Math.max(10, Number.parseInt(params.get("pageSize") || "20", 10) || 20));

  try {
    if (!getFieldMap('contratos')) await warmUpFieldMap('contratos', appToken);
    const map = getFieldMap('contratos') || {};
    if (!map.proveedor) return json({ error: 'No fue posible resolver la columna de proveedor.' }, 502);

    const isNit = /^\d{5,15}$/.test(q);
    const where = isNit && map.nitProveedor
      ? `${map.nitProveedor}='${soqlEscape(q)}'`
      : `upper(${map.proveedor}) like upper('%${soqlEscape(q)}%')`;

    const rows = await query(
      'contratos',
      { $where: where, $limit: String(pageSize), $offset: String((page - 1) * pageSize), $order: map.fechaFirma ? `${map.fechaFirma} DESC` : ':id DESC' },
      { cacheTtlMs: 60_000, appToken }
    );
    const contratos = rows.map(toSimpleContrato);

    const totalValor = contratos.reduce((acc, c) => acc + (Number(c.valorContrato) || 0), 0);
    const porEntidad = {};
    for (const c of contratos) {
      const key = c.entidad || 'Desconocida';
      porEntidad[key] = (porEntidad[key] || 0) + 1;
    }

    return json({
      consulta: q,
      totalContratosEncontrados: contratos.length,
      pagina: page, tamanoPagina: pageSize, hayMas: contratos.length === pageSize,
      valorAcumulado: totalValor,
      entidades: Object.entries(porEntidad).sort((a, b) => b[1] - a[1]).map(([entidad, numContratos]) => ({ entidad, numContratos })),
      contratos,
      nota: null,
      fuente: 'SECOP II - Contratos Electrónicos, datos.gov.co (dataset jbjy-vk9h)',
    });
  } catch (err) {
    return json({ error: 'No fue posible consultar la fuente oficial (datos.gov.co) en este momento.', detalle: err.message }, 502);
  }
}
