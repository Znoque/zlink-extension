import { createLink } from '../shared/api';
import { getSession } from '../shared/storage';

const MENU_SAVE_PAGE = 'zlink-save-page';
const MENU_SAVE_LINK = 'zlink-save-link';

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

chrome.contextMenus.onClicked.addListener((info, tab) => {
  void (async () => {
    const url = info.menuItemId === MENU_SAVE_LINK ? info.linkUrl : info.pageUrl || tab?.url;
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
      const title =
        info.menuItemId === MENU_SAVE_LINK
          ? info.selectionText?.trim() || undefined
          : tab?.title?.trim() || undefined;

      await createLink({ url, title });
      await flashBadge('OK', '#10b981');
      notify('Salvo no ZLink', title || url);
    } catch (err) {
      await flashBadge('!', '#ef4444');
      const msg = err instanceof Error ? err.message : 'Falha ao salvar o link.';
      notify('Erro ao salvar no ZLink', msg);
    }
  })();
});
