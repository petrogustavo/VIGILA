# Desplegar en Cloudflare Pages

Esta carpeta (`secop-veeduria-cf/`) es la **misma app** adaptada al
runtime de Cloudflare: el frontend (`public/`) se sirve como sitio
estático y cada ruta de la API es una **Pages Function** en
`functions/api/*.js` (Workers runtime, basado en `fetch`, no en
`http.createServer` de Node).

## Opción A — desde GitHub (recomendada, sin instalar nada)

1. Sube esta carpeta a un repo de GitHub:

   ```bash
   cd secop-veeduria-cf
   git init
   git add .
   git commit -m "MVP en Cloudflare Pages"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/secop-veeduria.git
   git push -u origin main
   ```

2. En el dashboard de Cloudflare: **Workers & Pages → Create → Pages →
   Connect to Git** y elige el repo.

3. Configuración de build:
   - **Framework preset:** None
   - **Build command:** (vacío — no hay build step)
   - **Build output directory:** `public`
   - Cloudflare detecta automáticamente la carpeta `functions/` y la
     despliega como Pages Functions; no hay que configurar nada extra
     para eso.

4. **Variables de entorno** (Settings → Environment variables), ambas
   opcionales:
   - `SOCRATA_APP_TOKEN`
   - `ANTHROPIC_API_KEY`

5. Deploy. Cloudflare te da una URL `*.pages.dev` (y puedes conectar tu
   propio dominio después, gratis, con SSL automático).

## Opción B — con Wrangler (CLI), sin GitHub

Requiere Node y `npx` (con acceso a internet para descargar `wrangler`,
que esta app en sí no necesita para correr):

```bash
cd secop-veeduria-cf
npx wrangler pages deploy public --project-name secop-veeduria
```

Wrangler detecta `functions/` automáticamente. Para probarlo en local
antes de publicar:

```bash
npx wrangler pages dev public
```

Para pasar las variables de entorno en local, crea `.dev.vars` en la
raíz de este proyecto (no lo subas a git):

```
SOCRATA_APP_TOKEN=tu_token
ANTHROPIC_API_KEY=tu_key
```

## Diferencias importantes frente a la versión Node (`secop-veeduria/`)

- `src/socrata.js` y `src/ai.js` usan `fetch()` en vez de los módulos
  `http`/`https` de Node, porque el runtime de Workers no tiene
  sockets ni `http.createServer`.
- Los tokens (`SOCRATA_APP_TOKEN`, `ANTHROPIC_API_KEY`) ya no se leen
  de `process.env`: cada función recibe `env` como parámetro
  (`onRequestGet({ request, env })`), que es como Cloudflare inyecta
  las variables configuradas en el dashboard.
- **La caché en memoria (`src/cache.js`) y el rate limiting
  (`src/ratelimit.js`) son "best effort" en este entorno.** Cloudflare
  puede ejecutar tu función en cualquiera de sus cientos de ubicaciones
  de borde, y cada una tiene su propia instancia con su propio `Map()`
  en memoria — no hay un único proceso compartido como en la versión
  Node. Funcionan como optimización dentro de una misma instancia
  "caliente", pero no son una caché ni un rate limit global confiables.
  Para eso, el siguiente paso natural es:
  - **Cloudflare KV** para la caché de resultados de Socrata (barato,
    ya integrado en la plataforma, se agrega como *binding* en
    `wrangler.toml` y el dashboard).
  - **Reglas de Rate Limiting de Cloudflare** (a nivel de dashboard,
    sin código) en vez de `src/ratelimit.js`, para un límite real por
    IP a nivel de todo el sitio.

El resto (buscador, filtros, expediente, cronología, perfiles, análisis
con IA, y las limitaciones de fuentes — solo SECOP II, nombres de
columna resueltos dinámicamente) es idéntico a lo descrito en el
`README.md` principal del proyecto.
