import { useCallback, useEffect, useMemo, useState } from 'react';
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
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Star,
  Sun,
  Trash2,
} from 'lucide-react';
import { createLink, deleteLink, listLinks, updateLink } from '../shared/api';
import {
  DEFAULT_API_URL,
  LOCAL_API_URL,
  clearSession,
  getApiBaseUrl,
  getAppearance,
  getCachedLinks,
  getSession,
  setApiBaseUrl,
  setAppearance,
  setCachedLinks,
} from '../shared/storage';
import {
  PRIMARY_OPTIONS,
  SURFACE_OPTIONS,
  applyAppearance,
} from '../shared/theme';
import type { AppearancePrefs, LinkResponse, SessionData } from '../shared/types';
import { AuthView } from './components/AuthView';
import { Favicon } from './components/Favicon';
import { LinkForm } from './components/LinkForm';
import { Logo } from './components/Logo';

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

function flattenBookmarks(
  nodes: chrome.bookmarks.BookmarkTreeNode[],
  folderName = '',
): Array<{ title: string; url: string; category?: string }> {
  const result: Array<{ title: string; url: string; category?: string }> = [];
  for (const node of nodes) {
    if (node.url && /^https?:\/\//i.test(node.url)) {
      result.push({
        title: node.title || node.url,
        url: node.url,
        category: folderName || undefined,
      });
    }
    if (node.children) {
      const nextFolder = node.title && node.id !== '0' ? node.title : folderName;
      result.push(...flattenBookmarks(node.children, nextFolder));
    }
  }
  return result;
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
  const [nav, setNav] = useState<NavTab>('tab');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [editingLink, setEditingLink] = useState<Partial<LinkResponse> | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savingCurrent, setSavingCurrent] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [apiUrl, setApiUrlState] = useState(DEFAULT_API_URL);
  const [importProgress, setImportProgress] = useState<string | null>(null);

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
      const [prefs, savedSession, cached, url] = await Promise.all([
        getAppearance(),
        getSession(),
        getCachedLinks(),
        getApiBaseUrl(),
      ]);

      setAppearanceState(prefs);
      applyAppearance(prefs);
      setApiUrlState(url);
      setLinks(cached);
      setSession(savedSession);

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
      };
      chrome.storage.onChanged.addListener(listener);
      return () => chrome.storage.onChanged.removeListener(listener);
    }
  }, [loadLinks]);

  async function updateAppearancePref(patch: Partial<AppearancePrefs>) {
    const next = { ...appearance, ...patch };
    setAppearanceState(next);
    applyAppearance(next);
    await setAppearance(next);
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
      });
      const next = links.map((l) => (l.id === link.id ? updatedItem : l));
      setLinks(next);
      await setCachedLinks(next);
    } catch {
      showToast('Não foi possível atualizar favorito.');
    }
  }

  async function handleDelete(link: LinkResponse) {
    try {
      await deleteLink(link.id);
      const next = links.filter((l) => l.id !== link.id);
      setLinks(next);
      await setCachedLinks(next);
      showToast('Link removido.');
    } catch {
      showToast('Erro ao remover link.');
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

  async function handleImportBookmarks() {
    if (typeof chrome === 'undefined' || !chrome.bookmarks?.getTree) {
      showToast('API de favoritos disponível apenas na extensão.');
      return;
    }

    setImportProgress('Lendo favoritos do navegador...');
    try {
      const tree = await chrome.bookmarks.getTree();
      const all = flattenBookmarks(tree);
      const existingUrls = new Set(links.map((l) => l.url));
      const toImport = all.filter((b) => !existingUrls.has(b.url));

      if (toImport.length === 0) {
        setImportProgress(null);
        showToast('Todos os favoritos já estão no ZLink!');
        return;
      }

      let imported = 0;
      for (let i = 0; i < toImport.length; i++) {
        const item = toImport[i];
        setImportProgress(`Importando ${i + 1} de ${toImport.length}...`);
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

      setImportProgress(null);
      await loadLinks();
      showToast(`${imported} favorito(s) importado(s)!`);
    } catch {
      setImportProgress(null);
      showToast('Erro ao ler favoritos do navegador.');
    }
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

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of links) {
      const cat = l.category?.trim() || 'Sem pasta';
      map.set(cat, (map.get(cat) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [links]);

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
    return links.filter((l) => {
      if (nav === 'categories' && selectedCategory) {
        const cat = l.category?.trim() || 'Sem pasta';
        if (cat !== selectedCategory) return false;
      }
      if ((nav === 'all' || q) && onlyFavorites && !l.favorite) {
        return false;
      }
      if ((nav === 'all' || q) && selectedTag) {
        const hasTag = l.tags?.some((t) => t.toLowerCase() === selectedTag.toLowerCase());
        if (!hasTag) return false;
      }
      if (!q) return true;
      return (
        l.title?.toLowerCase().includes(q) ||
        l.url.toLowerCase().includes(q) ||
        l.category?.toLowerCase().includes(q) ||
        l.tags?.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [links, search, nav, selectedCategory, onlyFavorites, selectedTag]);

  const favoriteLinks = useMemo(() => links.filter((l) => l.favorite), [links]);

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
          setEditingLink(null);
          showToast(isNew ? 'Link salvo!' : 'Link atualizado!');
        }}
      />
    );
  }

  const renderLinkRow = (link: LinkResponse) => (
    <div
      key={link.id}
      className="zp-card zp-border zp-hover group flex items-center gap-2.5 rounded-lg border px-2.5 py-2 transition"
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
          onClick={() => void handleDelete(link)}
          className="zp-text-muted rounded p-1 hover:text-red-400 cursor-pointer"
          title="Excluir"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );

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
      <main className="flex-1 overflow-y-auto p-3">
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

                  {currentTabMatch ? (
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
                        className="zp-elevated zp-border zp-text-primary rounded-lg border px-2.5 py-2 text-xs font-medium cursor-pointer"
                        title="Salvar com categoria/tags"
                      >
                        Detalhar
                      </button>
                    </div>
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
                {favoriteLinks.slice(0, 6).map(renderLinkRow)}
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
                links.slice(0, 8).map(renderLinkRow)
              )}
            </section>
          </div>
        )}

        {(nav === 'all' || (nav === 'tab' && search.trim())) && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-1">
              <span className="zp-text-muted text-[10px] font-semibold uppercase tracking-wider">
                {search.trim()
                  ? `Resultados (${filteredLinks.length})`
                  : `Todos os links (${filteredLinks.length})`}
              </span>
              <button
                type="button"
                onClick={() => void loadLinks()}
                className="zp-text-muted zp-hover rounded p-1 cursor-pointer"
                title="Atualizar"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingLinks ? 'animate-spin' : ''}`} />
              </button>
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
                filteredLinks.map(renderLinkRow)
              )}
            </div>
          </div>
        )}

        {nav === 'categories' && !search.trim() && (
          <div className="flex flex-col gap-2">
            {selectedCategory ? (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className="zp-accent-text self-start text-xs font-medium hover:underline cursor-pointer"
                >
                  ← Todas as pastas
                </button>
                <h2 className="zp-text-primary px-1 text-sm font-semibold">
                  {selectedCategory}
                </h2>
                <div className="flex flex-col gap-1.5">
                  {filteredLinks.map(renderLinkRow)}
                </div>
              </>
            ) : (
              <>
                <span className="zp-text-muted px-1 text-[10px] font-semibold uppercase tracking-wider">
                  Pastas / Categorias ({categories.length})
                </span>
                {categories.map(([cat, count]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className="zp-card zp-border zp-hover flex items-center justify-between rounded-lg border px-3 py-2.5 text-left cursor-pointer"
                  >
                    <span className="zp-text-primary flex items-center gap-2 text-xs font-medium">
                      <Folder className="zp-accent-text h-4 w-4" />
                      {cat}
                    </span>
                    <span className="zp-text-muted text-xs">{count}</span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}

        {nav === 'settings' && (
          <div className="flex flex-col gap-3">
            {/* Conta */}
            <section className="zp-card zp-border flex items-center justify-between rounded-xl border p-3">
              <div className="min-w-0">
                <p className="zp-text-primary truncate text-xs font-semibold">
                  {session.user.name}
                </p>
                <p className="zp-text-muted truncate text-[11px]">{session.user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex items-center gap-1 rounded-lg border border-red-500/40 px-2.5 py-1.5 text-[11px] font-medium text-red-400 hover:bg-red-500/10 cursor-pointer"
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
                  className="zp-elevated zp-border zp-text-primary flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                >
                  {appearance.theme === 'dark' ? (
                    <>
                      <Sun className="h-3.5 w-3.5 text-amber-400" /> Claro
                    </>
                  ) : (
                    <>
                      <Moon className="h-3.5 w-3.5 text-indigo-400" /> Escuro
                    </>
                  )}
                </button>
              </div>

              <div>
                <p className="zp-text-muted mb-1.5 text-[10px] font-medium uppercase">
                  Cor de destaque
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {PRIMARY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.label}
                      onClick={() => void updateAppearancePref({ primary: opt.id })}
                      className={`h-5 w-5 rounded-full border-2 cursor-pointer ${
                        appearance.primary === opt.id
                          ? 'scale-110 border-white'
                          : 'border-transparent opacity-80'
                      }`}
                      style={{ backgroundColor: opt.swatch }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <p className="zp-text-muted mb-1.5 text-[10px] font-medium uppercase">
                  Superfície
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SURFACE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.label}
                      onClick={() => void updateAppearancePref({ surface: opt.id })}
                      className={`h-5 w-5 rounded-full border-2 cursor-pointer ${
                        appearance.surface === opt.id
                          ? 'scale-110 border-white'
                          : 'border-transparent opacity-80'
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

            {/* Importar favoritos */}
            <section className="zp-card zp-border flex flex-col gap-2 rounded-xl border p-3">
              <span className="zp-text-primary text-xs font-semibold">
                Favoritos do Navegador
              </span>
              <p className="zp-text-muted text-[11px]">
                Importa seus favoritos salvos na barra e pastas deste navegador para o ZLink.
              </p>
              <button
                type="button"
                disabled={Boolean(importProgress)}
                onClick={() => void handleImportBookmarks()}
                className="zp-accent-bg flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
              >
                {importProgress ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {importProgress}
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    Importar favoritos agora
                  </>
                )}
              </button>
            </section>

            {/* Servidor / Web */}
            <section className="zp-card zp-border flex flex-col gap-2 rounded-xl border p-3">
              <div className="flex items-center justify-between">
                <span className="zp-text-primary flex items-center gap-1.5 text-xs font-semibold">
                  <Globe className="h-3.5 w-3.5" /> Servidor da API
                </span>
                <button
                  type="button"
                  onClick={() => handleOpen('https://link.znoque.com.br')}
                  className="zp-accent-text flex items-center gap-1 text-[11px] hover:underline cursor-pointer"
                >
                  Abrir Web <ExternalLink className="h-3 w-3" />
                </button>
              </div>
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
            </section>
          </div>
        )}
      </main>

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
              onClick={() => {
                setNav(id);
                if (id !== 'categories') setSelectedCategory(null);
              }}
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
