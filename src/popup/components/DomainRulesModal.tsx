import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Loader2, Pencil, Plus, Search, Sparkles, Star, Trash2, X } from 'lucide-react';
import {
  createDomainRule,
  deleteDomainRule,
  listDomainRules,
  updateDomainRule,
} from '../../shared/api';
import type { DomainRuleResponse } from '../../shared/types';

interface DomainRulesModalProps {
  initialDomain?: string;
  existingCategories: string[];
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function DomainRulesModal({
  initialDomain = '',
  existingCategories,
  onClose,
  onToast,
}: DomainRulesModalProps) {
  const [rules, setRules] = useState<DomainRuleResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [domainPattern, setDomainPattern] = useState(initialDomain);
  const [category, setCategory] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleToDelete, setRuleToDelete] = useState<DomainRuleResponse | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [query, setQuery] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [onlyFavRules, setOnlyFavRules] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ruleCategories = useMemo(
    () =>
      Array.from(
        new Set(rules.map((r) => r.category?.trim()).filter((c): c is string => Boolean(c))),
      ).sort(),
    [rules],
  );

  const filteredRules = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rules.filter((r) => {
      if (onlyFavRules && !r.favorite) return false;
      if (filterCat && (r.category?.trim() || '') !== filterCat) return false;
      if (!q) return true;
      return (
        r.domainPattern.toLowerCase().includes(q) ||
        r.category?.toLowerCase().includes(q) ||
        r.tags?.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [rules, query, filterCat, onlyFavRules]);

  useEffect(() => {
    void (async () => {
      try {
        const list = await listDomainRules();
        setRules(list);
      } catch {
        setError('Não foi possível carregar as regras.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function startEdit(rule: DomainRuleResponse) {
    setEditingRuleId(rule.id);
    setDomainPattern(rule.domainPattern);
    setCategory(rule.category ?? '');
    setTagsInput((rule.tags ?? []).join(', '));
    setFavorite(Boolean(rule.favorite));
    setError(null);
  }

  function cancelEdit() {
    setEditingRuleId(null);
    setDomainPattern('');
    setCategory('');
    setTagsInput('');
    setFavorite(false);
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!domainPattern.trim()) return;
    setError(null);
    setSaving(true);

    const tags = tagsInput
      .split(',')
      .map((t) => t.replace(/^#/, '').trim())
      .filter(Boolean);

    try {
      const payload = {
        domainPattern: domainPattern.trim(),
        category: category.trim() || undefined,
        tags,
        favorite,
      };
      if (editingRuleId) {
        const updated = await updateDomainRule(editingRuleId, payload);
        setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        cancelEdit();
        onToast('Regra atualizada!');
      } else {
        const created = await createDomainRule(payload);
        setRules((prev) => [created, ...prev]);
        cancelEdit();
        onToast('Regra criada!');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar regra.');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!ruleToDelete) return;
    setDeleting(true);
    try {
      await deleteDomainRule(ruleToDelete.id);
      setRules((prev) => prev.filter((r) => r.id !== ruleToDelete.id));
      setRuleToDelete(null);
      onToast('Regra removida.');
    } catch {
      onToast('Erro ao remover regra.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="zp-bg relative flex h-full flex-col">
      <div className="zp-card zp-border flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="zp-accent-text h-4 w-4" />
          <h2 className="zp-text-primary text-sm font-semibold">Regras por Domínio</h2>
          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-400">
            Novo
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
        <form
          onSubmit={handleSubmit}
          className="zp-card zp-border flex flex-col gap-2 rounded-xl border p-3"
        >
          <div className="flex items-center justify-between">
            <span className="zp-text-muted text-[10px] font-semibold uppercase tracking-wider">
              {editingRuleId ? 'Editar regra automática' : 'Nova regra automática'}
            </span>
            {editingRuleId && (
              <button
                type="button"
                onClick={cancelEdit}
                className="zp-accent-text text-[11px] font-medium hover:underline cursor-pointer"
              >
                Cancelar
              </button>
            )}
          </div>

          <input
            type="text"
            required
            value={domainPattern}
            onChange={(e) => setDomainPattern(e.target.value)}
            placeholder="Domínio (ex: youtube.com)"
            className="zp-elevated zp-border zp-text-primary rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              list="zlink-rule-cats"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Pasta (ex: Vídeos)"
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
            />
            <datalist id="zlink-rule-cats">
              {existingCategories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>

            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Tags (vírgula)"
              className="zp-elevated zp-border zp-text-primary rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <label className="flex items-center gap-2 text-[11px] cursor-pointer">
            <input
              type="checkbox"
              checked={favorite}
              onChange={(e) => setFavorite(e.target.checked)}
            />
            <span className="zp-text-primary">Marcar como favorito automaticamente</span>
          </label>

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="zp-accent-bg flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            {editingRuleId ? 'Salvar alterações' : 'Salvar regra'}
          </button>
        </form>

        <div className="flex flex-col gap-2">
          <span className="zp-text-muted px-1 text-[10px] font-semibold uppercase tracking-wider">
            Regras ativas ({filteredRules.length})
          </span>

          {rules.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <div className="zp-card zp-border flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5">
                <Search className="zp-text-muted h-3.5 w-3.5 shrink-0" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar por domínio, pasta ou tag..."
                  className="zp-text-primary w-full bg-transparent text-xs outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value)}
                  className="zp-card zp-border zp-text-muted min-w-0 flex-1 rounded-lg border px-2 py-1 text-[11px] outline-none cursor-pointer"
                >
                  <option value="">Pasta: Todas</option>
                  {ruleCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setOnlyFavRules((v) => !v)}
                  className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                    onlyFavRules
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-400'
                      : 'zp-card zp-border zp-text-muted'
                  }`}
                >
                  <Star className={`h-3 w-3 ${onlyFavRules ? 'fill-amber-400' : ''}`} />
                  Favoritas
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="zp-accent-text h-5 w-5 animate-spin" />
            </div>
          ) : filteredRules.length === 0 ? (
            <p className="zp-text-muted py-4 text-center text-xs">
              Nenhuma regra encontrada.
            </p>
          ) : (
            filteredRules.map((rule) => (
              <div
                key={rule.id}
                className="zp-card zp-border flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="zp-text-primary flex items-center gap-1.5 text-xs font-semibold">
                    <span className="truncate">{rule.domainPattern}</span>
                    {rule.favorite && (
                      <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                    )}
                  </div>
                  <div className="zp-text-muted truncate text-[10px]">
                    {[
                      rule.category ? `Pasta: ${rule.category}` : null,
                      rule.tags?.length ? rule.tags.map((t) => `#${t}`).join(' ') : null,
                    ]
                      .filter(Boolean)
                      .join(' • ') || 'Sem pasta/tags'}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => startEdit(rule)}
                    className="zp-text-muted zp-hover rounded p-1 cursor-pointer"
                    title="Editar regra"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRuleToDelete(rule)}
                    className="zp-text-muted rounded p-1 hover:text-red-400 cursor-pointer"
                    title="Excluir regra"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {ruleToDelete && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="zp-card zp-border w-full rounded-xl border p-4 shadow-2xl">
            <h3 className="zp-text-primary text-sm font-semibold">Excluir regra?</h3>
            <p className="zp-text-muted mt-1 truncate text-xs">
              Domínio: {ruleToDelete.domainPattern}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setRuleToDelete(null)}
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
    </div>
  );
}
