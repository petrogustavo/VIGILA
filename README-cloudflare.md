# Desplegar VIGILA en Cloudflare Pages

El frontend de VIGILA (`public/`) se publica como sitio estático y las rutas de API ubicadas en `functions/` se ejecutan como **Cloudflare Pages Functions**.

## Opción A — desde GitHub (recomendada)

1. En Cloudflare, entra a **Workers & Pages → Pages** y conecta el repositorio `petrogustavo/VIGILA`.
2. Configura el proyecto así:
   - **Project name:** `vigila`
   - **Production branch:** `main`
   - **Framework preset:** `None`
   - **Root directory:** `/` (raíz del repositorio)
   - **Build command:** déjalo vacío; este proyecto no necesita compilación.
   - **Build output directory:** `public`
3. Cloudflare detecta automáticamente `functions/` y publica sus archivos como Pages Functions.
4. Configura en **Settings → Environment variables** las variables que realmente utilice tu despliegue. En esta versión se contemplan `SOCRATA_APP_TOKEN` y `ANTHROPIC_API_KEY`; son opcionales según las funciones que uses.
5. Guarda la configuración y vuelve a desplegar desde **Deployments**.

**Importante:** si Cloudflare muestra un campo personalizado **Deploy command**, no uses `npx wrangler deploy`: ese comando es para Workers y falla en Pages. Para despliegue automático conectado a GitHub, no hace falta un comando de despliegue personalizado.

## Opción B — despliegue manual con Wrangler

Desde la raíz del repositorio, ejecuta:

```bash
npx wrangler pages deploy public --project-name vigila
```

Para probar localmente:

```bash
npx wrangler pages dev public
```

Las variables locales pueden guardarse en `.dev.vars` (archivo que no debe subirse al repositorio):

```dotenv
SOCRATA_APP_TOKEN=tu_token
ANTHROPIC_API_KEY=tu_key
```

## Notas técnicas

- Las funciones de `functions/` usan el runtime de Cloudflare Pages/Workers.
- Los secretos y tokens deben configurarse en el panel de Cloudflare, no escribirse en el código ni subirse al repositorio.
- La caché y el rate limiting en memoria son locales a cada instancia y no constituyen almacenamiento o limitación global. Para necesidades globales, evalúa Cloudflare KV y reglas de Rate Limiting.
