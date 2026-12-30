# ZLink Extension

Extensão oficial de navegador (**Manifest V3**) para o **[ZLink](https://link.znoque.com.br)** — gerenciador pessoal de links e favoritos na nuvem, compatível com **Google Chrome, Opera, Microsoft Edge, Brave** e **Mozilla Firefox**.

## Capturas de Tela

| Aba Atual & Favoritos | Busca & Filtros (`★` / `#tags`) |
| :---: | :---: |
| ![Aba Atual e Favoritos](docs/screenshots/screenshot-2.png) | ![Busca e Filtros](docs/screenshots/screenshot-3.png) |

| Pastas & Subpastas | Ajustes, Temas & Sincronização |
| :---: | :---: |
| ![Pastas e Subpastas](docs/screenshots/screenshot-4.png) | ![Ajustes e Aparência](docs/screenshots/screenshot-5.png) |

## Funcionalidades

- **Salvar aba em 1 clique** (com detecção automática se a URL atual já está salva no ZLink)
- **Menu de contexto** (botão direito em páginas ou links: *Salvar página/link no ZLink*)
- **Atalhos de teclado** (`Alt+Z` para abrir o popup e `Alt+Shift+Z` para salvar a aba atual em 1 toque — personalizáveis em *Ajustes*)
- **Busca instantânea e filtros rápidos** por **Favoritos (`★`)** e **`#tags`**
- **Pastas e subpastas hierárquicas** (`Pasta/Subpasta`) com seleção rápida por chips no formulário
- **Importar e Exportar favoritos do navegador** em segundo plano via `chrome.bookmarks` (continua rodando mesmo ao fechar o popup)
- **Sincronização automática bidirecional (opcional)** entre favoritos (`★`) do ZLink e a pasta `ZLink` do navegador
- **Login com e-mail/senha ou Google (OAuth2)**
- **Personalização visual** alinhada ao `zlink-web` (Tema Claro/Escuro, 10 cores de destaque e 8 superfícies)

## Stack

- React 19 + TypeScript
- Tailwind CSS v4
- Vite + `@crxjs/vite-plugin` (Manifest V3)
- Lucide Icons

## Desenvolvimento e Build

```bash
npm install
npm run dev      # desenvolvimento com HMR
npm run build    # gera o bundle Chromium em dist/
npm run package  # gera os .zip para Chromium e Firefox em release/
```

### Carregar localmente no navegador (Chrome / Opera / Edge / Brave)
1. Acesse `chrome://extensions` (ou `opera://extensions`, `edge://extensions`).
2. Ative o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e selecione a pasta `dist/`.

### Carregar localmente no Firefox
1. Execute `npm run package` para gerar `dist-firefox/`.
2. Acesse `about:debugging#/runtime/this-firefox`.
3. Clique em **Carregar extensão temporária** e selecione `dist-firefox/manifest.json`.
