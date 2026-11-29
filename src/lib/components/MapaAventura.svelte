<!--
  Mapa de aventura com as seis fases do método, apresentadas como ilhas.
  A ilha atual mostra o Pipu a acenar; as concluídas têm bandeirinha
  e as futuras aparecem cobertas por nevoeiro. Nunca mostra notas nem pontos.
-->
<script lang="ts">
  import { resolve } from '$app/paths';
  import { FASES, type Fase } from '#lib/data/tipos';
  import type { Recurso } from '#lib/data/tipos';
  import Icone from './Icone.svelte';

  let {
    faseAtual,
    criancaId,
    recursos = []
  }: {
    faseAtual: Fase;
    criancaId: string;
    recursos?: Recurso[];
  } = $props();

  const NOMES_ILHA: Record<Fase, string> = {
    1: 'Ilha da Palavra',
    2: 'Ilha sem Nuvens',
    3: 'Ilha das Sílabas',
    4: 'Ilha das Descobertas',
    5: 'Ilha das Frases',
    6: 'Ilha da Escrita'
  };

  const EMOCIAM: Record<Fase, string> = {
    1: '👀',
    2: '✨',
    3: '🧩',
    4: '🔎',
    5: '💬',
    6: '✏️'
  };

  function atividadeDaFase(fase: Fase): Recurso | undefined {
    return recursos.find((r) => r.fase === fase && r.estado === 'aprovado');
  }

  function estado(fase: Fase): 'feita' | 'atual' | 'por-fazer' {
    if (fase < faseAtual) return 'feita';
    if (fase === faseAtual) return 'atual';
    return 'por-fazer';
  }
</script>

<section class="mapa" aria-labelledby="mapa-titulo">
  <div class="mapa__cabeca">
    <div>
      <p class="etiqueta"><Icone nome="seta" tamanho={15} /> A tua viagem</p>
      <h2 id="mapa-titulo">Para onde vamos a seguir?</h2>
    </div>
    <p>Cada ilha é um passo. Não há pressa — podes voltar a qualquer uma.</p>
  </div>

  <ol class="ilhas">
    {#each FASES as fase (fase.numero)}
      {@const sitacao = estado(fase.numero)}
      {@const atividade = atividadeDaFase(fase.numero)}
      <li class="ilha" class:feita={sitacao === 'feita'} class:atual={sitacao === 'atual'} class:futura={sitacao === 'por-fazer'}>
        {#if atividade}
          <a
            class="ilha__botao"
            href={resolve('/crianca/sessao') + '?crianca=' + criancaId + '&recurso=' + atividade.id}
            aria-label="{NOMES_ILHA[fase.numero]}: {sitacao === 'feita' ? 'já visitada' : sitacao === 'atual' ? 'a tua ilha de hoje' : 'por descobrir'}"
          >
            <span class="ilha__simbolo" aria-hidden="true">{EMOCIAM[fase.numero]}</span>
            <span class="ilha__nome">{NOMES_ILHA[fase.numero]}</span>
            <span class="ilha__estado">
              {#if sitacao === 'feita'}
                <Icone nome="check" tamanho={15} traco={3} /> feita
              {:else if sitacao === 'atual'}
                <span class="acenar" aria-hidden="true">🐥</span> hoje
              {:else}
                por descobrir
              {/if}
            </span>
          </a>
        {:else}
          <span class="ilha__botao ilha__botao--parado" aria-label="{NOMES_ILHA[fase.numero]}: ainda sem atividade">
            <span class="ilha__simbolo" aria-hidden="true">{EMOCIAM[fase.numero]}</span>
            <span class="ilha__nome">{NOMES_ILHA[fase.numero]}</span>
            <span class="ilha__estado">a preparar</span>
          </span>
        {/if}
      </li>
    {/each}
  </ol>
</section>

<style>
  .mapa {
    padding: clamp(1.1rem, 2.5vw, 1.7rem);
    border: 2px solid var(--linha-forte);
    border-radius: var(--raio-ficha);
    background: var(--cobalto-fundo);
  }

  .mapa__cabeca {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    justify-content: space-between;
    gap: 0.5rem 1.5rem;
    margin-bottom: 1rem;
  }

  .etiqueta {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    margin: 0 0 0.3rem;
    color: var(--cobalto);
    font-size: var(--texto-mini);
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  h2 { margin: 0; font-size: var(--texto-xl); }

  .mapa__cabeca p {
    max-width: 42ch;
    margin: 0;
    color: var(--tinta-suave);
    font-size: var(--texto-s);
  }

  .ilhas {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 0.5rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .ilha__botao {
    display: grid;
    justify-items: center;
    gap: 0.25rem;
    min-height: 100%;
    padding: 0.7rem 0.4rem;
    border: 2px solid var(--linha-forte);
    border-radius: var(--raio-ficha);
    background: var(--papel-ficha);
    color: var(--tinta-ficha);
    text-decoration: none;
    text-align: center;
    transition: transform var(--transicao), box-shadow var(--transicao);
  }

  a.ilha__botao:hover { transform: translate(-2px, -2px); box-shadow: 4px 4px 0 var(--sombra-ficha); }
  .ilha__botao--parado { opacity: 0.72; cursor: default; }

  .ilha__simbolo { font-size: 1.7rem; line-height: 1.2; }
  .ilha__nome { font-size: var(--texto-mini); font-weight: 700; line-height: 1.25; }
  .ilha__estado { display: inline-flex; align-items: center; gap: 0.2rem; color: var(--tinta-fraca); font-size: var(--texto-mini); }

  .feita .ilha__botao { border-color: var(--cobalto); }
  .feita .ilha__estado { color: var(--cobalto); font-weight: 700; }
  .atual .ilha__botao { border-color: var(--coral); box-shadow: 0 0 0 3px var(--coral-fundo); }
  .atual .ilha__estado { color: var(--coral-texto); font-weight: 700; }
  .futura .ilha__botao { filter: saturate(0.6); }

  .acenar { animation: acenar 1.6s ease-in-out infinite; display: inline-block; }

  @keyframes acenar {
    0%, 100% { transform: rotate(-8deg); }
    50% { transform: rotate(8deg); }
  }

  @media (max-width: 860px) {
    .ilhas { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }

  @media (max-width: 480px) {
    .ilhas { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }

  @media (prefers-reduced-motion: reduce) {
    a.ilha__botao:hover { transform: none; }
    .acenar { animation: none; }
  }
</style>
