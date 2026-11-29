/**
 * Falas do Pipu, o amigo de leitura que acompanha a criança nas sessões.
 *
 * Textos curtos, em português europeu, sem notas nem competição. A função
 * `falaPipu` escolhe a mensagem conforme o momento da atividade; a variação
 * por índice evita repetir sempre a mesma frase, sem aleatoriedade (para
 * que o comportamento seja determinístico e testável).
 */

export type EstadoPipu = 'acolher' | 'pensar' | 'certo' | 'quase' | 'revelado' | 'fim';

const FALAS: Record<EstadoPipu, string[]> = {
  acolher: [
    'Olá, {nome}! Hoje vamos ler uma palavra nova, com calma.',
    'Estou aqui contigo, {nome}. Podes ouvir quantas vezes quiseres.',
    'Vamos lá, {nome}! Um passo de cada vez.'
  ],
  pensar: [
    'Olha bem para a imagem e ouve com atenção.',
    'Não tenhas pressa. Eu espero por ti.',
    'Podes ouvir outra vez se quiseres.'
  ],
  certo: [
    'Boa! Adivinhaste sozinha!',
    'Isso mesmo! Estás a ler muito bem.',
    'Que bom! A palavra já é tua.'
  ],
  quase: [
    'Quase! Tenta outra vez, eu ajudo.',
    'Não foi dessa, mas estás muito perto.',
    'Vamos ver com calma. Tu consegues.'
  ],
  revelado: [
    'Esta era difícil. Vamos ler juntos outra vez.',
    'Agora já sabes. Na próxima acertas tu.',
    'Ficou registado no teu caderno.'
  ],
  fim: [
    'Leste tanto hoje! Estou orgulhoso de ti.',
    'Que sessão boa! O meu caderno está cheio.',
    'Boa leitura, {nome}! Voltamos quando quiseres.'
  ]
};

/** Devolve uma fala determinística para o momento e a criança. */
export function falaPipu(estado: EstadoPipu, nome: string, passo = 0): string {
  const opcoes = FALAS[estado];
  const modelo = opcoes[passo % opcoes.length];
  return modelo.replaceAll('{nome}', nome);
}
