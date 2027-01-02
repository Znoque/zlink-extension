import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Check, ChevronDown, Loader2, Sparkles, Star, X } from 'lucide-react';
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
  const [faviconUrl, setFaviconUrl] = useState(initial?.faviconUrl ?? '');
  const [category, setCategory] = useState(initial?.category ?? '');
  const [showCatDropdown, setShowCatDropdown] = useState(false);

  const [selectedTags, setSelectedTags] = useState<string[]>(() =>
    (initial?.tags ?? []).map((t) => t.trim()).filter(Boolean),
  );
  const [tagDraft, setTagDraft] = useState('');
  const [showTagDropdown, setShowTagDropdown] = useState(false);

  const [description, setDescription] = useState(initial?.description ?? '');
  const [favorite, setFavorite] = useState(Boolean(initial?.favorite));
  const [loading, setLoading] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredCategories = useMemo(() => {
    const q = category.trim().toLowerCase();
    return existingCategories.filter(
      (c) => !q || c.toLowerCase().includes(q),
    );
  }, [existingCategories, category]);

  const suggestedTags = useMemo(() => {
    const q = tagDraft.trim().toLowerCase();
    return existingTags.filter(
      (t) =>
        !selectedTags.some((s) => s.toLowerCase() === t.toLowerCase()) &&
        (!q || t.toLowerCase().includes(q)),
    );
  }, [existingTags, selectedTags, tagDraft]);

  function addTag(raw: string) {
    const clean = raw.replace(/^#/, '').trim();
    if (!clean) return;
    if (!selectedTags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setSelectedTags((prev) => [...prev, clean]);
    }
    setTagDraft('');
  }

  function removeTag(tag: string) {
    setSelectedTags((prev) => prev.filter((t) => t !== tag));
  }

  function handleTagKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (tagDraft.trim()) {
        addTag(tagDraft);
      }
    } else if (e.key === 'Backspace' && !tagDraft && selectedTags.length > 0) {
      setSelectedTags((prev) => prev.slice(0, -1));
    }
  }

  async function handleFetchMeta() {
    if (!url.trim()) return;
    setPreviewing(true);
    setError(null);
    try {
      const meta = await previewLink(url.trim());
      if (meta.title) setTitle(meta.title);
      if (meta.description) setDescription(meta.description);
      if (meta.faviconUrl && !faviconUrl.trim()) setFaviconUrl(meta.faviconUrl);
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

    const pendingTag = tagDraft.replace(/^#/, '').trim();
    const finalTags = pendingTag && !selectedTags.some((t) => t.toLowerCase() === pendingTag.toLowerCase())
      ? [...selectedTags, pendingTag]
      : selectedTags;

    try {
      const payload = {
        url: url.trim(),
        title: title.trim() || undefined,
        category: category.trim() || undefined,
        description: description.trim() || undefined,
        tags: finalTags,
        favorite,
        faviconUrl: faviconUrl.trim() || undefined,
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
          {url.trim() && (
            <Favicon src={faviconUrl.trim() || initial?.faviconUrl} url={url.trim()} size={20} />
          )}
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

      {/* Corpo rolável compacto */}
      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3.5">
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
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="zp-text-muted text-[11px] font-medium">Título</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título da página"
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="zp-text-muted text-[11px] font-medium">
              Favicon personalizado (URL opcional)
            </span>
            <input
              type="url"
              value={faviconUrl}
              onChange={(e) => setFaviconUrl(e.target.value)}
              placeholder="https://.../icone.png"
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
            />
          </label>
        </div>

        {/* Categoria (combobox compacto) e Tags (chips selecionados + autocomplete) */}
        <div className="zp-card zp-border flex flex-col gap-2.5 rounded-xl border p-3">
          <div className="relative flex flex-col gap-1">
            <span className="zp-text-muted text-[11px] font-medium">Categoria / Pasta</span>
            <div
              className="zp-elevated zp-border flex items-center rounded-lg border transition"
              style={showCatDropdown ? { borderColor: 'var(--zp-accent)' } : undefined}
            >
              <input
                type="text"
                value={category}
                onFocus={() => setShowCatDropdown(true)}
                onBlur={() => setTimeout(() => setShowCatDropdown(false), 150)}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setShowCatDropdown(true);
                }}
                placeholder="Ex: Trabalho ou Pasta/Subpasta"
                className="zp-text-primary w-full bg-transparent px-3 py-1.5 text-xs outline-none"
              />
              {category && (
                <button
                  type="button"
                  onClick={() => setCategory('')}
                  className="zp-text-muted px-1.5 hover:opacity-80 cursor-pointer"
                  title="Limpar"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
              {existingCategories.length > 0 && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setShowCatDropdown((v) => !v);
                  }}
                  className="zp-text-muted px-2 py-1.5 hover:opacity-80 cursor-pointer"
                  title="Selecionar pasta existente"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      showCatDropdown ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              )}
            </div>

            {showCatDropdown && filteredCategories.length > 0 && (
              <div className="zp-card zp-border absolute top-full right-0 left-0 z-20 mt-1.5 max-h-44 overflow-y-auto rounded-xl border shadow-xl">
                {filteredCategories.map((cat) => {
                  const isSelected = cat === category;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setCategory(cat);
                        setShowCatDropdown(false);
                      }}
                      className={`zp-dropdown-item flex w-full items-center justify-between gap-2 border-b border-[var(--zp-border)]/40 px-3 py-2 text-left text-xs transition last:border-b-0 cursor-pointer ${
                        isSelected
                          ? 'zp-dropdown-selected zp-accent-soft zp-accent-text font-semibold'
                          : 'zp-text-primary zp-hover'
                      }`}
                    >
                      <span className="truncate">{cat}</span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="relative flex flex-col gap-1">
            <span className="zp-text-muted text-[11px] font-medium">Tags</span>
            <div className="zp-elevated zp-border flex flex-wrap items-center gap-1 rounded-lg border px-2 py-1.5 focus-within:border-indigo-500">
              {selectedTags.map((tag) => (
                <span
                  key={tag}
                  className="zp-accent-soft zp-accent-text flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    className="hover:opacity-75 cursor-pointer"
                    title="Remover tag"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={tagDraft}
                onFocus={() => setShowTagDropdown(true)}
                onBlur={() => setTimeout(() => setShowTagDropdown(false), 150)}
                onChange={(e) => {
                  setTagDraft(e.target.value);
                  setShowTagDropdown(true);
                }}
                onKeyDown={handleTagKeyDown}
                placeholder={selectedTags.length === 0 ? 'Digite e pressione Enter...' : 'Adicionar...'}
                className="zp-text-primary min-w-[90px] flex-1 bg-transparent px-1 py-0.5 text-xs outline-none"
              />
            </div>

            {showTagDropdown && suggestedTags.length > 0 && (
              <div className="zp-card zp-border absolute top-full right-0 left-0 z-20 mt-1.5 max-h-36 overflow-y-auto rounded-xl border shadow-xl">
                {suggestedTags.slice(0, 25).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      addTag(tag);
                    }}
                    className="zp-dropdown-item zp-text-primary zp-hover flex w-full items-center border-b border-[var(--zp-border)]/40 px-3 py-2 text-left text-xs transition last:border-b-0 cursor-pointer"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="zp-card zp-border flex flex-1 flex-col rounded-xl border p-3">
          <label className="flex flex-1 flex-col gap-1">
            <span className="zp-text-muted text-[11px] font-medium">Descrição / Notas</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Adicione anotações sobre este link..."
              className="zp-elevated zp-border zp-text-primary min-h-[68px] flex-1 resize-none rounded-lg border px-3 py-1.5 text-xs leading-relaxed outline-none focus:border-indigo-500"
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
