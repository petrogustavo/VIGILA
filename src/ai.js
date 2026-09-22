// src/ai.js (versión Cloudflare — usa fetch en vez de https.request)

function pct(a, b) {
  if (!a || a === 0) return null;
  return (((b - a) / a) * 100).toFixed(1);
}
function fmtCOP(v) {
  const n = Number(v);
  if (Number.isNaN(n)) return null;
  return n.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
}

export function analisisBasico(expediente) {
  const { proceso, contrato } = expediente;
  const puntosRevision = [];

  const valorInicial = proceso?.valorEstimado ?? contrato?.valorContrato;
  const valorFinal = contrato?.valorContrato ?? proceso?.valorAdjudicado;
  const cambio = pct(Number(valorInicial), Number(valorFinal));

  if (cambio !== null && Math.abs(Number(cambio)) >= 10) {
    puntosRevision.push(
      `El valor pasó de ${fmtCOP(valorInicial)} a ${fmtCOP(valorFinal)} (variación de ${cambio}%). ` +
      `Este dato podría ser relevante para revisión; para conocer el motivo exacto, consulte los documentos del expediente.`
    );
  }
  if (contrato?.fechaFin && contrato?.fechaFinEjecucion && contrato.fechaFin !== contrato.fechaFinEjecucion) {
    puntosRevision.push(
      `La fecha de fin del contrato (${contrato.fechaFin}) difiere de la fecha de fin de ejecución registrada (${contrato.fechaFinEjecucion}). ` +
      `Se registró una modificación del plazo; consulte las adendas o modificaciones para más detalle.`
    );
  }
  if (contrato?.estado && /suspend/i.test(contrato.estado)) {
    puntosRevision.push(`El contrato registra un estado de suspensión ("${contrato.estado}"). Este dato podría ser relevante para revisión.`);
  }
  if (proceso?.adjudicado === 'No' || proceso?.adjudicado === false) {
    puntosRevision.push('El proceso figura como no adjudicado en la fuente consultada.');
  }
  if (puntosRevision.length === 0) {
    puntosRevision.push('No se identificaron variaciones grandes de valor o plazo en los campos disponibles de la fuente pública.');
  }

  return {
    fuente: 'reglas',
    queSeContrata: proceso?.objeto || contrato?.objeto || 'No disponible en la fuente pública.',
    quienContrata: proceso?.entidad || contrato?.entidad || 'No disponible.',
    contratista: contrato?.proveedor || proceso?.proveedorAdjudicado || 'No disponible / proceso no adjudicado aún.',
    valores: {
      inicial: valorInicial ? fmtCOP(valorInicial) : 'No disponible',
      final: valorFinal ? fmtCOP(valorFinal) : 'No disponible',
      variacionPorcentual: cambio,
    },
    puntosRevision,
    aviso:
      'Este análisis se genera automáticamente a partir de los datos públicos disponibles y NO constituye una acusación de irregularidad, corrupción o delito. Verifique siempre la fuente oficial.',
  };
}

/**
 * Usa la API de Claude (fetch) SOLO con los datos ya extraídos del
 * expediente. Requiere apiKey; si no se pasa, retorna null.
 */
export async function analisisConClaude(expediente, apiKey) {
  if (!apiKey) return null;

  const datos = JSON.stringify(expediente, null, 2).slice(0, 12000);
  const prompt =
    `Estos son datos públicos de un proceso de contratación estatal colombiano (SECOP), ya extraídos de la fuente oficial. ` +
    `Redacta una explicación breve en español, en lenguaje sencillo para un ciudadano sin conocimientos técnicos, con estas secciones ` +
    `con títulos exactos: "¿Qué se está contratando?", "¿Quién contrata?", "¿Quién es el contratista?", "¿Cuánto vale?", "¿Qué pasó?" (cronología breve), ` +
    `"Aspectos para revisar". ` +
    `Reglas estrictas: usa ÚNICAMENTE la información dada abajo, no inventes cifras ni fechas. ` +
    `En "Aspectos para revisar" NUNCA afirmes que hay corrupción, fraude o irregularidad; usa frases como "este dato podría ser relevante para revisión" ` +
    `y remite siempre a "consulte el documento oficial" para confirmar motivos. Si un dato no está disponible, dilo explícitamente en vez de inventarlo.\n\n` +
    `DATOS:\n${datos}`;

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1200,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    const data = await res.json();
    const text = (data.content || []).map((b) => b.text || '').join('\n');
    if (!text) return null;
    return { fuente: 'claude', texto: text };
  } catch {
    return null;
  }
}
