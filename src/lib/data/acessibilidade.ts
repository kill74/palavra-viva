/**
 * Mapa de critérios WCAG aplicados no produto.
 *
 * Cada entrada liga um critério à parte concreta da interface que o cumpre.
 * A página /metodo apresenta esta lista; o relatório usa a mesma fonte para
 * evitar divergência entre o que o código faz e o que a documentação afirma.
 */

export type NivelWcag = 'A' | 'AA';

export type CriterioWcag = {
  id: string;
  nome: string;
  nivel: NivelWcag;
  /** Norma onde o critério foi publicado (2.5.7 só existe na WCAG 2.2). */
  norma: 'WCAG 2.1' | 'WCAG 2.2';
  onde: string;
  evidencia: string;
};

export const CRITERIOS_WCAG: CriterioWcag[] = [
  {
    id: '1.1.1',
    nome: 'Conteúdo não textual',
    nivel: 'A',
    norma: 'WCAG 2.1',
    onde: 'Ilustração, ícones e fichas de palavra',
    evidencia:
      'Cada ilustração expõe o nome da palavra em texto alternativo; os ícones decorativos usam aria-hidden e ficam fora da árvore de acessibilidade.'
  },
  {
    id: '1.4.3',
    nome: 'Contraste (mínimo)',
    nivel: 'AA',
    norma: 'WCAG 2.1',
    onde: 'Todos os percursos e temas',
    evidencia:
      'Os pares de cor são verificados por axe-core em 11 rotas e dois temas. O perfil de alto contraste reforça ainda os tokens de texto, linhas e foco.'
  },
  {
    id: '1.4.4',
    nome: 'Redimensionar texto',
    nivel: 'AA',
    norma: 'WCAG 2.1',
    onde: 'Escala tipográfica e perfil de acessibilidade',
    evidencia:
      'A interface usa rem e uma escala fluida; o perfil permite ampliar botões, espaçamento e velocidade do áudio sem esconder conteúdo.'
  },
  {
    id: '2.1.1',
    nome: 'Teclado',
    nivel: 'A',
    norma: 'WCAG 2.1',
    onde: 'Sessão da criança, estúdio e biblioteca',
    evidencia:
      'Todas as ações têm equivalente por teclado. Nas sílabas, o arrastar tem botões explícitos para mover e remover cada parte.'
  },
  {
    id: '2.4.7',
    nome: 'Foco visível',
    nivel: 'AA',
    norma: 'WCAG 2.1',
    onde: 'Elementos interativos',
    evidencia:
      'Regra global :focus-visible com contorno de 3 px e deslocamento; o foco regressa ao conteúdo principal depois de cada navegação.'
  },
  {
    id: '2.5.7',
    nome: 'Movimentos de arrastar',
    nivel: 'AA',
    norma: 'WCAG 2.2',
    onde: 'Construção e ordenação de sílabas',
    evidencia:
      'O arrastar é opcional: as mesmas operações existem em botões de mover para a esquerda/direita e remover, acionáveis por teclado e toque.'
  },
  {
    id: '3.3.2',
    nome: 'Etiquetas ou instruções',
    nivel: 'A',
    norma: 'WCAG 2.1',
    onde: 'Atividades e formulários',
    evidencia:
      'Cada atividade tem instrução escrita curta e áudio em pt-PT; os campos do estúdio e do perfil têm rótulos persistentes e texto de ajuda.'
  }
];
