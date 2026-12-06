/**
 * Testes funcionais sobre o build de pré-visualização (mesmo percurso do relatório §9.2).
 *
 * Uso:
 *   npx vite build && npx vite preview --port 4173 &
 *   node scripts/testes-funcionais.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const SAIDA = 'docs/verificacao/testes-funcionais.json';
const casos = [];
const errosConsola = [];
let ignorarErrosConsola = false;

const navegador = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
const contexto = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
// As áreas reservadas exigem sessão simulada. Definimo-la antes de cada
// navegação, tal como o tema, para os testes continuarem a exercitar as
// páginas reais e não o redirecionamento para /entrar.
await contexto.addInitScript(() => {
  // Só definimos uma vez: os testes de perfil alteram a sessão depois.
  if (!localStorage.getItem('palavra-viva:sessao:v1')) {
    localStorage.setItem('palavra-viva:sessao:v1', JSON.stringify({
      versao: 1,
      perfil: 'professor',
      criancaId: null
    }));
  }
  // Registar cada reprodução permite provar que o áudio da palavra só toca
  // depois da primeira tentativa em «reconhecimento».
  const tocados = [];
  Object.defineProperty(window, '__audiosTocados', { value: tocados, writable: false });
  const reproduzirOriginal = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    tocados.push(this.src);
    return reproduzirOriginal.call(this);
  };
});
const pagina = await contexto.newPage();
pagina.on('console', (msg) => {
  if (msg.type() === 'error' && !ignorarErrosConsola) errosConsola.push(msg.text());
});

async function caso(nome, fn) {
  try {
    await fn();
    casos.push({ caso: nome, resultado: 'passou' });
    console.log(`✓ ${nome}`);
  } catch (erro) {
    casos.push({ caso: nome, resultado: 'falhou', erro: String(erro).slice(0, 300) });
    console.log(`✗ ${nome}: ${erro}`);
  }
}

await caso('Alternância e persistência do tema', async () => {
  await pagina.goto(`${BASE}/`);
  const botao = pagina.getByRole('button', { name: /Ativar modo/ });
  const antes = await botao.getAttribute('aria-pressed');
  await botao.click();
  await pagina.waitForTimeout(150);
  const depois = await pagina.getByRole('button', { name: /Ativar modo/ }).getAttribute('aria-pressed');
  if (antes === depois) throw new Error('O tema não mudou');
  const guardado = await pagina.evaluate(() => localStorage.getItem('palavra-viva:tema'));
  if (!guardado) throw new Error('O tema não foi persistido');
  await pagina.reload();
});

await caso('Menu móvel: abrir, foco e fechar com Escape', async () => {
  await pagina.setViewportSize({ width: 390, height: 844 });
  await pagina.goto(`${BASE}/`);
  const menu = pagina.getByRole('button', { name: 'Abrir menu' });
  await menu.click();
  if ((await pagina.getByRole('button', { name: 'Fechar menu' }).getAttribute('aria-expanded')) !== 'true') {
    throw new Error('O menu não abriu');
  }
  await pagina.keyboard.press('Escape');
  const foco = await pagina.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  if (foco !== 'Abrir menu') throw new Error(`O foco não voltou ao botão do menu: ${foco}`);
  await pagina.setViewportSize({ width: 1280, height: 900 });
});

await caso('Entrar como criança pelo perfil simulado', async () => {
  await pagina.goto(`${BASE}/entrar/`);
  await pagina.getByRole('button', { name: /Sou criança/ }).click();
  await pagina.getByRole('button', { name: /Alice/ }).click();
  await pagina.waitForURL(/\/crianca\/$/);
  const sessao = await pagina.evaluate(() => JSON.parse(localStorage.getItem('palavra-viva:sessao:v1')));
  if (sessao.perfil !== 'crianca' || sessao.criancaId !== 'alice') {
    throw new Error('A sessão de criança não foi guardada');
  }
});

await caso('Escolha de criança e entrada na sessão', async () => {
  await pagina.goto(`${BASE}/crianca/`);
  await pagina.getByRole('button', { name: /Alice/ }).click();
  await pagina.getByRole('link', { name: /Começar a sessão/ }).click();
  await pagina.waitForURL(/\/crianca\/sessao/);
  if ((await pagina.locator('h1').count()) !== 1) throw new Error('A sessão não tem um h1');
});

await caso('Aventura das sílabas: constrói a primeira palavra', async () => {
  await pagina.goto(`${BASE}/crianca/aventura/?crianca=alice`);
  await pagina.getByRole('heading', { name: 'Ouve e constrói!' }).waitFor();
  const imagem = await pagina.locator('.cartao__imagem img').getAttribute('src');
  if (!imagem?.endsWith('/palavras/menina.svg')) throw new Error(`Etapa inicial inesperada: ${imagem}`);
  for (const silaba of ['me', 'ni', 'na']) {
    const indice = await pagina.locator('.fichas button').evaluateAll((botoes, texto) =>
      botoes.findIndex((botao) => !botao.disabled && botao.textContent.trim() === texto), silaba
    );
    if (indice < 0) throw new Error(`A sílaba «${silaba}» não estava disponível`);
    await pagina.locator('.fichas button').nth(indice).click();
  }
  await pagina.getByRole('button', { name: /Construir palavra/ }).click();
  await pagina.getByRole('status').getByText(/Muito bem/).waitFor();
});

await caso('Resposta certa, errada, nova tentativa, ajuda e conclusão', async () => {
  await pagina.goto(`${BASE}/crianca/sessao/?crianca=alice&recurso=rec-alice-menina`);
  await pagina.getByRole('button', { name: /Pedir ajuda/ }).click();
  await pagina.getByRole('button', { name: 'uva', exact: true }).click();
  await pagina.getByRole('button', { name: /Tentar outra vez/ }).click();
  await pagina.getByRole('button', { name: 'menina', exact: true }).click();
  await pagina.getByRole('button', { name: /Continuar|Ver o fim/ }).click();
  await pagina.getByRole('heading', { name: /sessão terminou/i }).waitFor();
});

await caso('Sessão gravada e visível nos registos', async () => {
  const guardadas = await pagina.evaluate(() => {
    const bruto = localStorage.getItem('palavra-viva:dados:v1');
    return bruto ? JSON.parse(bruto).sessoes.length : 0;
  });
  if (guardadas < 1) throw new Error('Nenhuma sessão foi gravada');
  await pagina.goto(`${BASE}/professor/sessoes/`);
  if (!(await pagina.getByText(/Respostas autónomas|autónoma/i).first().isVisible())) {
    throw new Error('Os registos não mostram a autonomia');
  }
});

async function concluirSilabasPorTeclado(recurso) {
  await pagina.goto(`${BASE}/crianca/sessao/?crianca=alice&recurso=${recurso}`);
  // Escolha e reordenação feitas apenas com foco e Enter.
  for (const silaba of ['pa', 'sa', 'to']) {
    const botao = pagina.getByRole('button', { name: `Sílaba ${silaba}`, exact: true });
    await botao.focus();
    await pagina.keyboard.press('Enter');
  }
  const mover = pagina.getByRole('button', { name: 'Mover sa para a esquerda' });
  await mover.focus();
  await pagina.keyboard.press('Enter');
  const verificar = pagina.getByRole('button', { name: /Verificar/ });
  await verificar.focus();
  await pagina.keyboard.press('Enter');
  await pagina.getByRole('button', { name: /Continuar|Ver o fim/ }).waitFor();
}

await caso('Construir sílabas só com teclado, incluindo reordenar', async () => {
  await concluirSilabasPorTeclado('rec-alice-sapato');
});

await caso('Ordenar sílabas só com teclado, incluindo reordenar', async () => {
  await concluirSilabasPorTeclado('rec-alice-ordem');
});

await caso('Reconhecimento: áudio da palavra só depois da 1.ª tentativa', async () => {
  await pagina.goto(`${BASE}/crianca/sessao/?crianca=alice&recurso=rec-alice-menina`);
  const antes = await pagina.evaluate(
    () => window.__audiosTocados.filter((src) => src.includes('/audio/palavras/')).length
  );
  if (antes !== 0) throw new Error(`O áudio da palavra tocou antes da tentativa: ${antes}`);
  await pagina.getByRole('button', { name: 'menina', exact: true }).click();
  await pagina.getByRole('button', { name: 'Ouvir a palavra' }).click();
  await pagina.waitForTimeout(400);
  const depois = await pagina.evaluate(
    () => window.__audiosTocados.filter((src) => src.includes('/audio/palavras/')).length
  );
  if (depois === 0) throw new Error('O áudio da palavra não ficou disponível depois da resposta');
});

await caso('Voltar ao perfil da professora', async () => {
  await pagina.evaluate(() => {
    localStorage.setItem('palavra-viva:sessao:v1', JSON.stringify({
      versao: 1,
      perfil: 'professor',
      criancaId: null
    }));
  });
});

await caso('Perfil de acessibilidade persiste e aplica-se à criança', async () => {
  await pagina.goto(`${BASE}/professor/crianca/?crianca=alice`);
  await pagina.getByLabel('Tamanho dos botões').selectOption('grande');
  await pagina.getByRole('button', { name: 'Guardar adaptações' }).click();
  await pagina.getByText('Adaptações guardadas.').waitFor();
  await pagina.reload();
  if ((await pagina.getByLabel('Tamanho dos botões').inputValue()) !== 'grande') {
    throw new Error('O perfil não persistiu depois de recarregar');
  }

  await pagina.goto(`${BASE}/entrar/`);
  await pagina.getByRole('button', { name: /Sou criança/ }).click();
  await pagina.getByRole('button', { name: /Alice/ }).click();
  await pagina.waitForURL(/\/crianca\/$/);
  await pagina.goto(`${BASE}/crianca/sessao/?crianca=alice&recurso=rec-alice-sapato`);
  await pagina.waitForSelector('html[data-perfil]');
  const atributos = await pagina.evaluate(() => ({
    botao: document.documentElement.dataset.botao,
    perfil: document.documentElement.dataset.perfil
  }));
  if (atributos.botao !== 'grande' || atributos.perfil !== 'adaptado') {
    throw new Error(`O perfil não chegou ao documento: ${JSON.stringify(atributos)}`);
  }

  // Repõe o perfil e a sessão para os casos seguintes.
  await pagina.evaluate(() => {
    const dados = JSON.parse(localStorage.getItem('palavra-viva:dados:v1'));
    const alice = dados.criancas.find((c) => c.id === 'alice');
    if (alice) {
      alice.perfil = {
        contraste: 'padrao',
        espacamento: 'padrao',
        tamanhoBotao: 'padrao',
        velocidadeAudio: 1,
        reduzirMovimento: false
      };
    }
    localStorage.setItem('palavra-viva:dados:v1', JSON.stringify(dados));
    localStorage.setItem('palavra-viva:sessao:v1', JSON.stringify({
      versao: 1,
      perfil: 'professor',
      criancaId: null
    }));
  });
  await pagina.reload();
});

await caso('Estúdio: bloqueia distratores que não pertencem ao léxico', async () => {
  await pagina.goto(`${BASE}/professor/criar/`);
  await pagina.getByLabel('Palavra', { exact: true }).selectOption('menina');
  await pagina.getByLabel('Tipo de atividade').selectOption('reconhecimento');
  await pagina.getByRole('button', { name: /Gerar proposta/ }).click();
  await pagina.locator('#campo-opcoes').fill('menina, xyz');
  if (!(await pagina.getByRole('button', { name: /Aprovar e disponibilizar/ }).isDisabled())) {
    throw new Error('Uma opção de reconhecimento desconhecida ficou aprovável');
  }

  await pagina.goto(`${BASE}/professor/criar/`);
  await pagina.getByLabel('Palavra', { exact: true }).selectOption('menina');
  await pagina.getByLabel('Tipo de atividade').selectOption('silabas');
  await pagina.getByRole('button', { name: /Gerar proposta/ }).click();
  await pagina.locator('#campo-opcoes').fill('xyz, abc');
  if (!(await pagina.getByRole('button', { name: /Aprovar e disponibilizar/ }).isDisabled())) {
    throw new Error('Sílabas extra desconhecidas ficaram aprováveis');
  }
});

await caso('Biblioteca: bloqueia palavra fora de sequência e devolve recurso', async () => {
  await pagina.goto(`${BASE}/professor/biblioteca/?recurso=rec-alice-galinha`);
  const aprovarForaDeSequencia = pagina.getByRole('button', { name: /Aprovar/ }).first();
  if (!(await aprovarForaDeSequencia.isDisabled())) {
    throw new Error('Uma palavra fora da sequência ficou disponível para aprovação');
  }

  await pagina.goto(`${BASE}/professor/biblioteca/?recurso=rec-alice-menina`);
  await pagina.getByRole('button', { name: /Confirmar aprovação/ }).click();
  await pagina.getByRole('button', { name: /Devolver a rascunho/ }).click();
  const estado = await pagina.evaluate(() => {
    const bruto = localStorage.getItem('palavra-viva:dados:v1');
    return bruto ? JSON.parse(bruto).recursos.find((r) => r.id === 'rec-alice-menina')?.estado : null;
  });
  if (estado !== 'rascunho') throw new Error(`Estado final inesperado: ${estado}`);
});

await caso('Estúdio: gerar, validar e aprovar um recurso', async () => {
  await pagina.goto(`${BASE}/professor/criar/`);
  await pagina.getByLabel('Palavra', { exact: true }).selectOption('menino');
  await pagina.getByRole('button', { name: /Gerar proposta/ }).click();
  await pagina.getByRole('button', { name: /Aprovar e disponibilizar/ }).click();
  const mensagem = await pagina.getByText(/Recurso aprovado/).count();
  if (mensagem === 0) throw new Error('A aprovação não foi confirmada');
});

await caso('Exportação CSV', async () => {
  await pagina.goto(`${BASE}/professor/biblioteca/`);
  const [download] = await Promise.all([
    pagina.waitForEvent('download'),
    pagina.getByRole('button', { name: /Exportar CSV/ }).click()
  ]);
  if (!download.suggestedFilename().endsWith('.csv')) throw new Error('O ficheiro não é CSV');
});

await caso('Página 404', async () => {
  // A própria navegação para uma rota inexistente gera um 404 esperado no consolo.
  ignorarErrosConsola = true;
  const resposta = await pagina.goto(`${BASE}/rota-inexistente/`);
  if (!resposta || resposta.status() !== 404) throw new Error(`Estado HTTP: ${resposta?.status()}`);
  await pagina.getByRole('heading').first().waitFor();
  ignorarErrosConsola = false;
});

await caso('Service worker permite navegação offline', async () => {
  const contextoOffline = await navegador.newContext();
  try {
    const paginaOffline = await contextoOffline.newPage();
    await paginaOffline.goto(BASE, { waitUntil: 'networkidle' });
    await paginaOffline.waitForFunction(
      () => navigator.serviceWorker.controller !== null,
      null,
      { timeout: 15000 }
    );
    await paginaOffline.waitForTimeout(800);
    await contextoOffline.setOffline(true);
    const resposta = await paginaOffline.reload({ waitUntil: 'domcontentloaded' });
    if (!resposta || !resposta.ok()) throw new Error('A página não abriu offline.');
    if (!(await paginaOffline.title()).includes('Palavra Viva')) {
      throw new Error('Conteúdo offline inválido.');
    }
  } finally {
    await contextoOffline.close();
  }
});

await caso('Sem erros na consola', async () => {
  if (errosConsola.length > 0) throw new Error(errosConsola.join(' | ').slice(0, 300));
});

await navegador.close();

const resumo = {
  data: new Date().toISOString(),
  base: BASE,
  total: casos.length,
  passou: casos.filter((c) => c.resultado === 'passou').length,
  falhou: casos.filter((c) => c.resultado === 'falhou').length,
  casos,
  errosConsola
};

mkdirSync('docs/verificacao', { recursive: true });
writeFileSync(SAIDA, `${JSON.stringify(resumo, null, 2)}\n`);
console.log(`\n${resumo.passou}/${resumo.total} casos passaram → ${SAIDA}`);
if (resumo.falhou > 0) process.exitCode = 1;
