// functions/api/contratista.js  ->  GET /api/contratista?q=...
import { query, warmUpFieldMap } from '../../src/socrata.js';
import { getFieldMap } from '../../src/fields.js';
import { toSimpleContrato, soqlEscape, json } from '../../src/domain.js';

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const appToken = env.SOCRATA_APP_TOKEN;
  const q = params.get('q')?.trim();
  if (!q) return json({ error: 'Falta el parámetro q (nombre o NIT del contratista)' }, 400);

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
      { $where: where, $limit: '200', $order: map.fechaFirma ? `${map.fechaFirma} DESC` : ':id DESC' },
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
      valorAcumulado: totalValor,
      entidades: Object.entries(porEntidad).sort((a, b) => b[1] - a[1]).map(([entidad, numContratos]) => ({ entidad, numContratos })),
      contratos: contratos.slice(0, 50),
      nota: contratos.length === 200 ? 'Se limitó a 200 contratos más recientes; puede haber más en la fuente oficial.' : null,
      fuente: 'SECOP II - Contratos Electrónicos, datos.gov.co (dataset jbjy-vk9h)',
    });
  } catch (err) {
    return json({ error: 'No fue posible consultar la fuente oficial (datos.gov.co) en este momento.', detalle: err.message }, 502);
  }
}
