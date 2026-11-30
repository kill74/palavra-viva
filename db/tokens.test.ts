import { assertEquals, assertNotEquals } from 'jsr:@std/assert';
import { hashToken } from './tokens.ts';

Deno.test('hashToken: determinístico, opaco e sensível ao token', () => {
  const token = crypto.randomUUID();
  const hash = hashToken(token);
  assertEquals(hash, hashToken(token));
  assertEquals(hash.length, 64);
  assertEquals(hash.includes(token), false);
  assertNotEquals(hash, hashToken(`${token}x`));
});
