/**
 * Registo do service worker apenas na versão estática (demonstração offline).
 *
 * Na build com servidor não registamos: a sessão e a base de dados não
 * funcionam sem rede, e um SW daria a falsa ideia de que a área reservada
 * continua disponível offline.
 */

let registado = false;

/** Tenta registar o service worker. Falhas são silenciosas e não afetam a app. */
export function registarServiceWorker(): void {
  if (registado) return;
  registado = true;
  if (!('serviceWorker' in navigator)) return;
  if (typeof location === 'undefined' || location.protocol === 'file:') return;

  // Respeita o BASE_PATH do Vite: o SW vive ao lado do manifest.
  const url = new URL(`sw.js`, new URL(import.meta.env.BASE_URL, location.origin));
  void navigator.serviceWorker.register(url.pathname, { scope: import.meta.env.BASE_URL }).catch(() => {
    // Ambientes sem suporte ou com CSP restritiva continuam a funcionar online.
  });
}
