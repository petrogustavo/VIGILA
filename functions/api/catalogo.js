import { CATALOGO_DATASETS } from "../../src/catalogo.js";
import { json } from "../../src/domain.js";

export async function onRequestGet() {
  return json({
    conjuntos: CATALOGO_DATASETS,
    total: CATALOGO_DATASETS.length,
    fuente: "Agencia Nacional de Contratación Pública - Colombia Compra Eficiente / datos.gov.co",
    consultadoEn: new Date().toISOString(),
    nota: "La disponibilidad y actualización de cada conjunto depende de su fuente oficial."
  });
}