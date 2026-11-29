/** Testes dos mecanismos de proteção de dados de menores. */
import { assertEquals } from 'jsr:@std/assert';
import { base } from './cliente.ts';
import {
  apagarCrianca,
  auditoria,
  exportarCrianca,
  purgaPorRetencao,
  INVENTARIO
} from './protecao-dados.ts';

/** Cria o mínimo necessário para uma criança de teste. */
function semear(id: string, email: string): void {
  const db = base();
  const agora = new Date().toISOString();
  db.prepare('DELETE FROM criancas WHERE id = ?').run(id);
  db.prepare('DELETE FROM utilizadores WHERE id = ?').run(`u-${id}`);
  db.prepare(`INSERT INTO utilizadores (id, email, nome, papel, password_hash, criado_em)
    VALUES (?, ?, ?, 'crianca', 'x', ?)`).run(`u-${id}`, email, `Criança ${id}`, agora);
  db.prepare(`INSERT INTO criancas (id, utilizador_id, nome, idade, fase, cor)
    VALUES (?, ?, ?, 6, 1, 'coral')`).run(id, `u-${id}`, `Criança ${id}`);
  db.prepare(`INSERT INTO recursos (id, crianca_id, palavra_id, palavra, tipo, fase,
    estado, origem, prompt, modelo, validacao, criado_em)
    VALUES (?, ?, 'uva', 'uva', 'cartao', 1, 'rascunho', 'manual', '', '', '[]', ?)`)
    .run(`rec-${id}`, id, agora);
  db.prepare(`INSERT INTO historico_recursos (recurso_id, crianca_id, estado, criado_em, dados)
    VALUES (?, ?, 'rascunho', ?, '{}')`).run(`rec-${id}`, id, agora);
  db.prepare(`INSERT INTO sessoes (id, crianca_id, inicio, fim, respostas)
    VALUES (?, ?, ?, ?, '[]')`).run(`ses-${id}`, id, agora, agora);
  db.prepare(`INSERT INTO escritas (id, crianca_id, palavra_id, data, nota)
    VALUES (?, ?, 'uva', ?, '')`).run(`esc-${id}`, id, agora);
}

Deno.test('protecao de dados: apagar crianca remove todos os dados derivados', () => {
  const db = base();
  semear('pd-apagar', 'pd-apagar@teste.pt');
  const exportado = exportarCrianca('pd-apagar');
  assertEquals((exportado.recursos as unknown[]).length, 1);
  assertEquals((exportado.historico_recursos as unknown[]).length, 1);
  assertEquals((exportado.sessoes as unknown[]).length, 1);

  apagarCrianca('pd-apagar');
  for (const [tabela, coluna] of [
    ['criancas', 'id'], ['recursos', 'crianca_id'], ['sessoes', 'crianca_id'],
    ['escritas', 'crianca_id'], ['historico_recursos', 'crianca_id']
  ]) {
    const valor = tabela === 'criancas' ? 'pd-apagar' : 'pd-apagar';
    const linha = db.prepare(`SELECT COUNT(*) AS n FROM ${tabela} WHERE ${coluna} = ?`)
      .get(valor) as { n: number };
    assertEquals(linha.n, 0, `Restaram dados em ${tabela}`);
  }
  const Util = db.prepare('SELECT id FROM utilizadores WHERE id = ?').get('u-pd-apagar');
  assertEquals(Util, undefined);
});

Deno.test('protecao de dados: auditoria nao contem identificadores nem emails', () => {
  semear('pd-auditoria', 'pd-auditoria@teste.pt');
  apagarCrianca('pd-auditoria');
  const registos = auditoria();
  const texto = JSON.stringify(registos);
  assertEquals(texto.includes('pd-auditoria'), false);
  assertEquals(texto.includes('@teste.pt'), false);
  assertEquals(registos.length > 0, true);
});

Deno.test('protecao de dados: purga remove apenas registos antigos', () => {
  const db = base();
  const agora = new Date().toISOString();
  const antigo = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000).toISOString();
  semear('pd-purga', 'pd-purga@teste.pt');
  db.prepare(`INSERT INTO sessoes (id, crianca_id, inicio, fim, respostas)
    VALUES ('ses-antiga', 'pd-purga', ?, ?, '[]')`).run(antigo, antigo);
  db.prepare(`INSERT INTO sessoes (id, crianca_id, inicio, fim, respostas)
    VALUES ('ses-nova', 'pd-purga', ?, ?, '[]')`).run(agora, agora);

  purgaPorRetencao(365);
  const restantes = (db.prepare(`SELECT id FROM sessoes WHERE crianca_id = 'pd-purga'`)
    .all() as Array<{ id: string }>).map((l) => l.id);
  assertEquals(restantes.includes('ses-antiga'), false);
  assertEquals(restantes.includes('ses-nova'), true);
  apagarCrianca('pd-purga');
});

Deno.test('protecao de dados: inventario cobre todas as tabelas com dados pessoais', () => {
  const nome: string[] = INVENTARIO.map((i) => String(i.tabela));
  for (const tabela of ['utilizadores', 'criancas', 'recursos', 'sessoes',
    'escritas', 'historico_recursos', 'sessoes_login', 'tokens_recuperacao']) {
    assertEquals(nome.includes(tabela), true, `Falta ${tabela} no inventário`);
  }
});
