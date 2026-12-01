/**
 * Testes de integração para as regressões de segurança descobertas na auditoria.
 *
 * Usa APENAS localhost com uma base de dados descartável e dados falsos
 * do seed. Não usa Playwright nem dependências novas: apenas a stdlib Node.
 *
 * Uso: MODO_SERVIDOR=1 deno task build:server && node tests/security/integracao.test.mjs
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REPO = new URL('../..', import.meta.url).pathname;
const porta = 5100 + Math.floor(Math.random() * 300);
const BASE = `http://127.0.0.1:${porta}`;
const dir = mkdtempSync(join(tmpdir(), 'pv-integracao-'));
const bd = join(dir, 'teste.sqlite');

const resultados = [];
const verificar = (nome, ok, detalhe = '') => {
  resultados.push({ nome, ok });
  console.log(`${ok ? '✓' : '✗'} ${nome}${detalhe ? ` :: ${detalhe}` : ''}`);
};

const servidor = spawn('node', ['servidor/index.js'], {
  cwd: REPO,
  env: {
    ...process.env,
    PORT: String(porta),
    ORIGIN: BASE,
    MODO_SERVIDOR: '1',
    PALAVRA_VIVA_DB: bd
  },
  stdio: 'ignore'
});

const entrar = async (email, password) => {
  const resposta = await fetch(`${BASE}/api/entrar?tipo=entrar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: BASE },
    body: new URLSearchParams({ email, password }).toString(),
    redirect: 'manual'
  });
  return resposta.headers.getSetCookie?.().map((c) => c.split(';')[0]).join('; ') ?? '';
};
const cookieProfessora = async () => entrar('professora@palavraviva.pt', 'professora2026!');

async function esperarServidor() {
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`${BASE}/entrar/`)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('O servidor não arrancou.');
}

try {
  await esperarServidor();
  const seed = spawn('deno', ['task', 'db:seed'], {
    cwd: REPO, env: { ...process.env, PALAVRA_VIVA_DB: bd }, stdio: 'ignore'
  });
  await new Promise((r) => seed.on('exit', r));

  // 1. CSRF com JSON: o SvelteKit só verifica Origin em formulários.
  {
    const cookie = await cookieProfessora();
    const r = await fetch(`${BASE}/api/sessoes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        Origin: 'https://atacante.exemplo.pt'
      },
      body: '{}',
      redirect: 'manual'
    });
    const sessao = await fetch(`${BASE}/api/estado`, { headers: { Cookie: cookie } });
    verificar('CSRF com JSON bloqueado', r.status === 403 && sessao.status === 200,
      `csrf=${r.status}, sessao=${sessao.status}`);
  }

  // 2. PUT sem If-Match não sobrescreve.
  {
    const cookie = await cookieProfessora();
    const leitura = await fetch(`${BASE}/api/estado`, { headers: { Cookie: cookie } });
    const estado = await leitura.json();
    const alterado = {
      ...estado,
      criancas: estado.criancas.map((c, i) => i === 0 ? { ...c, nome: 'INTRUSO' } : c)
    };
    const escrita = await fetch(`${BASE}/api/estado`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: BASE },
      body: JSON.stringify(alterado),
      redirect: 'manual'
    });
    const depois = await (await fetch(`${BASE}/api/estado`, { headers: { Cookie: cookie } })).json();
    verificar('PUT sem If-Match devolve 412 e não grava',
      escrita.status === 412 &&
      JSON.stringify(depois) === JSON.stringify(estado),
      `status=${escrita.status}`);
  }

  // 3. Race condition no rate limit: 30 pedidos em simultâneo.
  {
    const respostas = await Promise.all(Array.from({ length: 30 }, () =>
      fetch(`${BASE}/api/entrar?tipo=entrar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: BASE },
        body: new URLSearchParams({
          email: 'corrida@palavraviva.pt', password: 'Errada12345'
        }).toString(),
        redirect: 'manual'
      })
    ));
    const bloqueadas = respostas.filter((r) =>
      decodeURIComponent(r.headers.getSetCookie?.().join('; ') ?? '').includes('Demasiadas')
    ).length;
    verificar('Rate limit atómico sob concorrência', bloqueadas >= 20,
      `${bloqueadas}/30 bloqueadas`);
  }

  // 3b. Recuperação: pedir um token novo não repõe o limite de tentativas.
  {
    const postRec = (tipo, corpo) => fetch(`${BASE}/api/recuperar?tipo=${tipo}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: BASE },
      body: corpo,
      redirect: 'manual'
    });
    // 4 ciclos: pedir token + 5 tentativas de redefinição. Antes da correção
    // cada ciclo repunha o contador e permitia adivinhar passwords sem fim.
    const estados = [];
    for (let ciclo = 0; ciclo < 4; ciclo++) {
      const pedido = await postRec('pedir', 'email=alice%40palavraviva.pt');
      estados.push(pedido.status);
      for (let tentativa = 0; tentativa < 5; tentativa++) {
        const tent = await postRec('redefinir',
          'token=falso-token&password=Errada123456');
        estados.push(tent.status);
      }
    }
    const bloqueadas = estados.filter((s) => s === 429).length;
    verificar('Recuperação: novo token não repõe o limite', bloqueadas >= 19,
      `${bloqueadas}/24 bloqueadas`);
  }

  // 4. Enumeração por timing: contas existente e inexistente com mesmo custo.
  {
    const medir = async (email) => {
      const inicio = performance.now();
      await fetch(`${BASE}/api/entrar?tipo=entrar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: BASE },
        body: new URLSearchParams({ email, password: 'Errada123456' }).toString(),
        redirect: 'manual'
      });
      return performance.now() - inicio;
    };
    const existente = await medir('alice@palavraviva.pt');
    const inexistente = await medir('ninguem@palavraviva.pt');
    const lento = Math.max(existente, inexistente);
    const rapido = Math.min(existente, inexistente);
    verificar('Sem enumeração por timing', lento < rapido * 3 + 50,
      `${existente.toFixed(0)}ms vs ${inexistente.toFixed(0)}ms`);
  }
} finally {
  servidor.kill();
  rmSync(dir, { recursive: true, force: true });
}

const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} verificações de integração passaram`);
if (falhas.length) process.exitCode = 1;
