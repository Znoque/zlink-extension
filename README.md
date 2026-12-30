# ZLink Extension

Extensão de navegador **Manifest V3** para o **ZLink** (compatível com Chrome, Opera, Edge e Brave), inspirada na experiência compacta e rápida do Bitwarden.

## Funcionalidades
- **Salvar aba em 1 clique** (e detecção automática se a URL atual já está salva no ZLink)
- **Atalhos de teclado** (`Alt+Z` para abrir o popup e `Alt+Shift+Z` para salvar a aba atual em 1 toque)
- **Menu de contexto** (botão direito em páginas ou links: *Salvar página/link no ZLink*)
- **Busca instantânea** por título, URL, categoria/pasta e tags
- **Formulário rápido** com seleção por chips de categorias e tags existentes e extração de metadados
- **Personalização visual** (Tema Claro/Escuro, 10 cores de destaque e 8 superfícies, alinhados ao `zlink-web`)
- **Importação direta de favoritos** do navegador via `chrome.bookmarks`
- **Seletor de servidor** (`Produção: https://link.znoque.com.br/api/v1` ou `Local: http://localhost:8080/api/v1`)

## Stack
- React 19 + TypeScript
- Tailwind CSS v4
- Vite + `@crxjs/vite-plugin` (Manifest V3)

## Desenvolvimento e Build

```bash
npm install
npm run dev      # desenvolvimento com HMR
npm run build    # gera o bundle Chromium em dist/
npm run package  # gera os .zip para Chromium e Firefox em release/
```

### Carregar no navegador (Chrome / Opera / Edge / Brave)
1. Acesse `chrome://extensions` (ou `opera://extensions`, `edge://extensions`).
2. Ative o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e selecione a pasta `dist/`.

### Carregar no Firefox
1. Rode `npm run package` para gerar `dist-firefox/`.
2. Acesse `about:debugging#/runtime/this-firefox`.
3. Clique em **Carregar extensão temporária** e selecione `dist-firefox/manifest.json`.
