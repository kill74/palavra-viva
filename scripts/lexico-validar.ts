/**
 * Validador do léxico: falha em CI quando o manifesto ou os ficheiros
 * referenciados não cumprem os requisitos de qualidade e proveniência.
 *
 * Uso: deno task lexico:validar
 * MODO_PRODUCAO=1 rejeita entradas `pendente`.
 */
import { statSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MANIFESTO, normalizar, type EntradaManifesto } from '../src/lib/data/manifesto.ts';

/** Limites derivados do catálogo atual, com margem para conteúdo novo. */
export const LIMITES = {
  svgBytes: 8 * 1024,
  mp3Bytes: 64 * 1024,
  duracaoMaxSeg: 8,
  duracaoMinSeg: 0.2
};

export type Problema = { entrada: string; regra: string; detalhe: string };

/** Verifica os campos obrigatórios de cada entrada do manifesto. */
export function validarMetadados(entradas: EntradaManifesto[]): Problema[] {
  const problemas: Problema[] = [];
  const vistos = new Map<string, string>();

  for (const entrada of entradas) {
    const id = entrada.dados.id;
    if (entrada.normalizada !== normalizar(entrada.dados.palavra)) {
      problemas.push({ entrada: id, regra: 'normalizacao', detalhe: 'Normalização NFC inconsistente.' });
    }
    const anterior = vistos.get(entrada.normalizada);
    if (anterior) {
      problemas.push({ entrada: id, regra: 'duplicado',
        detalhe: `Palavra duplicada de «${anterior}» após normalização.` });
    } else {
      vistos.set(entrada.normalizada, entrada.dados.palavra);
    }
    if (!entrada.dados.alt.trim()) {
      problemas.push({ entrada: id, regra: 'alt', detalhe: 'Falta texto alternativo.' });
    }
    if (!entrada.licenca.trim()) {
      problemas.push({ entrada: id, regra: 'licenca', detalhe: 'Falta licença.' });
    }
    if (!entrada.origem) {
      problemas.push({ entrada: id, regra: 'origem', detalhe: 'Falta origem do conteúdo.' });
    }
    if (entrada.origem !== 'gravado' && !entrada.ferramenta.trim()) {
      problemas.push({ entrada: id, regra: 'ferramenta', detalhe: 'Falta a ferramenta de geração.' });
    }
    if (entrada.estado === 'pendente' && process.env.MODO_PRODUCAO === '1') {
      problemas.push({ entrada: id, regra: 'pendente', detalhe: 'Entrada pendente em produção.' });
    }
  }
  return problemas;
}

/** Verifica ficheiros referenciados, formato, tamanho e órfãos. */
export function validarFicheiros(entradas: EntradaManifesto[], raiz: string): Problema[] {
  const problemas: Problema[] = [];
  const esperados = new Set<string>();

  for (const entrada of entradas) {
    const id = entrada.dados.id;
    const alvos = [
      { relativo: entrada.imagem, limite: LIMITES.svgBytes, tipo: 'imagem' },
      { relativo: entrada.audio, limite: LIMITES.mp3Bytes, tipo: 'audio' },
      { relativo: entrada.fraseAudio, limite: LIMITES.mp3Bytes, tipo: 'audio' },
      ...entrada.silabasAudio.map((relativo) => ({
        relativo, limite: LIMITES.mp3Bytes, tipo: 'audio'
      }))
    ];
    for (const alvo of alvos) {
      const caminho = join(raiz, alvo.relativo);
      esperados.add(caminho);
      let tamanho: number;
      try { tamanho = statSync(caminho).size; }
      catch {
        problemas.push({ entrada: id, regra: 'ficheiro', detalhe: `Falta ${alvo.relativo}.` });
        continue;
      }
      if (tamanho > alvo.limite) {
        problemas.push({ entrada: id, regra: alvo.tipo,
          detalhe: `${alvo.relativo} excede ${alvo.limite} bytes (${tamanho}).` });
      }
      if (alvo.tipo === 'imagem') {
        const cabecalho = readFileSync(caminho).subarray(0, 512).toString('utf8');
        if (!cabecalho.includes('<svg')) {
          problemas.push({ entrada: id, regra: 'imagem', detalhe: `${alvo.relativo} não é SVG.` });
        }
      } else {
        const cabecalho = readFileSync(caminho).subarray(0, 3);
        const mp3 = cabecalho[0] === 0xff && (cabecalho[1] & 0xe0) === 0xe0;
        const id3 = cabecalho.toString('ascii', 0, 3) === 'ID3';
        if (!mp3 && !id3) {
          problemas.push({ entrada: id, regra: 'audio', detalhe: `${alvo.relativo} não é MP3.` });
        }
      }
    }
  }

  for (const diretorio of ['palavras', 'audio/palavras', 'audio/frases', 'audio/silabas']) {
    const pasta = join(raiz, diretorio);
    let nomes: string[] = [];
    try { nomes = readdirSync(pasta); } catch { continue; }
    for (const nome of nomes) {
      const caminho = join(pasta, nome);
      if (!esperados.has(caminho)) {
        problemas.push({ entrada: nome, regra: 'orfao', detalhe: `Ficheiro órfão: ${caminho}.` });
      }
    }
  }
  return problemas;
}

/** Lista de recursos para pré-cache, gerada a partir do manifesto. */
export function recursosPreCache(entradas: EntradaManifesto[]): string[] {
  const recursos: string[] = [];
  for (const entrada of entradas) {
    recursos.push(entrada.imagem, entrada.audio, entrada.fraseAudio, ...entrada.silabasAudio);
  }
  return [...new Set(recursos)];
}

function principal(): void {
  const raiz = join(new URL('..', import.meta.url).pathname, 'static');
  const problemas = [
    ...validarMetadados(MANIFESTO),
    ...validarFicheiros(MANIFESTO, raiz)
  ];
  if (problemas.length > 0) {
    for (const p of problemas) console.error(`✗ [${p.regra}] ${p.entrada}: ${p.detalhe}`);
    console.error(`${problemas.length} problema(s) no léxico.`);
    process.exitCode = 1;
    return;
  }
  console.log(`Léxico válido: ${MANIFESTO.length} entradas, ${recursosPreCache(MANIFESTO).length} recursos.`);
}

if (import.meta.main) principal();
