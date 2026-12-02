import { assertEquals } from 'jsr:@std/assert';
import { definirVelocidadeAudio, velocidadeAudio } from './velocidade-audio.ts';

Deno.test('velocidade do áudio: aplica o valor pedido', () => {
  definirVelocidadeAudio(1.2);
  assertEquals(velocidadeAudio(), 1.2);
});

Deno.test('velocidade do áudio: limita a 0,75–1,5', () => {
  definirVelocidadeAudio(0.5);
  assertEquals(velocidadeAudio(), 0.75);
  definirVelocidadeAudio(3);
  assertEquals(velocidadeAudio(), 1.5);
});

Deno.test('velocidade do áudio: arredonda a duas casas e repõe 1 em valores inválidos', () => {
  definirVelocidadeAudio(1.234);
  assertEquals(velocidadeAudio(), 1.23);
  definirVelocidadeAudio(Number.NaN);
  assertEquals(velocidadeAudio(), 1);
});
