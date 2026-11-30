// Catálogo de conjuntos oficiales de contratación pública publicados en Datos Abiertos.
export const OPEN_DATASETS = {
  secop2_procesos: { id: "p6dx-8zbt", label: "SECOP II · Procesos de contratación", group: "SECOP II", description: "Procesos en desarrollo, adjudicados y publicados.", official: "https://www.datos.gov.co/Estad-sticas-Nacionales/SECOP-II-Procesos-de-Contrataci-n/p6dx-8zbt" },
  secop2_contratos: { id: "jbjy-vk9h", label: "SECOP II · Contratos electrónicos", group: "SECOP II", description: "Contratos electrónicos y datos de ejecución publicados.", official: "https://www.datos.gov.co/Estad-sticas-Nacionales/SECOP-II-Contratos-Electr-nicos/jbjy-vk9h" },
  secop2_adiciones: { id: "cb9c-h8sn", label: "SECOP II · Adiciones", group: "SECOP II", description: "Registros de adiciones contractuales.", official: "https://www.datos.gov.co/Gastos-Gubernamentales/SECOP-II-Adiciones/cb9c-h8sn" },
  secop2_contactos: { id: "4ex9-j3n8", label: "SECOP II · Contactos de entidades y proveedores", group: "SECOP II", description: "Datos de contacto y membresías publicados.", official: "https://www.datos.gov.co/Gastos-Gubernamentales/SECOP-II-Contacto-Entidades-y-Proveedores/4ex9-j3n8" },
  secop1_procesos: { id: "f789-7hwg", label: "SECOP I · Procesos de compra pública", group: "SECOP I", description: "Procesos de compra pública registrados en SECOP I.", official: "https://www.datos.gov.co/Estad-sticas-Nacionales/SECOP-I-Procesos-de-Compra-P-blica/f789-7hwg" },
  secop1_historico: { id: "qddk-cgux", label: "SECOP I · Procesos históricos", group: "SECOP I", description: "Registros históricos de procesos SECOP I.", official: "https://www.datos.gov.co/Estad-sticas-Nacionales/SECOP-I-Procesos-de-Compra-P-blica-Historico/qddk-cgux" },
  integrado: { id: "rpmr-utcd", label: "SECOP integrado · Procesos con contrato", group: "Integrado", description: "Información integrada de SECOP I y II que finalizó con contrato.", official: "https://www.datos.gov.co/Estad-sticas-Nacionales/SECOP-Integrado/rpmr-utcd" }
};

export function getDataset(key) { return OPEN_DATASETS[key] || null; }
