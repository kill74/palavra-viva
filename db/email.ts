/**
 * Envio de email de recuperação por SMTP.
 *
 * A configuração vem exclusivamente de variáveis de ambiente — nunca de
 * ficheiros versionados. O transporte é injetável para os testes não
 * precisarem de um servidor SMTP real.
 */
import nodemailer, { type Transporter } from 'nodemailer';

/** Configuração lida do ambiente. `undefined` quando o email não está configurado. */
export type ConfiguracaoSmtp = {
  anfitriao: string;
  porta: number;
  utilizador?: string;
  senha?: string;
  de: string;
  seguro: 'tls' | 'starttls' | 'texto';
};

type Ambiente = {
  process?: { env?: Record<string, string | undefined> };
  Deno?: { env?: { get(nome: string): string | undefined } };
};

function lerEnv(nome: string): string | undefined {
  const ambiente = globalThis as Ambiente;
  return ambiente.process?.env?.[nome] ?? ambiente.Deno?.env?.get?.(nome);
}

/** Lê a configuração SMTP. Devolve `undefined` se o email não estiver ativo. */
export function configuracaoSmtp(): ConfiguracaoSmtp | undefined {
  const anfitriao = lerEnv('SMTP_HOST')?.trim();
  const de = lerEnv('SMTP_DE')?.trim();
  if (!anfitriao || !de) return undefined;

  const portaTexto = lerEnv('SMTP_PORTA')?.trim() ?? '465';
  const porta = Number(portaTexto);
  if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
    throw new Error('SMTP_PORTA deve ser um número entre 1 e 65535.');
  }

  const modo = lerEnv('SMTP_SEGURO')?.trim().toLocaleLowerCase('pt-PT') ?? 'tls';
  if (modo !== 'tls' && modo !== 'starttls' && modo !== 'texto') {
    throw new Error('SMTP_SEGURO deve ser tls, starttls ou texto.');
  }

  const utilizador = lerEnv('SMTP_USER')?.trim() || undefined;
  const senha = lerEnv('SMTP_SENHA') || undefined;
  if ((utilizador && !senha) || (!utilizador && senha)) {
    throw new Error('SMTP_USER e SMTP_SENHA têm de ser definidos em conjunto.');
  }

  return { anfitriao, porta, utilizador, senha, de, seguro: modo };
}

/** Mensagem a enviar. O corpo é sempre texto simples em PT-PT. */
export type MensagemEmail = { para: string; assunto: string; corpo: string };

/** Cria o transporte SMTP a partir da configuração. */
export function criarTransporte(config: ConfiguracaoSmtp): Transporter {
  return nodemailer.createTransport({
    host: config.anfitriao,
    port: config.porta,
    secure: config.seguro === 'tls',
    requireTLS: config.seguro === 'starttls',
    auth: config.utilizador && config.senha
      ? { user: config.utilizador, pass: config.senha }
      : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 10_000
  });
}

/** Interface mínima para substituir o transporte nos testes. */
export type TransporteEmail = {
  sendMail(mensagem: {
    from: string;
    to: string;
    subject: string;
    text: string;
  }): Promise<unknown>;
};

/** Remove quebras de linha de cabeçalhos, impedindo injeção SMTP. */
export function seguroCabecalho(texto: string): string {
  return texto.replace(/[\r\n]+/g, ' ');
}

/** Envia a mensagem. Falhas são lançadas ao chamador para decisão de policies. */
export async function enviarEmail(
  transporte: TransporteEmail,
  de: string,
  mensagem: MensagemEmail
): Promise<void> {
  await transporte.sendMail({
    from: seguroCabecalho(de),
    to: seguroCabecalho(mensagem.para),
    subject: seguroCabecalho(mensagem.assunto),
    text: mensagem.corpo
  });
}
