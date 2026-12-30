import {
  createLink,
  deleteLink,
  exchangeOAuth2Code,
  listLinks,
  updateLink,
} from '../shared/api';
import {
  getApiBaseUrl,
  getSession,
  getSyncPrefs,
  setBookmarkJob,
  setCachedLinks,
} from '../shared/storage';
import type { LinkResponse } from '../shared/types';

const MENU_SAVE_PAGE = 'zlink-save-page';
const MENU_SAVE_LINK = 'zlink-save-link';
const CMD_SAVE_CURRENT_TAB = 'save-current-tab';
const OAUTH_TAB_KEY = 'zlink_pending_oauth_tab';
const SYNC_ALARM_NAME = 'zlink-auto-sync';

let activeJobRunning = false;
let isApplyingBrowserSync = false;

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

async function configureSyncAlarm(): Promise<void> {
  const prefs = await getSyncPrefs();
  if (prefs.syncZLinkToBrowser) {
    chrome.alarms.create(SYNC_ALARM_NAME, { periodInMinutes: 5 });
  } else {
    await chrome.alarms.clear(SYNC_ALARM_NAME);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  registerMenus();
  void configureSyncAlarm();
});

chrome.runtime.onStartup.addListener(() => {
  void configureSyncAlarm();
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

async function fetchAllZLinkLinks(): Promise<LinkResponse[]> {
  const firstPage = await listLinks({ page: 0, size: 100 });
  let all = firstPage.content;
  const totalPages = Math.min(firstPage.page?.totalPages ?? 1, 20);
  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) => listLinks({ page: i + 1, size: 100 })),
    );
    all = [...firstPage.content, ...rest.flatMap((p) => p.content)];
  }
  return all;
}

function splitCategorySegments(category?: string): string[] {
  if (!category) return [];
  return category
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
}

