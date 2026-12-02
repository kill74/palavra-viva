<script lang="ts">
  import { PALAVRAS, porId, porTexto } from '#lib/data/palavras';
  import {
    NOMES_ORIGEM,
    NOMES_TIPO,
    maxTentativasDe,
    prototipoDe,
    type OrigemPrototipo,
    type Recurso
  } from '#lib/data/tipos';
  import { feedbackCerto, feedbackErrado, rimasDe } from '#lib/utils/gerador';
  import Icone from './Icone.svelte';

  let { recurso = $bindable() }: { recurso: Recurso } = $props();

  // Declarado antes dos estados: textoDasOpcoes() é chamada na inicialização.
  const tiposPalavra = ['reconhecimento', 'rima', 'ditado'];
  const tiposSilaba = ['silabas', 'ordem'];

  function textoDasOpcoes(r: Recurso): string {
    if (tiposPalavra.includes(r.tipo) || tiposSilaba.includes(r.tipo)) return r.opcoes.join(', ');
    return r.opcoes.map((id) => porId.get(id)?.palavra ?? id).join(', ');
  }

  let silabasTexto = $state(recurso.silabas.join('-'));
  let opcoesTexto = $state(textoDasOpcoes(recurso));

  const reconhecida = $derived(porTexto(recurso.palavra));

  function mudarPalavra(valor: string) {
    const anterior = porId.get(recurso.palavraId);
    recurso.palavra = valor;
    const encontrada = porTexto(valor);

    if (!encontrada) {
      // Mantém o registo anterior para que a validação mostre a incoerência.
      return;
    }

    recurso.palavraId = encontrada.id;
    recurso.silabas = [...encontrada.silabas];
    recurso.frase = encontrada.frase;
    silabasTexto = encontrada.silabas.join('-');
    recurso.feedbackCerto = feedbackCerto(recurso.tipo, encontrada.palavra, encontrada.silabas);
    recurso.feedbackErrado = feedbackErrado(recurso.tipo, encontrada.palavra, encontrada.silabas);

    if (recurso.tipo === 'rima') {
      const rimas = rimasDe(encontrada.id);
      const nova = rimas.find((p) => p.palavra !== anterior?.palavra) ?? rimas[0];
      if (nova) {
        recurso.respostaCorreta = nova.palavra;
        recurso.opcoes = [
          nova.palavra,
          ...recurso.opcoes.filter((o) => o !== nova.palavra && o !== encontrada.palavra)
        ].slice(0, 4);
      }
    } else if (tiposPalavra.includes(recurso.tipo)) {
      recurso.respostaCorreta = encontrada.palavra;
      recurso.opcoes = recurso.opcoes.map((o) =>
        anterior && o === anterior.palavra ? encontrada.palavra : o
      );
      if (!recurso.opcoes.includes(encontrada.palavra)) {
        recurso.opcoes = [encontrada.palavra, ...recurso.opcoes].slice(0, 4);
      }
    } else if (tiposSilaba.includes(recurso.tipo)) {
      // Sílabas e ordem guardam a palavra como resposta e as sílabas extra em opções.
      // Ao trocar a palavra, a resposta e as extra têm de acompanhar a nova forma.
      recurso.respostaCorreta = encontrada.palavra;
      const usadas = new Set(encontrada.silabas.map((s) => s.toLocaleLowerCase('pt-PT')));
      const quantidade = Math.min(4, Math.max(2, recurso.opcoes.length));
      const extras = recurso.opcoes.filter((o) => !usadas.has(o.toLocaleLowerCase('pt-PT')));
      const pool = PALAVRAS.flatMap((p) => p.silabas).filter(
        (s) => !usadas.has(s.toLocaleLowerCase('pt-PT'))
      );
      for (const silaba of pool) {
        if (extras.length >= quantidade) break;
        if (!extras.some((o) => o.toLocaleLowerCase('pt-PT') === silaba.toLocaleLowerCase('pt-PT'))) {
          extras.push(silaba);
        }
      }
      recurso.opcoes = extras.slice(0, quantidade);
    } else if (recurso.tipo === 'associacao' || recurso.tipo === 'frase') {
      recurso.opcoes = recurso.opcoes.map((id) =>
        anterior && id === anterior.id ? encontrada.id : id
      );
      if (!recurso.opcoes.includes(encontrada.id)) {
        recurso.opcoes = [encontrada.id, ...recurso.opcoes].slice(0, 4);
      }
    }
    opcoesTexto = textoDasOpcoes(recurso);
  }

  function mudarSilabas(valor: string) {
    silabasTexto = valor;
    recurso.silabas = valor
      .split('-')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function mudarOpcoes(valor: string) {
    opcoesTexto = valor;
    const partes = valor
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);
    if (tiposPalavra.includes(recurso.tipo) || tiposSilaba.includes(recurso.tipo)) {
      recurso.opcoes = partes;
    } else {
      // Só aceitamos palavras do léxico validado; uma opção desconhecida
      // deixaria a atividade sem imagem/áudio correspondente.
      recurso.opcoes = partes
        .map((parte) => porTexto(parte)?.id)
        .filter((id): id is string => Boolean(id));
    }
  }
