import { assertEquals, assertStringIncludes } from 'jsr:@std/assert';
import { registarUtilizador, verificarTokenRecuperacao } from './autenticacao.ts';
import { seguroCabecalho } from './email.ts';
import { linkRedefinicao, pedirComEmail } from './servico-recuperacao.ts';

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

Deno.test('linkRedefinicao: usa a origem do pedido e codifica o token', () => {
  const link = linkRedefinicao(new URL('http://localhost:3000/api/recuperar?tipo=pedir'), 'abc/123');
  assertEquals(link, 'http://localhost:3000/redefinir?token=abc%2F123');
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

    for (const nome of ['SMTP_HOST', 'SMTP_DE', 'SMTP_USER', 'SMTP_SENHA']) {
      Deno.env.set(nome, nome === 'SMTP_DE' ? 'palavra-viva@exemplo.pt' : 'valor');
    }
    const url = new URL('http://localhost:3000/api/recuperar?tipo=pedir');

    const existente = new TransporteFalso();
    const r1 = await pedirComEmail('RECUPERAR@palavraviva.pt', url, existente);
    assertEquals(r1.enviado, true);
    assertEquals(existente.mensagens.length, 1);
    assertEquals(existente.mensagens[0].para, 'recuperar@palavraviva.pt');
    assertStringIncludes(existente.mensagens[0].texto, 'http://localhost:3000/redefinir?token=');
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
    const token = await denovoToken();
    assertEquals(typeof verificarTokenRecuperacao(token), 'string');
    for (const nome of ['SMTP_HOST', 'SMTP_DE', 'SMTP_USER', 'SMTP_SENHA']) Deno.env.delete(nome);
  });
});

/** O pedido mais recente é o último token gravado. */
async function denovoToken(): Promise<string> {
  const { base } = await import('./cliente.ts');
  const linha = base().prepare('SELECT id FROM tokens_recuperacao ORDER BY criado_em DESC LIMIT 1')
    .get() as { id: string };
  return linha.id;
}
