import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  ExternalLink,
  Folder,
  Globe,
  Home,
  Keyboard,
  List,
  Loader2,
  LogOut,
  MessageSquarePlus,
  Moon,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  createLink,
  deleteLink,
  importPublicCollection,
  listLinks,
  moveCategory,
  updateLink,
} from '../shared/api';
import {
  DEFAULT_API_URL,
  DEFAULT_SYNC_PREFS,
  DEFAULT_UI_STATE,
  IS_DEV_MODE,
  LOCAL_API_URL,
  clearSession,
  getApiBaseUrl,
  getAppearance,
  getBookmarkJob,
  getCachedLinks,
  getSession,
  getSyncPrefs,
  getUiState,
  setApiBaseUrl,
  setAppearance,
  setBookmarkJob,
  setCachedLinks,
  setSyncPrefs,
  setUiState,
} from '../shared/storage';
import {
  PRIMARY_OPTIONS,
  SURFACE_OPTIONS,
  applyAppearance,
} from '../shared/theme';
import type {
  AppearancePrefs,
  BookmarkJobStatus,
  LinkResponse,
  SessionData,
  SyncPrefs,
} from '../shared/types';
import { AuthView } from './components/AuthView';
import { DomainRulesModal } from './components/DomainRulesModal';
import { Favicon } from './components/Favicon';
import { FeedbackModal } from './components/FeedbackModal';
import { FolderTree } from './components/FolderTree';
import { LinkForm } from './components/LinkForm';
import { Logo } from './components/Logo';
import {
  PublicCollectionsModal,
  extractPublicSlug,
} from './components/PublicCollectionsModal';
import { ThemeSelect } from './components/ThemeSelect';

type NavTab = 'tab' | 'all' | 'categories' | 'settings';

