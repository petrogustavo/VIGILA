// functions/api/analizar.js  ->  POST /api/analizar
import { analisisBasico, analisisConClaude } from '../../src/ai.js';
import { json } from '../../src/domain.js';

export async function onRequestPost({ request, env }) {
  let expediente;
  try {
    expediente = await request.json();
  } catch {
    return json({ error: 'JSON inválido' }, 400);
  }
  if (!expediente.proceso && !expediente.contrato) {
    return json({ error: 'Se requiere proceso y/o contrato' }, 400);
  }
  const conClaude = await analisisConClaude(expediente, env.ANTHROPIC_API_KEY).catch(() => null);
  if (conClaude) return json(conClaude);
  return json(analisisBasico(expediente));
}
