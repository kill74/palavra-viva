import { assertEquals } from 'jsr:@std/assert';
import { correspondeEtag } from './revisao.ts';

Deno.test('ETag: ausencia de If-Match nao autoriza a escrita', () => {
  // Regressão: antes, `null` era aceite para compatibilidade com clientes
  // antigos. Isso permitia sobrescrever o estado sem revisão otimista,
  // apagando alterações feitas por outra aba sem qualquer aviso (412).
  assertEquals(correspondeEtag(null, '"abc"'), false);
  assertEquals(correspondeEtag('', '"abc"'), false);
});

Deno.test('ETag: apenas o valor atual ou * sao aceites', () => {
  assertEquals(correspondeEtag('"abc"', '"abc"'), true);
  assertEquals(correspondeEtag('*', '"abc"'), true);
  assertEquals(correspondeEtag('"forjado"', '"abc"'), false);
});
