<script lang="ts">
  import { afterNavigate, goto, onNavigate } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { navigating, page } from '$app/state';
  import Cabecalho from '#lib/components/Cabecalho.svelte';
  import Icone from '#lib/components/Icone.svelte';
  import { AVISO_DEMO } from '#lib/demo/aviso';
  import Rodape from '#lib/components/Rodape.svelte';
  import { RepositorioServidor } from '#lib/repositorios/servidor';
  import { dados } from '#lib/stores/dados.svelte';
  import { sessao } from '#lib/stores/sessao.svelte';
  import { onMount, untrack } from 'svelte';
  import '../app.css';

  import { MODO_SERVIDOR } from '#lib/ambiente';
  import { pararAudio } from '#lib/utils/audio';
  import { definirVelocidadeAudio } from '#lib/utils/velocidade-audio';
  import { normalizarPerfil } from '#lib/data/tipos';
  import { registarServiceWorker } from '#lib/utils/service-worker';

  let { children, data } = $props();

  $effect(() => {
    if (!MODO_SERVIDOR || !data) return;
    if (data.utilizador) {
      sessao.aplicarDoServidor(
        data.utilizador.papel === 'professora' ? 'professor' : 'crianca',
        data.utilizador.papel === 'crianca' ? data.criancaId : null
      );
    } else {
      sessao.aplicarAnonima();
    }
  });

  $effect(() => {
    if (!MODO_SERVIDOR || !data?.estado) return;
    dados.aplicarEstado(data.estado);
  });

  onMount(() => {
    // No servidor a sessão e os dados já vêm de `locals`. A store passa a
    // gravar através da API, e não no localStorage do navegador.
    if (MODO_SERVIDOR) {
      dados.usarRepositorio(new RepositorioServidor());
      // O GET devolve também o ETag necessário às escritas otimistas.
      void dados.carregar();
      return;
    }
    void dados.carregar().then(() => sessao.carregar());
    registarServiceWorker();
  });
  let principal = $state<HTMLElement>();

  const imersivo = $derived(page.route.id?.startsWith('/crianca/sessao') ?? false);
  const carregando = $derived(Boolean(navigating.to));

  // O perfil de acessibilidade pertence à criança ativa. Fora da área da
  // criança não há perfil aplicado: a professora mantém as preferências do
  // sistema e o áudio na velocidade normal.
  const perfilAtivo = $derived(
    sessao.perfil === 'crianca' && sessao.criancaId
      ? normalizarPerfil(dados.crianca(sessao.criancaId)?.perfil)
      : normalizarPerfil(null)
  );

  $effect(() => {
    if (typeof document === 'undefined') return;
    const perfil = perfilAtivo;
    const raiz = document.documentElement;
    raiz.dataset.contraste = perfil.contraste;
    raiz.dataset.espacamento = perfil.espacamento;
    raiz.dataset.botao = perfil.tamanhoBotao;
    raiz.dataset.movimento = perfil.reduzirMovimento ? 'reduzido' : 'padrao';
    raiz.dataset.perfil =
      perfil.contraste === 'alto' ||
      perfil.espacamento === 'amplo' ||
      perfil.tamanhoBotao === 'grande' ||
      perfil.velocidadeAudio !== 1 ||
      perfil.reduzirMovimento
        ? 'adaptado'
        : 'padrao';
    definirVelocidadeAudio(perfil.velocidadeAudio);
  });

  // Se a turma for reposta ou uma criança deixar de existir, a sessão não
  // pode ficar presa a um id órfão.
  $effect(() => {
    const ids = dados.criancas.map((c) => c.id).join('|');
    const atual = sessao.criancaId;
    if (atual && !ids.split('|').includes(atual)) {
      untrack(() => sessao.validarCrianca());
    }
  });

  /**
   * Guarda das áreas reservadas. Feita no cliente porque o site é
   * pré-renderizado: um redirect no servidor não teria a sessão do navegador.
   * As páginas públicas ('/' e '/metodo') e '/entrar' ficam sempre abertas.
   */
  $effect(() => {
    // No servidor, a autoridade é o cookie validado em hooks.server.ts.
    if (MODO_SERVIDOR) return;
    if (!sessao.carregada || !page.route.id || carregando) return;

    const rota = page.route.id;
    const caminho = page.url.pathname + page.url.search;
    if (rota.startsWith('/entrar')) {
      if (sessao.saindo) sessao.fimDaSaida();
      return;
    }
    if (sessao.saindo) return;

    if (rota.startsWith('/perfil')) {
      if (sessao.perfil !== 'professor') {
        void goto(`${resolve('/entrar')}?perfil=professor&destino=${encodeURIComponent(caminho)}`, {
          replaceState: true
        });
      }
      return;
    }

    if (rota.startsWith('/professor')) {
      if (sessao.perfil !== 'professor') {
        void goto(`${resolve('/entrar')}?perfil=professor&destino=${encodeURIComponent(caminho)}`, {
          replaceState: true
        });
      }
      return;
    }

    if (rota.startsWith('/crianca')) {
      if (sessao.perfil !== 'crianca' || !sessao.criancaId) {
        void goto(`${resolve('/entrar')}?perfil=crianca&destino=${encodeURIComponent(caminho)}`, {
          replaceState: true
        });
      }
    }
  });

  onNavigate((navigation) => {
    if (typeof document === 'undefined' || !document.startViewTransition) return;
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.dataset.movimento === 'reduzido'
    )
      return;
    return new Promise<void>((resolve) => {
      document.startViewTransition(async () => {
        resolve();
        await navigation.complete;
      });
    });
  });

  afterNavigate(({ from }) => {
    // Áudio de uma atividade não pode continuar noutra página.
    pararAudio();
    if (!from) return;
    principal?.focus({ preventScroll: true });
  });
