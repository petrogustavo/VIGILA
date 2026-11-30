# VIGILA en Cloudflare Workers

VIGILA se despliega como **Cloudflare Worker con Static Assets**. El Worker sirve la interfaz desde `public/` y enruta las peticiones `/api/*` hacia las funciones de `functions/api/`.

## Configuración del proyecto

El repositorio incluye `wrangler.toml` con:

- Worker entrypoint: `worker/index.js`
- Static assets: `public/`
- Binding de assets: `ASSETS`

En Cloudflare, conecta el repositorio `petrogustavo/VIGILA`, rama `main`, como **Worker** (no Pages).

- Root directory: `/`
- Build command: vacío
- Deploy command: `npx wrangler deploy`

No configures un directorio de salida de Pages. Si el panel indica que el proyecto es Pages, estás en el tipo de proyecto equivocado.

## Variables y secretos

Configura en Worker → Settings → Variables and Secrets, según las funciones que quieras utilizar:

- `SOCRATA_APP_TOKEN`: token de aplicación de Socrata/Datos Abiertos. Recomendado para mejorar límites de consulta; la consulta puede intentar funcionar sin él.
- `ANTHROPIC_API_KEY`: opcional. Habilita el análisis con Claude; sin esta clave, VIGILA utiliza el análisis básico.

Nunca escribas estas claves en el código ni las subas al repositorio.

## Rutas

- `GET /api/buscar`: consulta procesos de SECOP II.
- `GET /api/proceso?id=...`: detalle de proceso y contrato asociado.
- `GET /api/datasets?dataset=...&q=...&page=...`: explorador genérico de conjuntos oficiales de Datos Abiertos, con metadatos de columnas, paginación y carga incremental.
- `GET /api/entidad?q=...`: resumen de contratación de una entidad.
- `GET /api/contratista?q=...`: resumen de contratos de un proveedor.
- `POST /api/analizar`: explicación básica o análisis con Claude.

## Explorador de datos abiertos

La sección `#/datos` consulta registros originales de 21 conjuntos publicados por Colombia Compra Eficiente en datos.gov.co. El catálogo integrado incluye SECOP I (procesos, histórico, proponentes, adiciones, multas/sanciones y PAA), SECOP II (procesos, contratos, proveedores, adiciones, contactos, rubros, compromisos, garantías, facturas y PAA), SECOP Integrado y TVEC (órdenes e ítems). Cada conjunto se consulta con su identificador oficial de Socrata; la interfaz muestra campos del registro, JSON original, enlace al conjunto y fecha/hora de consulta.

La búsqueda general usa el parámetro de texto `$q` de Socrata y expone todos los campos originales del registro, además del JSON sin transformar. Los resultados se consultan en páginas de 30 registros o mediante carga incremental al desplazarse. El portal de datos abiertos puede imponer límites de consulta y disponibilidad; VIGILA no descarga masivamente las bases ni promete que la fuente esté siempre disponible. La vista pública del expediente y sus documentos se siguen verificando en la plataforma oficial.

## Funciones de la interfaz

- Comparador local de hasta tres procesos: selecciona procesos desde resultados y contrasta los campos devueltos por SECOP II.
- Radar de seguimiento: guarda procesos en el navegador y compara manualmente sus datos con una consulta posterior.
- Bitácora local de veeduría por proceso: lista de verificación y notas de revisión guardadas en el navegador, sin sincronización ni envío a entidades.
- Pulso de contratación: muestra una muestra de los 20 procesos recientes devueltos por la API, con agregados limitados a esa muestra.
- Ficha de proceso imprimible: permite guardar la ficha visible como PDF desde el navegador y abrir el expediente oficial para descargar los documentos originales.

### Límites importantes

El comparador y el radar guardan sus selecciones en el almacenamiento local del navegador. No requieren cuenta, pero tampoco se sincronizan entre dispositivos. El radar solo revisa cambios cuando el usuario pulsa «Revisar cambios»; no ejecuta tareas en segundo plano ni envía notificaciones externas.

El panel territorial resume los departamentos presentes en la muestra consultada. No es un mapa geográfico: el dataset consultado no entrega coordenadas geográficas fiables para dibujar ubicaciones de procesos. La interfaz usa animaciones sutiles y respeta `prefers-reduced-motion`.

VIGILA no califica automáticamente un proceso como irregular. Los cambios y patrones son señales para revisión ciudadana, no conclusiones ni pruebas de conducta indebida. Verifica siempre los documentos originales en SECOP.

## Desarrollo local

Requiere Node.js y Wrangler:

```bash
npm install
npx wrangler dev
```

Para desplegar:

```bash
npx wrangler deploy
```