function flattenBookmarks(
  nodes: chrome.bookmarks.BookmarkTreeNode[],
  folderPath = '',
): Array<{ title: string; url: string; category?: string }> {
  const result: Array<{ title: string; url: string; category?: string }> = [];
  for (const node of nodes) {
    if (node.url && /^https?:\/\//i.test(node.url)) {
      result.push({
        title: node.title || node.url,
        url: node.url,
        category: folderPath || undefined,
      });
    }
    if (node.children) {
      const cleanName = node.title?.trim().replace(/\//g, '-') || '';
      const isRoot = node.id === '0' || !cleanName || cleanName.toLowerCase() === 'zlink';
      const nextPath = isRoot
        ? folderPath
        : folderPath
          ? `${folderPath}/${cleanName}`
          : cleanName;
      result.push(...flattenBookmarks(node.children, nextPath));
    }
  }
  return result;
}

function collectUrls(nodes: chrome.bookmarks.BookmarkTreeNode[], out: Set<string>): void {
  for (const node of nodes) {
    if (node.url) out.add(node.url);
    if (node.children) collectUrls(node.children, out);
  }
}

async function getOrCreateZLinkRootFolder(): Promise<chrome.bookmarks.BookmarkTreeNode> {
  const tree = await chrome.bookmarks.getTree();
  const rootChildren = tree[0]?.children ?? [];
  const barFolder =
    rootChildren.find(
      (c) => c.id === '1' || c.id === 'toolbar_____' || /barra|toolbar|bar/i.test(c.title),
    ) ?? rootChildren[0];

  if (!barFolder) {
    throw new Error('Não foi possível localizar a pasta de favoritos do navegador.');
  }

  let zlinkFolder = barFolder.children?.find(
    (c) => !c.url && c.title.toLowerCase() === 'zlink',
  );
  if (!zlinkFolder) {
    zlinkFolder = await chrome.bookmarks.create({
      parentId: barFolder.id,
      title: 'ZLink',
    });
  }
  return zlinkFolder;
}

async function ensureCategoryFolderPath(
  rootFolderId: string,
  categoryPath: string,
  folderCache: Map<string, string>,
): Promise<string> {
  const segments = splitCategorySegments(categoryPath);
  let parentId = rootFolderId;
  let accumulated = '';

  for (const seg of segments) {
    accumulated = accumulated ? `${accumulated}/${seg.toLowerCase()}` : seg.toLowerCase();
    let folderId = folderCache.get(accumulated);
    if (!folderId) {
      const children = await chrome.bookmarks.getChildren(parentId);
      const existing = children.find((c) => !c.url && c.title.toLowerCase() === seg.toLowerCase());
      if (existing) {
        folderId = existing.id;
      } else {
        const created = await chrome.bookmarks.create({ parentId, title: seg });
        folderId = created.id;
      }
      folderCache.set(accumulated, folderId);
    }
    parentId = folderId;
  }

  return parentId;
}

function indexSubTree(
  nodes: chrome.bookmarks.BookmarkTreeNode[],
  currentPath: string,
  folderCache: Map<string, string>,
  existingByUrl: Map<string, { node: chrome.bookmarks.BookmarkTreeNode; folderPath: string }>,
): void {
  for (const node of nodes) {
    if (node.url) {
      existingByUrl.set(node.url, { node, folderPath: currentPath });
    } else if (node.title) {
      const nextPath = currentPath ? `${currentPath}/${node.title}` : node.title;
      folderCache.set(nextPath.toLowerCase(), node.id);
      if (node.children) {
        indexSubTree(node.children, nextPath, folderCache, existingByUrl);
      }
    }
  }
}

async function pruneEmptyFolders(folderId: string, isRoot = false): Promise<boolean> {
  const children = await chrome.bookmarks.getChildren(folderId);
  let hasContent = false;
  for (const child of children) {
    if (child.url) {
      hasContent = true;
    } else {
      const childHasContent = await pruneEmptyFolders(child.id, false);
      if (childHasContent) hasContent = true;
    }
  }
  if (!isRoot && !hasContent) {
    await chrome.bookmarks.remove(folderId);
    return false;
  }
  return hasContent;
}

/**
 * Sincroniza apenas os links marcados como favoritos (★) no ZLink para a pasta ZLink do navegador,
 * mantendo subpastas aninhadas por categoria e removendo da pasta ZLink o que deixou de ser favorito.
 */
async function syncFavoritesToBrowser(): Promise<void> {
  const prefs = await getSyncPrefs();
  if (!prefs.syncZLinkToBrowser) return;

  const session = await getSession();
  if (!session?.token) return;

  isApplyingBrowserSync = true;
  try {
    const allLinks = await fetchAllZLinkLinks();
    await setCachedLinks(allLinks);
    const favorites = allLinks.filter((l) => l.favorite);

    const zlinkFolder = await getOrCreateZLinkRootFolder();
    const subTree = await chrome.bookmarks.getSubTree(zlinkFolder.id);
    const folderCache = new Map<string, string>();
    const existingByUrl = new Map<
      string,
      { node: chrome.bookmarks.BookmarkTreeNode; folderPath: string }
    >();

    indexSubTree(subTree[0]?.children ?? [], '', folderCache, existingByUrl);

    const favoriteUrls = new Set(favorites.map((f) => f.url));

    for (const [url, entry] of existingByUrl.entries()) {
      if (!favoriteUrls.has(url)) {
        await chrome.bookmarks.remove(entry.node.id);
      }
    }

    for (const fav of favorites) {
      const targetPath = splitCategorySegments(fav.category).join('/');
      const targetTitle = fav.title || fav.url;
      const targetParentId = targetPath
        ? await ensureCategoryFolderPath(zlinkFolder.id, targetPath, folderCache)
        : zlinkFolder.id;

      const existing = existingByUrl.get(fav.url);
      if (!existing) {
        await chrome.bookmarks.create({
          parentId: targetParentId,
          title: targetTitle,
          url: fav.url,
        });
      } else {
        if (existing.node.title !== targetTitle) {
          await chrome.bookmarks.update(existing.node.id, { title: targetTitle });
        }
        if (existing.folderPath.toLowerCase() !== targetPath.toLowerCase()) {
          await chrome.bookmarks.move(existing.node.id, { parentId: targetParentId });
        }
      }
    }

    await pruneEmptyFolders(zlinkFolder.id, true);
  } catch {
    // ignora erros pontuais de rede em sync silencioso
  } finally {
    isApplyingBrowserSync = false;
  }
}

async function getFolderPath(parentId?: string): Promise<string | undefined> {
  const segments: string[] = [];
  let currentId = parentId;

  while (currentId && currentId !== '0') {
    try {
      const [node] = await chrome.bookmarks.get(currentId);
      if (!node || !node.parentId || node.parentId === '0') break;
      const title = node.title?.trim().replace(/\//g, '-');
      if (!title || title.toLowerCase() === 'zlink') break;
      segments.unshift(title);
      currentId = node.parentId;
    } catch {
      break;
    }
  }

  return segments.length > 0 ? segments.join('/') : undefined;
}

async function runBookmarkImport(): Promise<void> {
  if (activeJobRunning) return;
  activeJobRunning = true;

  try {
    await setBookmarkJob({
      type: 'import',
      status: 'running',
      current: 0,
      total: 0,
      message: 'Lendo favoritos do navegador...',
      updatedAt: Date.now(),
    });

    const [tree, existingLinks] = await Promise.all([
      chrome.bookmarks.getTree(),
      fetchAllZLinkLinks(),
    ]);

    const allBookmarks = flattenBookmarks(tree);
    const existingUrls = new Set(existingLinks.map((l) => l.url));
    const toImport = allBookmarks.filter((b) => !existingUrls.has(b.url));

    if (toImport.length === 0) {
      await setBookmarkJob({
        type: 'import',
        status: 'done',
        current: 0,
        total: 0,
        message: 'Todos os favoritos já estão no ZLink!',
        updatedAt: Date.now(),
      });
      notify('ZLink — Importação', 'Todos os favoritos já estão no ZLink!');
      return;
    }

    let imported = 0;
    for (let i = 0; i < toImport.length; i++) {
      const item = toImport[i];
      await setBookmarkJob({
        type: 'import',
        status: 'running',
        current: i + 1,
        total: toImport.length,
        message: `Importando ${i + 1} de ${toImport.length}...`,
        updatedAt: Date.now(),
      });
      try {
        await createLink({
          url: item.url,
          title: item.title,
          category: item.category,
        });
        imported++;
      } catch {
        // ignora URLs duplicadas ou inválidas
      }
    }

    const refreshed = await fetchAllZLinkLinks();
    await setCachedLinks(refreshed);

    const doneMsg = `${imported} favorito(s) importado(s)!`;
    await setBookmarkJob({
      type: 'import',
      status: 'done',
      current: toImport.length,
      total: toImport.length,
      message: doneMsg,
      updatedAt: Date.now(),
    });
    await flashBadge('OK', '#10b981');
    notify('ZLink — Importação concluída', doneMsg);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao importar favoritos.';
    await setBookmarkJob({
      type: 'import',
      status: 'error',
      current: 0,
      total: 0,
      message: msg,
      updatedAt: Date.now(),
    });
    await flashBadge('!', '#ef4444');
    notify('ZLink — Erro na importação', msg);
  } finally {
    activeJobRunning = false;
  }
}

async function runBookmarkExport(): Promise<void> {
  if (activeJobRunning) return;
  activeJobRunning = true;

  try {
    await setBookmarkJob({
      type: 'export',
      status: 'running',
      current: 0,
      total: 0,
      message: 'Buscando links do ZLink...',
      updatedAt: Date.now(),
    });

    const links = await fetchAllZLinkLinks();
    if (links.length === 0) {
      await setBookmarkJob({
        type: 'export',
        status: 'done',
        current: 0,
        total: 0,
        message: 'Nenhum link no ZLink para exportar.',
        updatedAt: Date.now(),
      });
      return;
    }

    isApplyingBrowserSync = true;
    const zlinkFolder = await getOrCreateZLinkRootFolder();

    const existingUrls = new Set<string>();
    const folderCache = new Map<string, string>();
    const subTree = await chrome.bookmarks.getSubTree(zlinkFolder.id);
    collectUrls(subTree, existingUrls);
    indexSubTree(subTree[0]?.children ?? [], '', folderCache, new Map());

    let exported = 0;
    let skipped = 0;

    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      await setBookmarkJob({
        type: 'export',
        status: 'running',
        current: i + 1,
        total: links.length,
        message: `Exportando ${i + 1} de ${links.length}...`,
        updatedAt: Date.now(),
      });

      if (existingUrls.has(link.url)) {
        skipped++;
        continue;
      }

      const targetPath = splitCategorySegments(link.category).join('/');
      const targetParentId = targetPath
        ? await ensureCategoryFolderPath(zlinkFolder.id, targetPath, folderCache)
        : zlinkFolder.id;

      await chrome.bookmarks.create({
        parentId: targetParentId,
        title: link.title || link.url,
        url: link.url,
      });
      existingUrls.add(link.url);
      exported++;
    }

    const doneMsg =
      skipped > 0
        ? `${exported} exportado(s), ${skipped} já existia(m) na pasta ZLink.`
        : `${exported} favorito(s) exportado(s) para a pasta ZLink!`;

    await setBookmarkJob({
      type: 'export',
      status: 'done',
      current: links.length,
      total: links.length,
      message: doneMsg,
      updatedAt: Date.now(),
    });
    await flashBadge('OK', '#10b981');
    notify('ZLink — Exportação concluída', doneMsg);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao exportar favoritos.';
    await setBookmarkJob({
      type: 'export',
      status: 'error',
      current: 0,
      total: 0,
      message: msg,
      updatedAt: Date.now(),
    });
    await flashBadge('!', '#ef4444');
    notify('ZLink — Erro na exportação', msg);
  } finally {
    isApplyingBrowserSync = false;
    activeJobRunning = false;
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
  const title = info.menuItemId === MENU_SAVE_LINK ? info.selectionText : tab?.title;
  void saveUrlToZLink(url, title);
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== CMD_SAVE_CURRENT_TAB) return;

  void (async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await saveUrlToZLink(tab?.url, tab?.title);
  })();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === SYNC_ALARM_NAME) {
    void syncFavoritesToBrowser();
  }
});

