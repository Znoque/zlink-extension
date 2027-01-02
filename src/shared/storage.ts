import type {
  AppearancePrefs,
  BookmarkJobStatus,
  LinkResponse,
  SessionData,
  SyncPrefs,
  UiState,
} from './types';

const KEYS = {
  SESSION: 'zlink_session',
  API_URL: 'zlink_api_url',
  APPEARANCE: 'zlink_appearance',
  CACHED_LINKS: 'zlink_cached_links',
  BOOKMARK_JOB: 'zlink_bookmark_job',
  SYNC_PREFS: 'zlink_sync_prefs',
  UI_STATE: 'zlink_ui_state',
} as const;

export const DEFAULT_API_URL = 'https://link.znoque.com.br/api/v1';
export const LOCAL_API_URL = 'http://localhost:8080/api/v1';
export const IS_DEV_MODE = import.meta.env.DEV || import.meta.env.MODE === 'development';

export const DEFAULT_APPEARANCE: AppearancePrefs = {
  theme: 'dark',
  primary: 'indigo',
  surface: 'slate',
};

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

async function getItem<T>(key: string): Promise<T | null> {
  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(key);
    return (result[key] as T | undefined) ?? null;
  }
  const raw = localStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : null;
}

async function setItem<T>(key: string, value: T): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [key]: value });
    return;
  }
  localStorage.setItem(key, JSON.stringify(value));
}

async function removeItem(key: string): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.remove(key);
    return;
  }
  localStorage.removeItem(key);
}

export async function getSession(): Promise<SessionData | null> {
  return getItem<SessionData>(KEYS.SESSION);
}

export async function setSession(session: SessionData): Promise<void> {
  await setItem(KEYS.SESSION, session);
}

export async function clearSession(): Promise<void> {
  await removeItem(KEYS.SESSION);
  await removeItem(KEYS.CACHED_LINKS);
}

export async function getApiBaseUrl(): Promise<string> {
  if (!IS_DEV_MODE) {
    return DEFAULT_API_URL;
  }
  const url = await getItem<string>(KEYS.API_URL);
  if (!url || url.includes('api.znoque.com.br')) {
    return LOCAL_API_URL;
  }
  return url.replace(/\/+$/, '');
}

export async function setApiBaseUrl(url: string): Promise<void> {
  await setItem(KEYS.API_URL, url.trim().replace(/\/+$/, ''));
}

export async function getAppearance(): Promise<AppearancePrefs> {
  const prefs = await getItem<AppearancePrefs>(KEYS.APPEARANCE);
  return { ...DEFAULT_APPEARANCE, ...prefs };
}

export async function setAppearance(prefs: AppearancePrefs): Promise<void> {
  await setItem(KEYS.APPEARANCE, prefs);
}

export async function getCachedLinks(): Promise<LinkResponse[]> {
  return (await getItem<LinkResponse[]>(KEYS.CACHED_LINKS)) ?? [];
}

export async function setCachedLinks(links: LinkResponse[]): Promise<void> {
  await setItem(KEYS.CACHED_LINKS, links);
}

export async function getBookmarkJob(): Promise<BookmarkJobStatus | null> {
  return getItem<BookmarkJobStatus>(KEYS.BOOKMARK_JOB);
}

export async function setBookmarkJob(job: BookmarkJobStatus | null): Promise<void> {
  if (!job) {
    await removeItem(KEYS.BOOKMARK_JOB);
    return;
  }
  await setItem(KEYS.BOOKMARK_JOB, job);
}

export const DEFAULT_SYNC_PREFS: SyncPrefs = {
  syncZLinkToBrowser: false,
  syncBrowserToZLink: false,
};

export async function getSyncPrefs(): Promise<SyncPrefs> {
  const prefs = await getItem<SyncPrefs>(KEYS.SYNC_PREFS);
  return { ...DEFAULT_SYNC_PREFS, ...prefs };
}

export async function setSyncPrefs(prefs: SyncPrefs): Promise<void> {
  await setItem(KEYS.SYNC_PREFS, prefs);
}

export const DEFAULT_UI_STATE: UiState = {
  nav: 'tab',
  expandedFolders: [],
  search: '',
  onlyFavorites: false,
  selectedTag: null,
  sortBy: 'newest',
  period: 'all',
  scrollPositions: {},
};

export async function getUiState(): Promise<UiState> {
  const state = await getItem<Partial<UiState>>(KEYS.UI_STATE);
  return {
    ...DEFAULT_UI_STATE,
    ...state,
    scrollPositions: { ...DEFAULT_UI_STATE.scrollPositions, ...state?.scrollPositions },
  };
}

export async function setUiState(state: UiState): Promise<void> {
  await setItem(KEYS.UI_STATE, state);
}
