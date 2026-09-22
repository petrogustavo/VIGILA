// src/domain.js — lógica compartida por todas las funciones de /functions/api
import { getField } from './fields.js';

export function soqlEscape(str) {
  return String(str).replace(/'/g, "''");
}

export function extractUrl(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val.url) return val.url;
  return null;
}

export function toSimpleProceso(rec) {
  if (!rec) return null;
  const g = (f) => getField('procesos', rec, f);
  return {
    idProceso: g('idProceso'),
    referencia: g('referencia'),
    entidad: g('entidad'),
    nitEntidad: g('nitEntidad'),
    departamento: g('departamento'),
    ciudad: g('ciudad'),
    objeto: g('objeto'),
    modalidad: g('modalidad'),
    tipoContrato: g('tipoContrato'),
    fechaPublicacion: g('fechaPublicacion'),
    fechaAdjudicacion: g('fechaAdjudicacion'),
    valorEstimado: g('valorEstimado'),
    valorAdjudicado: g('valorAdjudicado'),
    estado: g('estado'),
    adjudicado: g('adjudicado'),
    proveedorAdjudicado: g('proveedorAdjudicado'),
    nitProveedorAdjudicado: g('nitProveedorAdjudicado'),
    urlProceso: extractUrl(g('urlProceso')),
    fuente: 'SECOP II - Procesos de Contratación (datos.gov.co)',
  };
}

export function toSimpleContrato(rec) {
  if (!rec) return null;
  const g = (f) => getField('contratos', rec, f);
  return {
    idContrato: g('idContrato'),
    referenciaContrato: g('referenciaContrato'),
    idProceso: g('idProceso'),
    entidad: g('entidad'),
    nitEntidad: g('nitEntidad'),
    departamento: g('departamento'),
    ciudad: g('ciudad'),
    objeto: g('objeto'),
    proveedor: g('proveedor'),
    nitProveedor: g('nitProveedor'),
    esPyme: g('esPyme'),
    valorContrato: g('valorContrato'),
    valorPagado: g('valorPagado'),
    valorFacturado: g('valorFacturado'),
    fechaFirma: g('fechaFirma'),
    fechaInicio: g('fechaInicio'),
    fechaFin: g('fechaFin'),
    fechaInicioEjecucion: g('fechaInicioEjecucion'),
    fechaFinEjecucion: g('fechaFinEjecucion'),
    estado: g('estado'),
    modalidad: g('modalidad'),
    tipoContrato: g('tipoContrato'),
    urlProceso: extractUrl(g('urlProceso')),
    fuente: 'SECOP II - Contratos Electrónicos (datos.gov.co)',
  };
}

export function buildCronologia(proceso, contrato) {
  const eventos = [];
  const add = (fecha, titulo, detalle) => {
    if (fecha) eventos.push({ fecha, titulo, detalle: detalle || null });
  };
  if (proceso) {
    add(proceso.fechaPublicacion, 'Publicación del proceso');
    add(proceso.fechaAdjudicacion, 'Adjudicación', proceso.proveedorAdjudicado ? `A: ${proceso.proveedorAdjudicado}` : null);
  }
  if (contrato) {
    add(contrato.fechaFirma, 'Firma del contrato');
    add(contrato.fechaInicio, 'Inicio del contrato');
    add(contrato.fechaInicioEjecucion, 'Inicio de ejecución');
    add(contrato.fechaFinEjecucion, 'Fin de ejecución');
    add(contrato.fechaFin, 'Fin del contrato');
  }
  eventos.sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
  return eventos;
}

export function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
