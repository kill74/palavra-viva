/* Service worker do Palavra Viva: leitura offline das palavras, imagens e áudios. */
const NOME = 'palavra-viva-v2';
// A lista é gerada a partir do manifesto do léxico por scripts/gerar-precache.ts.
/**
 * Guarda um recurso no cache. Ao contrário de `cache.add`, aceita o 404.html:
 * o servidor responde-lhe com estado 404, mas é a página de fallback que o
 * service worker precisa de ter offline. Respostas inesperadas continuam a ser
 * ignoradas, para uma falha de rede não impedir a instalação.
 */
function guardar(cache, caminho) {
  return fetch(caminho)
    .then((resposta) => {
      if (resposta.ok || caminho.endsWith('404.html')) {
        return cache.put(caminho, resposta.clone());
      }
    })
    .catch(() => undefined);
}

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    fetch('./sw-recursos.json')
      .then((resposta) => resposta.json())
      .catch(() => [])
      .then((recursos) => caches.open(NOME).then((cache) => Promise.all(
        recursos.map((caminho) => guardar(cache, caminho))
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

  // Navegação pública: rede primeiro (nunca uma versão antiga por omissão).
  // Se a rede falhar, serve a página já visitada ou o 404 estático. As rotas
  // privadas nunca chegam aqui: `ePrivado` devolve o pedido à rede e nada é
  // guardado, pelo que uma página com sessão não fica disponível offline.
  evento.respondWith(
    fetch(pedido)
      .then((resposta) => {
        if (podeCachear(resposta) && resposta.type === 'basic') {
          const copia = resposta.clone();
          void caches.open(NOME).then((cache) => cache.put(pedido, copia));
        }
        return resposta;
      })
      .catch(() =>
        caches.match(pedido)
          .then((emCache) => emCache ?? caches.match('./404.html'))
          .then((resposta) => resposta ?? Response.error())
      )
  );
});
