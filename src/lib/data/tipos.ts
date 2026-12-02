export type Fase = 1 | 2 | 3 | 4 | 5 | 6;

export type TipoAtividade =
  | 'cartao'
  | 'reconhecimento'
  | 'associacao'
  | 'silabas'
  | 'frase'
  | 'rima'
  | 'ditado'
  | 'ordem'
  | 'memoria';

export type EstadoRecurso = 'rascunho' | 'aprovado';

export type OrigemPrototipo = 'palavra-viva' | 'letrinhas' | 'outro';

export type PerfilAcessibilidade = {
  contraste: 'padrao' | 'alto';
  espacamento: 'padrao' | 'amplo';
  tamanhoBotao: 'padrao' | 'grande';
  /** Multiplicador de velocidade do áudio (1 = velocidade normal). */
  velocidadeAudio: number;
  reduzirMovimento: boolean;
};

export const PERFIL_NEUTRO: Readonly<PerfilAcessibilidade> = {
  contraste: 'padrao',
  espacamento: 'padrao',
  tamanhoBotao: 'padrao',
  velocidadeAudio: 1,
  reduzirMovimento: false
};

/** Normaliza perfis antigos, importados ou parcialmente preenchidos. */
export function normalizarPerfil(
  perfil?: Partial<PerfilAcessibilidade> | null
): PerfilAcessibilidade {
  const velocidade = Number(perfil?.velocidadeAudio);
  return {
    contraste: perfil?.contraste === 'alto' ? 'alto' : 'padrao',
    espacamento: perfil?.espacamento === 'amplo' ? 'amplo' : 'padrao',
    tamanhoBotao: perfil?.tamanhoBotao === 'grande' ? 'grande' : 'padrao',
    velocidadeAudio:
      Number.isFinite(velocidade) && velocidade >= 0.75 && velocidade <= 1.5
        ? Math.round(velocidade * 100) / 100
        : 1,
    reduzirMovimento: perfil?.reduzirMovimento === true
  };
}

/** Garante que uma criança carregada de dados antigos tem sempre um perfil. */
export function normalizarCrianca(crianca: Crianca): Crianca {
  return { ...crianca, perfil: normalizarPerfil(crianca.perfil) };
}

export const MAX_TENTATIVAS_PADRAO = 2;

/** Limita o número de tentativas a 1–4 e aplica o valor por omissão. */
export function maxTentativasDe(recurso: Pick<Recurso, 'maxTentativas'>): number {
  const valor = recurso.maxTentativas;
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 1 && valor <= 4
    ? valor
    : MAX_TENTATIVAS_PADRAO;
}

/** Origem por omissão: os recursos nascem do protótipo Palavra Viva. */
export function prototipoDe(recurso: Pick<Recurso, 'prototipoOrigem'>): OrigemPrototipo {
  return recurso.prototipoOrigem ?? 'palavra-viva';
}

/** Garante que um recurso tem sempre os parâmetros do TP2 preenchidos. */
export function normalizarRecurso(recurso: Recurso): Recurso {
  return {
    ...recurso,
    maxTentativas: maxTentativasDe(recurso),
    prototipoOrigem: prototipoDe(recurso)
  };
}

export const NOMES_ORIGEM: Record<OrigemPrototipo, string> = {
  'palavra-viva': 'Palavra Viva',
  letrinhas: 'Letrinhas',
  outro: 'Outro protótipo'
};

export type Apoios = {
  imagem: boolean;
  audio: boolean;
  silabas: boolean;
};

export type ValidacaoId =
  | 'ortografia'
  | 'silabica'
  | 'imagem'
  | 'pronuncia'
  | 'opcoes'
  | 'frase';

export type ValidacaoItem = {
  id: ValidacaoId;
  ok: boolean;
  detalhe: string;
};

export type Recurso = {
  id: string;
  criancaId: string;
  palavraId: string;
  palavra: string;
  silabas: string[];
  frase: string;
  tipo: TipoAtividade;
  fase: Fase;
  opcoes: string[];
  /** Resposta certa explícita, usada pelas atividades de rima e ditado. */
  respostaCorreta?: string;
  apoios: Apoios;
  estado: EstadoRecurso;
  origem: 'ia-previa' | 'manual';
  /** Máximo de tentativas antes de revelar a resposta (1–4). */
  maxTentativas?: number;
  /** Protótipo do TP1 que inspirou este recurso. */
  prototipoOrigem?: OrigemPrototipo;
  prompt: string;
  modelo: string;
  criadoEm: string;
  aprovadoEm?: string;
  feedbackCerto: string;
  feedbackErrado: string;
  validacao: ValidacaoItem[];
};

