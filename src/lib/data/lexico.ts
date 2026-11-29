/**
 * Dados puros do léxico — sem dependências do SvelteKit — para que o
 * validador possa ser executado fora da build. Uma entrada nova aqui,
 * com os respetivos ficheiros em static/, é tudo o que é preciso.
 */
export type EntradaLexico = {
  id: string;
  palavra: string;
  silabas: string[];
  ordem: number;
  alt: string;
  frase: string;
  nuclear: boolean;
};

function palavra(
  id: string,
  palavra: string,
  silabas: string[],
  ordem: number,
  alt: string,
  frase: string,
  nuclear = true
): EntradaLexico {
  return { id, palavra, silabas, ordem, alt, frase, nuclear };
}

export const ENTRADAS_LEXICO = [
  palavra('menina', 'menina', ['me', 'ni', 'na'], 1, 'Menina de vestido, com dois apanhados no cabelo.', 'A menina lê o livro.'),
  palavra('menino', 'menino', ['me', 'ni', 'no'], 2, 'Menino de camisola, com o cabelo curto.', 'O menino joga a bola.'),
  palavra('uva', 'uva', ['u', 'va'], 3, 'Cacho de uvas roxas com uma folha verde.', 'A uva está na mesa.'),
  palavra('sapato', 'sapato', ['sa', 'pa', 'to'], 4, 'Sapato desportivo visto de lado, com atacadores.', 'O menino usa o sapato.'),
  palavra('bota', 'bota', ['bo', 'ta'], 5, 'Bota alta de cano, com fivela.', 'A bota é da menina.'),
  palavra('mama', 'mamã', ['ma', 'mã'], 6, 'Mulher adulta com o cabelo apanhado e um lenço ao pescoço.', 'A mamã lê com a menina.'),
  palavra('leque', 'leque', ['le', 'que'], 7, 'Leque aberto em semicírculo, com hastes vincadas.', 'A menina abre o leque.'),
  palavra('casa', 'casa', ['ca', 'sa'], 8, 'Casa pequena com telhado, porta e janela.', 'A casa tem uma janela.'),
  palavra('janela', 'janela', ['ja', 'ne', 'la'], 9, 'Janela de quatro vidros com cortinas.', 'A janela é da casa.'),
  palavra('telhado', 'telhado', ['te', 'lha', 'do'], 10, 'Telhado de duas águas, com telhas e chaminé.', 'O telhado é vermelho.'),
  palavra('escada', 'escada', ['es', 'ca', 'da'], 11, 'Escada de cinco degraus com corrimão.', 'A menina sobe a escada.'),
  palavra('chave', 'chave', ['cha', 've'], 12, 'Chave antiga com argola e dois dentes.', 'A chave abre a casa.'),
  palavra('galinha', 'galinha', ['ga', 'li', 'nha'], 13, 'Galinha branca com crista vermelha e bico amarelo.', 'A galinha põe um ovo.'),
  palavra('gema', 'gema', ['ge', 'ma'], 14, 'Ovo aberto numa frigideira, com a gema amarela.', 'A gema é amarela.'),
  palavra('rato', 'rato', ['ra', 'to'], 15, 'Rato cinzento com orelhas redondas e cauda comprida.', 'O rato corre na casa.'),
  palavra('cenoura', 'cenoura', ['ce', 'nou', 'ra'], 16, 'Cenoura laranja com folhas verdes.', 'A cenoura está na mesa.'),
  palavra('girafa', 'girafa', ['gi', 'ra', 'fa'], 17, 'Girafa de pescoço comprido com manchas.', 'A girafa come a flor.'),
  palavra('palhaco', 'palhaço', ['pa', 'lha', 'ço'], 18, 'Palhaço com chapéu, nariz redondo e laço.', 'O palhaço é engraçado.'),
  palavra('zebra', 'zebra', ['ze', 'bra'], 19, 'Zebra com riscas pretas e brancas.', 'A zebra corre.'),
  palavra('peixe', 'peixe', ['pei', 'xe'], 20, 'Peixe azul com escamas e bolhas de ar.', 'O peixe nada na água.'),
  palavra('bandeira', 'bandeira', ['ban', 'dei', 'ra'], 21, 'Bandeira portuguesa numa haste.', 'A bandeira é verde e vermelha.'),
  palavra('funil', 'funil', ['fu', 'nil'], 22, 'Funil de cozinha com uma gota a cair.', 'A menina usa o funil.'),
  palavra('arvore', 'árvore', ['ár', 'vo', 're'], 23, 'Árvore com copa verde e tronco castanho.', 'A árvore tem flores.'),
  palavra('quadro', 'quadro', ['qua', 'dro'], 24, 'Quadro verde de sala de aula, num cavalete.', 'O quadro é da sala.'),
  palavra('passarinho', 'passarinho', ['pas', 'sa', 'ri', 'nho'], 25, 'Passarinho pequeno pousado num ramo.', 'O passarinho canta.'),
  palavra('cigarra', 'cigarra', ['ci', 'gar', 'ra'], 26, 'Cigarra verde com asas transparentes.', 'A cigarra canta na árvore.'),
  palavra('fogueira', 'fogueira', ['fo', 'guei', 'ra'], 27, 'Fogueira com três troncos e chamas.', 'A fogueira é quente.'),
  palavra('flor', 'flor', ['flor'], 28, 'Flor amarela com cinco pétalas e caule verde.', 'A flor é amarela.'),
  // Palavras derivadas usadas na recombinação e nas frases.
  palavra('mesa', 'mesa', ['me', 'sa'], 0, 'Mesa de madeira com quatro pernas.', 'A uva está na mesa.', false),
  palavra('pato', 'pato', ['pa', 'to'], 0, 'Pato amarelo com bico laranja, a nadar.', 'O pato nada na água.', false),
  palavra('nave', 'nave', ['na', 've'], 0, 'Nave espacial com três janelas e uma chama.', 'A nave vai para o espaço.', false),
  palavra('bola', 'bola', ['bo', 'la'], 0, 'Bola de futebol branca e azul.', 'O menino joga a bola.', false),
  palavra('gato', 'gato', ['ga', 'to'], 0, 'Gato laranja sentado, com bigodes.', 'O gato dorme na cadeira.', false),
  palavra('mala', 'mala', ['ma', 'la'], 0, 'Mala de viagem com uma etiqueta.', 'A mala está na escada.', false)
];