</script>

<div class="campos">
  <div class="grelha">
    <div class="campo">
      <label for="campo-palavra">Palavra</label>
      <input
        id="campo-palavra"
        type="text"
        value={recurso.palavra}
        list="lista-palavras"
        autocomplete="off"
        oninput={(e) => mudarPalavra(e.currentTarget.value)}
      />
      <datalist id="lista-palavras">
        {#each PALAVRAS as p}
          <option value={p.palavra}></option>
        {/each}
      </datalist>
      {#if !reconhecida}
        <p class="aviso-erro"><Icone nome="alerta" tamanho={15} /> Esta forma não está no léxico. Corrige a ortografia ou escolhe uma palavra da lista.</p>
      {:else}
        <p class="campo__ajuda">A ilustração e o áudio são puxados do catálogo por este nome.</p>
      {/if}
    </div>

    <div class="campo">
      <label for="campo-silabas">Sílabas</label>
      <input
        id="campo-silabas"
        type="text"
        value={silabasTexto}
        autocomplete="off"
        spellcheck="false"
        oninput={(e) => mudarSilabas(e.currentTarget.value)}
      />
      <p class="campo__ajuda">Separa com hífen. Exemplo: me-ni-na. As partes juntas têm de formar a palavra.</p>
    </div>
  </div>

  <div class="campo">
    <label for="campo-frase">Frase de apoio</label>
    <input
      id="campo-frase"
      type="text"
      bind:value={recurso.frase}
      autocomplete="off"
    />
    <p class="campo__ajuda">Entre 3 e 10 palavras, com a palavra-alvo e ligações já conhecidas.</p>
  </div>

  <div class="campo">
    <label for="campo-opcoes">
      {tiposSilaba.includes(recurso.tipo) ? 'Sílabas extra' : 'Opções'}
    </label>
    <input
      id="campo-opcoes"
      type="text"
      value={opcoesTexto}
      autocomplete="off"
      oninput={(e) => mudarOpcoes(e.currentTarget.value)}
    />
    <p class="campo__ajuda">
      {#if recurso.tipo === 'rima'}
        Palavras escritas que rimam com a pergunta. Não incluas a palavra da pergunta.
      {:else if recurso.tipo === 'ditado'}
        Palavras escritas, separadas por vírgulas. Usa parónimos como distratores.
      {:else if recurso.tipo === 'reconhecimento'}
        Palavras escritas, separadas por vírgulas, incluindo a palavra certa.
      {:else if tiposSilaba.includes(recurso.tipo)}
        Sílabas que não pertencem à palavra, separadas por vírgulas.
      {:else}
        Nomes das imagens, separados por vírgulas, incluindo a imagem certa.
      {/if}
    </p>
  </div>

  {#if recurso.tipo === 'rima'}
    <div class="campo">
      <label for="campo-resposta">Resposta de rima</label>
      <input
        id="campo-resposta"
        type="text"
        bind:value={recurso.respostaCorreta}
        autocomplete="off"
      />
      <p class="campo__ajuda">A palavra que deve rimar com «{recurso.palavra}» e estar entre as opções.</p>
    </div>
  {/if}

  <div class="grelha">
    <div class="campo">
      <label for="campo-certo">Feedback quando acerta</label>
      <input id="campo-certo" type="text" bind:value={recurso.feedbackCerto} />
    </div>
    <div class="campo">
      <label for="campo-errado">Feedback quando erra</label>
      <input id="campo-errado" type="text" bind:value={recurso.feedbackErrado} />
    </div>
  </div>

  <fieldset class="apoios">
    <legend>Apoios na atividade</legend>
    <label><input type="checkbox" bind:checked={recurso.apoios.imagem} /> Mostrar imagem</label>
    <label><input type="checkbox" bind:checked={recurso.apoios.audio} /> Deixar ouvir</label>
    <label><input type="checkbox" bind:checked={recurso.apoios.silabas} /> Mostrar sílabas</label>
  </fieldset>

  <div class="campo campo--curto">
    <label for="campo-tentativas">Tentativas antes de mostrar a resposta</label>
    <select
      id="campo-tentativas"
      value={maxTentativasDe(recurso)}
      onchange={(e) => (recurso.maxTentativas = Number(e.currentTarget.value))}
    >
      <option value={1}>1 tentativa</option>
      <option value={2}>2 tentativas (recomendado)</option>
      <option value={3}>3 tentativas</option>
      <option value={4}>4 tentativas</option>
    </select>
    <p class="campo__ajuda">
      Depois deste número de erros, a resposta é mostrada e conta como ajuda. Nunca é uma nota.
    </p>
  </div>

  <div class="campo campo--curto">
    <label for="campo-origem">Origem do protótipo</label>
    <select
      id="campo-origem"
      value={prototipoDe(recurso)}
      onchange={(e) => (recurso.prototipoOrigem = e.currentTarget.value as OrigemPrototipo)}
    >
      {#each Object.entries(NOMES_ORIGEM) as [valor, nome] (valor)}
        <option value={valor}>{nome}</option>
      {/each}
    </select>
    <p class="campo__ajuda">
      Regista de que protótipo do TP1 veio esta atividade. Aparece no selo da pré-visualização.
    </p>
  </div>

  <p class="tipo-nota">Formato: <strong>{NOMES_TIPO[recurso.tipo]}</strong>. Para mudar de formato, cria uma nova proposta no estúdio.</p>
</div>

<style>
  .campos {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }

  .grelha {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.85rem;
  }

  .campo--curto {
    max-width: 22rem;
  }

  .aviso-erro {
    display: flex;
    align-items: flex-start;
    gap: 0.35rem;
    margin: 0;
    color: var(--erro);
    font-size: var(--texto-s);
    font-weight: 700;
    line-height: 1.35;
  }

  .aviso-erro :global(svg) {
    flex: none;
    margin-top: 0.1rem;
  }

  .apoios {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem 1.2rem;
    margin: 0;
    padding: 0.65rem 0.8rem;
    border: 1.5px solid var(--linha);
    border-radius: var(--raio-ficha);
  }

  .apoios legend {
    padding: 0 0.3rem;
    color: var(--tinta);
    font-size: var(--texto-s);
    font-weight: 700;
  }

  .apoios label {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    color: var(--tinta-suave);
    font-size: var(--texto-s);
    font-weight: 700;
    cursor: pointer;
  }

  .apoios input {
    width: 18px;
    height: 18px;
    accent-color: var(--cobalto);
  }

  .tipo-nota {
    margin: 0;
    color: var(--tinta-fraca);
    font-size: var(--texto-xs);
    line-height: 1.4;
  }

  @media (max-width: 620px) {
    .grelha {
      grid-template-columns: 1fr;
    }
  }
</style>
