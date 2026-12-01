import { base, transacao } from './cliente.ts';
import {
  comparaConstanteTexto,
  hashPassword,
  idSeguro,
  normalizarEmail,
  verificarPassword,
  verificarPasswordFantasma
} from './seguranca.ts';
import { hashToken } from './tokens.ts';

export type Papel = 'professora' | 'crianca';
export type Utilizador = {
  id: string;
  email: string;
  nome: string;
  papel: Papel;
  criadoEm: string;
};

type LinhaUtilizador = {
  id: string;
  email: string;
  nome: string;
  papel: string;
  password_hash: string;
  criado_em: string;
  totp_ativo?: number;
  totp_secret?: string | null;
};

const DURACAO_SESSAO_MS = 1000 * 60 * 60 * 24 * 7; // 7 dias

/** Regra única de palavra-passe, partilhada por registo, edição e recuperação. */
export function validarPassword(password: string): string[] {
  const erros: string[] = [];
  if (password.length < 10) {
    erros.push('A palavra-passe deve ter pelo menos 10 caracteres.');
  }
  if (!/[A-ZÀ-Ú]/.test(password) || !/[a-zà-ú]/.test(password) || !/\d/.test(password)) {
    erros.push('A palavra-passe deve incluir uma maiúscula, uma minúscula e um número.');
  }
  return erros;
}

/** Valida os dados de registo. Devolve uma lista de erros em PT-PT. */
export function validarRegisto(
  email: string,
  nome: string,
  password: string,
  papel: Papel
): string[] {
  const erros: string[] = [];
  const emailLimpo = normalizarEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailLimpo)) {
    erros.push('Escreve um email válido.');
  }
  if (nome.trim().length < 2 || nome.trim().length > 80) {
    erros.push('O nome deve ter entre 2 e 80 caracteres.');
  }
  erros.push(...validarPassword(password));
  if (papel !== 'professora' && papel !== 'crianca') {
    erros.push('Escolhe um perfil válido.');
  }
  return erros;
}

/**
 * O registo público só é permitido para professora, e apenas no setup inicial
 * (quando ainda não há nenhuma) ou com um código de convite configurado no
 * ambiente. Contas de criança são sempre criadas pela professora.
 */
export function politicaRegisto(codigo?: string): { permitido: boolean; erro?: string } {
  const db = base();
  const total = (db.prepare("SELECT COUNT(*) AS n FROM utilizadores WHERE papel = 'professora'")
    .get() as { n: number }).n;
  if (total === 0) return { permitido: true };

  const convite = (globalThis as {
    process?: { env?: Record<string, string | undefined> };
    Deno?: { env?: { get(n: string): string | undefined } };
  });
  const esperado = convite.process?.env?.CODIGO_CONVITE ?? convite.Deno?.env?.get?.('CODIGO_CONVITE');
  if (esperado && codigo && comparaConstanteTexto(codigo, esperado)) return { permitido: true };
  return { permitido: false, erro: 'Registo encerrado. Pede um código de convite à professora.' };
}

