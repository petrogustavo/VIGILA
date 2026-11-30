// functions/api/proceso.js  ->  GET /api/proceso?id=...
import { query, warmUpFieldMap } from '../../src/socrata.js';
import { getFieldMap } from '../../src/fields.js';
import { toSimpleProceso, toSimpleContrato, buildCronologia, soqlEscape, json } from '../../src/domain.js';

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const appToken = env.SOCRATA_APP_TOKEN;
  const id = params.get('id');
  if (!id) return json({ error: 'Falta el parámetro id' }, 400);

  try {
    if (!getFieldMap('procesos')) await warmUpFieldMap('procesos', appToken);
    const mapP = getFieldMap('procesos') || {};
    if (!mapP.idProceso) return json({ error: 'No fue posible resolver la columna de id en el dataset de procesos.' }, 502);

    const procesoRows = await query(
      'procesos',
      { $where: `${mapP.idProceso}='${soqlEscape(id)}'`, $limit: '1' },
      { cacheTtlMs: 60_000, appToken }
    );
    const proceso = toSimpleProceso(procesoRows[0]);
    if (!proceso) return json({ error: 'Proceso no encontrado en SECOP II con ese id.' }, 404);

    if (!getFieldMap('contratos')) await warmUpFieldMap('contratos', appToken);
    const mapC = getFieldMap('contratos') || {};
    let contrato = null;
    let contratoRow = null;
    if (mapC.idProceso) {
      const contratoRows = await query(
        'contratos',
        { $where: `${mapC.idProceso}='${soqlEscape(id)}'`, $limit: '1' },
        { cacheTtlMs: 60_000, appToken }
      );
      contratoRow = contratoRows[0] || null;
      contrato = toSimpleContrato(contratoRow);
    }

    return json({ proceso, contrato, cronologia: buildCronologia(proceso, contrato), registroProceso: procesoRows[0] || null, registroContrato: contratoRow });
  } catch (err) {
    return json({ error: 'No fue posible consultar la fuente oficial (datos.gov.co) en este momento.', detalle: err.message }, 502);
  }
}
