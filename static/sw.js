/* Service worker do Palavra Viva: leitura offline das palavras, imagens e áudios. */
const NOME = 'palavra-viva-v2';
// A lista é gerada a partir do manifesto do léxico por scripts/gerar-precache.ts.
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    fetch('./sw-recursos.json')
      .then((resposta) => resposta.json())
      .catch(() => [])
      .then((recursos) => caches.open(NOME).then((cache) => Promise.all(
        recursos.map((caminho) => cache.add(caminho).catch(() => undefined))
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(
        nomes.filter((nome) => nome !== NOME).map((nome) => caches.delete(nome))
      ))
      .then(() => self.clients.claim())
  );
});

/** Nunca guardar respostas de API: sessões e dados pedagógicos não podem ficar em cache. */
function eApi(url) {
  return url.pathname.includes('/api/');
}

/**
 * Rotas cujo HTML depende da sessão ou de dados pessoais. Mesmo na build
 * estática (demo) não devem ser guardadas: um SW registado na demo continua
 * ativo se o mesmo domínio passar a servir a build com servidor.
 */
function ePrivado(url) {
  return /^\/(professor|crianca|perfil|entrar|sair|redefinir|esqueci-me)(\/|$)/.test(url.pathname);
}

/** Uma resposta com cookie ou no-store nunca pode entrar no cache. */
function podeCachear(resposta) {
  return resposta.ok &&
    !resposta.headers.has('set-cookie') &&
    !/(no-store|private)/i.test(resposta.headers.get('cache-control') ?? '');
}

/** Recursos imutáveis: cache-first, com atualização silenciosa em segundo plano. */
function eAsset(url) {
  return /\.(js|css|svg|png|jpg|webp|woff2|mp3|webmanifest)$/.test(url.pathname) ||
    url.pathname.includes('/palavras/') ||
    url.pathname.includes('/audio/') ||
    url.pathname.includes('/fonts/') ||
    url.pathname.includes('/_app/');
}

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return;

  const url = new URL(pedido.url);
  if (eApi(url) || ePrivado(url)) return; // Sempre pela rede: nada de dados pessoais em cache.

  if (eAsset(url)) {
    evento.respondWith(
      caches.match(pedido).then((emCache) => {
        const rede = fetch(pedido).then((resposta) => {
          if (podeCachear(resposta) && resposta.type === 'basic') {
            const copia = resposta.clone();
            void caches.open(NOME).then((cache) => cache.put(pedido, copia));
          }
          return resposta;
        }).catch(() => emCache);
        return emCache ?? rede;
      })
    );
    return;
  }

  // Navegação: apenas a rede, sem fallback de cache. Assim uma versão antiga
  // (possivelmente vulnerável) nunca é servida indefinidamente após uma
  // atualização, e nenhum HTML com dados da sessão fica retido no browser.
  evento.respondWith(fetch(pedido).catch(() => caches.match('./404.html') ?? Response.error()));
});
