/**
 * Template HTML do alvo WEB (Expo Router). Envolve cada página no servidor
 * (SSG do export) e define o `<head>` — onde injetamos as tags do PWA:
 * manifest, theme-color, meta tags do iOS (instalável na tela de início do
 * iPhone) e o registro do service worker para abrir offline.
 *
 * NÃO roda no cliente; é só o "documento". O app React é montado no #root.
 */
import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

/** Cor da marca (primaryVivid) e fundo creme — alinhados aos design tokens. */
const THEME_COLOR = '#E8590C';
const BACKGROUND = '#FFF8F0';

/**
 * Base path do deploy (GitHub Pages sob subcaminho do repositório).
 * Fonte única da verdade para os assets do PWA mantidos à mão em `public/`,
 * que são copiados como estão para o `dist/` e NÃO passam pelo baseUrl do Expo.
 * Deve casar com `expo.experiments.baseUrl` em app.json.
 */
const BASE_PATH = '/namulada_receitas';

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />

        {/* PWA: manifest + cor do tema */}
        <link rel="manifest" href={`${BASE_PATH}/manifest.json`} />
        <meta name="theme-color" content={THEME_COLOR} />
        <meta name="description" content="Suas receitas, offline-first, sempre à mão." />

        {/* iOS: instalável na tela de início + barra de status + ícone */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Na Mulada" />
        <link rel="apple-touch-icon" href={`${BASE_PATH}/apple-touch-icon.png`} />
        <link rel="icon" href={`${BASE_PATH}/icon-192.png`} />

        {/* Evita o "flash" de scroll do React Native Web. */}
        <ScrollViewStyleReset />

        {/* Fundo creme da marca enquanto o app monta (evita flash branco). */}
        <style dangerouslySetInnerHTML={{ __html: rootStyle }} />

        {/* Registra o service worker (abre offline; dados em localStorage). */}
        <script dangerouslySetInnerHTML={{ __html: swRegister(BASE_PATH) }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const rootStyle = `
html, body, #root { height: 100%; }
body { background-color: ${BACKGROUND}; overscroll-behavior-y: none; }
`;

/**
 * Registra o SW sob o subcaminho do deploy: o script e o escopo precisam ficar
 * dentro de `${basePath}/` para o SW controlar as navegações do app no GitHub
 * Pages. Um SW só pode ter escopo até o diretório em que é servido.
 */
const swRegister = (basePath: string) => `
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('${basePath}/sw.js', { scope: '${basePath}/' }).catch(function (err) {
      console.warn('Falha ao registrar o service worker:', err);
    });
  });
}
`;
