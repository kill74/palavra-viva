/**
 * Gera a lista de pré-cache do service worker a partir do manifesto do léxico.
 * Nunca manter esta lista à mão: novos recursos entram automaticamente.
 */
import { MANIFESTO } from '../src/lib/data/manifesto.ts';
import { recursosPreCache } from './lexico-validar.ts';

const recursos = [
  './',
  './404.html',
  './manifest.webmanifest',
  './favicon.svg',
  './apple-touch-icon.png',
  ...recursosPreCache(MANIFESTO).map((caminho) => `./${caminho}`)
];

await Deno.writeTextFile(
  'static/sw-recursos.json',
  `${JSON.stringify([...new Set(recursos)], null, 2)}\n`
);
console.log(`Pré-cache gerada: ${recursos.length} recursos.`);
