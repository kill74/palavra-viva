import { assertEquals } from 'jsr:@std/assert';
import { origemPermitida } from './csrf.ts';

Deno.test('CSRF: aceita pedidos sem Origin (CLI e chamadas internas)', () => {
  assertEquals(origemPermitida('POST', null, 'http://localhost:3000'), true);
  assertEquals(origemPermitida('PUT', null, 'http://localhost:3000'), true);
  assertEquals(origemPermitida('GET', 'https://atacante.exemplo.pt', 'http://localhost:3000'), true);
});

Deno.test('CSRF: rejeita Origin externo em pedidos que alteram estado', () => {
  // Regressão: o SvelteKit só verifica Origin em formulários, permitindo
  // um fetch com Content-Type: application/json e credentials: include.
  for (const metodo of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    assertEquals(
      origemPermitida(metodo, 'https://atacante.exemplo.pt', 'http://localhost:3000'),
      false,
      `${metodo} com Origin externo devia ser rejeitado`
    );
  }
});

Deno.test('CSRF: aceita a origem configurada em ORIGIN', () => {
  const anterior = Deno.env.get('ORIGIN');
  Deno.env.set('ORIGIN', 'https://palavra-viva.exemplo.pt');
  try {
    assertEquals(
      origemPermitida('POST', 'https://palavra-viva.exemplo.pt', 'http://127.0.0.1:3000'),
      true
    );
    assertEquals(
      origemPermitida('POST', 'https://palavra-viva.exemplo.pt/', 'http://127.0.0.1:3000'),
      true
    );
    assertEquals(
      origemPermitida('POST', 'http://palavra-viva.exemplo.pt', 'http://127.0.0.1:3000'),
      false,
      'diferença de esquema não pode ser ignorada'
    );
  } finally {
    if (anterior) Deno.env.set('ORIGIN', anterior);
    else Deno.env.delete('ORIGIN');
  }
});

Deno.test('CSRF: rejeita Origin malformado', () => {
  assertEquals(origemPermitida('POST', 'nao-e-uma-url', 'http://localhost:3000'), false);
  assertEquals(origemPermitida('POST', 'null', 'http://localhost:3000'), false);
});
