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
