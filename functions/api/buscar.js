// functions/api/buscar.js  ->  GET /api/buscar
import { query, warmUpFieldMap } from '../../src/socrata.js';
import { getFieldMap } from '../../src/fields.js';
import { toSimpleProceso, soqlEscape, json } from '../../src/domain.js';

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const appToken = env.SOCRATA_APP_TOKEN;

  const q = params.get('q')?.trim();
  const entidad = params.get('entidad')?.trim();
  const departamento = params.get('departamento')?.trim();
  const nit = params.get('nit')?.trim();
  const modalidad = params.get('modalidad')?.trim();
  const estado = params.get('estado')?.trim();
  const anio = params.get('anio')?.trim();
  const valorMin = params.get('valorMin')?.trim();
  const valorMax = params.get('valorMax')?.trim();
  const page = Math.max(1, parseInt(params.get('page') || '1', 10));
  const pageSize = Math.min(50, Math.max(1, parseInt(params.get('pageSize') || '20', 10)));

  if (!getFieldMap('procesos')) await warmUpFieldMap('procesos', appToken);
  const map = getFieldMap('procesos') || {};

  const where = [];
  if (entidad && map.entidad) where.push(`upper(${map.entidad}) like upper('%${soqlEscape(entidad)}%')`);
  if (departamento && map.departamento) where.push(`upper(${map.departamento}) like upper('%${soqlEscape(departamento)}%')`);
  if (nit && map.nitEntidad) where.push(`${map.nitEntidad}='${soqlEscape(nit)}'`);
  if (modalidad && map.modalidad) where.push(`upper(${map.modalidad}) like upper('%${soqlEscape(modalidad)}%')`);
  if (estado && map.estado) where.push(`upper(${map.estado}) like upper('%${soqlEscape(estado)}%')`);
  if (anio && map.fechaPublicacion) where.push(`date_extract_y(${map.fechaPublicacion})=${parseInt(anio, 10)}`);
  if (valorMin && map.valorEstimado) where.push(`${map.valorEstimado} >= ${Number(valorMin)}`);
  if (valorMax && map.valorEstimado) where.push(`${map.valorEstimado} <= ${Number(valorMax)}`);

  const soqlParams = {
    $limit: String(pageSize),
    $offset: String((page - 1) * pageSize),
    $order: map.fechaPublicacion ? `${map.fechaPublicacion} DESC` : ':id DESC',
  };
  if (q) soqlParams.$q = q;
  if (where.length) soqlParams.$where = where.join(' AND ');

  try {
    const rows = await query('procesos', soqlParams, { cacheTtlMs: 45_000, appToken });
    return json({
      pagina: page,
      tamanoPagina: pageSize,
      resultados: rows.map(toSimpleProceso),
      fuente: 'SECOP II - Procesos de Contratación, datos.gov.co (dataset p6dx-8zbt)',
      nota: 'Los resultados se limitan a SECOP II (desde 2015).',
    });
  } catch (err) {
    return json({ error: 'No fue posible consultar la fuente oficial (datos.gov.co) en este momento.', detalle: err.message }, 502);
  }
}
