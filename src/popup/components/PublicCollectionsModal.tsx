import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Pencil,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import {
  importPublicCollection,
  listPublicCollections,
  publishPublicCollection,
  unpublishPublicCollection,
} from '../../shared/api';
import { getApiBaseUrl } from '../../shared/storage';
import type { PublicCollectionSummary } from '../../shared/types';

interface PublicCollectionsModalProps {
  existingCategories: string[];
  onClose: () => void;
  onImported: () => Promise<void>;
  onToast: (msg: string) => void;
  onOpenUrl: (url: string) => void;
}

export function extractPublicSlug(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\/c\/([a-zA-Z0-9_-]+)/);
  if (match?.[1]) return match[1];
  if (/^[a-zA-Z0-9_-]+$/.test(trimmed)) return trimmed;
  return null;
}

type ExpiryOption = 'none' | '24h' | '7d' | '30d';

function computeExpiresAt(opt: ExpiryOption): string | null {
  if (opt === 'none') return null;
  const hours = opt === '24h' ? 24 : opt === '7d' ? 24 * 7 : 24 * 30;
  return new Date(Date.now() + hours * 3_600_000).toISOString();
}

export function PublicCollectionsModal({
  existingCategories,
  onClose,
  onImported,
  onToast,
  onOpenUrl,
}: PublicCollectionsModalProps) {
  const [collections, setCollections] = useState<PublicCollectionSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [importInput, setImportInput] = useState('');
  const [importing, setImporting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState('');
  const [title, setTitle] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [description, setDescription] = useState('');
  const [expiry, setExpiry] = useState<ExpiryOption>('none');
  const [publishing, setPublishing] = useState(false);

  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [webBaseUrl, setWebBaseUrl] = useState('https://link.znoque.com.br');
  const [itemToDelete, setItemToDelete] = useState<PublicCollectionSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [list, apiUrl] = await Promise.all([
          listPublicCollections(),
          getApiBaseUrl(),
        ]);
        setCollections(list);
        setWebBaseUrl(
          apiUrl.includes('localhost') ? 'http://localhost:4200' : 'https://link.znoque.com.br',
        );
      } catch {
        setError('Não foi possível carregar suas coleções públicas.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filteredCollections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return collections;
    return collections.filter(
      (c) =>
        c.title?.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q),
    );
  }, [collections, query]);

  const limitReached = !editingId && collections.length >= 3;

  function startEdit(item: PublicCollectionSummary) {
    setEditingId(item.id);
    setCategory(item.category);
    setTitle(item.title ?? '');
    setCustomSlug(item.slug);
    setDescription(item.description ?? '');
    setExpiry('none');
    setError(null);
  }

  function resetForm() {
    setEditingId(null);
    setCategory('');
    setTitle('');
    setCustomSlug('');
    setDescription('');
    setExpiry('none');
    setError(null);
  }

  async function handleImport(e: FormEvent) {
    e.preventDefault();
    const slug = extractPublicSlug(importInput);
    if (!slug) {
      setError('Informe uma URL válida (ex: https://link.znoque.com.br/c/slug) ou o slug.');
      return;
    }
    setError(null);
    setImporting(true);
    try {
      const res = await importPublicCollection(slug);
      setImportInput('');
      await onImported();
      onToast(`${res.imported} link(s) importado(s) (${res.skipped} já existia(m)).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao importar coleção pública.');
    } finally {
      setImporting(false);
    }
  }

  async function handlePublish(e: FormEvent) {
    e.preventDefault();
    if (!category.trim()) return;
    setError(null);
    setPublishing(true);
    try {
      const created = await publishPublicCollection({
        category: category.trim(),
        title: title.trim() || undefined,
        customSlug: customSlug.trim() || undefined,
        description: description.trim() || undefined,
        expiresAt: computeExpiresAt(expiry),
      });
      setCollections((prev) => [
        created,
        ...prev.filter((c) => c.id !== created.id),
      ]);
      const wasEditing = Boolean(editingId);
      resetForm();
      onToast(wasEditing ? 'Coleção atualizada!' : 'Coleção publicada!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao publicar coleção.');
    } finally {
      setPublishing(false);
    }
  }

  async function confirmUnpublish() {
    if (!itemToDelete) return;
    setDeleting(true);
    try {
      await unpublishPublicCollection(itemToDelete.id);
      setCollections((prev) => prev.filter((c) => c.id !== itemToDelete.id));
      if (editingId === itemToDelete.id) resetForm();
      setItemToDelete(null);
      onToast('Coleção despublicada.');
    } catch {
      onToast('Erro ao despublicar coleção.');
    } finally {
      setDeleting(false);
    }
  }

  async function handleCopyLink(item: PublicCollectionSummary) {
    const url = `${webBaseUrl}/c/${item.slug}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1500);
    onToast('Link público copiado!');
  }

  return (
    <div className="zp-bg relative flex h-full flex-col">
      <div className="zp-card zp-border flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <Share2 className="zp-accent-text h-4 w-4" />
          <h2 className="zp-text-primary text-sm font-semibold">Coleções Públicas</h2>
          <span className="zp-accent-soft zp-accent-text rounded px-1.5 py-0.5 text-[9px] font-bold uppercase">
            Beta
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="zp-text-muted zp-hover rounded-lg p-1.5 cursor-pointer"
          title="Fechar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5">
        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
            {error}
          </div>
        )}

        {/* Importar coleção pública por URL ou slug */}
        <form
          onSubmit={handleImport}
          className="zp-card zp-border flex flex-col gap-2 rounded-xl border p-3"
        >
          <span className="zp-text-muted text-[10px] font-semibold uppercase tracking-wider">
            Importar coleção pública
          </span>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={importInput}
              onChange={(e) => setImportInput(e.target.value)}
              placeholder="Cole a URL (/c/...) ou slug"
              className="zp-elevated zp-border zp-text-primary min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={importing || !importInput.trim()}
              className="zp-accent-bg flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {importing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Importar
            </button>
          </div>
        </form>

        {/* Compartilhar / Editar pasta */}
        <form
          onSubmit={handlePublish}
          className="zp-card zp-border flex flex-col gap-2 rounded-xl border p-3"
        >
          <div className="flex items-center justify-between">
            <span className="zp-text-muted text-[10px] font-semibold uppercase tracking-wider">
              {editingId ? 'Editar coleção' : 'Compartilhar pasta'}
            </span>
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="zp-accent-text text-[11px] font-medium hover:underline cursor-pointer"
              >
                Cancelar
              </button>
            ) : (
              <span className="zp-text-muted text-[10px]">
                {collections.length}/3 no plano gratuito
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              required
              disabled={limitReached || Boolean(editingId)}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-2 py-1.5 text-xs outline-none focus:border-indigo-500 disabled:opacity-50"
            >
              <option value="">Pasta...</option>
              {existingCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              disabled={limitReached}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título público"
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500 disabled:opacity-50"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              disabled={limitReached}
              value={customSlug}
              onChange={(e) => setCustomSlug(e.target.value)}
              placeholder="Slug (opcional)"
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500 disabled:opacity-50"
            />
            <select
              disabled={limitReached}
              value={expiry}
              onChange={(e) => setExpiry(e.target.value as ExpiryOption)}
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-2 py-1.5 text-xs outline-none focus:border-indigo-500 disabled:opacity-50"
            >
              <option value="none">Sem expiração</option>
              <option value="24h">24 horas</option>
              <option value="7d">7 dias</option>
              <option value="30d">30 dias</option>
            </select>
          </div>

          <input
            type="text"
            disabled={limitReached}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descrição breve (opcional)"
            className="zp-elevated zp-border zp-text-primary rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500 disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={publishing || !category || limitReached}
            className="zp-elevated zp-border zp-text-primary zp-hover flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {publishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Share2 className="zp-accent-text h-3.5 w-3.5" />
            )}
            {limitReached
              ? 'Limite de 3 coleções atingido'
              : editingId
                ? 'Salvar alterações'
                : 'Publicar pasta'}
          </button>
        </form>

        {/* Minhas coleções publicadas + busca */}
        <div className="flex flex-col gap-2">
          <span className="zp-text-muted px-1 text-[10px] font-semibold uppercase tracking-wider">
            Minhas coleções ({filteredCollections.length})
          </span>

          {collections.length > 0 && (
            <div className="zp-card zp-border flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5">
              <Search className="zp-text-muted h-3.5 w-3.5 shrink-0" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por título, pasta ou slug..."
                className="zp-text-primary w-full bg-transparent text-xs outline-none"
              />
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-5">
              <Loader2 className="zp-accent-text h-5 w-5 animate-spin" />
            </div>
          ) : filteredCollections.length === 0 ? (
            <p className="zp-text-muted py-4 text-center text-xs">
              Nenhuma coleção encontrada.
            </p>
          ) : (
            filteredCollections.map((item) => (
              <div
                key={item.id}
                className="zp-card zp-border flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="zp-text-primary truncate text-xs font-semibold">
                    {item.title || item.category}
                  </p>
                  <p className="zp-text-muted truncate text-[10px]">
                    /c/{item.slug} • {item.category}
                  </p>
                  {item.expiresAt && (
                    <p className="text-[10px] text-amber-400">
                      Até {new Date(item.expiresAt).toLocaleDateString('pt-BR')}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyLink(item)}
                    className="zp-text-muted zp-hover rounded p-1 cursor-pointer"
                    title="Copiar link público"
                  >
                    {copiedId === item.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenUrl(`${webBaseUrl}/c/${item.slug}`)}
                    className="zp-text-muted zp-hover rounded p-1 cursor-pointer"
                    title="Abrir página pública"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="zp-text-muted zp-hover rounded p-1 cursor-pointer"
                    title="Editar coleção"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setItemToDelete(item)}
                    className="zp-text-muted rounded p-1 hover:text-red-400 cursor-pointer"
                    title="Despublicar"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {itemToDelete && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="zp-card zp-border w-full rounded-xl border p-4 shadow-2xl">
            <h3 className="zp-text-primary text-sm font-semibold">Despublicar coleção?</h3>
            <p className="zp-text-muted mt-1 truncate text-xs">
              {itemToDelete.title || itemToDelete.category} (/c/{itemToDelete.slug})
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setItemToDelete(null)}
                className="zp-elevated zp-border zp-text-muted flex-1 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmUnpublish()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Despublicar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
