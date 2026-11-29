/**
 * Serviço de recuperação de palavra-passe: junta o token criado por
 * `pedirRecuperacao` ao envio do email, sem alterar a resposta pública.
 */
import { pedirRecuperacao } from './autenticacao.ts';
import {
  configuracaoSmtp,
  criarTransporte,
  enviarEmail,
  type TransporteEmail
} from './email.ts';
import { origemConfigurada } from '../src/lib/ambiente-servidor.ts';

/** Texto do email, em português de Portugal. */
function corpoEmail(link: string): string {
  return [
    'Recebemos um pedido para redefinir a palavra-passe da tua conta Palavra Viva.',
    '',
    `Abre este link para escolher uma nova palavra-passe: ${link}`,
    '',
    'O link é válido durante 30 minutos e só pode ser usado uma vez.',
    'Se não pediste esta alteração, podes ignorar este email.',
    '',
    'Palavra Viva — leitura apoio a apoio.'
  ].join('\n');
}

/** Constrói o link absoluto de redefinição, respeitando BASE_PATH e ORIGIN. */
export function linkRedefinicao(url: URL, token: string): string {
  const destino = new URL(url.pathname.replace(/\/api\/recuperar\/?$/, '/redefinir'), url.origin);
  const origem = origemConfigurada();
  if (origem) {
    try {
      destino.host = new URL(origem).host;
      destino.protocol = new URL(origem).protocol;
    } catch {
      // ORIGIN inválido: mantemos a origem derivada do pedido.
    }
  }
  destino.searchParams.set('token', token);
  return destino.toString();
}

/**
 * Cria o pedido e envia o email quando configurado.
 *
 * Não revela se a conta existe: o valor devolvido é sempre o mesmo. falhas
 * de envio são engolidas e reportadas ao chamador via `enviado` para
 * observabilidade — nunca através da resposta HTTP.
 */
export async function pedirComEmail(
  email: string,
  url: URL,
  transporte?: TransporteEmail
): Promise<{ enviado: boolean }> {
  const pedido = await pedirRecuperacao(email);
  // Nunca enviar para um endereço inexistente: isso transformaria o servidor
  // num relay de spam. A resposta pública mantém-se idêntica.
  if (!pedido.existe) return { enviado: false };
  const config = configuracaoSmtp();
  // Sem configuração não há envio: o modo dev continua a mostrar o token.
  if (!config) return { enviado: false };

  const canal = transporte ?? criarTransporte(config);
  try {
    await enviarEmail(canal, config.de, {
      para: pedido.email,
      assunto: 'Redefinir a palavra-passe — Palavra Viva',
      corpo: corpoEmail(linkRedefinicao(url, pedido.token))
    });
    return { enviado: true };
  } catch {
    // Não repetir o erro ao cliente: evita enumeração e fuga de detalhes SMTP.
    return { enviado: false };
  }
}
