import { assertEquals } from 'jsr:@std/assert';
import {
  problemasConfiguracao,
  reiniciarValidacaoConfiguracao
} from './config-segura.ts';

/** A build estática não tem servidor: não pode exigir ORIGIN nem segredos. */
Deno.test('config segura: build estática não exige configuração', () => {
  const anteriorModo = Deno.env.get('MODO_SERVIDOR');
  Deno.env.delete('MODO_SERVIDOR');
  reiniciarValidacaoConfiguracao();
  try {
    assertEquals(problemasConfiguracao(), []);
  } finally {
    if (anteriorModo) Deno.env.set('MODO_SERVIDOR', anteriorModo);
    else Deno.env.delete('MODO_SERVIDOR');
    reiniciarValidacaoConfiguracao();
  }
});

Deno.test('config segura: recusa ORIGIN ausente e dev flag em produção', () => {
  const anteriorOrigem = Deno.env.get('ORIGIN');
  const anteriorDev = Deno.env.get('PALAVRA_VIVA_DEV');
  Deno.env.set('MODO_SERVIDOR', '1');
  Deno.env.set('ORIGIN', 'https://palavra-viva.exemplo.pt');
  Deno.env.set('PALAVRA_VIVA_DEV', '1');
  reiniciarValidacaoConfiguracao();
  try {
    const erros = problemasConfiguracao();
    assertEquals(erros.some((e) => e.includes('PALAVRA_VIVA_DEV')), true);
  } finally {
    if (anteriorOrigem) Deno.env.set('ORIGIN', anteriorOrigem);
    else Deno.env.delete('ORIGIN');
    if (anteriorDev) Deno.env.set('PALAVRA_VIVA_DEV', anteriorDev);
    else Deno.env.delete('PALAVRA_VIVA_DEV');
    Deno.env.delete('MODO_SERVIDOR');
    reiniciarValidacaoConfiguracao();
  }
});

Deno.test('config segura: aceita localhost HTTP para desenvolvimento', () => {
  const anteriorOrigem = Deno.env.get('ORIGIN');
  Deno.env.set('MODO_SERVIDOR', '1');
  Deno.env.set('ORIGIN', 'http://localhost:3000');
  Deno.env.delete('PALAVRA_VIVA_DEV');
  reiniciarValidacaoConfiguracao();
  try {
    assertEquals(problemasConfiguracao(), []);
  } finally {
    if (anteriorOrigem) Deno.env.set('ORIGIN', anteriorOrigem);
    else Deno.env.delete('ORIGIN');
    Deno.env.delete('MODO_SERVIDOR');
    reiniciarValidacaoConfiguracao();
  }
});
