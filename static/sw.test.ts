import { assertEquals } from 'jsr:@std/assert';

type Ouvintes = Record<string, (evento: unknown) => void>;
type Estado = { guardados: string[]; respondido: boolean };

/** Carrega o SW com um `self` falso que regista o que seria cacheado. */
async function carregar(valorResposta: Response): Promise<{ ouvintes: Ouvintes; estado: Estado }> {
  const texto = await Deno.readTextFile(new URL('./sw.js', import.meta.url));
  const ouvintes: Ouvintes = {};
  const estado: Estado = { guardados: [], respondido: false };
  const cache = {
    add: (caminho: string) => { estado.guardados.push(String(caminho)); return Promise.resolve(); },
    put: (pedido: Request | string) => {
      estado.guardados.push(typeof pedido === 'string' ? pedido : pedido.url);
      return Promise.resolve();
    }
  };
  const selfFalso = {
    addEventListener: (nome: string, fn: (evento: unknown) => void) => {
      ouvintes[nome] = fn;
    },
    skipWaiting: () => {},
    clients: { claim: () => {} },
    caches: {
      open: () => Promise.resolve(cache),
      keys: () => Promise.resolve([]),
      delete: () => Promise.resolve(true),
      match: () => Promise.resolve(undefined)
    }
  };
  // Injeta `fetch` e `Response` para simular a rede sem sair do processo.
  const fn = new Function(
    'self',
    'fetch',
    'Response',
    'caches',
    `${texto}; return self;`
  );
  const rede = () => Promise.resolve(valorResposta);
  fn(selfFalso, rede, Response, selfFalso.caches);
  return { ouvintes, estado };
}

/** `new Response()` dá tipo "default" em Deno; um SW vê "basic" na mesma origem. */
function respostaBasica(cabecalhos: HeadersInit = {}): Response {
  const resposta = new Response('<html></html>', { headers: cabecalhos });
  Object.defineProperty(resposta, 'type', { value: 'basic' });
  return resposta;
}

function eventoGet(url: string, estado: Estado) {
  return {
    request: { method: 'GET', url, headers: new Headers() },
    respondWith: (promessa: Promise<unknown>) => {
      estado.respondido = true;
      void promessa.catch(() => undefined);
    }
  };
}

Deno.test('service worker: nunca responde a pedidos de API', async () => {
  const { ouvintes, estado } = await carregar(new Response('ok'));
  const evt = eventoGet('http://localhost/api/estado', estado);
  ouvintes.fetch(evt);
  assertEquals(estado.respondido, false);
});

Deno.test('service worker: nao cacheia paginas privadas nem respostas com cookie', async () => {
  for (const caminho of ['/professor/', '/crianca/', '/perfil/', '/entrar/']) {
    const resposta = respostaBasica({ 'Set-Cookie': 'pv_sessao=falso; HttpOnly' });
    const { ouvintes, estado } = await carregar(resposta);
    ouvintes.fetch(eventoGet(`http://localhost${caminho}`, estado));
    await new Promise((r) => setTimeout(r, 0));
    assertEquals(
      estado.guardados.some((g) => g.includes(caminho)),
      false,
      `${caminho} nao devia ser guardado em cache pelo SW`
    );
  }
});

Deno.test('service worker: cacheia apenas recursos estaticos publicos', async () => {
  const { ouvintes, estado } = await carregar(respostaBasica());
  ouvintes.fetch(eventoGet('http://localhost/palavras/gato.svg', estado));
  await new Promise((r) => setTimeout(r, 0));
  assertEquals(estado.guardados.some((g) => g.includes('/palavras/gato.svg')), true);
});
