/**
 * Lê um parâmetro da consulta no URL do navegador.
 *
 * Chamar a partir de `onMount` (ou outro caminho apenas no cliente). Ler
 * `page.url.searchParams` durante a pré-renderização lança `url_search_unavailable_prerender`,
 * e ler `window.location` durante SSR é impossível, pelo que as páginas começam
 * num estado neutro e hidratam o valor pedido após a montagem.
 */
export function parametroUrl(nome: string): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get(nome);
}