chrome.bookmarks.onCreated.addListener((_id, node) => {
  if (isApplyingBrowserSync || !node.url || !/^https?:\/\//i.test(node.url)) return;

  void (async () => {
    const prefs = await getSyncPrefs();
    if (!prefs.syncBrowserToZLink) return;
    const session = await getSession();
    if (!session?.token) return;

    try {
      const existing = await fetchAllZLinkLinks();
      if (existing.some((l) => l.url === node.url)) return;
      const category = await getFolderPath(node.parentId);
      await createLink({
        url: node.url!,
        title: node.title || undefined,
        category,
      });
    } catch {
      // ignora erro silencioso
    }
  })();
});

chrome.bookmarks.onChanged.addListener((id, changeInfo) => {
  if (isApplyingBrowserSync) return;

  void (async () => {
    const prefs = await getSyncPrefs();
    if (!prefs.syncBrowserToZLink) return;
    const session = await getSession();
    if (!session?.token) return;

    try {
      const [node] = await chrome.bookmarks.get(id);
      if (!node?.url) return;
      const existing = await fetchAllZLinkLinks();
      const match = existing.find((l) => l.url === node.url);
      if (!match) return;
      await updateLink(match.id, {
        url: changeInfo.url || node.url,
        title: changeInfo.title ?? node.title,
        description: match.description,
        category: match.category,
        tags: match.tags,
        favorite: match.favorite,
        faviconUrl: match.faviconUrl,
      });
    } catch {
      // ignora erro silencioso
    }
  })();
});

chrome.bookmarks.onMoved.addListener((id, moveInfo) => {
  if (isApplyingBrowserSync) return;

  void (async () => {
    const prefs = await getSyncPrefs();
    if (!prefs.syncBrowserToZLink) return;
    const session = await getSession();
    if (!session?.token) return;

    try {
      const [node] = await chrome.bookmarks.get(id);
      if (!node?.url) return;
      const existing = await fetchAllZLinkLinks();
      const match = existing.find((l) => l.url === node.url);
      if (!match) return;
      const nextCategory = await getFolderPath(moveInfo.parentId);
      await updateLink(match.id, {
        url: match.url,
        title: match.title,
        description: match.description,
        category: nextCategory,
        tags: match.tags,
        favorite: match.favorite,
        faviconUrl: match.faviconUrl,
      });
    } catch {
      // ignora erro silencioso
    }
  })();
});

chrome.bookmarks.onRemoved.addListener((_id, removeInfo) => {
  if (isApplyingBrowserSync) return;

  void (async () => {
    const prefs = await getSyncPrefs();
    if (!prefs.syncBrowserToZLink) return;
    const session = await getSession();
    if (!session?.token) return;

    const url = removeInfo.node?.url;
    if (!url) return;

    try {
      const existing = await fetchAllZLinkLinks();
      const match = existing.find((l) => l.url === url);
      if (match) {
        await deleteLink(match.id);
      }
    } catch {
      // ignora erro silencioso
    }
  })();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'START_OAUTH2') {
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
  }

  if (message?.type === 'START_BOOKMARK_IMPORT') {
    void runBookmarkImport();
    sendResponse({ ok: true });
    return false;
  }

  if (message?.type === 'START_BOOKMARK_EXPORT') {
    void runBookmarkExport();
    sendResponse({ ok: true });
    return false;
  }

  if (message?.type === 'TRIGGER_FAVORITE_SYNC') {
    void (async () => {
      await configureSyncAlarm();
      await syncFavoritesToBrowser();
    })();
    sendResponse({ ok: true });
    return false;
  }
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