/** Regista um utilizador. Só professores podem criar contas de criança. */
export async function registarUtilizador(dados: {
  email: string;
  nome: string;
  password: string;
  papel: Papel;
}): Promise<{ utilizador?: Utilizador; erros: string[] }> {
  const erros = validarRegisto(dados.email, dados.nome, dados.password, dados.papel);
  if (erros.length > 0) return { erros };

  const email = normalizarEmail(dados.email);
  const db = base();
  const existente = db.prepare('SELECT id FROM utilizadores WHERE email = ?').get(email);
  if (existente) return { erros: ['Já existe uma conta com esse email.'] };

  const id = idSeguro();
  const hash = await hashPassword(dados.password);
  const agora = new Date().toISOString();
  // Toda a professora começa com uma turma: sem ela as crianças ficariam
  // órfãs e o carregamento (que faz JOIN com turmas) não devolveria nada.
  transacao(() => {
    db.prepare(`INSERT INTO utilizadores
      (id, email, nome, papel, password_hash, criado_em) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(id, email, dados.nome.trim(), dados.papel, hash, agora);
    if (dados.papel === 'professora') {
      db.prepare(`INSERT INTO turmas (id, nome, professora_id, criado_em)
        VALUES (?, ?, ?, ?)`).run(idSeguro(), '1.º A', id, agora);
    }
  });

  return {
    utilizador: {
      id,
      email,
      nome: dados.nome.trim(),
      papel: dados.papel,
      criadoEm: agora
    },
    erros: []
  };
}

/** Verifica credenciais e cria uma sessão opaca. Devolve o token. */
export type ResultadoLogin = {
  token?: string;
  utilizador?: Utilizador;
  erro?: string;
  requer2fa?: boolean;
  /** Presente quando é preciso verificar o segundo fator. */
  utilizadorId?: string;
  /**
   * `true` quando a palavra-passe estava correta mas o segundo fator não
   * (ou ainda não foi fornecido). Permite ao handler não esgotar o limite
   * por conta com um ataque que conhece a password mas não o código 2FA.
   */
  passwordCorreta?: boolean;
};

export async function entrar(
  email: string,
  password: string,
  codigo2fa?: string
): Promise<ResultadoLogin> {
  const db = base();
  const linha = db.prepare('SELECT * FROM utilizadores WHERE email = ?')
    .get(normalizarEmail(email)) as LinhaUtilizador | undefined;

  // Mensagem genérica: não revelamos se o email existe.
  const erroGenerico = 'Email ou palavra-passe incorretos.';
  // Mesmo custo computacional quer a conta exista quer não: sem o hash
  // fantasma, o tempo de resposta permitia enumerar emails de crianças.
  if (!linha) {
    await verificarPasswordFantasma(password);
    return { erro: erroGenerico };
  }
  if (!(await verificarPassword(password, linha.password_hash))) return { erro: erroGenerico };

  // Segundo fator: só professores podem ativá-lo, e só quando configurado.
  if (linha.papel === 'professora' && linha.totp_ativo === 1 && linha.totp_secret) {
    if (!codigo2fa) {
      return { requer2fa: true, utilizadorId: linha.id, passwordCorreta: true };
    }
    const { verificarTotp } = await import('./totp.ts');
    const validoTotp = await verificarTotp(linha.totp_secret, codigo2fa);
    if (!validoTotp && !(await verificarCodigoRecuperacao(linha.id, codigo2fa))) {
      return {
        erro: 'Código de verificação inválido.',
        utilizadorId: linha.id,
        passwordCorreta: true
      };
    }
  }

  const token = idSeguro();
  const agora = Date.now();
  transacao(() => {
    db.prepare('INSERT INTO sessoes_login (id, utilizador_id, criado_em, expira_em) VALUES (?, ?, ?, ?)')
      .run(token, linha.id, new Date(agora).toISOString(), new Date(agora + DURACAO_SESSAO_MS).toISOString());
    db.prepare('UPDATE utilizadores SET ultimo_entrar = ? WHERE id = ?')
      .run(new Date(agora).toISOString(), linha.id);
    // Limpeza oportunista de sessões expiradas.
    db.prepare('DELETE FROM sessoes_login WHERE expira_em < ?').run(new Date(agora).toISOString());
  });

  return {
    token,
    utilizador: {
      id: linha.id,
      email: linha.email,
      nome: linha.nome,
      papel: linha.papel as Papel,
      criadoEm: linha.criado_em
    }
  };
}

/** Resolve um token de sessão, respeitando a expiração. */
export function validarSessao(token: string | undefined): Utilizador | undefined {
  if (!token) return undefined;
  const db = base();
  const linha = db.prepare(`SELECT u.* FROM sessoes_login s
    JOIN utilizadores u ON u.id = s.utilizador_id
    WHERE s.id = ? AND s.expira_em > ?`)
    .get(token, new Date().toISOString()) as LinhaUtilizador | undefined;
  if (!linha) return undefined;
  return {
    id: linha.id,
    email: linha.email,
    nome: linha.nome,
    papel: linha.papel as Papel,
    criadoEm: linha.criado_em
  };
}

export function sair(token: string | undefined): void {
  if (!token) return;
  base().prepare('DELETE FROM sessoes_login WHERE id = ?').run(token);
}

export type SessaoActiva = {
  id: string;
  criadoEm: string;
  expiraEm: string;
};

/** Sessões válidas de um utilizador, para mostrar no perfil. */
export function listarSessoes(utilizadorId: string): SessaoActiva[] {
  const linhas = base().prepare(`SELECT id, criado_em, expira_em FROM sessoes_login
    WHERE utilizador_id = ? AND expira_em > ? ORDER BY criado_em DESC`)
    .all(utilizadorId, new Date().toISOString()) as Array<{
      id: string; criado_em: string; expira_em: string;
    }>;
  return linhas.map((l) => ({ id: l.id, criadoEm: l.criado_em, expiraEm: l.expira_em }));
}

/** Termina todas as sessões, incluindo a atual. */
export function terminarTodasSessoes(utilizadorId: string): void {
  base().prepare('DELETE FROM sessoes_login WHERE utilizador_id = ?').run(utilizadorId);
}

/**
 * Cria a conta de uma criança a pedido de uma professora autenticada.
 * Não usa `politicaRegisto` (o registo público está fechado), mas mantém
 * a validação de email/password.
 */
export async function criarContaCrianca(dados: {
  email: string;
  nome: string;
  password: string;
  criancaId: string;
}): Promise<{ utilizadorId?: string; erros: string[] }> {
  const erros = validarRegisto(dados.email, dados.nome, dados.password, 'crianca');
  if (erros.length > 0) return { erros };

  const email = normalizarEmail(dados.email);
  const db = base();
  if (db.prepare('SELECT id FROM utilizadores WHERE email = ?').get(email)) {
    return { erros: ['Já existe uma conta com esse email.'] };
  }

  const id = idSeguro();
  const hash = await hashPassword(dados.password);
  transacao(() => {
    db.prepare(`INSERT INTO utilizadores
      (id, email, nome, papel, password_hash, criado_em) VALUES (?, ?, ?, 'crianca', ?, ?)`)
      .run(id, email, dados.nome.trim(), hash, new Date().toISOString());
    db.prepare('UPDATE criancas SET utilizador_id = ? WHERE id = ?').run(id, dados.criancaId);
  });

  return { utilizadorId: id, erros: [] };
}

/** Atualiza o email/password de uma conta de criança existente. */
export async function atualizarContaCrianca(dados: {
  utilizadorId: string;
  email: string;
  password: string;
}): Promise<string[]> {
  const email = normalizarEmail(dados.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return ['Escreve um email válido.'];
  const errosSenha = validarPassword(dados.password);
  if (errosSenha.length > 0) return errosSenha;
  const db = base();
  const duplicado = db.prepare('SELECT id FROM utilizadores WHERE email = ? AND id <> ?')
    .get(email, dados.utilizadorId);
  if (duplicado) return ['Já existe uma conta com esse email.'];
  const hash = await hashPassword(dados.password);
  db.prepare('UPDATE utilizadores SET email = ?, password_hash = ? WHERE id = ?')
    .run(email, hash, dados.utilizadorId);
  return [];
}

const DURACAO_RECUPERACAO_MS = 30 * 60 * 1000; // 30 minutos

/** Tokens de recuperação só são mostrados no console com `PALAVRA_VIVA_DEV=1`. */
function modoDesenvolvimento(): boolean {
  const ambiente = globalThis as {
    process?: { env?: Record<string, string | undefined> };
    Deno?: { env?: { get(nome: string): string | undefined } };
  };
  return (ambiente.process?.env?.PALAVRA_VIVA_DEV ??
    ambiente.Deno?.env?.get?.('PALAVRA_VIVA_DEV')) === '1';
}

/** `existe` é interno: a resposta HTTP continua idêntica quer a conta exista quer não. */
export type PedidoRecuperacao = { token: string; email: string; existe: boolean };

/**
 * Cria um token de recuperação. Não revela se o email existe: devolve sempre
 * um objeto com token e email, mas quando não há conta o token é falso e
 * não é gravado. O token só é mostrado no servidor com `PALAVRA_VIVA_DEV=1`.
 */
export async function pedirRecuperacao(email: string): Promise<PedidoRecuperacao> {
  const token = idSeguro();
  const limpo = normalizarEmail(email);
  const db = base();
  const linha = db.prepare('SELECT id, email FROM utilizadores WHERE email = ?')
    .get(limpo) as { id: string; email: string } | undefined;

  if (!linha) {
    // Não gravamos nada: a resposta é idêntica à de uma conta existente.
    return { token, email: limpo, existe: false };
  }

  db.prepare('DELETE FROM tokens_recuperacao WHERE utilizador_id = ? AND usado_em IS NULL')
    .run(linha.id);
  const agora = Date.now();
  // `id` é apenas a chave primária interna; o valor enviado por email é
  // guardado como hash, nunca em claro.
  db.prepare(`INSERT INTO tokens_recuperacao
    (id, token_hash, utilizador_id, criado_em, expira_em)
    VALUES (?, ?, ?, ?, ?)`)
    .run(idSeguro(), hashToken(token), linha.id, new Date(agora).toISOString(),
      new Date(agora + DURACAO_RECUPERACAO_MS).toISOString());

  // Em produção um token de recuperação nunca deve ir para os logs.
  // Mesmo em desenvolvimento, o email é mascarado: só a primeira letra e
  // o domínio aparecem, para apoiar o debug sem expor identificadores.
  if (modoDesenvolvimento()) {
    const [utilizador, dominio = ''] = linha.email.split('@');
    const mascara = `${utilizador.slice(0, 1)}...@${dominio}`;
    console.warn(
      `[palavra-viva][APENAS DESENVOLVIMENTO] NUNCA usar em produção. ` +
      `Recuperação para ${mascara}: token ${token}`
    );
  }
  return { token, email: linha.email, existe: true };
}

/** Verifica um token de recuperação. */
export function verificarTokenRecuperacao(token: string): string | undefined {
  const linha = base().prepare(`SELECT utilizador_id FROM tokens_recuperacao
    WHERE token_hash = ? AND usado_em IS NULL AND expira_em > ?`)
    .get(hashToken(token), new Date().toISOString()) as { utilizador_id: string } | undefined;
  return linha?.utilizador_id;
}

/** Redefine a password e invalida o token e todas as sessões. */
export async function redefinirPassword(
  token: string,
  password: string
): Promise<string[]> {
  const errosSenha = validarPassword(password);
  if (errosSenha.length > 0) return errosSenha;
  const utilizadorId = verificarTokenRecuperacao(token);
  if (!utilizadorId) return ['O pedido expirou. Pede um novo.'];

  const hash = await hashPassword(password);
  transacao(() => {
    const db = base();
    db.prepare('UPDATE utilizadores SET password_hash = ? WHERE id = ?').run(hash, utilizadorId);
    db.prepare('UPDATE tokens_recuperacao SET usado_em = ? WHERE token_hash = ?')
      .run(new Date().toISOString(), hashToken(token));
    db.prepare('DELETE FROM sessoes_login WHERE utilizador_id = ?').run(utilizadorId);
  });
  return [];
}

/**
 * Confirma a palavra-passe atual antes de alterar o segundo fator.
 *
 * Sem esta verificação, quem roubar um cookie de sessão (válido 7 dias)
 * podia desativar o 2FA ou gerar novos códigos de recuperação e manter o
 * acesso mesmo depois da vítima alterar a palavra-passe. O segredo TOTP
 * nunca é devolvido por esta via — só existe no pedido que o gerou.
 */
export async function confirmarPassword(
  utilizadorId: string,
  password: string
): Promise<boolean> {
  const linha = base().prepare('SELECT password_hash FROM utilizadores WHERE id = ?')
    .get(utilizadorId) as { password_hash: string } | undefined;
  if (!linha) return false;
  return verificarPassword(password, linha.password_hash);
}

/** Estado do 2FA de um utilizador. Nunca expõe o segredo TOTP. */
export function estado2fa(utilizadorId: string): {
  ativo: boolean;
  recuperacoes: number;
} {
  const db = base();
  const utilizador = db.prepare('SELECT totp_ativo FROM utilizadores WHERE id = ?')
    .get(utilizadorId) as { totp_ativo: number } | undefined;
  const restantes = (db.prepare(
    'SELECT COUNT(*) AS n FROM codigos_recuperacao WHERE utilizador_id = ? AND usado_em IS NULL'
  ).get(utilizadorId) as { n: number }).n;
  return {
    ativo: utilizador?.totp_ativo === 1,
    recuperacoes: restantes
  };
}

/** Ativa o 2FA depois de confirmar um código da app autenticadora. */
export async function ativar2fa(
  utilizadorId: string,
  secret: string,
  codigo: string
): Promise<{ ok: boolean; erro?: string; recuperacoes?: string[] }> {
  const { verificarTotp } = await import('./totp.ts');
  if (!(await verificarTotp(secret, codigo))) {
    return { ok: false, erro: 'Código incorreto.' };
  }
  const codigos = Array.from({ length: 8 }, () => idSeguro().slice(0, 8).toUpperCase());
  transacao(() => {
    const db = base();
    db.prepare('UPDATE utilizadores SET totp_secret = ?, totp_ativo = 1 WHERE id = ?')
      .run(secret, utilizadorId);
    db.prepare('DELETE FROM codigos_recuperacao WHERE utilizador_id = ?').run(utilizadorId);
    const stmt = db.prepare(
      'INSERT INTO codigos_recuperacao (id, utilizador_id, codigo) VALUES (?, ?, ?)'
    );
    for (const c of codigos) stmt.run(idSeguro(), utilizadorId, c);
  });
  return { ok: true, recuperacoes: codigos };
}

/** Desativa o 2FA e apaga os códigos de recuperação. */
export function desativar2fa(utilizadorId: string): void {
  transacao(() => {
    const db = base();
    db.prepare('UPDATE utilizadores SET totp_ativo = 0, totp_secret = NULL WHERE id = ?')
      .run(utilizadorId);
    db.prepare('DELETE FROM codigos_recuperacao WHERE utilizador_id = ?').run(utilizadorId);
  });
}

/** Verifica e consome um código de recuperação de emergência. */
export async function verificarCodigoRecuperacao(
  utilizadorId: string,
  codigo: string
): Promise<boolean> {
  const db = base();
  const linha = db.prepare(
    'SELECT id, codigo FROM codigos_recuperacao WHERE utilizador_id = ? AND usado_em IS NULL'
  ).all(utilizadorId) as Array<{ id: string; codigo: string }>;
  const encontrado = linha.find((l) => {
    // comparação em tempo constante, mesmo comprimento
    if (l.codigo.length !== codigo.length) return false;
    let d = 0;
    for (let i = 0; i < codigo.length; i++) d |= l.codigo.charCodeAt(i) ^ codigo.charCodeAt(i);
    return d === 0;
  });
  if (!encontrado) return false;
  db.prepare('UPDATE codigos_recuperacao SET usado_em = ? WHERE id = ?')
    .run(new Date().toISOString(), encontrado.id);
  return true;
}

/** Devolve o id da criança associada a uma conta, se existir. */
export function criancaDoUtilizador(utilizadorId: string): string | undefined {
  const linha = base().prepare('SELECT id FROM criancas WHERE utilizador_id = ? LIMIT 1')
    .get(utilizadorId) as { id: string } | undefined;
  return linha?.id;
}

/** Cria a conta de criança associada a um registo já existente na turma demo. */
export function ligarCrianca(utilizadorId: string, criancaId: string): void {
  base().prepare('UPDATE criancas SET utilizador_id = ? WHERE id = ?').run(utilizadorId, criancaId);
}
