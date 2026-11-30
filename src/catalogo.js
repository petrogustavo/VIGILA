// Catálogo verificado de conjuntos publicados por Colombia Compra Eficiente.
// Mantener este catálogo como allowlist: nunca aceptar IDs Socrata arbitrarios desde el navegador.
export const CATALOGO_DATASETS = [
  { key: "secop2-procesos", id: "p6dx-8zbt", label: "SECOP II · Procesos de contratación", plataforma: "SECOP II", grupo: "Procesos", descripcion: "Procedimientos de contratación publicados en SECOP II.", frecuencia: "Diaria", principal: true },
  { key: "secop2-contratos", id: "jbjy-vk9h", label: "SECOP II · Contratos electrónicos", plataforma: "SECOP II", grupo: "Contratos", descripcion: "Contratos electrónicos registrados en SECOP II.", frecuencia: "Diaria", principal: true },
  { key: "secop2-proveedores", id: "qmzu-gj57", label: "SECOP II · Proveedores registrados", plataforma: "SECOP II", grupo: "Proveedores", descripcion: "Información básica de proveedores registrados.", frecuencia: "Semanal" },
  { key: "secop2-adiciones", id: "cb9c-h8sn", label: "SECOP II · Adiciones y modificaciones", plataforma: "SECOP II", grupo: "Ejecución", descripcion: "Adiciones y modificaciones de contratos firmados.", frecuencia: "Diaria" },
  { key: "secop2-proponentes", id: "hgi6-6wh3", label: "SECOP II · Proponentes por proceso", plataforma: "SECOP II", grupo: "Participación", descripcion: "Proveedores que presentan propuestas en procesos de contratación.", frecuencia: "Diaria" },
  { key: "secop2-ofertas-2025-2026", id: "wi7w-2nvm", label: "SECOP II · Ofertas 2025–2026", plataforma: "SECOP II", grupo: "Participación", descripcion: "Ofertas registradas entre 2025 y 2026.", frecuencia: "Diaria" },
  { key: "secop2-ofertas-2023-2024", id: "b28v-edj8", label: "SECOP II · Ofertas 2023–2024", plataforma: "SECOP II", grupo: "Participación", descripcion: "Ofertas registradas entre 2023 y 2024.", frecuencia: "Diaria" },
  { key: "secop2-rubros", id: "cwhv-7fnp", label: "SECOP II · Rubros presupuestales", plataforma: "SECOP II", grupo: "Presupuesto", descripcion: "Rubros y posiciones presupuestales asociados a compromisos.", frecuencia: "Diaria" },
  { key: "secop2-compromisos", id: "skc9-met7", label: "SECOP II · Compromisos presupuestales", plataforma: "SECOP II", grupo: "Presupuesto", descripcion: "Compromisos presupuestales asociados a contratos.", frecuencia: "Diaria" },
  { key: "secop2-facturas", id: "ibyt-yi2f", label: "SECOP II · Facturas", plataforma: "SECOP II", grupo: "Ejecución", descripcion: "Facturas y registros de pago publicados en SECOP II.", frecuencia: "Semanal" },
  { key: "secop2-garantias", id: "gjp9-cutm", label: "SECOP II · Garantías", plataforma: "SECOP II", grupo: "Ejecución", descripcion: "Garantías asociadas a contratos publicados.", frecuencia: "Semanal" },
  { key: "secop2-paa", id: "b6m4-qgqv", label: "SECOP II · Plan Anual de Adquisiciones", plataforma: "SECOP II", grupo: "Planeación", descripcion: "Planes anuales de adquisiciones publicados por las entidades.", frecuencia: "Diaria" },
  { key: "secop2-cdps", id: "a86w-fh92", label: "SECOP II · Solicitudes CDP", plataforma: "SECOP II", grupo: "Presupuesto", descripcion: "Solicitudes de certificados de disponibilidad presupuestal.", frecuencia: "Por verificar" },
  { key: "secop1-procesos", id: "f789-7hwg", label: "SECOP I · Procesos de compra pública", plataforma: "SECOP I", grupo: "Procesos", descripcion: "Procesos publicados en SECOP I.", frecuencia: "Según fuente" },
  { key: "secop1-historico", id: "qddk-cgux", label: "SECOP I · Procesos históricos", plataforma: "SECOP I", grupo: "Procesos", descripcion: "Registros históricos de procesos de SECOP I.", frecuencia: "Histórico" },
  { key: "tvec-consolidado", id: "rgxm-mmea", label: "TVEC · Órdenes de compra consolidadas", plataforma: "TVEC", grupo: "Órdenes de compra", descripcion: "Compras realizadas mediante acuerdos marco e instrumentos de agregación de demanda.", frecuencia: "Diaria" }
];
export function getDataset(key) {
  return CATALOGO_DATASETS.find((item) => item.key === key) || null;
}