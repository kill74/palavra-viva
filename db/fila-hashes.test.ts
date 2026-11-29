/** Testes da fila de hashes: concorrência limitada e contrapressão. */
import { assertEquals } from 'jsr:@std/assert';
import { FilaHashesMemoria } from './seguranca.ts';

Deno.test('fila de hashes: executa operações e devolve o resultado', async () => {
  const fila = new FilaHashesMemoria();
  assertEquals(await fila.executar(async () => 42), 42);
});

Deno.test('fila de hashes: limita a concorrência', async () => {
  const fila = new FilaHashesMemoria();
  let ativos = 0;
  let pico = 0;
  const tarefas = Array.from({ length: 8 }, () => fila.executar(async () => {
    ativos++;
    pico = Math.max(pico, ativos);
    await new Promise((r) => setTimeout(r, 5));
    ativos--;
  }));
  await Promise.all(tarefas);
  assertEquals(pico <= 4, true, `Pico de concorrência: ${pico}`);
});

Deno.test('fila de hashes: aplica contrapressão quando a fila enche', async () => {
  const fila = new FilaHashesMemoria();
  const libertar: Array<() => void> = [];
  const presas = Array.from({ length: 4 }, () => fila.executar(() =>
    new Promise<void>((resolve) => libertar.push(resolve))
  ));
  // As operações ativas não entram na fila de espera; enchemos essa com 100.
  const esperando = Array.from({ length: 100 }, () =>
    fila.executar(async () => undefined).catch((erro: Error) => erro.message)
  );
  const resultado = await fila.executar(async () => 'extra').catch((erro: Error) => erro.message);
  assertEquals(typeof resultado, 'string');
  assertEquals(String(resultado).includes('Demasiados pedidos'), true);
  libertar.forEach((f) => f());
  await Promise.all([...presas, ...esperando]);
});
