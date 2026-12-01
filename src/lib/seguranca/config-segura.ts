/**
 * Validação fail-closed da configuração de segurança no arranque do servidor.
 *
 * A build estática (demo) não tem servidor nem segredos: nada é exigido.
 * Na build com servidor, uma configuração insegura não pode passar
 * despercebida — o processo falha com uma mensagem clara em vez de servir
 * cookies sem `Secure`, links de recuperação forjados ou tokens em logs.
 */
import { eModoServidor, origemConfigurada } from '../ambiente-servidor.ts';

type Ambiente = {
  process?: { env?: Record<string, string | undefined> };
  Deno?: { env?: { get(nome: string): string | undefined } };
};

function lerEnv(nome: string): string | undefined {
  const ambiente = globalThis as Ambiente;
  return ambiente.process?.env?.[nome] ?? ambiente.Deno?.env?.get?.(nome);
}

/** Erros de configuração detetados. Vazio quando a configuração é segura. */
export function problemasConfiguracao(): string[] {
  if (!eModoServidor()) return [];

  const erros: string[] = [];
  const origem = origemConfigurada();
  if (!origem) {
    erros.push('ORIGIN não configurado: é obrigatório para cookies Secure e links de recuperação.');
  } else {
    try {
      const url = new URL(origem);
      if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
        erros.push('ORIGIN deve usar https:// em produção.');
      }
      if (url.username || url.password) {
        erros.push('ORIGIN não pode incluir credenciais.');
      }
    } catch {
      erros.push('ORIGIN não é um URL válido.');
    }
  }

  if (lerEnv('PALAVRA_VIVA_DEV') === '1' && origem?.startsWith('https://')) {
    erros.push('PALAVRA_VIVA_DEV=1 não pode estar ativo com ORIGIN=https (produção): expõe tokens de recuperação.');
  }

  return erros;
}

/**
 * Chamado uma vez por processo no `handle`. Lança na primeira chamada se a
 * configuração for insegura; as chamadas seguintes são gratuitas.
 */
let validado = false;
export function exigirConfiguracaoSegura(): void {
  if (validado) return;
  const erros = problemasConfiguracao();
  if (erros.length > 0) {
    throw new Error(`Configuração de segurança inválida:\n- ${erros.join('\n- ')}`);
  }
  validado = true;
}

/** Permite que os testes revalidem depois de alterar o ambiente. */
export function reiniciarValidacaoConfiguracao(): void {
  validado = false;
}
