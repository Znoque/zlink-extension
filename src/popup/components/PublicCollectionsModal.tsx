import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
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

  const [category, setCategory] = useState('');
  const [title, setTitle] = useState('');
  const [publishing, setPublishing] = useState(false);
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
      });
      setCollections((prev) => [
        created,
        ...prev.filter((c) => c.id !== created.id),
      ]);
      setCategory('');
      setTitle('');
      onToast('Coleção publicada!');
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
          <p className="zp-text-muted text-[11px]">
            Cole a URL de uma coleção (<code>/c/...</code>) para importar os links direto para sua conta.
          </p>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={importInput}
              onChange={(e) => setImportInput(e.target.value)}
              placeholder="https://link.znoque.com.br/c/..."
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

        {/* Compartilhar uma pasta */}
        <form
          onSubmit={handlePublish}
          className="zp-card zp-border flex flex-col gap-2 rounded-xl border p-3"
        >
          <div className="flex items-center justify-between">
            <span className="zp-text-muted text-[10px] font-semibold uppercase tracking-wider">
              Compartilhar pasta
            </span>
            <span className="zp-text-muted text-[10px]">
              {collections.length}/3 no plano gratuito
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              required
              disabled={collections.length >= 3}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-2 py-1.5 text-xs outline-none focus:border-indigo-500 disabled:opacity-50"
            >
              <option value="">Selecione a pasta...</option>
              {existingCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              disabled={collections.length >= 3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título público (opcional)"
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500 disabled:opacity-50"
            />
          </div>
          <button
            type="submit"
            disabled={publishing || !category || collections.length >= 3}
            className="zp-elevated zp-border zp-text-primary zp-hover flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {publishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Share2 className="zp-accent-text h-3.5 w-3.5" />
            )}
            {collections.length >= 3 ? 'Limite de 3 coleções atingido' : 'Publicar pasta'}
          </button>
        </form>

        {/* Minhas coleções publicadas */}
        <div className="flex flex-col gap-1.5">
          <span className="zp-text-muted px-1 text-[10px] font-semibold uppercase tracking-wider">
            Minhas coleções ({collections.length})
          </span>

          {loading ? (
            <div className="flex justify-center py-5">
              <Loader2 className="zp-accent-text h-5 w-5 animate-spin" />
            </div>
          ) : collections.length === 0 ? (
            <p className="zp-text-muted py-4 text-center text-xs">
              Nenhuma coleção publicada ainda.
            </p>
          ) : (
            collections.map((item) => (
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
