<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import { obterPalavra } from '#lib/data/palavras';
  import { dados } from '#lib/stores/dados.svelte';
  import { sessao } from '#lib/stores/sessao.svelte';
  import { MODO_SERVIDOR } from '#lib/ambiente';
  import { idCurto } from '#lib/utils/formato';
  import { parametroUrl } from '#lib/utils/consulta';
  import BotaoAudio from '#lib/components/BotaoAudio.svelte';
  import Icone from '#lib/components/Icone.svelte';
  import Ilustracao from '#lib/components/Ilustracao.svelte';

  type Carta = { id: string; palavraId: string; tipo: 'imagem' | 'palavra' };

  let criancaId = $state('');
  let cartas = $state<Carta[]>([]);
  let viradas = $state<string[]>([]);
  let encontradas = $state<string[]>([]);
  let jogadas = $state(0);
  let ajudaUsada = $state(false);
  let terminou = $state(false);
  let guardada = $state(false);
  let inicio = $state(Date.now());

  const crianca = $derived(criancaId ? dados.crianca(criancaId) : undefined);
  const pares = $derived([...new Set(cartas.map((c) => c.palavraId))]);
  const bloqueado = $derived(viradas.length === 2 || terminou);

  onMount(() => {
    const pedido = parametroUrl('crianca');
    criancaId = MODO_SERVIDOR ? sessao.criancaId ?? '' : pedido ?? '';
    if (MODO_SERVIDOR && pedido && pedido !== criancaId) {
      void goto(resolve('/crianca/memoria') + '?crianca=' + criancaId, { replaceState: true });
    }
    preparar();
  });

  function baralhar<T>(itens: T[]): T[] {
    const copia = [...itens];
    for (let i = copia.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }

  function preparar() {
    const atual = criancaId ? dados.crianca(criancaId) : undefined;
    if (!atual) return;
    const recursos = dados.recursosDaCrianca(atual.id).slice(0, 4);
    cartas = baralhar(recursos.flatMap((recurso) => [
      { id: `${recurso.id}-imagem`, palavraId: recurso.palavraId, tipo: 'imagem' as const },
      { id: `${recurso.id}-palavra`, palavraId: recurso.palavraId, tipo: 'palavra' as const }
    ]));
    viradas = [];
    encontradas = [];
    jogadas = 0;
    ajudaUsada = false;
    terminou = false;
    guardada = false;
    inicio = Date.now();
  }

  function selecionar(carta: Carta) {
    if (bloqueado || viradas.includes(carta.id) || encontradas.includes(carta.palavraId)) return;
    const novas = [...viradas, carta.id];
    viradas = novas;
    if (novas.length < 2) return;
    jogadas += 1;
    const primeira = cartas.find((c) => c.id === novas[0]);
    const segunda = cartas.find((c) => c.id === novas[1]);
    if (primeira && segunda && primeira.palavraId === segunda.palavraId && primeira.tipo !== segunda.tipo) {
      encontradas = [...encontradas, carta.palavraId];
      viradas = [];
      if (encontradas.length + 1 >= pares.length) terminarJogo();
      return;
    }
    setTimeout(() => (viradas = []), 850);
  }

  function pedirAjuda() {
    if (ajudaUsada || terminou || !cartas.length) return;
    ajudaUsada = true;
    const proxima = cartas.find((c) => !encontradas.includes(c.palavraId));
    if (!proxima) return;
    viradas = cartas.filter((c) => c.palavraId === proxima.palavraId).map((c) => c.id);
    setTimeout(() => {
      encontradas = [...encontradas, proxima.palavraId];
      viradas = [];
      if (encontradas.length >= pares.length) terminarJogo();
    }, 1000);
  }

  function terminarJogo() {
    terminou = true;
    if (guardada || !crianca || !pares.length) return;
    const recursos = dados.recursosDaCrianca(crianca.id);
    dados.registarSessao({
      id: `ses-${idCurto()}`,
      criancaId: crianca.id,
      inicio: new Date(inicio).toISOString(),
      fim: new Date().toISOString(),
      respostas: pares.map((palavraId) => {
        const recurso = recursos.find((r) => r.palavraId === palavraId) ?? recursos[0];
        return {
          recursoId: recurso?.id ?? `memoria-${palavraId}`,
          palavra: obterPalavra(palavraId).palavra,
          tipo: 'memoria' as const,
          tentativas: jogadas,
          ajudas: ajudaUsada ? 1 : 0,
          acertouPrimeira: jogadas === pares.length && !ajudaUsada,
          tempoMs: Date.now() - inicio,
          usouAudio: false,
          usouDica: ajudaUsada,
          revelou: ajudaUsada
        };
      })
    });
    guardada = true;
  }

  function estaVirada(carta: Carta) {
    return viradas.includes(carta.id) || encontradas.includes(carta.palavraId);
  }
</script>

<svelte:head>
  <title>Memória das palavras — Palavra Viva</title>
  <meta name="description" content="Jogo de memória com imagens e palavras do método das 28 palavras." />
</svelte:head>

<div class="jogo">
  <header class="topo">
    <a class="voltar" href={resolve('/crianca') + '?crianca=' + criancaId}><Icone nome="seta-esquerda" tamanho={20} /> Sair</a>
    <div><Icone nome="livro" tamanho={18} /> Palavra Viva</div>
    <span>{encontradas.length} de {pares.length} pares</span>
  </header>

  {#if !crianca}
    <main class="mensagem"><h1>Quem vai jogar?</h1><a class="botao" href={resolve('/crianca')}>Escolher o meu nome</a></main>
  {:else if cartas.length === 0}
    <main class="mensagem"><h1>Ainda não há palavras para jogar.</h1><p>Pede à professora para preparar uma atividade.</p><a class="botao" href={resolve('/crianca') + '?crianca=' + crianca.id}>Voltar</a></main>
  {:else}
    <main class="conteudo" aria-labelledby="titulo">
      <p class="contexto">Jogo da memória · {crianca.nome}</p>
      <h1 id="titulo">Encontra os pares!</h1>
      <p class="explicacao">Junta cada imagem à palavra certa. Toca numa carta, depois noutra.</p>
      <div class="acoes">
        <BotaoAudio src="/audio/instrucoes/associacao.mp3" rotulo="Ouvir as instruções" rotuloAria="Ouvir as instruções do jogo" tamanho="pequeno" />
        <button class="botao secundario" type="button" onclick={pedirAjuda} disabled={ajudaUsada || terminou}><Icone nome="olho" tamanho={17} /> {ajudaUsada ? 'Ajuda usada' : 'Pedir ajuda'}</button>
        <button class="botao secundario" type="button" onclick={preparar} disabled={!terminou && jogadas === 0}><Icone nome="refresh" tamanho={17} /> Jogar outra vez</button>
      </div>
      <div class="tabuleiro" role="group" aria-label="Cartas do jogo da memória">
        {#each cartas as carta (carta.id)}
          {@const palavra = obterPalavra(carta.palavraId)}
          <button class="carta" class:aberta={estaVirada(carta)} class:par={encontradas.includes(carta.palavraId)} type="button" onclick={() => selecionar(carta)} aria-label={estaVirada(carta) ? (carta.tipo === 'imagem' ? `Imagem de ${palavra.palavra}` : `Palavra ${palavra.palavra}`) : 'Carta escondida'}>
            {#if estaVirada(carta)}
              {#if carta.tipo === 'imagem'}<Ilustracao {palavra} />{:else}<span class="carta__palavra">{palavra.palavra}</span>{/if}
            {:else}<span class="carta__interrogacao" aria-hidden="true">?</span>{/if}
          </button>
        {/each}
      </div>
      {#if terminou}<div class="fim" role="status"><Icone nome="check-circulo" tamanho={26} /><h2>Muito bem!</h2><p>Encontraste todos os pares em {jogadas} jogadas.</p><button class="botao" type="button" onclick={preparar}>Jogar outra vez</button></div>{/if}
    </main>
  {/if}
</div>

<style>
  .jogo { min-height: 100dvh; background: var(--papel); color: var(--tinta); }
  .topo { display:flex; align-items:center; justify-content:space-between; gap:1rem; padding:1rem clamp(1rem, 5vw, 4rem); border-bottom:1px solid var(--linha); background:var(--papel-alto); font-weight:700; }
  .voltar { display:inline-flex; align-items:center; gap:.35rem; color:inherit; min-height:44px; }
  .conteudo { max-width:860px; margin:auto; padding:clamp(2rem, 6vw, 5rem) 1rem; text-align:center; }
  .contexto { color:var(--tinta-suave); font-weight:700; }
  h1 { font-size:clamp(2rem, 5vw, 3.6rem); margin:.4rem 0; }
  .explicacao { font-size:1.15rem; }
  .acoes { display:flex; flex-wrap:wrap; justify-content:center; gap:.7rem; margin:1.5rem 0; }
  .botao { display:inline-flex; align-items:center; gap:.4rem; min-height:44px; padding:.7rem 1rem; border:0; border-radius:999px; background:var(--azul, #1746c9); color:white; font-weight:700; cursor:pointer; }
  .botao:disabled { opacity:.5; cursor:not-allowed; }
  .secundario { background:var(--papel-alto); color:var(--tinta); border:1px solid var(--linha-forte); }
  .tabuleiro { display:grid; grid-template-columns:repeat(4, minmax(110px, 1fr)); gap:1rem; max-width:720px; margin:2rem auto; }
  .carta { aspect-ratio:1; display:grid; place-items:center; padding:.7rem; border:3px solid var(--linha-forte); border-radius:1.2rem; background:var(--carta, #fff8df); color:var(--tinta); cursor:pointer; box-shadow:0 5px 0 color-mix(in srgb, var(--linha-forte), transparent 35%); transition:transform .15s, background .15s; }
  .carta:hover:not(:disabled), .carta:focus-visible { transform:translateY(-3px); }
  .carta.aberta { background:var(--papel-alto); }
  .carta.par { border-color:var(--verde, #2f9560); background:#dff5e7; }
  .carta :global(img) { width:100%; height:auto; }
  .carta__palavra { font-size:clamp(1.2rem, 3vw, 2rem); font-weight:800; }
  .carta__interrogacao { font-size:clamp(2.5rem, 8vw, 5rem); color:var(--foco); }
  .fim { margin:2rem auto; padding:1.5rem; border-radius:1.2rem; background:var(--papel-alto); }
  .fim h2 { margin:.5rem 0; }
  .mensagem { display:grid; place-items:center; gap:1rem; min-height:70vh; padding:2rem; text-align:center; }
  @media (max-width:560px) { .tabuleiro { grid-template-columns:repeat(3, 1fr); gap:.6rem; } .topo { font-size:.9rem; } }
  @media (prefers-reduced-motion: reduce) { .carta { transition:none; } .carta:hover:not(:disabled) { transform:none; } }
</style>
