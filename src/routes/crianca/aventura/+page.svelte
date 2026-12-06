<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import { PALAVRAS, obterPalavra } from '#lib/data/palavras';
  import type { Resposta } from '#lib/data/tipos';
  import { dados } from '#lib/stores/dados.svelte';
  import { sessao } from '#lib/stores/sessao.svelte';
  import { MODO_SERVIDOR } from '#lib/ambiente';
  import { parametroUrl } from '#lib/utils/consulta';
  import { idCurto } from '#lib/utils/formato';
  import { etapasDaAventura } from '#lib/utils/aventura';
  import BotaoAudio from '#lib/components/BotaoAudio.svelte';
  import Icone from '#lib/components/Icone.svelte';
  import Ilustracao from '#lib/components/Ilustracao.svelte';

  type FichaSilaba = { id: string; texto: string };

  let criancaId = $state('');
  let indice = $state(0);
  let fichas = $state<FichaSilaba[]>([]);
  let escolhidas = $state<string[]>([]);
  let tentativas = $state(0);
  let ajudas = $state(0);
  let usouAudio = $state(false);
  let usouDica = $state(false);
  let dicaVisivel = $state(false);
  let erro = $state(false);
  let acertou = $state(false);
  let terminou = $state(false);
  let guardada = $state(false);
  let etapaPreparada = $state('');
  let inicioSessao = $state('');
  let inicioEtapa = $state(Date.now());
  let respostas = $state<Resposta[]>([]);

  const crianca = $derived(criancaId ? dados.crianca(criancaId) : undefined);
  const etapas = $derived(
    etapasDaAventura(crianca ? dados.recursosDaCrianca(crianca.id) : [])
      .map((item) => ({ ...item, palavra: obterPalavra(item.palavraId) }))
  );
  const etapa = $derived(etapas[indice]);
  const silabasEscolhidas = $derived(
    escolhidas.map((id) => fichas.find((ficha) => ficha.id === id)?.texto ?? '')
  );
  const podeVerificar = $derived(
    Boolean(etapa) && escolhidas.length === etapa?.palavra.silabas.length && !acertou
  );

  onMount(() => {
    const pedido = parametroUrl('crianca');
    criancaId = MODO_SERVIDOR ? sessao.criancaId ?? '' : pedido ?? '';
    if (MODO_SERVIDOR && pedido && pedido !== criancaId) {
      void goto(resolve('/crianca/aventura') + '?crianca=' + criancaId, { replaceState: true });
    }
    inicioSessao = new Date().toISOString();
  });

  $effect(() => {
    const atual = etapa;
    if (atual && atual.palavra.id !== etapaPreparada) {
      etapaPreparada = atual.palavra.id;
      fichas = criarFichas(atual.palavra.silabas);
      escolhidas = [];
      tentativas = 0;
      ajudas = 0;
      usouAudio = false;
      usouDica = false;
      dicaVisivel = false;
      erro = false;
      acertou = false;
      inicioEtapa = Date.now();
    }
  });

  function baralhar<T>(itens: T[]): T[] {
    const copia = [...itens];
    for (let i = copia.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }

  function criarFichas(silabas: string[]): FichaSilaba[] {
    const usadas = new Set(silabas.map((silaba) => silaba.toLocaleLowerCase('pt-PT')));
    const extras = [...new Set(PALAVRAS.flatMap((palavra) => palavra.silabas))]
      .filter((silaba) => !usadas.has(silaba.toLocaleLowerCase('pt-PT')));
    return baralhar([
      ...silabas.map((texto, indice) => ({ id: `certa-${indice}`, texto })),
      ...baralhar(extras).slice(0, 2).map((texto, indice) => ({
        id: `extra-${indice}`,
        texto
      }))
    ]);
  }

  function escolherFicha(id: string) {
    if (acertou || escolhidas.includes(id) || escolhidas.length >= (etapa?.palavra.silabas.length ?? 0)) {
      return;
    }
    escolhidas = [...escolhidas, id];
    erro = false;
  }

  function removerSilaba(indiceRemover: number) {
    if (acertou) return;
    escolhidas = escolhidas.filter((_, indiceAtual) => indiceAtual !== indiceRemover);
    erro = false;
  }

  function pedirDica() {
    if (dicaVisivel || acertou || !etapa) return;
    dicaVisivel = true;
    usouDica = true;
    ajudas += 1;
  }

  function registarAudio() {
    if (acertou) return;
    usouAudio = true;
    ajudas += 1;
  }

  function verificar() {
    if (!etapa || !podeVerificar) return;
    tentativas += 1;
    const construida = silabasEscolhidas.join('').toLocaleLowerCase('pt-PT');
    const correta = etapa.palavra.silabas.join('').toLocaleLowerCase('pt-PT');
    if (construida !== correta) {
      erro = true;
      return;
    }

    acertou = true;
    erro = false;
    respostas = [
      ...respostas,
      {
        recursoId: etapa.recursoId,
        palavra: etapa.palavra.palavra,
        tipo: 'silabas',
        tentativas,
        ajudas,
        acertouPrimeira: tentativas === 1 && ajudas === 0,
        tempoMs: Math.max(0, Date.now() - inicioEtapa),
        usouAudio,
        usouDica,
        revelou: false
      }
    ];
  }

  function guardarSessao() {
    if (guardada || !crianca || respostas.length === 0) return;
    dados.registarSessao({
      id: `ses-${idCurto()}`,
      criancaId: crianca.id,
      inicio: inicioSessao || new Date().toISOString(),
      fim: new Date().toISOString(),
      respostas
    });
    guardada = true;
  }

  function avancar() {
    if (!acertou) return;
    if (indice + 1 >= etapas.length) {
      terminou = true;
      guardarSessao();
      return;
    }
    acertou = false;
    erro = false;
    escolhidas = [];
    fichas = [];
    etapaPreparada = '';
    indice += 1;
  }

  function jogarNovamente() {
    indice = 0;
    fichas = [];
    escolhidas = [];
    etapaPreparada = '';
    tentativas = 0;
    ajudas = 0;
    usouAudio = false;
    usouDica = false;
    dicaVisivel = false;
    erro = false;
    acertou = false;
    respostas = [];
    guardada = false;
    terminou = false;
    inicioSessao = new Date().toISOString();
  }
</script>

<svelte:head>
  <title>Aventura das sílabas — Palavra Viva</title>
  <meta
    name="description"
    content="Uma aventura de leitura para construir palavras conhecidas com sílabas."
  />
</svelte:head>

<div class="aventura">
  <header class="topo">
    <a class="voltar" href={resolve('/crianca') + '?crianca=' + criancaId}>
      <Icone nome="seta-esquerda" tamanho={20} /> Voltar
    </a>
    <span class="marca"><Icone nome="silabas" tamanho={19} /> Palavra Viva</span>
    {#if etapas.length > 0 && !terminou}
      <span class="contador">Etapa {indice + 1} de {etapas.length}</span>
    {:else}
      <span class="contador">Aventura</span>
    {/if}
  </header>

  {#if !crianca}
    <main class="mensagem">
      <h1>Quem vai jogar?</h1>
      <a class="botao botao--primario" href={resolve('/crianca')}>Escolher o meu nome</a>
    </main>
  {:else if etapas.length === 0}
    <main class="mensagem">
      <span class="insignia" aria-hidden="true"><Icone nome="livro" tamanho={30} /></span>
      <h1>A aventura ainda não começou</h1>
      <p>Quando a professora aprovar palavras para ti, podes vir construir sílabas e ganhar estrelas.</p>
      <a class="botao botao--primario" href={resolve('/crianca') + '?crianca=' + crianca.id}>
        Voltar às atividades
      </a>
    </main>
  {:else if terminou}
    <main class="conteudo" aria-labelledby="titulo-final">
      <div class="festa" aria-hidden="true">✦ ✦ ✦</div>
      <p class="etiqueta">Aventura concluída</p>
      <h1 id="titulo-final">Encontraste o caminho das palavras!</h1>
      <p class="subtitulo">Construíste {respostas.length} {respostas.length === 1 ? 'palavra' : 'palavras'}.</p>
      <ul class="colecao" aria-label="Palavras construídas">
        {#each respostas as resposta (resposta.recursoId)}
          <li>
            <Icone nome="check-circulo" tamanho={20} />
            <span>{resposta.palavra}</span>
            <small>{etapas.find((item) => item.recursoId === resposta.recursoId)?.palavra.silabas.join(' · ')}</small>
          </li>
        {/each}
      </ul>
      <div class="acoes">
        <button class="botao botao--primario" type="button" onclick={jogarNovamente}>
          <Icone nome="refresh" tamanho={18} /> Jogar outra vez
        </button>
        <a class="botao botao--secundario" href={resolve('/crianca') + '?crianca=' + crianca.id}>
          Voltar às atividades
        </a>
      </div>
    </main>
  {:else if etapa}
    <main class="conteudo" aria-labelledby="titulo">
      <div
        class="progresso"
        role="progressbar"
        aria-label="Progresso da aventura"
        aria-valuemin="1"
        aria-valuemax={etapas.length}
        aria-valuenow={indice + 1}
      >
        {#each etapas as _, posicao (posicao)}
          <span
            class="progresso__passo"
            class:progresso__passo--feito={posicao < indice}
            class:progresso__passo--atual={posicao === indice}
            aria-hidden="true"
          ></span>
        {/each}
      </div>

      <div class="cartao">
        <div class="cartao__imagem">
          <Ilustracao palavra={etapa.palavra} />
        </div>
        <div class="cartao__conteudo">
          <p class="etiqueta">Rota das sílabas</p>
          <h1 id="titulo">Ouve e constrói!</h1>
          <p class="subtitulo">Junta as sílabas para dizer o nome desta imagem.</p>
          <div class="controlos">
            <BotaoAudio
              src="/audio/instrucoes/silabas.mp3"
              rotulo="Ouvir instruções"
              rotuloAria="Ouvir instruções da aventura"
              tamanho="pequeno"
            />
            <BotaoAudio
              src={etapa.palavra.audio}
              rotulo="Ouvir a palavra"
              rotuloAria="Ouvir a palavra da imagem"
              tamanho="pequeno"
              desativado={acertou}
              aoTocar={registarAudio}
            />
            <button
              class="botao botao--ajuda"
              type="button"
              onclick={pedirDica}
              disabled={dicaVisivel || acertou}
            >
              <Icone nome="olho" tamanho={17} /> {dicaVisivel ? 'Pista usada' : 'Pedir uma pista'}
            </button>
          </div>
          {#if dicaVisivel}
            <p class="pista" role="status">A primeira sílaba é <strong>{etapa.palavra.silabas[0]}</strong>.</p>
          {/if}
        </div>
      </div>

      <section class="construcao" aria-labelledby="construcao-titulo">
        <h2 id="construcao-titulo">Escolhe as sílabas pela ordem</h2>
        <div class="escolhidas" role="group" aria-label="Sílabas escolhidas">
          {#each escolhidas as id, posicao (id)}
            {@const silaba = fichas.find((ficha) => ficha.id === id)}
            <button
              class="silaba silaba--escolhida"
              type="button"
              onclick={() => removerSilaba(posicao)}
              aria-label="Remover a sílaba {silaba?.texto} da posição {posicao + 1}"
              disabled={acertou}
            >
              {silaba?.texto}
            </button>
          {/each}
          {#each Array(Math.max(0, etapa.palavra.silabas.length - escolhidas.length)) as _, posicao}
            <span
              class="espaco"
              role="img"
              aria-label="Sílaba {escolhidas.length + posicao + 1} por escolher"
            ></span>
          {/each}
        </div>

        <div class="fichas" role="group" aria-label="Sílabas disponíveis">
          {#each fichas as ficha (ficha.id)}
            <button
              class="silaba"
              class:silaba--usada={escolhidas.includes(ficha.id)}
              type="button"
              onclick={() => escolherFicha(ficha.id)}
              disabled={escolhidas.includes(ficha.id) || escolhidas.length >= etapa.palavra.silabas.length || acertou}
              aria-pressed={escolhidas.includes(ficha.id)}
            >
              {ficha.texto}
            </button>
          {/each}
        </div>

        {#if erro}
          <p class="feedback feedback--erro" role="alert">
            Ainda não. Tenta outra ordem ou ouve a palavra mais uma vez.
          </p>
        {/if}
        {#if acertou}
          <div class="feedback feedback--certo" role="status">
            <Icone nome="check-circulo" tamanho={22} />
            <p>
              Muito bem! <strong>{etapa.palavra.palavra}</strong> =
              {etapa.palavra.silabas.join(' · ')}.
            </p>
          </div>
        {/if}

        <div class="acoes">
          <button
            class="botao botao--secundario"
            type="button"
            onclick={() => { escolhidas = []; erro = false; }}
            disabled={escolhidas.length === 0 || acertou}
          >
            Limpar
          </button>
          {#if acertou}
            <button class="botao botao--primario" type="button" onclick={avancar}>
              {indice + 1 === etapas.length ? 'Terminar aventura' : 'Avançar'}
              <Icone nome="seta" tamanho={18} />
            </button>
          {:else}
            <button class="botao botao--primario" type="button" onclick={verificar} disabled={!podeVerificar}>
              Construir palavra <Icone nome="check" tamanho={18} />
            </button>
          {/if}
        </div>
      </section>
    </main>
  {/if}
</div>

<style>
  .aventura {
    min-height: 100dvh;
    background:
      radial-gradient(ellipse at 12% 8%, color-mix(in srgb, var(--sol) 24%, transparent), transparent 34rem),
      var(--papel);
    color: var(--tinta);
  }

  .topo {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 1rem;
    padding: 0.8rem clamp(1rem, 5vw, 4rem);
    border-bottom: 1px solid var(--linha);
    background: var(--papel-alto);
    font-weight: 700;
  }

  .voltar,
  .marca {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 44px;
    color: inherit;
    text-decoration: none;
  }

  .marca { justify-self: center; color: var(--link); }
  .contador { justify-self: end; color: var(--tinta-suave); font-size: var(--texto-s); }

  .conteudo {
    width: min(100% - 2rem, 940px);
    margin: 0 auto;
    padding: clamp(1.5rem, 5vw, 3.5rem) 0;
  }

  .mensagem {
    display: grid;
    justify-items: center;
    gap: 0.8rem;
    min-height: 65vh;
    align-content: center;
    padding: 2rem;
    text-align: center;
  }

  .mensagem h1,
  .conteudo h1 {
    margin: 0;
    font-family: var(--fonte-titulo);
    font-size: clamp(2rem, 5vw, 3.4rem);
    line-height: 1.05;
  }

  .mensagem p,
  .subtitulo {
    max-width: 48ch;
    margin: 0;
    color: var(--tinta-suave);
    font-size: var(--texto-destaque);
    line-height: 1.5;
  }

  .insignia,
  .festa { color: var(--sol); }

  .cartao {
    display: grid;
    grid-template-columns: minmax(180px, 0.7fr) 1.3fr;
    gap: clamp(1.2rem, 4vw, 3rem);
    align-items: center;
    padding: clamp(1rem, 3vw, 2rem);
    border: 2px solid var(--linha-ficha);
    border-radius: var(--raio-ficha);
    background: var(--papel-ficha);
    box-shadow: 6px 6px 0 var(--sombra-ficha);
  }

  .cartao__imagem {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    padding: 1rem;
    border-radius: var(--raio-ficha);
    background: var(--papel);
  }

  .cartao__imagem :global(img) { width: min(100%, 220px); height: auto; }
  .cartao__conteudo { display: grid; justify-items: start; gap: 0.8rem; }
  .cartao .subtitulo { color: var(--tinta-suave-ficha); }

  .etiqueta {
    margin: 0;
    color: var(--cobalto);
    font-size: var(--texto-s);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .controlos,
  .acoes {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.65rem;
  }

  .construcao {
    margin-top: 1.2rem;
    padding: clamp(1rem, 3vw, 2rem);
    border: 2px solid var(--linha-ficha);
    border-radius: var(--raio-ficha);
    background: var(--papel-ficha);
    text-align: center;
  }

  .construcao h2 {
    margin: 0 0 1rem;
    font-family: var(--fonte-titulo);
    font-size: clamp(1.25rem, 3vw, 1.8rem);
  }

  .escolhidas,
  .fichas {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.65rem;
  }

  .escolhidas {
    min-height: 4.3rem;
    margin-bottom: 1.2rem;
  }

  .silaba,
  .espaco {
    display: inline-grid;
    place-items: center;
    min-width: 3.6rem;
    min-height: 3.6rem;
    padding: 0.55rem 0.9rem;
    border: 2px solid var(--tinta-ficha);
    border-radius: var(--raio-ficha);
    background: var(--papel-ficha);
    color: var(--tinta-ficha);
    font-family: var(--fonte-titulo);
    font-size: var(--texto-destaque);
    font-weight: 800;
  }

  button.silaba { cursor: pointer; box-shadow: 2px 3px 0 var(--tinta-ficha); }
  button.silaba:hover:not(:disabled) { transform: translateY(-2px); background: var(--sol-fundo); }
  button.silaba:disabled { cursor: default; opacity: 0.55; }
  .silaba--escolhida { background: var(--sol-fundo); }
  .silaba--usada { visibility: hidden; }
  .espaco { border-style: dashed; background: var(--papel); }

  .pista,
  .feedback {
    margin: 1rem 0 0;
    padding: 0.75rem 1rem;
    border-radius: var(--raio-ficha);
    font-weight: 700;
  }

  .pista { background: var(--sol-fundo); color: var(--tinta-ficha); }
  .feedback--erro { border: 2px solid var(--erro); background: var(--papel-alto); color: var(--erro); }
  .feedback--certo {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    background: var(--verde-fundo);
    color: var(--sucesso);
  }
  .feedback--certo p { margin: 0; }
  .acoes { justify-content: center; margin-top: 1.2rem; }

  .botao {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    min-height: 46px;
    padding: 0.65rem 1rem;
    border: 2px solid var(--tinta-ficha);
    border-radius: var(--raio-pill);
    color: var(--tinta-ficha);
    font-size: var(--texto-s);
    font-weight: 800;
    text-decoration: none;
    cursor: pointer;
  }
  .botao:disabled { cursor: not-allowed; opacity: 0.5; }
  .botao--primario { background: var(--sol); }
  .botao--secundario,
  .botao--ajuda { background: var(--papel-ficha); }

  .progresso {
    display: flex;
    justify-content: center;
    gap: 0.6rem;
    margin: 0 0 1.2rem;
  }
  .progresso__passo {
    width: 0.85rem;
    height: 0.85rem;
    border: 2px solid var(--cobalto);
    border-radius: 50%;
    background: var(--papel-ficha);
  }
  .progresso__passo--atual { outline: 3px solid color-mix(in srgb, var(--cobalto) 24%, transparent); }
  .progresso__passo--feito { background: var(--cobalto); }

  .conteudo:has(.colecao) { max-width: 700px; text-align: center; }
  .festa { margin-bottom: 1rem; font-size: 2rem; letter-spacing: 0.5rem; }
  .colecao {
    display: grid;
    gap: 0.6rem;
    max-width: 30rem;
    margin: 1.5rem auto;
    padding: 0;
    list-style: none;
    text-align: left;
  }
  .colecao li {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 0.7rem;
    padding: 0.8rem 1rem;
    border: 1px solid var(--linha-ficha);
    border-radius: var(--raio-ficha);
    background: var(--papel-ficha);
  }
  .colecao small { color: var(--tinta-suave); }

  @media (max-width: 650px) {
    .topo { grid-template-columns: 1fr auto; }
    .marca { display: none; }
    .cartao { grid-template-columns: 1fr; }
    .cartao__imagem { max-height: 220px; }
    .cartao__imagem :global(img) { max-height: 180px; }
    .cartao__conteudo { justify-items: center; text-align: center; }
    .colecao li { grid-template-columns: auto 1fr; }
    .colecao small { grid-column: 2; }
  }
</style>
