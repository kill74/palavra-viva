/**
 * Mecanismos técnicos de proteção de dados de menores.
 *
 * A decisão sobre consentimento, prazos e responsável é da escola — aqui só
 * existem os mecanismos: inventário, exportação, apagamento e retenção.
 * Nenhum registo de auditoria contém nomes, emails ou identificadores.
 */
import { base, transacao } from './cliente.ts';

export type RegistoAuditoria = {
  operacao: string;
  alvoTipo: string;
  registos: number;
  executadoEm: string;
};

/** Regista uma operação sem dados pessoais. */
function auditar(operacao: string, alvoTipo: string, registos: number): void {
  base().prepare(`INSERT INTO auditoria_dados (operacao, alvo_tipo, registos, executado_em)
    VALUES (?, ?, ?, ?)`)
    .run(operacao, alvoTipo, registos, new Date().toISOString());
}

/** Inventário dos dados pessoais tratados e da sua finalidade. */
export const INVENTARIO = [
  { tabela: 'utilizadores', campos: ['email', 'nome', 'password_hash'],
    finalidade: 'autenticação das professoras e contas de criança', local: 'SQLite' },
  { tabela: 'criancas', campos: ['nome', 'idade', 'nota'],
    finalidade: 'percurso de leitura e acompanhamento pela professora', local: 'SQLite' },
  { tabela: 'recursos', campos: ['palavra', 'frase', 'prompt', 'validacao'],
    finalidade: 'atividades pedagógicas preparadas para a turma', local: 'SQLite' },
  { tabela: 'sessoes', campos: ['respostas'],
    finalidade: 'registo de leitura para acompanhamento', local: 'SQLite' },
  { tabela: 'escritas', campos: ['palavra_id', 'nota'],
    finalidade: 'registo de escrita da criança', local: 'SQLite' },
  { tabela: 'historico_recursos', campos: ['dados'],
    finalidade: 'histórico de versões dos recursos', local: 'SQLite' },
  { tabela: 'sessoes_login', campos: ['id'],
    finalidade: 'sessões de autenticação', local: 'SQLite' },
  { tabela: 'tokens_recuperacao', campos: ['id'],
    finalidade: 'recuperação de palavra-passe', local: 'SQLite' }
] as const;

/** Exporta todos os dados de uma criança, incluindo histórico de recursos. */
export function exportarCrianca(criancaId: string): Record<string, unknown> {
  const db = base();
  const tabelas = ['recursos', 'sessoes', 'escritas', 'historico_recursos'];
  const dados: Record<string, unknown> = {
    criancas: db.prepare('SELECT * FROM criancas WHERE id = ?').all(criancaId)
  };
  for (const tabela of tabelas) {
    dados[tabela] = db.prepare(`SELECT * FROM ${tabela} WHERE crianca_id = ?`)
      .all(criancaId);
  }
  const utilizador = db.prepare('SELECT id, email, nome, papel FROM utilizadores WHERE id = (SELECT utilizador_id FROM criancas WHERE id = ?)')
    .get(criancaId);
  dados.utilizador = utilizador ?? null;
  return dados;
}

/** Exporta os dados de uma turma, incluindo todas as crianças. */
export function exportarTurma(turmaId: string): Record<string, unknown> {
  const db = base();
  const criancas = db.prepare('SELECT id FROM criancas WHERE turma_id = ?')
    .all(turmaId) as Array<{ id: string }>;
  return {
    turma: db.prepare('SELECT id, nome, criado_em FROM turmas WHERE id = ?').get(turmaId),
    criancas: criancas.map((c) => exportarCrianca(c.id))
  };
}

/** Apaga uma criança e todos os dados derivados, numa transação. */
export function apagarCrianca(criancaId: string): number {
  const db = base();
  const utilizador = db.prepare('SELECT utilizador_id FROM criancas WHERE id = ?')
    .get(criancaId) as { utilizador_id: string } | undefined;
  let total = 0;
  transacao(() => {
    for (const tabela of ['historico_recursos', 'recursos', 'sessoes', 'escritas']) {
      total += Number(db.prepare(`DELETE FROM ${tabela} WHERE crianca_id = ?`).run(criancaId).changes);
    }
    total += Number(db.prepare('DELETE FROM tokens_recuperacao WHERE utilizador_id = ?')
      .run(utilizador?.utilizador_id ?? '').changes);
    total += Number(db.prepare('DELETE FROM codigos_recuperacao WHERE utilizador_id = ?')
      .run(utilizador?.utilizador_id ?? '').changes);
    total += Number(db.prepare('DELETE FROM sessoes_login WHERE utilizador_id = ?')
      .run(utilizador?.utilizador_id ?? '').changes);
    total += Number(db.prepare('DELETE FROM criancas WHERE id = ?').run(criancaId).changes);
    if (utilizador) {
      total += Number(db.prepare('DELETE FROM utilizadores WHERE id = ?')
        .run(utilizador.utilizador_id).changes);
    }
  });
  auditar('apagar', 'crianca', total);
  return total;
}

/** Apaga uma turma, as suas crianças e todos os dados derivados. */
export function apagarTurma(turmaId: string): number {
  const db = base();
  const criancas = db.prepare('SELECT id FROM criancas WHERE turma_id = ?')
    .all(turmaId) as Array<{ id: string }>;
  let total = 0;
  for (const crianca of criancas) total += apagarCrianca(crianca.id);
  db.prepare('DELETE FROM turmas WHERE id = ?').run(turmaId);
  auditar('apagar', 'turma', criancas.length);
  return total;
}

/**
 * Purga registos pedagógicos mais antigos que o prazo configurado.
 * Prazo em dias, por `PALAVRA_VIVA_RETENCAO_DIAS` (padrão 365).
 * Nunca apaga contas nem a própria criança.
 */
export function purgaPorRetencao(dias = prazoRetencao()): number {
  const db = base();
  const limite = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
  let total = 0;
  transacao(() => {
    total += Number(db.prepare('DELETE FROM sessoes WHERE fim < ?').run(limite).changes);
    total += Number(db.prepare('DELETE FROM escritas WHERE data < ?').run(limite).changes);
    total += Number(db.prepare('DELETE FROM historico_recursos WHERE criado_em < ?').run(limite).changes);
    total += Number(db.prepare('DELETE FROM sessoes_login WHERE expira_em < ?').run(limite).changes);
    total += Number(db.prepare('DELETE FROM tokens_recuperacao WHERE expira_em < ?').run(limite).changes);
  });
  auditar('purga', 'retencao', total);
  return total;
}

/** Lê o prazo de retenção do ambiente, com validação. */
export function prazoRetencao(): number {
  const ambiente = globalThis as {
    process?: { env?: Record<string, string | undefined> };
    Deno?: { env?: { get(nome: string): string | undefined } };
  };
  const bruto = ambiente.process?.env?.PALAVRA_VIVA_RETENCAO_DIAS ??
    ambiente.Deno?.env?.get?.('PALAVRA_VIVA_RETENCAO_DIAS') ?? '365';
  const dias = Number(bruto);
  return Number.isInteger(dias) && dias > 0 ? dias : 365;
}

/** Lista de auditoria sem dados pessoais. */
export function auditoria(): RegistoAuditoria[] {
  return base().prepare(`SELECT operacao, alvo_tipo AS alvoTipo, registos,
    executado_em AS executadoEm FROM auditoria_dados ORDER BY id DESC LIMIT 100`)
    .all() as RegistoAuditoria[];
}
