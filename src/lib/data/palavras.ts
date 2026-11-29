import { recursoEstatico } from '#lib/utils/caminho';
import { ENTRADAS_LEXICO } from './lexico.ts';

export type Palavra = {
  id: string;
  palavra: string;
  silabas: string[];
  ordem: number;
  imagem: string;
  audio: string;
  alt: string;
  frase: string;
  fraseAudio: string;
  nuclear: boolean;
  nota?: string;
};

const pastaPalavras = 'palavras';
const pastaAudio = 'audio/palavras';
const pastaFrases = 'audio/frases';


/**
 * Sequência adotada: a indicada no enunciado, com «mamã» e «gema»
 * (e não a variante «dedo»/«ovo»). A referência é Duarte (2018).
 */
export const PALAVRAS: Palavra[] = ENTRADAS_LEXICO.map((entrada) => ({
  id: entrada.id,
  palavra: entrada.palavra,
  silabas: entrada.silabas,
  ordem: entrada.ordem,
  imagem: recursoEstatico(`${pastaPalavras}/${entrada.id}.svg`),
  audio: recursoEstatico(`${pastaAudio}/${entrada.id}.mp3`),
  alt: entrada.alt,
  frase: entrada.frase,
  fraseAudio: recursoEstatico(`${pastaFrases}/${entrada.id}.mp3`),
  nuclear: entrada.nuclear
}));

export const PALAVRAS_NUCLEARES = PALAVRAS.filter((p) => p.nuclear);

export const porId = new Map(PALAVRAS.map((p) => [p.id, p]));

export function obterPalavra(id: string): Palavra {
  return porId.get(id) ?? PALAVRAS[0];
}

export function porTexto(texto: string): Palavra | undefined {
  const limpo = texto.trim().toLowerCase();
  return PALAVRAS.find((p) => p.palavra.toLowerCase() === limpo);
}

export const INDICE_ORDEM = new Map(PALAVRAS_NUCLEARES.map((p) => [p.id, p.ordem]));

export const SILABAS = PALAVRAS.flatMap((p) =>
  p.silabas.map((silaba, indice) => ({
    silaba,
    palavraId: p.id,
    indice,
    audio: recursoEstatico(`audio/silabas/${p.id}-${indice}.mp3`)
  }))
);

export function audioDaSilaba(palavraId: string, indice: number): string {
  return recursoEstatico(`audio/silabas/${palavraId}-${indice}.mp3`);
}

export function fonteDaSilaba(silaba: string): { audio: string; palavraId: string; indice: number } {
  const achada = SILABAS.find(
    (s) => s.silaba.toLocaleLowerCase('pt-PT') === silaba.toLocaleLowerCase('pt-PT')
  );
  return achada ?? SILABAS[0];
}

export function palavraSegueSequencia(id: string, trabalhadas: string[]): boolean {
  const palavra = porId.get(id);
  if (!palavra) return false;
  if (!palavra.nuclear) return true;
  const anteriores = PALAVRAS_NUCLEARES.filter((p) => p.ordem < palavra.ordem);
  return anteriores.every((p) => trabalhadas.includes(p.id));
}

export const LIGACOES = [
  'o', 'a', 'os', 'as', 'um', 'uma', 'de', 'do', 'da', 'em', 'na', 'no',
  'com', 'e', 'é', 'tem', 'está', 'usa', 'lê', 'joga', 'abre', 'sobe',
  'põe', 'corre', 'come', 'nada', 'canta', 'vai', 'para'
];

/** Vocabulário de leitura já revisto, usado nas frases e nas atividades. */
export const VOCABULARIO_EXTRA = [
  'livro', 'vermelho', 'vermelha', 'ovo', 'amarela', 'engraçado', 'água',
  'verde', 'flores', 'sala', 'quente', 'espaço', 'dorme', 'cadeira',
  'papel', 'lápis', 'desenho', 'grande', 'pequeno', 'redondo'
];
