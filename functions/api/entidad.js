// functions/api/entidad.js  ->  GET /api/entidad?q=...&anio=...
import { query, warmUpFieldMap } from '../../src/socrata.js';
import { getFieldMap } from '../../src/fields.js';
import { toSimpleProceso, soqlEscape, json } from '../../src/domain.js';

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const appToken = env.SOCRATA_APP_TOKEN;
  const q = params.get('q')?.trim();
  const anio = params.get('anio')?.trim();
  const page = Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1);
  const pageSize = Math.min(50, Math.max(10, Number.parseInt(params.get("pageSize") || "20", 10) || 20));
  if (!q) return json({ error: 'Falta el parámetro q (nombre de la entidad)' }, 400);

  try {
    if (!getFieldMap('procesos')) await warmUpFieldMap('procesos', appToken);
    const map = getFieldMap('procesos') || {};
    if (!map.entidad) return json({ error: 'No fue posible resolver la columna de entidad.' }, 502);

    const where = [`upper(${map.entidad}) like upper('%${soqlEscape(q)}%')`];
    if (anio && map.fechaPublicacion) where.push(`date_extract_y(${map.fechaPublicacion})=${parseInt(anio, 10)}`);

    const rows = await query(
      'procesos',
      { $where: where.join(' AND '), $limit: String(pageSize), $offset: String((page - 1) * pageSize), $order: map.fechaPublicacion ? `${map.fechaPublicacion} DESC` : ':id DESC' },
      { cacheTtlMs: 60_000, appToken }
    );
    const procesos = rows.map(toSimpleProceso);

    const porModalidad = {};
    const porAnio = {};
    let valorTotal = 0;
    for (const p of procesos) {
      const modalidad = p.modalidad || 'No especificada';
      porModalidad[modalidad] = (porModalidad[modalidad] || 0) + 1;
      const anioProceso = p.fechaPublicacion ? new Date(p.fechaPublicacion).getFullYear() : 'Desconocido';
      porAnio[anioProceso] = (porAnio[anioProceso] || 0) + 1;
      valorTotal += Number(p.valorAdjudicado || p.valorEstimado || 0);
    }

    return json({
      consulta: q,
      totalProcesosEncontrados: procesos.length,
      pagina: page, tamanoPagina: pageSize, hayMas: procesos.length === pageSize,
      valorEstimadoAcumulado: valorTotal,
      porModalidad,
      porAnio,
      procesos,
      nota: null,
      fuente: 'SECOP II - Procesos de Contratación, datos.gov.co (dataset p6dx-8zbt)',
    });
  } catch (err) {
    return json({ error: 'No fue posible consultar la fuente oficial (datos.gov.co) en este momento.', detalle: err.message }, 502);
  }
}
