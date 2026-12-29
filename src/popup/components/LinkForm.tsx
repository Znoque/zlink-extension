import { useState, type FormEvent } from 'react';
import { Loader2, Sparkles, Star, X } from 'lucide-react';
import { createLink, previewLink, updateLink } from '../../shared/api';
import type { LinkResponse } from '../../shared/types';
import { Favicon } from './Favicon';

interface LinkFormProps {
  initial?: Partial<LinkResponse>;
  existingCategories: string[];
  existingTags: string[];
  onSaved: (link: LinkResponse, isNew: boolean) => void;
  onCancel: () => void;
}

export function LinkForm({
  initial,
  existingCategories,
  existingTags,
  onSaved,
  onCancel,
}: LinkFormProps) {
  const isEditing = Boolean(initial?.id);
  const [url, setUrl] = useState(initial?.url ?? '');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [category, setCategory] = useState(initial?.category ?? '');
  const [tagsInput, setTagsInput] = useState((initial?.tags ?? []).join(', '));
  const [description, setDescription] = useState(initial?.description ?? '');
  const [favorite, setFavorite] = useState(Boolean(initial?.favorite));
  const [loading, setLoading] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedTags = tagsInput
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  function toggleTag(tag: string) {
    const exists = selectedTags.some((t) => t.toLowerCase() === tag.toLowerCase());
    const next = exists
      ? selectedTags.filter((t) => t.toLowerCase() !== tag.toLowerCase())
      : [...selectedTags, tag];
    setTagsInput(next.join(', '));
  }

  async function handleFetchMeta() {
    if (!url.trim()) return;
    setPreviewing(true);
    setError(null);
    try {
      const meta = await previewLink(url.trim());
      if (meta.title) setTitle(meta.title);
      if (meta.description) setDescription(meta.description);
    } catch {
      // ignora erro de preview opcional
    } finally {
      setPreviewing(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const payload = {
        url: url.trim(),
        title: title.trim() || undefined,
        category: category.trim() || undefined,
        description: description.trim() || undefined,
        tags: selectedTags,
        favorite,
      };

      const saved =
        isEditing && initial?.id
          ? await updateLink(initial.id, payload)
          : await createLink(payload);

      onSaved(saved, !isEditing);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar link.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="zp-bg flex h-full flex-col">
      {/* Cabeçalho fixo */}
      <div className="zp-card zp-border flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          {url.trim() && <Favicon src={initial?.faviconUrl} url={url.trim()} size={20} />}
          <h2 className="zp-text-primary text-sm font-semibold">
            {isEditing ? 'Editar link' : 'Salvar link no ZLink'}
          </h2>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setFavorite((f) => !f)}
            title={favorite ? 'Remover dos favoritos' : 'Marcar como favorito'}
            className={`zp-hover rounded-lg p-1.5 transition cursor-pointer ${
              favorite ? 'text-amber-400' : 'zp-text-muted'
            }`}
          >
            <Star className={`h-4 w-4 ${favorite ? 'fill-amber-400' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="zp-text-muted zp-hover rounded-lg p-1.5 cursor-pointer"
            title="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Corpo rolável com blocos organizados */}
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
        <div className="zp-card zp-border flex flex-col gap-2.5 rounded-xl border p-3">
          <label className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="zp-text-muted text-[11px] font-medium">URL *</span>
              <button
                type="button"
                onClick={() => void handleFetchMeta()}
                disabled={previewing || !url.trim()}
                className="zp-accent-text flex items-center gap-1 text-[11px] font-medium hover:underline disabled:opacity-50 cursor-pointer"
              >
                {previewing ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                Puxar metadados
              </button>
            </div>
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="zp-text-muted text-[11px] font-medium">Título</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título da página"
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
          </label>
        </div>

        {/* Categoria e Tags com chips clicáveis */}
        <div className="zp-card zp-border flex flex-col gap-3 rounded-xl border p-3">
          <div className="flex flex-col gap-1.5">
            <span className="zp-text-muted text-[11px] font-medium">Categoria / Pasta</span>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Digite ou selecione abaixo..."
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
            {existingCategories.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {existingCategories.map((cat) => {
                  const active = category.trim().toLowerCase() === cat.toLowerCase();
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(active ? '' : cat)}
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition cursor-pointer ${
                        active
                          ? 'zp-accent-soft zp-accent-text border-indigo-500/60'
                          : 'zp-elevated zp-border zp-text-muted hover:opacity-90'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="zp-text-muted text-[11px] font-medium">Tags (separadas por vírgula)</span>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Ex: dev, docs, trabalho"
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
            {existingTags.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {existingTags.map((tag) => {
                  const active = selectedTags.some(
                    (t) => t.toLowerCase() === tag.toLowerCase(),
                  );
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition cursor-pointer ${
                        active
                          ? 'zp-accent-soft zp-accent-text border-indigo-500/60'
                          : 'zp-elevated zp-border zp-text-muted hover:opacity-90'
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="zp-card zp-border flex flex-1 flex-col rounded-xl border p-3">
          <label className="flex flex-1 flex-col gap-1.5">
            <span className="zp-text-muted text-[11px] font-medium">Descrição / Notas</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Adicione anotações sobre este link..."
              className="zp-elevated zp-border zp-text-primary min-h-[72px] flex-1 resize-none rounded-lg border px-3 py-2 text-xs leading-relaxed outline-none focus:border-indigo-500"
            />
          </label>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
            {error}
          </div>
        )}
      </div>

      {/* Rodapé fixo */}
      <div className="zp-card zp-border flex gap-2 border-t px-4 py-3">
        <button
          type="button"
          onClick={onCancel}
          className="zp-elevated zp-border zp-text-muted flex-1 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={loading}
          className="zp-accent-bg flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {isEditing ? 'Salvar alterações' : 'Salvar link'}
        </button>
      </div>
    </form>
  );
}
