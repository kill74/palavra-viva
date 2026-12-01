import { assertEquals } from 'jsr:@std/assert';
import { normalizarEmail } from './seguranca.ts';

Deno.test('normalizarEmail: remove espaços e baixa a caixa', () => {
  assertEquals(normalizarEmail('  Professora@PalavraViva.PT  '), 'professora@palavraviva.pt');
});

Deno.test('normalizarEmail: normaliza caracteres acentuados de forma estável', () => {
  assertEquals(normalizarEmail('Criança@Exemplo.PT'), 'criança@exemplo.pt');
  assertEquals(normalizarEmail('CRIANÇA@EXEMPLO.PT'), 'criança@exemplo.pt');
});