interface ActiveTabInfo {
  title: string;
  url: string;
  favIconUrl?: string;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<SessionData | null>(null);
  const [appearance, setAppearanceState] = useState<AppearancePrefs>({
    theme: 'dark',
    primary: 'indigo',
    surface: 'slate',
  });
  const [links, setLinks] = useState<LinkResponse[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTabInfo | null>(null);
  const [nav, setNav] = useState<NavTab>(DEFAULT_UI_STATE.nav);
  const [expandedFolders, setExpandedFolders] = useState<string[]>(
    DEFAULT_UI_STATE.expandedFolders,
  );
  const [search, setSearch] = useState(DEFAULT_UI_STATE.search);
  const [onlyFavorites, setOnlyFavorites] = useState(DEFAULT_UI_STATE.onlyFavorites);
  const [selectedTag, setSelectedTag] = useState<string | null>(
    DEFAULT_UI_STATE.selectedTag,
  );
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'title_asc' | 'title_desc'>(
    DEFAULT_UI_STATE.sortBy,
  );
  const [period, setPeriod] = useState<'all' | 'today' | '7d' | '30d'>(
    DEFAULT_UI_STATE.period,
  );
  const [editingLink, setEditingLink] = useState<Partial<LinkResponse> | null>(null);
  const [linkToDelete, setLinkToDelete] = useState<LinkResponse | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showDomainRules, setShowDomainRules] = useState(false);
  const [ruleInitialDomain, setRuleInitialDomain] = useState('');
  const [showPublicCollections, setShowPublicCollections] = useState(false);
  const [importingPublicTab, setImportingPublicTab] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [savingCurrent, setSavingCurrent] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [apiUrl, setApiUrlState] = useState(DEFAULT_API_URL);
  const [bookmarkJob, setBookmarkJobState] = useState<BookmarkJobStatus | null>(null);
  const [syncPrefs, setSyncPrefsState] = useState<SyncPrefs>(DEFAULT_SYNC_PREFS);
  const mainRef = useRef<HTMLElement | null>(null);
  const scrollPositionsRef = useRef<Partial<Record<NavTab, number>>>(
    DEFAULT_UI_STATE.scrollPositions,
  );
  const scrollSaveTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const loadLinks = useCallback(async () => {
    setLoadingLinks(true);
    try {
      const firstPage = await listLinks({ page: 0, size: 100 });
      let allLinks = firstPage.content;
      setLinks(allLinks);
      await setCachedLinks(allLinks);

      const totalPages = Math.min(firstPage.page?.totalPages ?? 1, 20);
      if (totalPages > 1) {
        const restPages = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, i) =>
            listLinks({ page: i + 1, size: 100 }),
          ),
        );
        allLinks = [
          ...firstPage.content,
          ...restPages.flatMap((page) => page.content),
        ];
        setLinks(allLinks);
        await setCachedLinks(allLinks);
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('Sessão expirada')) {
        setSession(null);
      }
    } finally {
      setLoadingLinks(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      const [prefs, savedSession, cached, url, job, sync, ui] = await Promise.all([
        getAppearance(),
        getSession(),
        getCachedLinks(),
        getApiBaseUrl(),
        getBookmarkJob(),
        getSyncPrefs(),
        getUiState(),
      ]);

      setAppearanceState(prefs);
      applyAppearance(prefs);
      setApiUrlState(url);
      setLinks(cached);
      setSession(savedSession);
      setSyncPrefsState(sync);
      setNav(ui.nav);
      setExpandedFolders(ui.expandedFolders);
      setSearch(ui.search);
      setOnlyFavorites(ui.onlyFavorites);
      setSelectedTag(ui.selectedTag);
      setSortBy(ui.sortBy);
      setPeriod(ui.period);
      scrollPositionsRef.current = ui.scrollPositions ?? {};
      if (job?.status === 'running' && Date.now() - job.updatedAt < 120_000) {
        setBookmarkJobState(job);
      } else if (job?.status === 'running') {
        void setBookmarkJob(null);
      }

      if (typeof chrome !== 'undefined' && chrome.tabs?.query) {
        try {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (tab?.url && /^https?:\/\//i.test(tab.url)) {
            setActiveTab({
              title: tab.title || tab.url,
              url: tab.url,
              favIconUrl: tab.favIconUrl,
            });
          }
        } catch {
          // ignora se sem permissão de aba
        }
      }

      setBooting(false);

      if (savedSession) {
        void loadLinks();
      }
    })();

    if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
      const listener = (
        changes: Record<string, chrome.storage.StorageChange>,
        area: string,
      ) => {
        if (area === 'local' && changes.zlink_session) {
          const next = (changes.zlink_session.newValue as SessionData | undefined) ?? null;
          setSession(next);
          if (next) {
            void loadLinks();
          }
        }
        if (area === 'local' && changes.zlink_bookmark_job) {
          const job = (changes.zlink_bookmark_job.newValue as BookmarkJobStatus | undefined) ?? null;
          setBookmarkJobState(job);
          if (job?.status === 'done') {
            showToast(job.message);
            if (job.type === 'import') {
              void loadLinks();
            }
          } else if (job?.status === 'error') {
            showToast(job.message);
          }
        }
      };
      chrome.storage.onChanged.addListener(listener);
      return () => chrome.storage.onChanged.removeListener(listener);
    }
  }, [loadLinks]);

  const persistUiState = useCallback(() => {
    void setUiState({
      nav,
      expandedFolders,
      search,
      onlyFavorites,
      selectedTag,
      sortBy,
      period,
      scrollPositions: scrollPositionsRef.current,
    });
  }, [nav, expandedFolders, search, onlyFavorites, selectedTag, sortBy, period]);

  useEffect(() => {
    if (booting) return;
    persistUiState();
  }, [booting, persistUiState]);

  useEffect(() => {
    if (booting) return;
    const targetTop = scrollPositionsRef.current[nav] ?? 0;
    const raf1 = requestAnimationFrame(() => {
      if (mainRef.current) {
        mainRef.current.scrollTop = targetTop;
      }
    });
    return () => cancelAnimationFrame(raf1);
  }, [booting, nav]);

  useEffect(() => {
    if (booting) return;
    const flushScroll = () => {
      if (mainRef.current) {
        scrollPositionsRef.current = {
          ...scrollPositionsRef.current,
          [nav]: mainRef.current.scrollTop,
        };
      }
      persistUiState();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushScroll();
      }
    };
    window.addEventListener('pagehide', flushScroll);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', flushScroll);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (scrollSaveTimerRef.current !== null) {
        window.clearTimeout(scrollSaveTimerRef.current);
      }
    };
  }, [booting, nav, persistUiState]);

  function handleMainScroll() {
    if (booting || !mainRef.current) return;
    scrollPositionsRef.current = {
      ...scrollPositionsRef.current,
      [nav]: mainRef.current.scrollTop,
    };
    if (scrollSaveTimerRef.current !== null) {
      window.clearTimeout(scrollSaveTimerRef.current);
    }
    scrollSaveTimerRef.current = window.setTimeout(() => {
      persistUiState();
    }, 150);
  }

  function handleToggleFolder(path: string) {
    setExpandedFolders((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path],
    );
  }

  async function updateAppearancePref(patch: Partial<AppearancePrefs>) {
    const next = { ...appearance, ...patch };
    setAppearanceState(next);
    applyAppearance(next);
    await setAppearance(next);
  }

  function triggerFavoriteSyncIfNeeded() {
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      chrome.runtime.sendMessage({ type: 'TRIGGER_FAVORITE_SYNC' });
    }
  }

  async function updateSyncPref(patch: Partial<SyncPrefs>) {
    const next = { ...syncPrefs, ...patch };
    setSyncPrefsState(next);
    await setSyncPrefs(next);
    triggerFavoriteSyncIfNeeded();
  }

  async function handleQuickSaveCurrentTab() {
    if (!activeTab) return;
    setSavingCurrent(true);
    try {
      const created = await createLink({
        url: activeTab.url,
        title: activeTab.title,
      });
      const updated = [created, ...links];
      setLinks(updated);
      await setCachedLinks(updated);
      showToast('Aba salva no ZLink!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar aba.');
    } finally {
      setSavingCurrent(false);
    }
  }

  async function handleToggleFavorite(link: LinkResponse) {
    try {
      const updatedItem = await updateLink(link.id, {
        url: link.url,
        title: link.title,
        description: link.description,
        category: link.category,
        tags: link.tags,
        favorite: !link.favorite,
        faviconUrl: link.faviconUrl,
      });
      const next = links.map((l) => (l.id === link.id ? updatedItem : l));
      setLinks(next);
      await setCachedLinks(next);
      triggerFavoriteSyncIfNeeded();
    } catch {
      showToast('Não foi possível atualizar favorito.');
    }
  }

  async function confirmDelete() {
    if (!linkToDelete) return;
    setDeleting(true);
    try {
      await deleteLink(linkToDelete.id);
      const next = links.filter((l) => l.id !== linkToDelete.id);
      setLinks(next);
      await setCachedLinks(next);
      triggerFavoriteSyncIfNeeded();
      setLinkToDelete(null);
      showToast('Link removido.');
    } catch {
      showToast('Erro ao remover link.');
    } finally {
      setDeleting(false);
    }
  }

  async function handleMoveLinkToCategory(
    linkId: string,
    targetCategory: string | undefined,
  ) {
    const target = links.find((l) => l.id === linkId);
    if (!target) return;
    const currentNorm = target.category?.trim() || undefined;
    if (currentNorm === targetCategory) return;

    try {
      const updated = await updateLink(target.id, {
        url: target.url,
        title: target.title,
        description: target.description,
        category: targetCategory,
        tags: target.tags,
        favorite: target.favorite,
        faviconUrl: target.faviconUrl,
      });
      const next = links.map((l) => (l.id === target.id ? updated : l));
      setLinks(next);
      await setCachedLinks(next);
      triggerFavoriteSyncIfNeeded();
      showToast(
        targetCategory ? `Movido para "${targetCategory}"` : 'Movido para Sem pasta',
      );
    } catch {
      showToast('Não foi possível mover o link.');
    }
  }

  async function handleMoveCategory(
    sourceCategory: string,
    targetParentCategory?: string,
  ) {
    try {
      await moveCategory(sourceCategory, targetParentCategory);
      await loadLinks();
      triggerFavoriteSyncIfNeeded();
      showToast(
        targetParentCategory
          ? `Pasta movida para "${targetParentCategory}"`
          : 'Pasta movida para a raiz',
      );
    } catch {
      showToast('Não foi possível mover a pasta.');
    }
  }

  async function handleCopy(link: LinkResponse) {
    await navigator.clipboard.writeText(link.url);
    setCopiedId(link.id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  function handleOpen(url: string) {
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
      void chrome.tabs.create({ url });
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  function handleStartBookmarkJob(type: 'import' | 'export') {
    if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
      showToast('API de favoritos disponível apenas na extensão.');
      return;
    }
    chrome.runtime.sendMessage({
      type: type === 'import' ? 'START_BOOKMARK_IMPORT' : 'START_BOOKMARK_EXPORT',
    });
  }

  async function handleLogout() {
    await clearSession();
    setSession(null);
    setLinks([]);
  }

  const currentTabMatch = useMemo(() => {
    if (!activeTab) return null;
    return links.find((l) => l.url === activeTab.url) ?? null;
  }, [activeTab, links]);

  const existingCategories = useMemo(
    () =>
      Array.from(
        new Set(links.map((l) => l.category?.trim()).filter((c): c is string => Boolean(c))),
      ).sort(),
    [links],
  );

  const existingTags = useMemo(
    () =>
      Array.from(
        new Set(links.flatMap((l) => l.tags ?? []).map((t) => t.trim()).filter(Boolean)),
      ).sort(),
    [links],
  );

  const filteredLinks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    const periodCutoff =
      period === 'today'
        ? new Date().setHours(0, 0, 0, 0)
        : period === '7d'
          ? now - 7 * 86_400_000
          : period === '30d'
            ? now - 30 * 86_400_000
            : 0;

    const list = links.filter((l) => {
      if ((nav === 'all' || q) && onlyFavorites && !l.favorite) {
        return false;
      }
      if ((nav === 'all' || q) && selectedTag) {
        const hasTag = l.tags?.some((t) => t.toLowerCase() === selectedTag.toLowerCase());
        if (!hasTag) return false;
      }
      if ((nav === 'all' || q) && periodCutoff > 0) {
        const created = Date.parse(l.createdAt);
        if (!Number.isNaN(created) && created < periodCutoff) return false;
      }
      if (!q) return true;
      return (
        l.title?.toLowerCase().includes(q) ||
        l.url.toLowerCase().includes(q) ||
        l.category?.toLowerCase().includes(q) ||
        l.tags?.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'newest') return list;
    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') {
        return Date.parse(a.createdAt) - Date.parse(b.createdAt);
      }
      const ta = (a.title || a.url).toLowerCase();
      const tb = (b.title || b.url).toLowerCase();
      return sortBy === 'title_asc' ? ta.localeCompare(tb) : tb.localeCompare(ta);
    });
  }, [links, search, nav, onlyFavorites, selectedTag, period, sortBy]);

  const favoriteLinks = useMemo(() => links.filter((l) => l.favorite), [links]);

  const publicSlugInTab = useMemo(() => {
    if (!activeTab?.url) return null;
    try {
      const parsed = new URL(activeTab.url);
      if (!parsed.pathname.startsWith('/c/')) return null;
      return extractPublicSlug(activeTab.url);
    } catch {
      return null;
    }
  }, [activeTab]);

  async function handleImportActivePublicTab() {
    if (!publicSlugInTab) return;
    setImportingPublicTab(true);
    try {
      const res = await importPublicCollection(publicSlugInTab);
      await loadLinks();
      triggerFavoriteSyncIfNeeded();
      showToast(`${res.imported} link(s) importado(s) da coleção!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao importar coleção pública.');
    } finally {
      setImportingPublicTab(false);
    }
  }

  if (booting) {
    return (
      <div className="zp-bg flex h-full items-center justify-center">
        <Loader2 className="zp-accent-text h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!session) {
    return (
      <AuthView
        onSuccess={(s) => {
          setSession(s);
          void loadLinks();
        }}
      />
    );
  }

  if (showFeedback) {
    return (
      <FeedbackModal
        onClose={() => setShowFeedback(false)}
        onSent={() => {
          setShowFeedback(false);
          showToast('Obrigado pelo feedback!');
        }}
      />
    );
  }

  if (showDomainRules) {
    return (
      <DomainRulesModal
        initialDomain={ruleInitialDomain}
        existingCategories={existingCategories}
        existingTags={existingTags}
        onClose={() => {
          setShowDomainRules(false);
          setRuleInitialDomain('');
        }}
        onToast={showToast}
      />
    );
  }

  if (showPublicCollections) {
    return (
      <PublicCollectionsModal
        existingCategories={existingCategories}
        links={links}
        onClose={() => setShowPublicCollections(false)}
        onImported={loadLinks}
        onToast={showToast}
        onOpenUrl={handleOpen}
      />
    );
  }

  if (editingLink) {
    return (
      <LinkForm
        initial={editingLink}
        existingCategories={existingCategories}
        existingTags={existingTags}
        onCancel={() => setEditingLink(null)}
        onSaved={(saved, isNew) => {
          const next = isNew
            ? [saved, ...links]
            : links.map((l) => (l.id === saved.id ? saved : l));
          setLinks(next);
          void setCachedLinks(next);
          triggerFavoriteSyncIfNeeded();
          setEditingLink(null);
          showToast(isNew ? 'Link salvo!' : 'Link atualizado!');
        }}
      />
    );
  }

  const renderLinkRow = (link: LinkResponse, options?: { compact?: boolean }) => {
    const compact = Boolean(options?.compact);
    const menuOpen = openMenuId === link.id;

    return (
      <div
        key={link.id}
        className="zp-card zp-border zp-hover group relative flex items-center gap-2 rounded-lg border px-2.5 py-2 transition"
      >
        <Favicon src={link.faviconUrl} url={link.url} size={20} />

        <button
          type="button"
          onClick={() => handleOpen(link.url)}
          className="min-w-0 flex-1 text-left cursor-pointer"
          title={`Abrir ${link.url}`}
        >
          <div className="zp-text-primary truncate text-xs font-medium">
            {link.title || getHostname(link.url)}
          </div>
          <div className="zp-text-muted truncate text-[10px]">
            {getHostname(link.url)}
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => void handleToggleFavorite(link)}
            className="zp-text-muted zp-hover rounded p-1 cursor-pointer"
            title="Favorito"
          >
            <Star
              className={`h-3.5 w-3.5 ${
                link.favorite ? 'fill-amber-400 text-amber-400' : ''
              }`}
            />
          </button>

          {compact ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenuId(menuOpen ? null : link.id)}
                onBlur={() => setTimeout(() => setOpenMenuId((id) => (id === link.id ? null : id)), 150)}
                className="zp-text-muted zp-hover rounded p-1 cursor-pointer"
                title="Mais ações"
              >
                <MoreVertical className="h-3.5 w-3.5" />
              </button>

              {menuOpen && (
                <div className="zp-card zp-border absolute top-full right-0 z-30 mt-1 flex w-32 flex-col gap-0.5 rounded-lg border p-1 shadow-xl">
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setOpenMenuId(null);
                      void handleCopy(link);
                    }}
                    className="zp-text-primary zp-hover flex items-center gap-2 rounded px-2 py-1.5 text-left text-[11px] cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    Copiar URL
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setOpenMenuId(null);
                      setEditingLink(link);
                    }}
                    className="zp-text-primary zp-hover flex items-center gap-2 rounded px-2 py-1.5 text-left text-[11px] cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setOpenMenuId(null);
                      setLinkToDelete(link);
                    }}
                    className="zp-hover flex items-center gap-2 rounded px-2 py-1.5 text-left text-[11px] text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Excluir
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void handleCopy(link)}
                className="zp-text-muted zp-hover rounded p-1 cursor-pointer"
                title="Copiar URL"
              >
                {copiedId === link.id ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setEditingLink(link)}
                className="zp-text-muted zp-hover rounded p-1 cursor-pointer"
                title="Editar"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setLinkToDelete(link)}
                className="zp-text-muted rounded p-1 hover:text-red-400 cursor-pointer"
                title="Excluir"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="zp-bg relative flex h-full flex-col">
      {/* Header fixo estilo Bitwarden */}
      <header className="zp-card zp-border flex items-center gap-2 border-b px-3 py-2.5">
        <Logo size={24} />
        <div className="zp-elevated zp-border flex flex-1 items-center gap-1.5 rounded-lg border px-2.5 py-1.5">
          <Search className="zp-text-muted h-3.5 w-3.5 shrink-0" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (e.target.value.trim() && nav === 'settings') {
                setNav('all');
              }
            }}
            placeholder="Buscar no ZLink..."
            className="zp-text-primary w-full bg-transparent text-xs outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() =>
            setEditingLink({
              url: activeTab?.url ?? '',
              title: activeTab?.title ?? '',
            })
          }
          className="zp-accent-bg flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white cursor-pointer"
          title="Adicionar link"
        >
          <Plus className="h-4 w-4" />
        </button>
      </header>

      {/* Conteúdo rolável */}
      <main ref={mainRef} onScroll={handleMainScroll} className="flex-1 overflow-y-auto p-3">
        {nav === 'tab' && !search.trim() && (
          <div className="flex flex-col gap-3">
            {/* Card da aba atual */}
            <section className="zp-card zp-border rounded-xl border p-3">
              <div className="flex items-center justify-between">
                <span className="zp-text-muted text-[10px] font-semibold uppercase tracking-wider">
                  Aba atual
                </span>
                <button
                  type="button"
                  onClick={() => void loadLinks()}
                  className="zp-text-muted zp-hover rounded p-1 cursor-pointer"
                  title="Sincronizar"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingLinks ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {activeTab ? (
                <div className="mt-2">
                  <div className="flex items-start gap-2.5">
                    <Favicon
                      src={activeTab.favIconUrl}
                      url={activeTab.url}
                      size={20}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="zp-text-primary truncate text-xs font-semibold">
                        {activeTab.title}
                      </p>
                      <p className="zp-text-muted truncate text-[11px]">
                        {getHostname(activeTab.url)}
                      </p>
                    </div>
                  </div>

                  {publicSlugInTab ? (
                    <div className="mt-3 flex flex-col gap-2">
                      <button
                        type="button"
                        disabled={importingPublicTab}
                        onClick={() => void handleImportActivePublicTab()}
                        className="zp-accent-bg flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                      >
                        {importingPublicTab ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        Importar coleção pública
                      </button>
                    </div>
                  ) : currentTabMatch ? (
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-2">
                      <span className="text-[11px] font-medium text-emerald-400">
                        Já salvo no ZLink
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingLink(currentTabMatch)}
                        className="text-[11px] font-semibold text-emerald-300 hover:underline cursor-pointer"
                      >
                        Editar
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={savingCurrent}
                        onClick={() => void handleQuickSaveCurrentTab()}
                        className="zp-accent-bg flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                      >
                        {savingCurrent ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <BookmarkPlus className="h-3.5 w-3.5" />
                        )}
                        Salvar em 1 clique
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingLink({
                            url: activeTab.url,
                            title: activeTab.title,
                          })
                        }
                        className="zp-elevated zp-border zp-text-primary zp-hover rounded-lg border px-2.5 py-2 text-xs font-medium cursor-pointer"
                        title="Salvar com categoria/tags"
                      >
                        Detalhar
                      </button>
                    </div>
                  )}

                  {!publicSlugInTab && (
                    <button
                      type="button"
                      onClick={() => {
                        setRuleInitialDomain(getHostname(activeTab.url));
                        setShowDomainRules(true);
                      }}
                      className="zp-accent-text mt-2 flex items-center gap-1 text-[11px] font-medium hover:underline cursor-pointer"
                    >
                      <Sparkles className="h-3 w-3" />
                      Criar regra p/ {getHostname(activeTab.url)}
                    </button>
                  )}
                </div>
              ) : (
                <p className="zp-text-muted mt-2 text-xs">
                  Abra uma página http/https para salvar rapidamente.
                </p>
              )}
            </section>

            {/* Favoritos */}
            {favoriteLinks.length > 0 && (
              <section className="flex flex-col gap-1.5">
                <h2 className="zp-text-muted px-1 text-[10px] font-semibold uppercase tracking-wider">
                  Favoritos ({favoriteLinks.length})
                </h2>
                {favoriteLinks.slice(0, 6).map((l) => renderLinkRow(l))}
              </section>
            )}

            {/* Recentes */}
            <section className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="zp-text-muted text-[10px] font-semibold uppercase tracking-wider">
                  Recentes ({links.length})
                </h2>
                {links.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setNav('all')}
                    className="zp-accent-text text-[11px] font-medium hover:underline cursor-pointer"
                  >
                    Ver todos
                  </button>
                )}
              </div>
              {links.length === 0 ? (
                <p className="zp-text-muted py-6 text-center text-xs">
                  Nenhum link salvo ainda.
                </p>
              ) : (
                links.slice(0, 8).map((l) => renderLinkRow(l))
              )}
            </section>
          </div>
        )}

        {(nav === 'all' || (nav === 'tab' && search.trim())) && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="zp-text-muted text-[10px] font-semibold uppercase tracking-wider">
                {search.trim()
                  ? `Resultados (${filteredLinks.length})`
                  : `Todos os links (${filteredLinks.length})`}
              </span>
              <div className="flex items-center gap-1">
                <ThemeSelect
                  ariaLabel="Período"
                  compact
                  menuAlign="right"
                  value={period}
                  onChange={(v) => setPeriod(v as typeof period)}
                  options={[
                    { value: 'all', label: 'Tudo' },
                    { value: 'today', label: 'Hoje' },
                    { value: '7d', label: '7 dias' },
                    { value: '30d', label: '30 dias' },
                  ]}
                  className="min-w-[74px]"
                />
                <ThemeSelect
                  ariaLabel="Ordenação"
                  compact
                  menuAlign="right"
                  value={sortBy}
                  onChange={(v) => setSortBy(v as typeof sortBy)}
                  options={[
                    { value: 'newest', label: 'Recentes' },
                    { value: 'oldest', label: 'Antigos' },
                    { value: 'title_asc', label: 'A–Z' },
                    { value: 'title_desc', label: 'Z–A' },
                  ]}
                  className="min-w-[82px]"
                />
                <button
                  type="button"
                  onClick={() => void loadLinks()}
                  className="zp-text-muted zp-hover rounded p-1 cursor-pointer"
                  title="Atualizar"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingLinks ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Filtros rápidos: Favoritos e Tags */}
            {(favoriteLinks.length > 0 || existingTags.length > 0) && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setOnlyFavorites(false);
                    setSelectedTag(null);
                  }}
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition cursor-pointer ${
                    !onlyFavorites && !selectedTag
                      ? 'zp-accent-soft zp-accent-text border-indigo-500/60'
                      : 'zp-card zp-border zp-text-muted'
                  }`}
                >
                  Todos
                </button>
                {favoriteLinks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setOnlyFavorites((v) => !v)}
                    className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition cursor-pointer ${
                      onlyFavorites
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-400'
                        : 'zp-card zp-border zp-text-muted'
                    }`}
                  >
                    <Star className={`h-2.5 w-2.5 ${onlyFavorites ? 'fill-amber-400' : ''}`} />
                    Favoritos
                  </button>
                )}
                {existingTags.map((tag) => {
                  const active = selectedTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setSelectedTag(active ? null : tag)}
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition cursor-pointer ${
                        active
                          ? 'zp-accent-soft zp-accent-text border-indigo-500/60'
                          : 'zp-card zp-border zp-text-muted'
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              {filteredLinks.length === 0 ? (
                <p className="zp-text-muted py-8 text-center text-xs">
                  Nenhum link encontrado.
                </p>
              ) : (
                filteredLinks.map((l) => renderLinkRow(l))
              )}
            </div>
          </div>
        )}

        {nav === 'categories' && !search.trim() && (
          <FolderTree
            links={links}
            expandedFolders={expandedFolders}
            onToggleFolder={handleToggleFolder}
            renderLinkRow={(l) => renderLinkRow(l, { compact: true })}
            onMoveLink={handleMoveLinkToCategory}
            onMoveCategory={handleMoveCategory}
          />
        )}

        {nav === 'settings' && (
          <div className="flex flex-col gap-3">
            {/* Conta */}
            <section className="zp-card zp-border flex items-center justify-between gap-2.5 rounded-xl border p-3">
              <div className="flex min-w-0 items-center gap-2.5">
                {session.user.avatarUrl ? (
                  <img
                    src={session.user.avatarUrl}
                    alt={session.user.name}
                    className="zp-border h-9 w-9 shrink-0 rounded-full border object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <span className="zp-accent-soft zp-accent-text flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold uppercase">
                    {session.user.name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0])
                      .join('') || 'Z'}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="zp-text-primary truncate text-xs font-semibold">
                    {session.user.name}
                  </p>
                  <p className="zp-text-muted truncate text-[11px]">{session.user.email}</p>
                  <button
                    type="button"
                    onClick={() => handleOpen('https://link.znoque.com.br/links')}
                    className="zp-accent-text mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium hover:underline cursor-pointer"
                  >
                    Configurações da conta <ExternalLink className="h-2.5 w-2.5" />
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex shrink-0 items-center gap-1 rounded-lg border border-red-500/40 px-2.5 py-1.5 text-[11px] font-medium text-red-400 hover:bg-red-500/10 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </button>
            </section>

            {/* Aparência */}
            <section className="zp-card zp-border flex flex-col gap-3 rounded-xl border p-3">
              <div className="flex items-center justify-between">
                <span className="zp-text-primary text-xs font-semibold">Aparência</span>
                <button
                  type="button"
                  onClick={() =>
                    void updateAppearancePref({
                      theme: appearance.theme === 'dark' ? 'light' : 'dark',
                    })
                  }
                  className="zp-card zp-border zp-text-primary zp-hover flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                >
                  {appearance.theme === 'dark' ? (
                    <>
                      <Sun className="h-3.5 w-3.5 text-amber-400" /> Claro
                    </>
                  ) : (
                    <>
                      <Moon className="zp-accent-text h-3.5 w-3.5" /> Escuro
                    </>
                  )}
                </button>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="zp-text-muted text-[10px] font-medium uppercase">
                    Cor de destaque
                  </p>
                  <span className="zp-accent-text text-[11px] font-semibold">
                    {PRIMARY_OPTIONS.find((o) => o.id === appearance.primary)?.label}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PRIMARY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.label}
                      onClick={() => void updateAppearancePref({ primary: opt.id })}
                      className={`h-5 w-5 rounded-full transition cursor-pointer ${
                        appearance.primary === opt.id
                          ? 'scale-110 border border-white/70 ring-2 ring-[var(--zp-accent)] ring-offset-2 ring-offset-[var(--zp-card)]'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: opt.swatch }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="zp-text-muted text-[10px] font-medium uppercase">
                    Superfície
                  </p>
                  <span className="zp-accent-text text-[11px] font-semibold">
                    {SURFACE_OPTIONS.find((o) => o.id === appearance.surface)?.label}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SURFACE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.label}
                      onClick={() => void updateAppearancePref({ surface: opt.id })}
                      className={`h-5 w-5 rounded-full transition cursor-pointer ${
                        appearance.surface === opt.id
                          ? 'scale-110 border border-white/70 ring-2 ring-[var(--zp-accent)] ring-offset-2 ring-offset-[var(--zp-card)]'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: opt.swatch }}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* Atalhos de teclado */}
            <section className="zp-card zp-border flex flex-col gap-2 rounded-xl border p-3">
              <div className="flex items-center justify-between">
                <span className="zp-text-primary flex items-center gap-1.5 text-xs font-semibold">
                  <Keyboard className="h-3.5 w-3.5" /> Atalhos de teclado
                </span>
                <button
                  type="button"
                  onClick={() => handleOpen('chrome://extensions/shortcuts')}
                  className="zp-accent-text text-[11px] font-medium hover:underline cursor-pointer"
                >
                  Personalizar
                </button>
              </div>
              <div className="flex flex-col gap-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="zp-text-muted">Abrir popup do ZLink</span>
                  <kbd className="zp-elevated zp-border zp-text-primary rounded border px-1.5 py-0.5 font-mono text-[10px]">
                    Alt+Z
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="zp-text-muted">Salvar aba atual (1 toque)</span>
                  <kbd className="zp-elevated zp-border zp-text-primary rounded border px-1.5 py-0.5 font-mono text-[10px]">
                    Alt+Shift+Z
                  </kbd>
                </div>
              </div>
            </section>

            {/* Favoritos do Navegador (Importar / Exportar em segundo plano) */}
            <section className="zp-card zp-border flex flex-col gap-2 rounded-xl border p-3">
              <span className="zp-text-primary text-xs font-semibold">
                Favoritos do Navegador
              </span>
              <p className="zp-text-muted text-[11px]">
                Importa para o ZLink ou exporta seus links para a pasta <strong>ZLink</strong> do navegador (continua rodando mesmo se fechar o popup).
              </p>

              {bookmarkJob?.status === 'running' ? (
                <div className="zp-elevated zp-border flex items-center gap-2 rounded-lg border px-3 py-2 text-xs">
                  <Loader2 className="zp-accent-text h-3.5 w-3.5 shrink-0 animate-spin" />
                  <span className="zp-text-primary truncate">{bookmarkJob.message}</span>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleStartBookmarkJob('import')}
                    className="zp-accent-bg flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    Importar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartBookmarkJob('export')}
                    className="zp-elevated zp-border zp-text-primary zp-hover flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-semibold cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5 shrink-0" />
                    Exportar
                  </button>
                </div>
              )}
            </section>

            {/* Regras por Domínio & Coleções Públicas */}
            <section className="zp-card zp-border flex flex-col gap-2 rounded-xl border p-3">
              <span className="zp-text-primary text-xs font-semibold">
                Automação & Compartilhamento
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRuleInitialDomain('');
                    setShowDomainRules(true);
                  }}
                  className="zp-elevated zp-border zp-text-primary zp-hover flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-medium cursor-pointer"
                >
                  <Sparkles className="zp-accent-text h-3.5 w-3.5 shrink-0" />
                  <span>Regras</span>
                  <span className="rounded bg-emerald-500/15 px-1 py-0.2 text-[8px] font-bold uppercase text-emerald-400">
                    Novo
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPublicCollections(true)}
                  className="zp-elevated zp-border zp-text-primary zp-hover flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-medium cursor-pointer"
                >
                  <Share2 className="zp-accent-text h-3.5 w-3.5 shrink-0" />
                  <span>Coleções</span>
                  <span className="zp-accent-soft zp-accent-text rounded px-1 py-0.2 text-[8px] font-bold uppercase">
                    Beta
                  </span>
                </button>
              </div>
            </section>

            {/* Sincronização Automática Bidirecional */}
            <section className="zp-card zp-border flex flex-col gap-2.5 rounded-xl border p-3">
              <div className="flex items-center justify-between">
                <span className="zp-text-primary text-xs font-semibold">
                  Sincronização Automática
                </span>
                <span className="zp-accent-soft zp-accent-text rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase">
                  Beta
                </span>
              </div>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <div className="min-w-0">
                  <p className="zp-text-primary text-[11px] font-medium">
                    Favoritos do ZLink → Navegador
                  </p>
                  <p className="zp-text-muted text-[10px]">
                    Espelha links com ★ na pasta ZLink e subpastas.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={syncPrefs.syncZLinkToBrowser}
                  onChange={(e) =>
                    void updateSyncPref({ syncZLinkToBrowser: e.target.checked })
                  }
                  className="h-4 w-4 accent-indigo-500 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <div className="min-w-0">
                  <p className="zp-text-primary text-[11px] font-medium">
                    Navegador → ZLink
                  </p>
                  <p className="zp-text-muted text-[10px]">
                    Envia novos favoritos e edições do navegador ao ZLink.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={syncPrefs.syncBrowserToZLink}
                  onChange={(e) =>
                    void updateSyncPref({ syncBrowserToZLink: e.target.checked })
                  }
                  className="h-4 w-4 accent-indigo-500 cursor-pointer"
                />
              </label>
            </section>

            {/* Versão Web, Feedback e Links Legais */}
            <section className="zp-card zp-border flex flex-col gap-2.5 rounded-xl border p-3">
              <div className="flex items-center justify-between">
                <span className="zp-text-primary flex items-center gap-1.5 text-xs font-semibold">
                  <Globe className="h-3.5 w-3.5" /> ZLink Web & Suporte
                </span>
                <button
                  type="button"
                  onClick={() => handleOpen('https://link.znoque.com.br')}
                  className="zp-accent-text flex items-center gap-1 text-[11px] font-medium hover:underline cursor-pointer"
                >
                  Abrir Web <ExternalLink className="h-3 w-3" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowFeedback(true)}
                className="zp-elevated zp-border zp-text-primary zp-hover flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-medium cursor-pointer"
              >
                <MessageSquarePlus className="zp-accent-text h-3.5 w-3.5" />
                Enviar sugestão ou relatar bug
              </button>

              <div className="zp-text-muted flex items-center justify-center gap-3 pt-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => handleOpen('https://link.znoque.com.br/privacidade')}
                  className="hover:underline cursor-pointer"
                >
                  Privacidade
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => handleOpen('https://link.znoque.com.br/termos')}
                  className="hover:underline cursor-pointer"
                >
                  Termos
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => handleOpen('https://link.znoque.com.br/ajuda')}
                  className="hover:underline cursor-pointer"
                >
                  Ajuda
                </button>
              </div>

              {IS_DEV_MODE && (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setApiUrlState(DEFAULT_API_URL);
                      void setApiBaseUrl(DEFAULT_API_URL);
                    }}
                    className={`flex-1 rounded border px-2 py-1 text-[11px] cursor-pointer ${
                      apiUrl === DEFAULT_API_URL
                        ? 'zp-accent-soft zp-accent-text border-indigo-500/50 font-medium'
                        : 'zp-elevated zp-text-muted'
                    }`}
                  >
                    Produção
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setApiUrlState(LOCAL_API_URL);
                      void setApiBaseUrl(LOCAL_API_URL);
                    }}
                    className={`flex-1 rounded border px-2 py-1 text-[11px] cursor-pointer ${
                      apiUrl === LOCAL_API_URL
                        ? 'zp-accent-soft zp-accent-text border-indigo-500/50 font-medium'
                        : 'zp-elevated zp-text-muted'
                    }`}
                  >
                    Localhost:8080
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Modal de confirmação de exclusão */}
      {linkToDelete && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="zp-card zp-border w-full rounded-xl border p-4 shadow-2xl">
            <h3 className="zp-text-primary text-sm font-semibold">Excluir link?</h3>
            <p className="zp-text-muted mt-1 truncate text-xs">
              {linkToDelete.title || linkToDelete.url}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setLinkToDelete(null)}
                className="zp-elevated zp-border zp-text-muted flex-1 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast flutuante */}
      {toast && (
        <div className="pointer-events-none absolute right-3 bottom-14 left-3 rounded-lg bg-slate-900/95 px-3 py-2 text-center text-xs font-medium text-white shadow-lg ring-1 ring-white/10">
          {toast}
        </div>
      )}

      {/* Barra de navegação inferior estilo Bitwarden */}
      <nav className="zp-card zp-border grid grid-cols-4 border-t">
        {(
          [
            { id: 'tab', label: 'Aba', icon: Home },
            { id: 'all', label: 'Todos', icon: List },
            { id: 'categories', label: 'Pastas', icon: Folder },
            { id: 'settings', label: 'Ajustes', icon: Settings },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = nav === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setNav(id)}
              className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition cursor-pointer ${
                active ? 'zp-accent-text' : 'zp-text-muted'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
