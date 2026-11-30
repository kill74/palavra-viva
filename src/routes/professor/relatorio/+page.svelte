<script lang="ts">
  import { resolve } from '$app/paths';
  import Icone from '#lib/components/Icone.svelte';
  import { NOMES_FASE } from '#lib/data/tipos';
  import { dados } from '#lib/stores/dados.svelte';
  import { dataCurta, plural } from '#lib/utils/formato';
  import { relatorioDaTurma } from '#lib/utils/relatorio';
  import type { Fase } from '#lib/data/tipos';

  const relatorio = $derived(
    relatorioDaTurma(dados.criancas, dados.sessoes, dados.escritas)
  );

  /** Só é chamado pelo botão: nunca imprime automaticamente ao abrir a página. */
  function imprimir(): void {
    window.print();
  }
</script>

<svelte:head>
  <title>Relatório da turma — Palavra Viva</title>
  <meta
    name="description"
    content="Relatório de progresso da turma para impressão ou guardar em PDF."
  />
</svelte:head>

<div class="relatorio">
  <div class="relatorio__acoes">
    <a class="botao botao--fantasma botao--pequeno" href={resolve('/professor')}>
      <Icone nome="seta-esquerda" tamanho={16} /> Voltar à turma
    </a>
    <button type="button" class="botao botao--primario" onclick={imprimir}>
      <Icone nome="impressora" tamanho={18} /> Imprimir / Guardar PDF
    </button>
    <p>
      Para guardar em PDF, escolhe <strong>Guardar como PDF</strong> na janela de impressão.
      O relatório inclui apenas o progresso das crianças — sem notas nem dados de contacto.
    </p>
  </div>

  <article class="folha">
    <header class="folha__cabeca">
      <p class="folha__marca">Palavra Viva</p>
      <h1>O percurso da turma</h1>
      <p class="folha__data">
        1.º A · gerado em {dataCurta(relatorio.geradoEm)}
      </p>
    </header>

    <p class="folha__intro">
      Este relatório mostra o caminho percorrido por cada criança: as palavras que encontrou,
      as sessões que fez e os momentos em que leu sem ajuda. Serve para acompanhar e celebrar
      o progresso — não para comparar crianças nem atribuir notas.
    </p>

    <section class="folha__resumo" aria-label="Resumo da turma">
      <div><strong>{relatorio.criancas.length}</strong><span>crianças</span></div>
      <div><strong>{relatorio.totalPalavras}</strong><span>palavras trabalhadas</span></div>
      <div><strong>{relatorio.totalSessoes}</strong><span>sessões</span></div>
      <div><strong>{relatorio.percentagemAutonoma}%</strong><span>leituras autónomas</span></div>
    </section>

    <section class="folha__lista" aria-label="Progresso por criança">
      <h2>Uma história por criança</h2>
      {#if relatorio.criancas.length === 0}
        <p class="folha__vazio">Ainda não há crianças registadas nesta turma.</p>
      {:else}
        {#each relatorio.criancas as crianca (crianca.nome)}
          <div class="crianca">
            <div class="crianca__titulo">
              <h3>{crianca.nome}</h3>
              <span class="crianca__fase">
                Fase {crianca.fase} · {NOMES_FASE[crianca.fase as Fase] ?? crianca.nomeFase}
              </span>
            </div>
            <p class="crianca__frase">
              {#if crianca.semRegistos}
                Ainda não fez sessões de leitura. Há um percurso novo à espera.
              {:else}
                Encontrou {plural(crianca.palavras, 'uma palavra', `${crianca.palavras} palavras`)}
                em {plural(crianca.sessoes, 'uma sessão', `${crianca.sessoes} sessões`)} e leu
                {crianca.percentagemAutonoma}% das respostas sem ajuda.
              {/if}
            </p>
            <dl class="crianca__numeros">
              <div><dt>Respostas</dt><dd>{crianca.respostas}</dd></div>
              <div><dt>Autónomas</dt><dd>{crianca.autonomas}</dd></div>
              <div><dt>Escritas</dt><dd>{crianca.escritas}</dd></div>
              <div><dt>Palavras</dt><dd>{crianca.palavras}</dd></div>
            </dl>
          </div>
        {/each}
      {/if}
    </section>

    <footer class="folha__pe">
      <p>
        Gerado a partir dos registos da turma em {dataCurta(relatorio.geradoEm)}.
        Fase média: {relatorio.faseMedia}. Cada percurso é próprio: este documento não é uma avaliação.
      </p>
    </footer>
  </article>
</div>

<style>
  .relatorio {
    max-width: 900px;
    margin: 0 auto;
    padding: 1.5rem 1rem 3rem;
  }

  .relatorio__acoes {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 1.5rem;
  }

  .relatorio__acoes p {
    flex-basis: 100%;
    margin: 0;
    font-size: 0.9rem;
    color: var(--texto-suave, #5c6470);
  }

  .folha {
    background: #fff;
    color: #1a1d21;
    border-radius: 12px;
    padding: 2rem;
    box-shadow: 0 8px 32px rgb(0 0 0 / 8%);
  }

  .folha__cabeca {
    border-bottom: 3px solid #1f6f5c;
    padding-bottom: 1rem;
    margin-bottom: 1.25rem;
  }

  .folha__marca {
    margin: 0;
    font-size: 0.8rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #1f6f5c;
    font-weight: 700;
  }

  h1 {
    margin: 0.35rem 0 0.25rem;
    font-size: 2rem;
  }

  .folha__data {
    margin: 0;
    color: #565e68;
    font-size: 0.9rem;
  }

  .folha__intro {
    line-height: 1.6;
    margin: 0 0 1.5rem;
  }

  .folha__resumo {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.75rem;
    margin-bottom: 2rem;
  }

  .folha__resumo > div {
    background: #f1f6f4;
    border-radius: 8px;
    padding: 0.75rem;
    text-align: center;
  }

  .folha__resumo strong {
    display: block;
    font-size: 1.6rem;
    color: #1f6f5c;
  }

  .folha__resumo span {
    font-size: 0.8rem;
    color: #4a5159;
  }

  h2 {
    font-size: 1.25rem;
    margin: 0 0 1rem;
  }

  .crianca {
    break-inside: avoid;
    page-break-inside: avoid;
    border-left: 4px solid #1f6f5c;
    padding: 0.5rem 0 0.5rem 1rem;
    margin-bottom: 1.25rem;
  }

  .crianca__titulo {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.5rem;
  }

  .crianca h3 {
    margin: 0;
    font-size: 1.1rem;
  }

  .crianca__fase {
    font-size: 0.8rem;
    color: #1f6f5c;
    font-weight: 600;
  }

  .crianca__frase {
    margin: 0.4rem 0 0.6rem;
    line-height: 1.5;
  }

  .crianca__numeros {
    display: flex;
    flex-wrap: wrap;
    gap: 1.25rem;
    margin: 0;
  }

  .crianca__numeros div {
    display: flex;
    gap: 0.35rem;
    align-items: baseline;
  }

  .crianca__numeros dt {
    font-size: 0.8rem;
    color: #565e68;
  }

  .crianca__numeros dd {
    margin: 0;
    font-weight: 700;
  }

  .folha__pe {
    margin-top: 2rem;
    border-top: 1px solid #d8dedb;
    padding-top: 0.75rem;
    font-size: 0.8rem;
    color: #565e68;
  }

  @media print {
    :global(header),
    :global(footer),
    :global(nav),
    .relatorio__acoes {
      display: none !important;
    }

    .relatorio {
      max-width: none;
      padding: 0;
      margin: 0;
    }

    .folha {
      box-shadow: none;
      border-radius: 0;
      padding: 0;
    }

    :global(body) {
      background: #fff !important;
    }

    @page {
      margin: 16mm;
    }
  }
</style>