export type Crianca = {
  id: string;
  nome: string;
  idade: number;
  fase: Fase;
  palavrasTrabalhadas: string[];
  cor: 'coral' | 'cobalto' | 'verde' | 'sol';
  nota: string;
  /** Adaptações de acessibilidade desta criança. */
  perfil?: PerfilAcessibilidade;
};

export type Resposta = {
  recursoId: string;
  palavra: string;
  tipo: TipoAtividade;
  tentativas: number;
  ajudas: number;
  acertouPrimeira: boolean;
  tempoMs: number;
  usouAudio: boolean;
  usouDica: boolean;
  revelou: boolean;
};

export type Sessao = {
  id: string;
  criancaId: string;
  inicio: string;
  fim: string;
  respostas: Resposta[];
};

export type RegistoEscrita = {
  id: string;
  criancaId: string;
  palavraId: string;
  data: string;
  nota: string;
};

export type Tema = 'claro' | 'escuro';

export const FASES: Array<{
  numero: Fase;
  nome: string;
  descricao: string;
  exemplo: string;
}> = [
  {
    numero: 1,
    nome: 'Palavra inteira',
    descricao: 'Reconhecer a palavra com a imagem e o som por perto.',
    exemplo: 'vê a menina, ouve «menina», encontra «menina»'
  },
  {
    numero: 2,
    nome: 'Sem apoio',
    descricao: 'Reconhecer a forma escrita sem depender da imagem.',
    exemplo: 'escolhe «menina» entre «menino» e «uva»'
  },
  {
    numero: 3,
    nome: 'Sílabas',
    descricao: 'Ouvir, marcar e reconstruir as partes da palavra.',
    exemplo: 'me · ni · na; junta as partes por ordem'
  },
  {
    numero: 4,
    nome: 'Novas palavras',
    descricao: 'Combinar sílabas conhecidas e ler o resultado.',
    exemplo: 'pa + to = pato; sa + pa + to = sapato'
  },
  {
    numero: 5,
    nome: 'Frases',
    descricao: 'Ler uma frase curta e compreender o que diz.',
    exemplo: '«O menino usa o sapato.» e escolher a imagem'
  },
  {
    numero: 6,
    nome: 'Escrita',
    descricao: 'Copiar com modelo, no papel, e registar a conclusão.',
    exemplo: 'ficha impressa com a palavra para copiar'
  }
];

export const NOMES_TIPO: Record<TipoAtividade, string> = {
  cartao: 'Cartão de palavra',
  reconhecimento: 'Reconhecer a palavra',
  associacao: 'Associar som e imagem',
  silabas: 'Construir com sílabas',
  frase: 'Ler uma frase',
  rima: 'Encontrar a rima',
  ditado: 'Ditado com áudio',
  ordem: 'Ordenar as sílabas',
  memoria: 'Memória das palavras'
};

export const DESCRICAO_TIPO: Record<TipoAtividade, string> = {
  cartao: 'Palavra, imagem e áudio para explorar sem pressa.',
  reconhecimento: 'Escolher a palavra escrita certa entre várias opções.',
  associacao: 'Ouvir a palavra e encontrar a imagem correspondente.',
  silabas: 'Recompor a palavra a partir das sílabas conhecidas.',
  frase: 'Ler uma frase curta e escolher a imagem que combina.',
  rima: 'Ouvir a palavra e escolher outra que termina da mesma forma.',
  ditado: 'Ouvir a palavra e escolher a forma escrita correta.',
  ordem: 'Ouvir a palavra e colocar as sílabas pela ordem certa.',
  memoria: 'Encontrar os pares entre imagens e palavras.'
};

/** Agrupa os formatos no estúdio de criação. */
export const GRUPOS_TIPO: Array<{ titulo: string; tipos: TipoAtividade[] }> = [
  { titulo: 'Descoberta', tipos: ['cartao', 'associacao', 'frase'] },
  { titulo: 'Reconhecimento', tipos: ['reconhecimento', 'ditado', 'rima'] },
  { titulo: 'Construção', tipos: ['silabas', 'ordem'] }
];

/** Formatos cuja resposta é uma palavra escrita (e não um id de imagem). */
export const TIPOS_COM_RESPOSTA_ESCRITA: TipoAtividade[] = [
  'reconhecimento',
  'rima',
  'ditado'
];

export const NOMES_FASE = Object.fromEntries(
  FASES.map((f) => [f.numero, f.nome])
) as Record<Fase, string>;

export const NOMES_COR: Record<Crianca['cor'], string> = {
  coral: 'coral',
  cobalto: 'azul',
  verde: 'verde',
  sol: 'amarelo'
};
