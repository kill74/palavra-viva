import type { Crianca, Recurso, RegistoEscrita, Sessao } from '#lib/data/tipos';

export type Copia = {
  versao: 1;
  criancas: Crianca[];
  recursos: Recurso[];
  sessoes: Sessao[];
  escritas: RegistoEscrita[];
};

/**
 * Valida uma cópia importada antes de substituir os dados locais.
 *
 * Não confiamos no ficheiro: verificamos a forma de cada registo, a unicidade
 * dos ids e que todas as referências apontam para crianças existentes.
 * Devolvemos uma lista de problemas em português, pronta a mostrar.
 */
export function validarCopia(texto: string): { dados?: Copia; erros: string[] } {
  // Limite de 5 MB: impede que um ficheiro gigante bloqueie o navegador.
  if (texto.length > 5 * 1024 * 1024) {
    return { erros: ['O ficheiro é demasiado grande (máximo 5 MB).'] };
  }

  let bruto: unknown;
  try {
    // Aceita BOM inicial, comum em ficheiros guardados por editores Windows.
    bruto = JSON.parse(texto.replace(/^\uFEFF/, '').trim());
  } catch {
    return { erros: ['O ficheiro não contém JSON válido.'] };
  }

  if (!objeto(bruto)) return { erros: ['O ficheiro não contém um objeto.'] };
  const dados = bruto as Record<string, unknown>;

  if (dados.versao !== 1) return { erros: ['Versão desconhecida. Só é aceite a versão 1.'] };

  const erros: string[] = [];
  const criancas = lista(dados.criancas, 'criancas', erros) as Crianca[];
  const recursos = lista(dados.recursos, 'recursos', erros) as Recurso[];
  const sessoes = lista(dados.sessoes, 'sessoes', erros) as Sessao[];
  const escritas = lista(dados.escritas ?? [], 'escritas', erros) as RegistoEscrita[];

  const idsCriancas = new Set<string>();
  for (const c of criancas) {
    if (!textoCurto(c?.id)) erros.push('Uma criança não tem identificador válido.');
    else if (idsCriancas.has(c.id)) erros.push(`Identificador de criança repetido: ${c.id}.`);
    else idsCriancas.add(c.id);
    if (!textoCurto(c?.nome)) erros.push('Uma criança não tem nome válido.');
    if (![1, 2, 3, 4, 5, 6].includes(c?.fase)) erros.push(`A criança ${c?.nome ?? '?'} tem uma fase inválida.`);
    if (!Number.isInteger(c?.idade) || c.idade < 3 || c.idade > 12) {
      erros.push(`A criança ${c?.nome ?? '?'} tem uma idade inválida.`);
    }
    if (!['coral', 'cobalto', 'verde', 'sol'].includes(c?.cor)) {
      erros.push(`A criança ${c?.nome ?? '?'} tem uma cor inválida.`);
    }
    if (!Array.isArray(c?.palavrasTrabalhadas) || !c.palavrasTrabalhadas.every(textoCurto)) {
      erros.push(`A criança ${c?.nome ?? '?'} tem palavras trabalhadas inválidas.`);
    }
    if (!perfilValido(c?.perfil)) {
      erros.push(`A criança ${c?.nome ?? '?'} tem um perfil de acessibilidade inválido.`);
    }
  }

  const idsRecursos = new Set<string>();
  for (const r of recursos) {
    if (!textoCurto(r?.id)) erros.push('Um recurso não tem identificador válido.');
    else if (idsRecursos.has(r.id)) erros.push(`Identificador de recurso repetido: ${r.id}.`);
    else idsRecursos.add(r.id);
    if (!idsCriancas.has(r?.criancaId)) erros.push(`O recurso ${r?.id ?? '?'} aponta para uma criança inexistente.`);
    if (!textoCurto(r?.palavra)) erros.push(`O recurso ${r?.id ?? '?'} não tem palavra.`);
    if (r?.estado !== 'rascunho' && r?.estado !== 'aprovado') {
      erros.push(`O recurso ${r?.id ?? '?'} tem um estado inválido.`);
    }
    const apoios = r?.apoios as Record<string, unknown> | undefined;
    if (
      !apoios || typeof apoios.imagem !== 'boolean' ||
      typeof apoios.audio !== 'boolean' || typeof apoios.silabas !== 'boolean'
    ) {
      erros.push(`O recurso ${r?.id ?? '?'} tem apoios inválidos.`);
    }
    if (!Array.isArray(r?.opcoes) || !r.opcoes.every(textoCurto) || r.opcoes.length > 6) {
      erros.push(`O recurso ${r?.id ?? '?'} tem opções inválidas.`);
    }
    if (
      r?.maxTentativas !== undefined &&
      (!Number.isInteger(r.maxTentativas) || r.maxTentativas < 1 || r.maxTentativas > 4)
    ) {
      erros.push(`O recurso ${r?.id ?? '?'} tem um número de tentativas inválido.`);
    }
    if (
      r?.prototipoOrigem !== undefined &&
      !['palavra-viva', 'letrinhas', 'outro'].includes(r.prototipoOrigem as string)
    ) {
      erros.push(`O recurso ${r?.id ?? '?'} tem uma origem de protótipo inválida.`);
    }
    if (!Array.isArray(r?.validacao) || r.validacao.length !== 6 ||
      !r.validacao.every((v) => objeto(v) && typeof v.ok === 'boolean' && textoCurto(v.detalhe))) {
      erros.push(`O recurso ${r?.id ?? '?'} tem verificações inválidas.`);
    }
  }

  const idsSessoes = new Set<string>();
  for (const s of sessoes) {
    if (!textoCurto(s?.id)) erros.push('Uma sessão não tem identificador válido.');
    else if (idsSessoes.has(s.id)) erros.push(`Identificador de sessão repetido: ${s.id}.`);
    else idsSessoes.add(s.id);
    if (!idsCriancas.has(s?.criancaId)) erros.push(`A sessão ${s?.id ?? '?'} aponta para uma criança inexistente.`);
    if (!Array.isArray(s?.respostas) || s.respostas.length > 200 ||
      !s.respostas.every((r) =>
        objeto(r) && textoCurto(r.recursoId) && textoCurto(r.palavra) &&
        typeof r.tentativas === 'number' && typeof r.ajudas === 'number' &&
        typeof r.acertouPrimeira === 'boolean' && typeof r.tempoMs === 'number' &&
        typeof r.usouAudio === 'boolean' && typeof r.usouDica === 'boolean' &&
        typeof r.revelou === 'boolean'
      )) {
      erros.push(`A sessão ${s?.id ?? '?'} não tem respostas válidas.`);
    }
  }

  const idsEscritas = new Set<string>();
  for (const e of escritas) {
    if (!textoCurto(e?.id)) erros.push('Um registo de escrita não tem identificador válido.');
    else if (idsEscritas.has(e.id)) erros.push(`Identificador de escrita repetido: ${e.id}.`);
    else idsEscritas.add(e.id);
    if (!idsCriancas.has(e?.criancaId)) erros.push(`A escrita ${e?.id ?? '?'} aponta para uma criança inexistente.`);
  }

  if (erros.length > 0) return { erros };
  return { dados: { versao: 1, criancas, recursos, sessoes, escritas }, erros: [] };
}

function objeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function lista(v: unknown, nome: string, erros: string[]): unknown[] {
  if (!Array.isArray(v)) {
    erros.push(`O campo «${nome}» deve ser uma lista.`);
    return [];
  }
  return v;
}

function textoCurto(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

/**
 * Aceita cópias antigas sem perfil (o campo é opcional) e confirma a forma
 * quando ele existe, para não deixar passar valores fora do domínio.
 */
function perfilValido(perfil: unknown): boolean {
  if (perfil === undefined) return true;
  if (!objeto(perfil)) return false;
  if (perfil.contraste !== 'padrao' && perfil.contraste !== 'alto') return false;
  if (perfil.espacamento !== 'padrao' && perfil.espacamento !== 'amplo') return false;
  if (perfil.tamanhoBotao !== 'padrao' && perfil.tamanhoBotao !== 'grande') return false;
  if (typeof perfil.reduzirMovimento !== 'boolean') return false;
  return (
    typeof perfil.velocidadeAudio === 'number' &&
    Number.isFinite(perfil.velocidadeAudio) &&
    perfil.velocidadeAudio >= 0.75 &&
    perfil.velocidadeAudio <= 1.5
  );
}

/** Serializa o estado atual para download. */
export function criarCopia(dados: {
  criancas: Crianca[];
  recursos: Recurso[];
  sessoes: Sessao[];
  escritas: RegistoEscrita[];
}): string {
  // JSON é usado de propósito: funciona mesmo quando os arrays vieram de
  // $state (proxies do Svelte), que o structuredClone não consegue clonar.
  const copia: Copia = {
    versao: 1,
    criancas: JSON.parse(JSON.stringify(dados.criancas)) as Crianca[],
    recursos: JSON.parse(JSON.stringify(dados.recursos)) as Recurso[],
    sessoes: JSON.parse(JSON.stringify(dados.sessoes)) as Sessao[],
    escritas: JSON.parse(JSON.stringify(dados.escritas)) as RegistoEscrita[]
  };
  return JSON.stringify(copia, null, 2);
}
