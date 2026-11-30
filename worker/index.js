import { onRequestGet as buscar } from "../functions/api/buscar.js";
import { onRequestPost as analizar } from "../functions/api/analizar.js";
import { onRequestGet as contratista } from "../functions/api/contratista.js";
import { onRequestGet as entidad } from "../functions/api/entidad.js";
import { onRequestGet as proceso } from "../functions/api/proceso.js";
import { onRequestGet as datasets } from "../functions/api/datasets.js";
import { onRequestGet as entidades } from "../functions/api/entidades.js";
import { onRequestGet as contratistasLista } from "../functions/api/contratistas-lista.js";

const routes = {
  "/api/buscar": { GET: buscar },
  "/api/analizar": { POST: analizar },
  "/api/contratista": { GET: contratista },
  "/api/entidad": { GET: entidad },
  "/api/proceso": { GET: proceso },
  "/api/datasets": { GET: datasets },
  "/api/entidades": { GET: entidades },
  "/api/contratistas": { GET: contratistasLista },
};

function json(data, status = 404) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      const route = routes[url.pathname];
      if (!route) return json({ error: "Ruta API no encontrada." }, 404);

      const handler = route[request.method];
      if (!handler) {
        return json({ error: "Método no permitido." }, 405);
      }

      try {
        return await handler({ request, env, params: {}, data: {}, waitUntil: ctx.waitUntil.bind(ctx) });
      } catch (error) {
        console.error("VIGILA API error:", error);
        return json({ error: "Error interno de VIGILA." }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
