# VIGILA — Arquitectura y rediseño

## Dirección del producto

VIGILA es una interfaz ciudadana de consulta y seguimiento de la contratación pública colombiana. Su objetivo es conservar la profundidad de consulta de SECOP y reducir la complejidad de navegación. No es una plataforma transaccional: no publica ofertas, no presenta observaciones dentro de SECOP ni reemplaza el expediente oficial.

Principios:
1. Cobertura por fuentes: SECOP I, SECOP II y Tienda Virtual del Estado Colombiano (TVEC).
2. Fidelidad: los registros conservan los campos que entrega cada conjunto de datos.
3. Trazabilidad: cada resultado identifica plataforma, conjunto, fecha de consulta y enlace a la fuente.
4. Neutralidad: patrones y diferencias se presentan como señales para revisión, nunca como prueba automática de irregularidad.
5. Navegación mixta: paginación en búsquedas precisas; carga progresiva en exploración.
6. Accesibilidad: controles etiquetados, estados vacíos, teclado, contraste y respeto por reduced motion.

## Arquitectura técnica

### Frontend
- Aplicación SPA vanilla JavaScript existente; se conserva el router hash.
- `public/index.html`: shell y navegación.
- `public/js/app.js`: vistas y acciones.
- `public/css/styles.css` y `public/css/redesign.css`: estilos existentes y capa visual incremental.
- La ruta `#/datos` explora conjuntos, consulta registros originales y expande todos los campos de cada fila.
- No se migra a React solo por estética. Tailwind puede incorporarse luego como CSS compilado; no cargar Tailwind Play CDN en producción.

### Backend
- Cloudflare Worker sirve activos estáticos y enruta `/api/*`.
- `src/catalogo.js` mantiene una allowlist de conjuntos públicos con IDs verificados.
- `src/socrata.js` contiene la comunicación común con Socrata y caché.
- `functions/api/catalogo.js` publica el catálogo disponible.
- `functions/api/datos.js` consulta filas originales de un conjunto permitido.
- Las rutas especializadas existentes se mantienen durante la transición.

### Flujo de datos
1. El navegador solicita `/api/catalogo`.
2. El usuario selecciona plataforma y conjunto.
3. El navegador solicita `/api/datos?dataset=<clave>&q=<texto>&page=<n>`.
4. El Worker valida la clave contra la allowlist; nunca acepta un ID Socrata arbitrario.
5. Socrata devuelve los campos originales; VIGILA los presenta sin descartar columnas.
6. La ficha conserva enlaces a Datos Abiertos y, cuando existe, al expediente original.

## Mapa de navegación
- Inicio: acceso rápido a fuentes, búsquedas y seguimientos.
- Datos SECOP: catálogo de conjuntos, búsqueda y exploración tabular.
- Procesos: búsqueda unificada y ficha del procedimiento.
- Contratos: consulta y ficha contractual.
- Entidades: perfil y actividad contractual.
- Proveedores: perfil y contratos relacionados.
- Mis vigilancias: procesos guardados, notas y revisiones.
- Comparar: comparación de registros seleccionados.
- Fuentes y metodología: cobertura, actualización, límites y enlaces oficiales.

## Catálogo inicial incorporado

### SECOP II
- Procesos de contratación — p6dx-8zbt
- Contratos electrónicos — jbjy-vk9h
- Proveedores registrados — qmzu-gj57
- Adiciones — cb9c-h8sn
- Proponentes por proceso — hgi6-6wh3
- Ofertas 2023–2024 — b28v-edj8
- Ofertas 2025–2026 — wi7w-2nvm
- Rubros presupuestales — cwhv-7fnp
- Compromisos presupuestales — skc9-met7
- Facturas — ibyt-yi2f
- Garantías — gjp9-cutm
- Plan Anual de Adquisiciones — b6m4-qgqv
- Solicitudes CDP — a86w-fh92

### SECOP I
- Procesos de compra pública — f789-7hwg
- Procesos históricos — qddk-cgux

### TVEC
- Consolidado de órdenes de compra — rgxm-mmea

Los IDs y nombres deben verificarse periódicamente contra el catálogo oficial de Colombia Compra Eficiente. Los conjuntos no comparten necesariamente esquema, frecuencia, detalle o disponibilidad documental.

## Navegación y rendimiento
- Búsqueda: paginación explícita, filtros en URL y tamaños acotados.
- Exploración: carga progresiva con botón accesible «Cargar más» y observador de intersección como mejora; evitar descargar millones de filas.
- API: máximo 50 filas por solicitud, búsqueda de texto acotada y allowlist de IDs.
- Cache corta en Worker para consultas idénticas.
- No ejecutar consultas sin filtros en datasets masivos desde la portada.
- Futuro: cursor estable por clave de ordenamiento, conteos agregados por consultas separadas y cache compartida de Cloudflare.

## Modelo de datos y relaciones

No asumir que todos los conjuntos comparten columnas. Los vínculos entre procesos, contratos, proveedores, ofertas, adiciones, garantías, compromisos y facturas se harán con identificadores de origen solo cuando estén presentes y documentados. No unir registros por similitud de nombres como si fuera una relación confirmada.

## Herramientas de veeduría
- Guardar proceso/contrato con referencia a la fuente.
- Añadir notas con fecha y autor local.
- Registrar documentos consultados y enlaces de evidencia.
- Mantener bitácora de cambios entre consultas.
- Exportar fichas e informes con fuentes, fechas y límites.
- Separar dato original, cálculo derivado y observación del usuario.

La versión actual mantiene seguimiento y comparación en localStorage. Para cuentas, sincronización y colaboración se necesitará base de datos y autenticación.

## Fases
1. Catálogo verificable y consulta genérica de filas originales.
2. Navegación, paginación y carga progresiva.
3. Fichas y relaciones entre procesos, contratos y conjuntos complementarios.
4. Expedientes personales, notas, evidencias, historial y exportación.
5. Cache compartida, cursor estable, índices de búsqueda y pruebas de rendimiento.
6. Auditar el resto de conjuntos oficiales: modificaciones, contactos, archivos, anexos y demás conjuntos cuando su publicación y acceso estén verificados.

## Límites y transparencia

Los datos son publicados por las entidades y la Agencia no certifica la veracidad de lo que cada entidad registra. VIGILA no debe alterar ni corregir silenciosamente el dato original. Mostrar fuente, fecha de consulta y, cuando esté disponible, fecha de actualización del conjunto. Para documentos y actuaciones oficiales, dirigir al expediente de la plataforma correspondiente.
