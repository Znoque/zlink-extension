import { createLink, exchangeOAuth2Code } from '../shared/api';
import { getApiBaseUrl, getSession } from '../shared/storage';

const MENU_SAVE_PAGE = 'zlink-save-page';
const MENU_SAVE_LINK = 'zlink-save-link';
const CMD_SAVE_CURRENT_TAB = 'save-current-tab';
const OAUTH_TAB_KEY = 'zlink_pending_oauth_tab';

async function setPendingAuthTabId(tabId: number | null): Promise<void> {
  if (chrome.storage?.session) {
    if (tabId === null) {
      await chrome.storage.session.remove(OAUTH_TAB_KEY);
    } else {
      await chrome.storage.session.set({ [OAUTH_TAB_KEY]: tabId });
    }
  }
}

async function getPendingAuthTabId(): Promise<number | null> {
  if (chrome.storage?.session) {
    const res = await chrome.storage.session.get(OAUTH_TAB_KEY);
    return (res[OAUTH_TAB_KEY] as number | undefined) ?? null;
  }
  return null;
}

function registerMenus(): void {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_SAVE_PAGE,
      title: 'Salvar página no ZLink',
      contexts: ['page'],
    });
    chrome.contextMenus.create({
      id: MENU_SAVE_LINK,
      title: 'Salvar link no ZLink',
      contexts: ['link'],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  registerMenus();
});

async function flashBadge(text: string, color: string): Promise<void> {
  try {
    await chrome.action.setBadgeBackgroundColor({ color });
    await chrome.action.setBadgeText({ text });
    setTimeout(() => {
      void chrome.action.setBadgeText({ text: '' });
    }, 3000);
  } catch {
    // ignora se o badge não estiver disponível
  }
}

function notify(title: string, message: string): void {
  try {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title,
      message,
    });
  } catch {
    // ignora se notificações não estiverem disponíveis
  }
}

async function saveUrlToZLink(url?: string, title?: string): Promise<void> {
  if (!url || !/^https?:\/\//i.test(url)) {
    notify('ZLink', 'Apenas URLs http:// ou https:// podem ser salvas.');
    return;
  }

  const session = await getSession();
  if (!session?.token) {
    await flashBadge('!', '#f59e0b');
    notify('ZLink — Login necessário', 'Abra a extensão e entre na sua conta para salvar links.');
    return;
  }

  try {
    const cleanTitle = title?.trim() || undefined;
    await createLink({ url, title: cleanTitle });
    await flashBadge('OK', '#10b981');
    notify('Salvo no ZLink', cleanTitle || url);
  } catch (err) {
    await flashBadge('!', '#ef4444');
    const msg = err instanceof Error ? err.message : 'Falha ao salvar o link.';
    notify('Erro ao salvar no ZLink', msg);
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const url = info.menuItemId === MENU_SAVE_LINK ? info.linkUrl : info.pageUrl || tab?.url;
  const title =
    info.menuItemId === MENU_SAVE_LINK
      ? info.selectionText
      : tab?.title;

  void saveUrlToZLink(url, title);
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== CMD_SAVE_CURRENT_TAB) return;

  void (async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await saveUrlToZLink(tab?.url, tab?.title);
  })();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'START_OAUTH2') return;

  const provider = String(message.provider || 'google');
  void (async () => {
    const baseUrl = await getApiBaseUrl();
    const authUrl = `${baseUrl}/auth/oauth2/authorize/${encodeURIComponent(provider)}`;
    if (chrome.windows?.create) {
      const win = await chrome.windows.create({
        url: authUrl,
        type: 'popup',
        width: 500,
        height: 640,
        focused: true,
      });
      await setPendingAuthTabId(win.tabs?.[0]?.id ?? null);
    } else {
      const tab = await chrome.tabs.create({ url: authUrl, active: true });
      await setPendingAuthTabId(tab.id ?? null);
    }
    sendResponse({ ok: true });
  })();

  return true;
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (!changeInfo.url) return;

  let parsed: URL;
  try {
    parsed = new URL(changeInfo.url);
  } catch {
    return;
  }

  if (
    !parsed.pathname.includes('/auth/callback') &&
    !parsed.pathname.includes('/oauth2/callback')
  ) {
    return;
  }

  const code = parsed.searchParams.get('code');
  const error = parsed.searchParams.get('error');
  if (!code && !error) return;

  void (async () => {
    const pendingId = await getPendingAuthTabId();
    if (tabId !== pendingId) return;

    await setPendingAuthTabId(null);
    void chrome.tabs.remove(tabId).catch(() => {});

    if (error) {
      await flashBadge('!', '#ef4444');
      notify('ZLink — Falha no login social', error);
      return;
    }

    if (code) {
      try {
        const auth = await exchangeOAuth2Code(code);
        await flashBadge('OK', '#10b981');
        notify('ZLink — Conectado!', `Bem-vindo(a), ${auth.name}!`);
        try {
          await chrome.action.openPopup();
        } catch {
          // Alguns navegadores (ex.: Opera/Firefox) bloqueiam openPopup() sem gesto direto do usuário
        }
      } catch (err) {
        await flashBadge('!', '#ef4444');
        const msg = err instanceof Error ? err.message : 'Falha ao concluir login social.';
        notify('ZLink — Erro no login social', msg);
      }
    }
  })();
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void (async () => {
    const pendingId = await getPendingAuthTabId();
    if (tabId === pendingId) {
      await setPendingAuthTabId(null);
    }
  })();
});
