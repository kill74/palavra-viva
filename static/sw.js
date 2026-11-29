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
  if (eApi(url)) return; // Deixa o browser falhar e a store decidir.

  if (eAsset(url)) {
    evento.respondWith(
      caches.match(pedido).then((emCache) => {
        const rede = fetch(pedido).then((resposta) => {
          if (resposta.ok && resposta.type === 'basic') {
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

  // Navegação: rede primeiro, fallback para a página já visitada.
  evento.respondWith(
    fetch(pedido).then((resposta) => {
      if (resposta.ok) {
        const copia = resposta.clone();
        void caches.open(NOME).then((cache) => cache.put(pedido, copia));
      }
      return resposta;
    }).catch(async () =>
      (await caches.match(pedido)) ??
      (await caches.match('./404.html')) ??
      Response.error()
    )
  );
});
