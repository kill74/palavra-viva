/**
 * Manifesto do léxico: uma entrada por palavra com proveniência e estado de
 * validação. Os dados pedágogicos vêm de `lexico.ts` (fonte única), sem
 * dependências do SvelteKit, para que o validador corra em CI.
 */
import { ENTRADAS_LEXICO, type EntradaLexico } from './lexico.ts';

export type Origem = 'gravado' | 'sintetizado' | 'gerado';
export type EstadoValidacao = 'pendente' | 'validado';

export type EntradaManifesto = {
  dados: EntradaLexico;
  normalizada: string;
  imagem: string;
  audio: string;
  fraseAudio: string;
  silabasAudio: string[];
  origem: Origem;
  ferramenta: string;
  vozOuModelo?: string;
  licenca: string;
  estado: EstadoValidacao;
  revisor?: string;
  revistoEm?: string;
};

/** Normalização NFC, estável entre plataformas. */
export function normalizar(texto: string): string {
  return texto.normalize('NFC').trim().toLocaleLowerCase('pt-PT');
}

/**
 * Proveniência do catálogo atual: ilustrações desenhadas pelo script do
 * projeto e áudios sintetizados com Piper em voz portuguesa europeia.
 * Foram revistos antes da aprovação das atividades, por isso `validado`.
 */
const PROVENIENCIA_BASE = {
  origem: 'gerado' as Origem,
  ferramenta: 'scripts/gerar-ilustracoes.ts + scripts/gerar-audio.ts',
  vozOuModelo: 'Piper pt_PT-tugão-medium',
  licenca: 'CC0-1.0',
  estado: 'validado' as EstadoValidacao,
  revisor: 'Equipa Palavra Viva',
  revistoEm: '2026-11-29'
};

/** Manifesto completo, derivado do léxico. */
export const MANIFESTO: EntradaManifesto[] = ENTRADAS_LEXICO.map((dados) => ({
  dados,
  normalizada: normalizar(dados.palavra),
  imagem: `palavras/${dados.id}.svg`,
  audio: `audio/palavras/${dados.id}.mp3`,
  fraseAudio: `audio/frases/${dados.id}.mp3`,
  silabasAudio: dados.silabas.map((_, indice) => `audio/silabas/${dados.id}-${indice}.mp3`),
  ...PROVENIENCIA_BASE
}));

/** Entrada de uma palavra pelo identificador. */
export function entradaManifesto(id: string): EntradaManifesto | undefined {
  return MANIFESTO.find((entrada) => entrada.dados.id === id);
}
