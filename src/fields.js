// src/fields.js
//
// Los datasets de SECOP en datos.gov.co (Socrata) documentan sus columnas,
// pero en la práctica los nombres exactos han cambiado levemente entre
// versiones de un mismo dataset (por ejemplo con/sin tildes normalizadas,
// "id_del_proceso" vs "id_proceso"). Para que esta app no se rompa por un
// nombre de columna distinto, en vez de asumir nombres fijos, RESOLVEMOS
// los campos en tiempo de ejecución contra las columnas reales que devuelve
// la API la primera vez que se consulta cada dataset, y cacheamos el mapeo.
//
// candidates: por cada campo lógico, una lista de nombres candidatos en
// orden de preferencia (coincidencia exacta primero). Si ninguno coincide
// exactamente, se intenta una coincidencia por substring como último
// recurso.

export const DATASETS = {
  // SECOP II - Procesos de Contratación (licitaciones, convocatorias, etc.)
  procesos: {
    id: 'p6dx-8zbt',
    label: 'SECOP II - Procesos de Contratación',
    fields: {
      idProceso: ['id_del_proceso', 'id_proceso'],
      referencia: ['referencia_del_proceso'],
      entidad: ['entidad'],
      nitEntidad: ['nit_entidad'],
      departamento: ['departamento_entidad', 'departamento'],
      ciudad: ['ciudad_entidad', 'ciudad'],
      ordenEntidad: ['orden_entidad', 'orden'],
      objeto: ['nombre_del_procedimiento', 'descripci_n_del_procedimiento', 'descripcion_del_procedimiento'],
      modalidad: ['modalidad_de_contratacion'],
      tipoContrato: ['tipo_de_contrato'],
      fechaPublicacion: ['fecha_de_publicacion_del', 'fecha_de_publicacion_del_proceso', 'fecha_de_publicacion'],
      fechaRecepcion: ['fecha_de_recepcion_de', 'fecha_de_recepcion_de_respuestas'],
      fechaApertura: ['fecha_de_apertura_del_proceso'],
      valorEstimado: ['precio_base'],
      estado: ['estado_del_procedimiento'],
      adjudicado: ['adjudicado'],
      fechaAdjudicacion: ['fecha_adjudicacion'],
      valorAdjudicado: ['valor_total_adjudicacion'],
      proveedorAdjudicado: ['nombre_del_adjudicador', 'nombre_del_proveedor'],
      nitProveedorAdjudicado: ['nit_del_proveedor_adjudicado'],
      urlProceso: ['urlproceso'],
      codigoCategoria: ['codigo_principal_de_categoria'],
    },
  },

  // SECOP II - Contratos Electrónicos (el contrato ya firmado/en ejecución)
  contratos: {
    id: 'jbjy-vk9h',
    label: 'SECOP II - Contratos Electrónicos',
    fields: {
      idContrato: ['id_contrato'],
      referenciaContrato: ['referencia_del_contrato'],
      idProceso: ['id_proceso'],
      referenciaProceso: ['referencia_del_proceso'],
      entidad: ['entidad'],
      nitEntidad: ['nit_entidad'],
      departamento: ['departamento'],
      ciudad: ['ciudad'],
      objeto: ['objeto_del_contrato', 'descripcion_del_proceso'],
      proveedor: ['proveedor_adjudicado'],
      nitProveedor: ['documento_proveedor'],
      tipoDocProveedor: ['tipodocproveedor'],
      esPyme: ['es_pyme'],
      valorContrato: ['valor_del_contrato'],
      valorPagado: ['valor_pagado'],
      valorFacturado: ['valor_facturado'],
      valorPendientePago: ['valor_pendiente_de_pago'],
      fechaFirma: ['fecha_de_firma'],
      fechaInicio: ['fecha_de_inicio_del_contrato'],
      fechaFin: ['fecha_de_fin_del_contrato'],
      fechaInicioEjecucion: ['fecha_de_inicio_de_ejecucion'],
      fechaFinEjecucion: ['fecha_de_fin_de_ejecucion'],
      estado: ['estado_contrato'],
      modalidad: ['modalidad_de_contratacion'],
      tipoContrato: ['tipo_de_contrato'],
      liquidacion: ['liquidaci_n', 'liquidacion'],
      urlProceso: ['urlproceso'],
    },
  },
};

// caché en memoria: dataset -> { logico: nombreRealDeColumna }
const resolvedCache = new Map();

/**
 * Dado un dataset lógico ('procesos' | 'contratos') y una muestra de
 * registros ya traídos de Socrata, construye (o completa) el mapeo de
 * campos lógicos -> nombres reales de columna.
 */
export function resolveFieldMap(datasetKey, sampleRecords) {
  if (resolvedCache.has(datasetKey)) return resolvedCache.get(datasetKey);
  const def = DATASETS[datasetKey];
  const keysUnion = new Set();
  for (const rec of sampleRecords || []) {
    Object.keys(rec).forEach((k) => keysUnion.add(k));
  }
  const map = {};
  for (const [logico, candidatos] of Object.entries(def.fields)) {
    let found = candidatos.find((c) => keysUnion.has(c));
    if (!found) {
      // último recurso: coincidencia por substring contra las columnas reales
      const lowerCandidates = candidatos.map((c) => c.toLowerCase());
      found = [...keysUnion].find((real) =>
        lowerCandidates.some((c) => real.toLowerCase().includes(c.split('_')[0]))
      );
    }
    map[logico] = found || null;
  }
  resolvedCache.set(datasetKey, map);
  return map;
}

export function getFieldMap(datasetKey) {
  return resolvedCache.get(datasetKey) || null;
}

/** Lee un campo lógico de un registro usando el mapeo resuelto. */
export function getField(datasetKey, record, logico) {
  const map = resolvedCache.get(datasetKey);
  if (!map) return undefined;
  const real = map[logico];
  return real ? record[real] : undefined;
}