</script>

<a class="salto" href="#conteudo">Saltar para o conteúdo</a>

{#if carregando}
  <div class="progresso-navegacao" aria-hidden="true"><span></span></div>
{/if}

{#if AVISO_DEMO}
  <div class="aviso-demo" role="note">
    <Icone nome="alerta" tamanho={16} />
    <span>{AVISO_DEMO}</span>
  </div>
{/if}

{#if !imersivo}
  <Cabecalho />
{/if}

{#if dados.conflito}
  <div class="aviso-conflito" role="status">
    <span>Outra aba guardou alterações entretanto. Os dados mais recentes foram atualizados.</span>
    <button type="button" onclick={() => (dados.conflito = false)}>Dispensar</button>
  </div>
{/if}

<main id="conteudo" bind:this={principal} tabindex="-1" class:imersivo aria-busy={carregando}>
  {@render children()}
</main>

{#if !imersivo}
  <Rodape />
{/if}

<style>
  .aviso-demo {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.4rem 1rem;
    background: var(--coral-fundo);
    color: var(--tinta);
    font-size: var(--texto-s);
    font-weight: 700;
    text-align: center;
  }

  .aviso-conflito {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 0.8rem;
    padding: 0.7rem 1rem;
    background: var(--coral-fundo);
    color: var(--coral-texto);
    font-size: var(--texto-s);
    font-weight: 700;
    text-align: center;
  }

  .aviso-conflito button {
    padding: 0.25rem 0.6rem;
    border: 1px solid currentColor;
    border-radius: var(--raio-botao);
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .progresso-navegacao {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 60;
    height: 3px;
    overflow: hidden;
    background: var(--cobalto-fundo);
  }

  .progresso-navegacao span {
    display: block;
    width: 40%;
    height: 100%;
    background: var(--coral);
    animation: avancar 900ms ease-in-out infinite;
  }

  @keyframes avancar {
    from { transform: translateX(-100%); }
    to { transform: translateX(350%); }
  }

  @media (prefers-reduced-motion: reduce) {
    .progresso-navegacao span {
      animation: none;
      width: 100%;
      opacity: 0.5;
    }
  }
</style>

