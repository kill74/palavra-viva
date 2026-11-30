import { assertEquals, assertStringIncludes } from 'jsr:@std/assert';
import {
  pedirRecuperacao,
  registarUtilizador,
  verificarTokenRecuperacao
} from './autenticacao.ts';
import { seguroCabecalho } from './email.ts';
import { linkRedefinicao, pedirComEmail } from './servico-recuperacao.ts';
import { hashToken } from './tokens.ts';

/** Transporte falso: guarda mensagens sem abrir ligações de rede. */
class TransporteFalso {
  mensagens: { para: string; assunto: string; texto: string }[] = [];
  falhar = false;

  async sendMail(mensagem: {
    from: string;
    to: string;
    subject: string;
    text: string;
  }): Promise<void> {
    if (this.falhar) throw new Error('SMTP indisponível');
    this.mensagens.push({
      para: mensagem.to,
      assunto: mensagem.subject,
      texto: mensagem.text
    });
  }
}

/** Base isolada para não contaminar os dados de demonstração. */
async function comBaseIsolada<T>(fn: () => Promise<T>): Promise<T> {
  const ficheiro = await Deno.makeTempFile({ suffix: '.sqlite' });
  const anterior = Deno.env.get('PALAVRA_VIVA_DB');
  Deno.env.set('PALAVRA_VIVA_DB', ficheiro);
  const { fecharBase } = await import('./cliente.ts');
  fecharBase();
  try {
    return await fn();
  } finally {
    fecharBase();
    if (anterior) Deno.env.set('PALAVRA_VIVA_DB', anterior);
    else Deno.env.delete('PALAVRA_VIVA_DB');
    await Deno.remove(ficheiro);
  }
}

Deno.test('linkRedefinicao: exige ORIGIN configurado e ignora o Host do pedido', () => {
  const anterior = Deno.env.get('ORIGIN');
  const url = new URL('http://atacante.exemplo.pt/api/recuperar?tipo=pedir');
  try {
    Deno.env.delete('ORIGIN');
    let falhou = false;
    try {
      linkRedefinicao(url, 'abc/123');
    } catch {
      falhou = true;
    }
    assertEquals(falhou, true, 'sem ORIGIN não pode gerar um link de confiança');

    Deno.env.set('ORIGIN', 'https://palavra-viva.exemplo.pt');
    const link = linkRedefinicao(url, 'abc/123');
    assertEquals(link, 'https://palavra-viva.exemplo.pt/redefinir?token=abc%2F123');
    assertEquals(link.includes('atacante.exemplo.pt'), false);
  } finally {
    if (anterior) Deno.env.set('ORIGIN', anterior);
    else Deno.env.delete('ORIGIN');
  }
});

Deno.test('seguroCabecalho: não permite injeção de cabeçalhos', () => {
  assertEquals(
    seguroCabecalho('alice@exemplo.pt\r\nBcc: vitima@exemplo.pt'),
    'alice@exemplo.pt Bcc: vitima@exemplo.pt'
  );
  assertEquals(seguroCabecalho('Assunto\nBcc: outro@exemplo.pt').includes('\n'), false);
});

Deno.test('recuperação: envia email só para contas existentes e falha em silêncio', async () => {
  await comBaseIsolada(async () => {
    await registarUtilizador({
      email: 'recuperar@palavraviva.pt',
      nome: 'Recuperar Teste',
      password: 'SenhaForte123',
      papel: 'professora'
    });

    Deno.env.set('ORIGIN', 'https://palavra-viva.exemplo.pt');
    for (const nome of ['SMTP_HOST', 'SMTP_DE', 'SMTP_USER', 'SMTP_SENHA']) {
      Deno.env.set(nome, nome === 'SMTP_DE' ? 'palavra-viva@exemplo.pt' : 'valor');
    }
    const url = new URL('http://localhost:3000/api/recuperar?tipo=pedir');

    const existente = new TransporteFalso();
    const r1 = await pedirComEmail('RECUPERAR@palavraviva.pt', url, existente);
    assertEquals(r1.enviado, true);
    assertEquals(existente.mensagens.length, 1);
    assertEquals(existente.mensagens[0].para, 'recuperar@palavraviva.pt');
    assertStringIncludes(
      existente.mensagens[0].texto,
      'https://palavra-viva.exemplo.pt/redefinir?token='
    );
    assertStringIncludes(existente.mensagens[0].texto, '30 minutos');

    const inexistente = new TransporteFalso();
    const r2 = await pedirComEmail('ninguem@palavraviva.pt', url, inexistente);
    assertEquals(r2.enviado, false);
    assertEquals(inexistente.mensagens.length, 0, 'não pode servir de relay de spam');

    const quebrado = new TransporteFalso();
    quebrado.falhar = true;
    const r3 = await pedirComEmail('recuperar@palavraviva.pt', url, quebrado);
    assertEquals(r3.enviado, false, 'falha SMTP não pode chegar ao cliente');

    // O token continua válido mesmo se o envio falhar (modo dev / SMTP down).
    const pedido = await pedirRecuperacao('recuperar@palavraviva.pt');
    const token = pedido.token;
    assertEquals(typeof verificarTokenRecuperacao(token), 'string');

    // Regressão: a base de dados nunca pode conter o token em claro.
    const { base } = await import('./cliente.ts');
    const guardados = base().prepare('SELECT id, token_hash FROM tokens_recuperacao')
      .all() as Array<{ id: string; token_hash: string }>;
    assertEquals(guardados.some((l) => l.id === token || l.token_hash === token), false);
    assertEquals(guardados.some((l) => l.token_hash === hashToken(token)), true);
    for (const nome of ['SMTP_HOST', 'SMTP_DE', 'SMTP_USER', 'SMTP_SENHA', 'ORIGIN']) Deno.env.delete(nome);
  });
});

