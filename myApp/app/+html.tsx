import { ScrollViewStyleReset } from 'expo-router/html';
import { type PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />
        <meta name="theme-color" content="#0F0E0D" />
        <meta
          name="description"
          content="Hairmaxxing — Precision hair assessment, personalized 90-day care protocol, and clinical progress tracking."
        />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;0,9..144,700;1,9..144,400&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <title>Hairmaxxing — Hair Care &amp; Protocol Atelier</title>
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: globalCss }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const globalCss = `
  *, *::before, *::after {
    box-sizing: border-box;
    -webkit-tap-highlight-color: transparent;
  }

  html, body, #root {
    background-color: #0F0E0D;
    color: #F6F1E9;
    font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    max-width: 100%;
    overflow-x: hidden;
  }

  input, textarea, select, button {
    font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  }

  ::selection {
    background-color: rgba(212, 138, 90, 0.30);
    color: #F6F1E9;
  }

  /* Smooth editorial hover transitions */
  [data-hm-interactive="true"] {
    transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1),
                border-color 180ms ease,
                background-color 180ms ease,
                box-shadow 180ms ease !important;
  }
  @media (hover: hover) {
    [data-hm-interactive="true"]:hover {
      transform: translateY(-2px);
      border-color: rgba(212, 138, 90, 0.42) !important;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.34) !important;
    }
    [data-hm-btn="true"]:hover {
      filter: brightness(1.06);
      transform: translateY(-1px);
    }
    [data-hm-nav="true"]:hover {
      background-color: rgba(244, 237, 226, 0.06) !important;
    }
  }
  [data-hm-btn="true"] {
    transition: transform 140ms ease, filter 140ms ease, background-color 140ms ease, border-color 140ms ease !important;
  }
  [data-hm-btn="true"]:active {
    transform: translateY(0px) scale(0.985);
  }
  [data-hm-nav="true"] {
    transition: background-color 160ms ease, color 160ms ease !important;
  }

  /* Focus visibility */
  *:focus-visible {
    outline: 2px solid rgba(212, 138, 90, 0.72);
    outline-offset: 2px;
  }

  /* Warm dark scrollbar */
  ::-webkit-scrollbar {
    width: 7px;
    height: 7px;
  }
  ::-webkit-scrollbar-track {
    background: #0F0E0D;
  }
  ::-webkit-scrollbar-thumb {
    background: #2E2924;
    border-radius: 4px;
  }
  ::-webkit-scrollbar-thumb:hover {
    background: #473E36;
  }

  /* Hide scrollbars cleanly where appropriate on tiny horizontal strips */
  .hm-no-scrollbar::-webkit-scrollbar {
    display: none;
  }
`;
