<!--
  Pipu, o amigo de leitura. SVG original (sem dependências externas) com
  expressões por estado e uma bolha de fala acessível. Todas as animações
  são desativadas quando o utilizador prefere menos movimento.
-->
<script lang="ts">
  import type { EstadoPipu } from '#lib/data/pipu';

  let {
    estado = 'pensar',
    mensagem,
    nome = ''
  }: {
    estado?: EstadoPipu;
    mensagem: string;
    nome?: string;
  } = $props();

  const festa = $derived(estado === 'certo' || estado === 'fim');
  const triste = $derived(estado === 'quase' || estado === 'revelado');
</script>

<div class="pipu" class:festa class:triste>
  <div class="pipu__bola" aria-hidden="true">
    <svg viewBox="0 0 96 96" width="96" height="96" focusable="false">
      <!-- Corpo -->
      <ellipse cx="48" cy="56" rx="28" ry="26" fill="#f6c445" stroke="#1b2a4a" stroke-width="3" />
      <!-- Barriga clara -->
      <ellipse cx="50" cy="62" rx="17" ry="16" fill="#fff3d0" />
      <!-- Asa -->
      <path d="M24 54 Q12 62 24 72 Q32 70 34 60Z" fill="#e8a92f" stroke="#1b2a4a" stroke-width="2.5" />
      <!-- Cabeça -->
      <circle cx="48" cy="36" r="20" fill="#f6c445" stroke="#1b2a4a" stroke-width="3" />
      <!-- Olhos -->
      {#if triste}
        <path d="M38 34 q4 -3 8 0M50 34 q4 -3 8 0" fill="none" stroke="#1b2a4a" stroke-width="2.5" stroke-linecap="round" />
      {:else}
        <circle cx="42" cy="34" r="3.4" fill="#1b2a4a" />
        <circle cx="56" cy="34" r="3.4" fill="#1b2a4a" />
        <circle cx="43" cy="33" r="1.1" fill="#ffffff" />
        <circle cx="57" cy="33" r="1.1" fill="#ffffff" />
      {/if}
      <!-- Bico -->
      {#if festa}
        <path d="M48 39 l-7 8 14 0Z" fill="#f05a47" stroke="#1b2a4a" stroke-width="2" stroke-linejoin="round" />
      {:else}
        <path d="M48 40 l-6 5 12 0Z" fill="#f05a47" stroke="#1b2a4a" stroke-width="2" stroke-linejoin="round" />
      {/if}
      <!-- Perna -->
      <path d="M42 81 v7 M54 81 v7" fill="none" stroke="#1b2a4a" stroke-width="3" stroke-linecap="round" />
    </svg>
    {#if festa}
      <span class="brilho brilho--1" aria-hidden="true">✦</span>
      <span class="brilho brilho--2" aria-hidden="true">✦</span>
    {/if}
  </div>

  <p class="pipu__fala" aria-live="polite" aria-atomic="true">
    {#if nome}<strong>{nome}:</strong> {/if}{mensagem}
  </p>
</div>

<style>
  .pipu {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    max-width: 34rem;
    margin-inline: auto;
  }

  .pipu__bola {
    position: relative;
    flex: none;
    width: 5.5rem;
    height: 5.5rem;
    border: 2px solid var(--linha-forte);
    border-radius: var(--raio-circulo);
    background: var(--sol-fundo);
    display: grid;
    place-items: center;
  }

  .pipu__bola svg { width: 4.6rem; height: 4.6rem; }

  .festa .pipu__bola { animation: saltar 900ms cubic-bezier(0.2, 0.7, 0.3, 1) 2; }
  .triste .pipu__bola { background: var(--coral-fundo); }

  .brilho {
    position: absolute;
    color: var(--sol);
    font-size: 1.4rem;
    line-height: 1;
    animation: piscar 1.2s ease-in-out infinite;
  }
  .brilho--1 { top: -0.5rem; right: -0.3rem; }
  .brilho--2 { bottom: 0.2rem; left: -0.6rem; animation-delay: 300ms; }

  .pipu__fala {
    position: relative;
    margin: 0;
    padding: 0.8rem 1rem;
    border: 2px solid var(--linha-forte);
    border-radius: var(--raio-ficha);
    background: var(--papel-ficha);
    color: var(--tinta-ficha);
    font-size: var(--texto-m);
    line-height: 1.45;
    box-shadow: 4px 4px 0 var(--sombra-ficha);
  }

  .pipu__fala::before {
    content: '';
    position: absolute;
    left: -0.6rem;
    top: 1.6rem;
    width: 1rem;
    height: 1rem;
    border-bottom: 2px solid var(--linha-forte);
    border-left: 2px solid var(--linha-forte);
    background: var(--papel-ficha);
    transform: rotate(45deg);
  }

  @keyframes saltar {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-0.6rem) rotate(-4deg); }
  }

  @keyframes piscar {
    0%, 100% { opacity: 0.3; transform: scale(0.8); }
    50% { opacity: 1; transform: scale(1.1); }
  }

  @media (max-width: 480px) {
    .pipu { gap: 0.6rem; }
    .pipu__bola { width: 4.2rem; height: 4.2rem; }
    .pipu__bola svg { width: 3.5rem; height: 3.5rem; }
    .pipu__fala { font-size: var(--texto-s); padding: 0.65rem 0.8rem; }
  }

  @media (prefers-reduced-motion: reduce) {
    .festa .pipu__bola,
    .brilho { animation: none; }
  }
</style>
