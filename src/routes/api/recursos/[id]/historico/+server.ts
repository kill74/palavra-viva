/**
 * Histórico de versões de um recurso pedagógico.
 *
 * Só professoras, e apenas para recursos das crianças da sua turma. O ID vem
 * do URL, mas o escopo vem sempre da sessão — nenhum dado de outra conta
 * pode ser alcançado.
 */
import { error } from '@sveltejs/kit';
import { contextoDaProfessora } from '#lib/autorizacao/contexto';
import { base } from '../../../../../../db/cliente.ts';
import { idsPermitidos } from '../../../../../../db/escopo.ts';
import type { RequestHandler } from './$types';

type Versao = {
  id: number;
  estado: string;
  criadoEm: string;
  dados: unknown;
};

export const GET: RequestHandler = async ({ locals, params }) => {
  const contexto = contextoDaProfessora(locals);
  const permitidos = new Set(idsPermitidos(contexto));
  if (permitidos.size === 0) error(403, 'Sem permissão para consultar este histórico.');

  const marcar = [...permitidos].map(() => '?').join(',');
  const linhas = base().prepare(`SELECT id, estado, criado_em, dados
    FROM historico_recursos
    WHERE recurso_id = ? AND crianca_id IN (${marcar})
    ORDER BY id DESC LIMIT 30`)
    .all(params.id, ...permitidos) as Array<{
      id: number;
      estado: string;
      criado_em: string;
      dados: string;
    }>;

  const versoes: Versao[] = linhas.map((linha) => ({
    id: linha.id,
    estado: linha.estado,
    criadoEm: linha.criado_em,
    dados: JSON.parse(linha.dados) as unknown
  }));
  return Response.json({ versoes }, { headers: { 'Cache-Control': 'no-store' } });
};
