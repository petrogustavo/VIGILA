// src/ratelimit.js
//
// Rate limiting muy simple (ventana fija) por IP, en memoria. Suficiente
// para un MVP de una sola instancia. Para producción con varias instancias
// detrás de un balanceador, mover esto a Redis (ver README).

const WINDOW_MS = 60_000; // 1 minuto
const MAX_REQUESTS = 60; // por IP por minuto

const hits = new Map(); // ip -> { count, windowStart }

export function isRateLimited(ip) {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now - entry.windowStart > WINDOW_MS) {
    hits.set(ip, { count: 1, windowStart: now });
    return false;
  }
  entry.count += 1;
  if (entry.count > MAX_REQUESTS) return true;
  return false;
}
