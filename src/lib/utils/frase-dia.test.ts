import { assertEquals } from 'jsr:@std/assert';
import { fraseDoDia } from './frase-dia.ts';

Deno.test('fraseDoDia: sem palavras não há frase', () => {
  assertEquals(fraseDoDia([]), undefined);
  assertEquals(fraseDoDia(['']), undefined);
});

Deno.test('fraseDoDia: termina com pontuação e usa a palavra mais recente', () => {
  const frase = fraseDoDia(['menina', 'sapato']);
  assertEquals(typeof frase, 'string');
  assertEquals(frase?.endsWith('.'), true);
  assertEquals(frase?.includes('sapato'), true);
});

Deno.test('fraseDoDia: determinística', () => {
  assertEquals(fraseDoDia(['uva', 'gato']), fraseDoDia(['uva', 'gato']));
});
