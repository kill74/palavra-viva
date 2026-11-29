import { assertEquals } from 'jsr:@std/assert';
import { falaPipu, type EstadoPipu } from './pipu.ts';

Deno.test('falaPipu: substitui o nome da criança', () => {
  assertEquals(falaPipu('acolher', 'Alice').includes('Alice'), true);
  assertEquals(falaPipu('acolher', 'Alice').includes('{nome}'), false);
});

Deno.test('falaPipu: é determinística para o mesmo passo', () => {
  const estados: EstadoPipu[] = ['acolher', 'pensar', 'certo', 'quase', 'revelado', 'fim'];
  for (const estado of estados) {
    assertEquals(falaPipu(estado, 'Alice', 1), falaPipu(estado, 'Alice', 1));
  }
});

Deno.test('falaPipu: varia com o passo', () => {
  const primeiro = falaPipu('certo', 'Alice', 0);
  const segundo = falaPipu('certo', 'Alice', 1);
  assertEquals(primeiro === segundo, false);
});
