/** Testes do limitador: bloqueio após cinco falhas e expiração da janela. */
import { assertEquals } from 'jsr:@std/assert';
import {
  chaveLimitador,
  LimitadorMemoria,
  limparSucesso,
  registarFalha,
  verificador,
  type RateLimiter
} from './rate-limit.ts';

Deno.test('rate limit: chave login-ip travam credential stuffing entre contas', () => {
  // Regressão: a chave de login inclui o email, pelo que 10 contas不同
  // desde o mesmo IP passavam todas (0/10 bloqueadas contra o servidor).
  const limitador = new LimitadorMemoria();
  // O handler usa 'ip' como identificador: a chave é a mesma para todas
  // as contas testadas desde o mesmo endereço.
  const chave = chaveLimitador('login-ip', '203.0.113.7', 'ip');
  const resultados = Array.from({ length: 25 }, () => limitador.consumir(chave));
  assertEquals(resultados.filter((r) => r.permitido).length, 20,
    'o limite por IP deve ser 20 em 15 minutos');
  assertEquals(resultados[24].permitido, false);
});

Deno.test('rate limit: recuperacao nao reinicia ao pedir novo token', () => {
  // Regressão: a rota de recuperação limpava o contador em cada pedido com
  // email válido e usava o token como chave na redefinição. Um atacante
  // pedia um token novo a cada 5 tentativas e adivinhava passwords sem fim.
  // O fluxo usa uma única chave por IP: pedir outro token não repõe o limite.
  const limitador = new LimitadorMemoria();
  const chave = chaveLimitador('recuperacao', '198.51.100.23', 'fluxo');
  const resultados: boolean[] = [];
  for (let pedido = 0; pedido < 4; pedido++) {
    // Cada "pedido de token" consumia uma tentativa e limpava o contador.
    resultados.push(limitador.consumir(chave).permitido);
    for (let tentativa = 0; tentativa < 5; tentativa++) {
      resultados.push(limitador.consumir(chave).permitido);
    }
  }
  assertEquals(resultados.filter(Boolean).length, 5,
    'o limite de 5 tentativas não pode ser reposto por novos tokens');
  assertEquals(resultados.slice(5).every((r) => !r), true);
});

Deno.test('rate limit: limite por IP e configuravel pelo ambiente', () => {
  const anterior = Deno.env.get('PALAVRA_VIVA_LIMITE_IP');
  try {
    Deno.env.set('PALAVRA_VIVA_LIMITE_IP', '3');
    const limitador = new LimitadorMemoria();
    const chave = chaveLimitador('login-ip', '192.0.2.10', 'ip');
    const resultados = Array.from({ length: 5 }, () => limitador.consumir(chave));
    assertEquals(resultados.filter((r) => r.permitido).length, 3);

    // Valores invalidos caem no seguro (20), nunca zero nem infinito.
    Deno.env.set('PALAVRA_VIVA_LIMITE_IP', 'nao-e-numero');
    const seguro = new LimitadorMemoria();
    const chaveSegura = chaveLimitador('login-ip', '192.0.2.11', 'ip');
    const permitidas = Array.from({ length: 25 }, () => seguro.consumir(chaveSegura))
      .filter((r) => r.permitido).length;
    assertEquals(permitidas, 20);
  } finally {
    if (anterior) Deno.env.set('PALAVRA_VIVA_LIMITE_IP', anterior);
    else Deno.env.delete('PALAVRA_VIVA_LIMITE_IP');
  }
});

Deno.test('rate limit: tentativas concorrentes nao ultrapassam o limite', async () => {
  // Regressão: verificar() e registarFalha() separados permitiam que 30
  // pedidos simultâneos passassem todos o contador antes de qualquer falha
  // ser registada (confirmado contra o servidor local: 0/30 bloqueadas).
  const limitador = new LimitadorMemoria();
  const chave = 'corrida';
  const resultados = await Promise.all(
    Array.from({ length: 30 }, async (_, i) => {
      await Promise.resolve(); // permite interleaving entre verificar e registar
      return limitador.consumir(chave, 1_000_000 + i);
    })
  );
  assertEquals(resultados.filter((r) => r.permitido).length, 5,
    'apenas cinco tentativas podem ser permitidas');
  assertEquals(resultados.filter((r) => !r.permitido).length, 25);
});

Deno.test('rate limit: bloqueia após cinco falhas e expira a janela', () => {
  let agora = 1_000_000;
  const chave = 'teste@palavraviva.pt';
  for (let i = 0; i < 5; i++) {
    assertEquals(verificador(chave, agora).permitido, true);
    registarFalha(chave, agora);
  }
  assertEquals(verificador(chave, agora).permitido, false);
  agora += 15 * 60 * 1000 + 1;
  assertEquals(verificador(chave, agora).permitido, true);
});

Deno.test('rate limit: sucesso limpa o histórico', () => {
  const chave = 'outro@palavraviva.pt';
  registarFalha(chave);
  registarFalha(chave);
  limparSucesso(chave);
  assertEquals(verificador(chave).restantes, 5);
});

Deno.test('chaveLimitador: isola fluxos e não expõe email nem IP', () => {
  const login = chaveLimitador('login', '127.0.0.1', ' Alice@Exemplo.PT ');
  const registo = chaveLimitador('registo', '127.0.0.1', 'alice@exemplo.pt');
  assertEquals(login.startsWith('login:'), true);
  assertEquals(login.includes('alice'), false);
  assertEquals(login.includes('127.0.0.1'), false);
  assertEquals(login === registo, false);
  // Normalização PT-PT: maiúsculas e espaços não criam chaves diferentes.
  assertEquals(
    chaveLimitador('login', '127.0.0.1', ' Alice@Exemplo.PT '),
    chaveLimitador('login', '127.0.0.1', 'alice@exemplo.pt')
  );
});

Deno.test('rate limit: janela deslizante e Retry-After', () => {
  const limitador = new LimitadorMemoria();
  const chave = 'deslizante';
  const inicio = 1_000_000;
  limitador.registarFalha(chave, inicio);
  limitador.registarFalha(chave, inicio + 1000);
  // A primeira falha expira antes da segunda: o contador baixa para 1.
  const resultado = limitador.verificar(chave, inicio + 15 * 60 * 1000 + 1);
  assertEquals(resultado.restantes, 4);
  assertEquals(resultado.permitido, true);
  assertEquals(resultado.reTentarEmSeg, 0);

  for (let i = 0; i < 5; i++) limitador.registarFalha(chave, inicio + 15 * 60 * 1000 + 2);
  const bloqueado = limitador.verificar(chave, inicio + 15 * 60 * 1000 + 2);
  assertEquals(bloqueado.permitido, false);
  assertEquals(bloqueado.reTentarEmSeg >= 1, true);
});

Deno.test('rate limit: duas instâncias partilham o mesmo estado', () => {
  // Simula duas réplicas com um RateLimiter comum (o que a interface permite).
  const partilhado: RateLimiter = new LimitadorMemoria();
  const instanciaA = { verificar: (c: string) => partilhado.verificar(c) };
  const instanciaB = { falhar: (c: string) => partilhado.registarFalha(c) };
  const chave = 'partilhada';
  for (let i = 0; i < 5; i++) instanciaB.falhar(chave);
  assertEquals(instanciaA.verificar(chave).permitido, false);
});
