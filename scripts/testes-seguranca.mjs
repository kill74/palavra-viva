/**
 * Testes de segurança contra a build com servidor.
 *
 * Uso: deno task build:server && node scripts/testes-seguranca.mjs
 * Sobe o servidor com uma BD temporária e tenta as explorações conhecidas.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const porta = 4300 + Math.floor(Math.random() * 400);
const BASE = `http://127.0.0.1:${porta}`;
const dir = mkdtempSync(join(tmpdir(), 'pv-seg-'));
const bd = join(dir, 'teste.sqlite');

const resultados = [];
const caso = (nome, ok) => {
  resultados.push({ nome, ok });
  console.log(`${ok ? '✓' : '✗'} ${nome}`);
};

const servidor = spawn('node', ['servidor/index.js'], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    PORT: String(porta),
    ORIGIN: BASE,
    MODO_SERVIDOR: '1',
    PALAVRA_VIVA_DB: bd
  },
  stdio: 'ignore'
});

async function esperarServidor() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/entrar/`);
      if (r.ok) return;
    } catch { /* ainda a arrancar */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('O servidor não arrancou.');
}

let navegador;
try {
  await esperarServidor();

  // Seed da turma de demonstração na BD temporária.
  const seed = spawn('deno', ['task', 'db:seed'], {
    cwd: process.cwd(),
    env: { ...process.env, PALAVRA_VIVA_DB: bd },
    stdio: 'ignore'
  });
  await new Promise((resolve) => seed.on('exit', resolve));

  // 1. Cabeçalhos de segurança
  const resposta = await fetch(`${BASE}/entrar/`);
  const h = resposta.headers;
  const csp = h.get('content-security-policy') ?? '';
  caso('CSP presente', Boolean(csp));
  const scriptSrc = csp.split(';').find((d) => d.trim().startsWith('script-src')) ?? '';
  caso('script-src sem unsafe-inline', !scriptSrc.includes('unsafe-inline'));
  caso('CSP com nonce', csp.includes('nonce-'));
  caso('X-Frame-Options DENY', h.get('x-frame-options') === 'DENY');
  caso('X-Content-Type-Options nosniff', h.get('x-content-type-options') === 'nosniff');
  caso('Referrer-Policy', Boolean(h.get('referrer-policy')));
  caso('HSTS ausente em HTTP local', h.get('strict-transport-security') === null);

  // HSTS presente quando a origem configurada é HTTPS.
  const portaHttps = porta + 500;
  const servidorHttps = spawn('node', ['servidor/index.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(portaHttps),
      ORIGIN: `https://localhost:${portaHttps}`,
      MODO_SERVIDOR: '1',
      PALAVRA_VIVA_DB: bd
    },
    stdio: 'ignore'
  });
  try {
    let pronto = false;
    for (let i = 0; i < 50; i++) {
      try { if ((await fetch(`http://127.0.0.1:${portaHttps}/entrar/`)).ok) { pronto = true; break; } }
      catch { /* a arrancar */ }
      await new Promise((r) => setTimeout(r, 200));
    }
    if (pronto) {
      const rh = await fetch(`http://127.0.0.1:${portaHttps}/entrar/`);
      caso('HSTS presente em HTTPS',
        (rh.headers.get('strict-transport-security') ?? '').includes('max-age=31536000'));
    } else {
      caso('HSTS presente em HTTPS', false);
    }
  } finally {
    servidorHttps.kill();
  }

  // 2. Open redirect e registo escalado (via HTTP direto)
  const post = (url, corpo, cookie) => fetch(`${BASE}${url}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Origin: BASE,
      ...(cookie ? { Cookie: cookie } : {})
    },
    body: corpo,
    redirect: 'manual'
  });

  let r = await post('/api/entrar?tipo=entrar',
    'email=alice%40palavraviva.pt&password=alice2026%21&destino=%2Fprofessor%40evil.com');
  caso('Open redirect bloqueado', r.headers.get('location') === '/crianca/');
  const cookieSessao = (r.headers.get('set-cookie') ?? '').split(';')[0];

  const aviso = (resposta) =>
    decodeURIComponent(
      resposta.headers.get('set-cookie') ??
      resposta.headers.getSetCookie?.().join('; ') ??
      ''
    );

  r = await post('/api/entrar?tipo=registar',
    'email=novo%40x.pt&nome=Novo&password=SenhaForte123&papel=crianca');
  caso('Registo publico de crianca recusado', aviso(r).includes('pv_aviso'));

  // Rate limit do registo: 6 tentativas com passwords fracas devem ser travadas.
  for (let i = 0; i < 6; i++) {
    await post('/api/entrar?tipo=registar',
      `email=abuso${i}%40x.pt&nome=Abuso&password=fraca&papel=professora`);
  }
  r = await post('/api/entrar?tipo=registar',
    'email=abuso-final%40x.pt&nome=Abuso&password=fraca&papel=professora');
  caso('Rate limit de registo ativo',
    aviso(r).includes('Demasiados pedidos'));

  // Corpo gigante devolve 413 antes de ser lido para memória.
  const gigante = await fetch(`${BASE}/api/estado`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Origin: BASE,
      ...(cookieSessao ? { Cookie: cookieSessao } : {})
    },
    body: 'x'.repeat(6 * 1024 * 1024)
  });
  caso('Corpo acima de 5 MB rejeitado com 413', gigante.status === 413);

  // Concorrência otimista: GET devolve ETag e If-Match desatualizado dá 412.
  const leitura = await fetch(`${BASE}/api/estado`, {
    headers: { Accept: 'application/json', ...(cookieSessao ? { Cookie: cookieSessao } : {}) }
  });
  const etag = leitura.headers.get('etag');
  const estadoAtual = await leitura.json().catch(() => ({}));
  caso('GET /api/estado devolve ETag', Boolean(etag));
  if (etag) {
    const conflito = await fetch(`${BASE}/api/estado`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'If-Match': '"etag-inexistente"',
        ...(cookieSessao ? { Cookie: cookieSessao } : {})
      },
      body: JSON.stringify(estadoAtual)
    });
    const corpoConflito = await conflito.json().catch(() => ({}));
    caso('If-Match desatualizado devolve 412 com estado atual',
      conflito.status === 412 && Boolean(corpoConflito.estado));
  }

  // Recuperação: resposta idêntica para conta existente e inexistente.
  const respostaExistente = await post('/api/recuperar?tipo=pedir', 'email=alice%40palavraviva.pt');
  const respostaInexistente = await post('/api/recuperar?tipo=pedir', 'email=ninguem%40palavraviva.pt');
  const corpoExistente = await respostaExistente.json().catch(() => ({}));
  const corpoInexistente = await respostaInexistente.json().catch(() => ({}));
  caso('Recuperacao nao enumera contas',
    respostaExistente.status === respostaInexistente.status &&
    JSON.stringify(corpoExistente) === JSON.stringify(corpoInexistente) &&
    !JSON.stringify(corpoExistente).includes('token'));

  // Pedidos válidos não bloqueiam; abuso com emails malformados é travado.
  for (let i = 0; i < 6; i++) {
    await post('/api/recuperar?tipo=pedir', `email=invalido${i}&dominio=x`);
  }
  r = await post('/api/recuperar?tipo=pedir', 'email=ultimo-invalido&dominio=x');
  const corpoRec = await r.json().catch(() => ({}));
  caso('Rate limit de recuperacao ativo',
    String(corpoRec.erro ?? '').includes('Demasiados pedidos'));
  const retryAfter = r.headers.get('retry-after');
  caso('Rate limit devolve Retry-After',
    Boolean(retryAfter) && Number(retryAfter) >= 1 && Number(retryAfter) <= 900);

  r = await post('/api/entrar?tipo=registar',
    'email=novo%40x.pt&nome=Novo&password=SenhaForte123&papel=professora');
  caso('Registo de professora sem convite recusado', aviso(r).includes('pv_aviso'));

  // 3. Rate limit
  for (let i = 0; i < 6; i++) {
    await post('/api/entrar?tipo=entrar', 'email=limite%40x.pt&password=Errada12345');
  }
  const cookie = (await post('/api/entrar?tipo=entrar', 'email=limite%40x.pt&password=Errada12345'))
    .headers.getSetCookie?.().join('; ') ?? '';
  const entrada = await fetch(`${BASE}/entrar/`, { headers: { Cookie: cookie } }).then((x) => x.text());
  caso('Rate limit ativo', entrada.includes('Demasiadas tentativas'));

  // Métricas agregadas não podem conter identificadores de crianças.
  const entradaProf = await post('/api/entrar?tipo=entrar',
    'email=professora%40palavraviva.pt&password=professora2026%21');
  const cookieProf = (entradaProf.headers.get('set-cookie') ?? '').split(';')[0];
  const htmlProfessor = await fetch(`${BASE}/professor/`, {
    headers: { ...(cookieProf ? { Cookie: cookieProf } : {}) }
  }).then((x) => x.text()).catch(() => '');
  const inicio = htmlProfessor.indexOf('Métricas de campo agregadas');
  const bloco = inicio < 0 ? '' : htmlProfessor.slice(inicio, inicio + 3000);
  caso('Metricas sem identificadores de criancas',
    bloco.length > 0 && !bloco.includes('c-alice') && !bloco.includes('rec-alice'));

  // Histórico de recursos exige sessão de professora e não expõe outras turmas.
  const historicoSemSessao = await fetch(
    `${BASE}/api/recursos/rec-alice-galinha/historico`
  );
  caso('Historico exige sessao', historicoSemSessao.status === 403 || historicoSemSessao.status === 401);

  // 4. IDOR no navegador
  navegador = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const pagina = await (await navegador.newContext()).newPage();
  await pagina.goto(`${BASE}/entrar/`, { waitUntil: 'networkidle' });
  await pagina.getByRole('button', { name: /Sou professora/ }).click();
  await pagina.locator('#email-conta').fill('benjamim@palavraviva.pt');
  await pagina.locator('#password-conta').fill('benjamim2026!');
  await pagina.locator('form[action*="tipo=entrar"] button[type="submit"]').click();
  await pagina.waitForURL('**/crianca/');
  await pagina.goto(`${BASE}/crianca/sessao/?crianca=alice`, { waitUntil: 'networkidle' });
  caso('IDOR removido', !pagina.url().includes('crianca=alice'));
} finally {
  await navegador?.close();
  servidor.kill();
  rmSync(dir, { recursive: true, force: true });
}

const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} verificações passaram`);
if (falhas.length) process.exitCode = 1;
