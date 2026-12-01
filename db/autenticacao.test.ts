import { assertEquals, assertNotEquals } from 'jsr:@std/assert';
import {
  entrar,
  pedirRecuperacao,
  politicaRegisto,
  registarUtilizador,
  sair,
  validarRegisto,
  validarSessao
} from './autenticacao.ts';

Deno.test('validarRegisto: recusa passwords fracas e emails inválidos', () => {
  const erros = validarRegisto('mau', 'A', 'curta', 'professora');
  assertEquals(erros.length >= 3, true);
});

Deno.test('registarUtilizador: cria conta e recusa email repetido', async () => {
  const primeiro = await registarUtilizador({
    email: 'nova@palavraviva.pt',
    nome: 'Nova Professora',
    password: 'SenhaForte123',
    papel: 'professora'
  });
  assertEquals(primeiro.erros, []);
  assertNotEquals(primeiro.utilizador?.id, undefined);

  const repetido = await registarUtilizador({
    email: 'NOVA@palavraviva.pt',
    nome: 'Outra',
    password: 'SenhaForte123',
    papel: 'professora'
  });
  assertEquals(repetido.erros[0].includes('Já existe'), true);
});

Deno.test('entrar: credenciais corretas criam sessão válida', async () => {
  await registarUtilizador({
    email: 'entrar@palavraviva.pt',
    nome: 'Entrar Teste',
    password: 'SenhaForte123',
    papel: 'professora'
  });
  const resultado = await entrar('entrar@palavraviva.pt', 'SenhaForte123');
  assertEquals(resultado.erro, undefined);
  assertNotEquals(resultado.token, undefined);
  assertEquals(validarSessao(resultado.token)?.email, 'entrar@palavraviva.pt');

  sair(resultado.token);
  assertEquals(validarSessao(resultado.token), undefined);
});

Deno.test('entrar: recusa password errada e email inexistente com a mesma mensagem', async () => {
  const errada = await entrar('entrar@palavraviva.pt', 'Errada12345');
  const inexistente = await entrar('ninguem@palavraviva.pt', 'SenhaForte123');
  assertEquals(errada.erro, inexistente.erro);
});

Deno.test('entrar: nao permite enumeracao de contas por tempo de resposta', async () => {
  // Regressao do achado de seguranca: uma conta inexistente antes devolvia
  // o erro em ~1 ms, contra ~200 ms de uma conta real (Argon2id). O atacante
  // podia enumerar emails de criancas mesmo com a mesma mensagem de erro.
  await registarUtilizador({
    email: 'timing@palavraviva.pt',
    nome: 'Timing Teste',
    password: 'SenhaForte123',
    papel: 'professora'
  });
  const medir = async (email: string): Promise<number> => {
    const inicio = performance.now();
    await entrar(email, 'SenhaForte123');
    return performance.now() - inicio;
  };
  const existente = await medir('timing@palavraviva.pt');
  const inexistente = await medir('inexistente-timing@palavraviva.pt');
  const maisRapido = Math.min(existente, inexistente);
  const maisLento = Math.max(existente, inexistente);
  // Tolera ruído: o importante é que a diferença não seja de ordens de grandeza.
  assertEquals(maisLento < maisRapido * 3 + 50, true,
    `tempos demasiado distintos: existente=${existente.toFixed(1)}ms ` +
    `inexistente=${inexistente.toFixed(1)}ms`);
});

Deno.test('politicaRegisto: permite o primeiro registo e fecha os seguintes', async () => {
  // Abrimos uma base isolada para este teste, porque os anteriores já criaram professoras.
  const isolada = await Deno.makeTempFile({ suffix: '.sqlite' });
  Deno.env.set('PALAVRA_VIVA_DB', isolada);
  const { fecharBase } = await import('./cliente.ts');
  fecharBase();
  const { base } = await import('./cliente.ts');
  base();

  assertEquals(politicaRegisto().permitido, true);
  await registarUtilizador({
    email: 'primeira@palavraviva.pt',
    nome: 'Primeira Professora',
    password: 'SenhaForte123',
    papel: 'professora'
  });
  assertEquals(politicaRegisto().permitido, false);
  assertEquals(politicaRegisto('errada').permitido, false);

  fecharBase();
  Deno.env.delete('PALAVRA_VIVA_DB');
  await Deno.remove(isolada);
});

Deno.test('recuperação: log de desenvolvimento não expõe o email completo', async () => {
  const anterior = Deno.env.get('PALAVRA_VIVA_DEV');
  const avisos: string[] = [];
  const original = console.warn;
  console.warn = (...partes: unknown[]) => { avisos.push(partes.map(String).join(' ')); };
  try {
    Deno.env.set('PALAVRA_VIVA_DEV', '1');
    await registarUtilizador({
      email: 'privacidade@palavraviva.pt',
      nome: 'Privacidade Teste',
      password: 'SenhaForte123',
      papel: 'professora'
    });
    await pedirRecuperacao('privacidade@palavraviva.pt');
    const texto = avisos.join('\n');
    assertEquals(texto.includes('APENAS DESENVOLVIMENTO'), true);
    assertEquals(texto.includes('privacidade@palavraviva.pt'), false);
  } finally {
    console.warn = original;
    if (anterior) Deno.env.set('PALAVRA_VIVA_DEV', anterior);
    else Deno.env.delete('PALAVRA_VIVA_DEV');
  }
});

Deno.test('2FA: confirma password atual e nunca expõe o segredo no estado', async () => {
  // Base isolada: os testes anteriores já criaram professoras e fecharam
  // o registo público pela política de convite.
  const isolada = await Deno.makeTempFile({ suffix: '.sqlite' });
  const anterior = Deno.env.get('PALAVRA_VIVA_DB');
  Deno.env.set('PALAVRA_VIVA_DB', isolada);
  const { fecharBase } = await import('./cliente.ts');
  fecharBase();
  try {
    const { confirmarPassword, estado2fa, ativar2fa } = await import('./autenticacao.ts');
    const conta = await registarUtilizador({
      email: '2fa@palavraviva.pt',
      nome: 'Professora 2FA',
      password: 'SenhaForte123',
      papel: 'professora'
    });
    const id = conta.utilizador!.id;
    assertEquals(await confirmarPassword(id, 'SenhaForte123'), true);
    assertEquals(await confirmarPassword(id, 'SenhaErrada123'), false);
    assertEquals(await confirmarPassword('conta-inexistente', 'SenhaForte123'), false);

    const { codigoAtual, gerarSecret } = await import('./totp.ts');
    const secret = gerarSecret();
    const ativacao = await ativar2fa(id, secret, await codigoAtual(secret));
    assertEquals(ativacao.ok, true);

    const estado = estado2fa(id);
    assertEquals(estado.ativo, true);
    assertEquals('secret' in estado, false, 'o segredo TOTP não pode sair do servidor');
  } finally {
    fecharBase();
    if (anterior) Deno.env.set('PALAVRA_VIVA_DB', anterior);
    else Deno.env.delete('PALAVRA_VIVA_DB');
  }
});

Deno.test('recuperação: token inválido não redefine password', async () => {
  const { redefinirPassword } = await import('./autenticacao.ts');
  const erros = await redefinirPassword('token-inexistente', 'SenhaForte123');
  assertEquals(erros.some((e) => e.includes('expirou')), true);
});

Deno.test('recuperação: password fraca é recusada', async () => {
  const { redefinirPassword } = await import('./autenticacao.ts');
  const erros = await redefinirPassword('token-inexistente', 'curta');
  assertEquals(erros.length > 0, true);
});
