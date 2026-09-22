// src/cache.js
//
// Caché en memoria muy simple con expiración (TTL). Suficiente para un
// MVP de bajo costo: evita golpear la API de datos.gov.co con la misma
// consulta repetida en una ventana corta de tiempo. Para producción con
// varias instancias, esto debería reemplazarse por Redis (ver README).

const store = new Map();

export function cacheGet(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.value;
}

export function cacheSet(key, value, ttlMs) {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
  // Limpieza perezosa para que el Map no crezca indefinidamente.
  if (store.size > 2000) {
    const now = Date.now();
    for (const [k, v] of store) {
      if (now > v.expiresAt) store.delete(k);
    }
  }
}

export function cacheStats() {
  return { entries: store.size };
}
