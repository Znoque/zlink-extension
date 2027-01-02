import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import {
  listMyFeedbacks,
  replyToFeedback,
  sendFeedback,
} from '../../shared/api';
import type { FeedbackItem, FeedbackStatus, FeedbackType } from '../../shared/types';

interface FeedbackModalProps {
  onClose: () => void;
  onSent: () => void;
}

const TYPE_LABELS: Record<FeedbackType, string> = {
  IMPROVEMENT: 'Melhoria',
  FEATURE: 'Recurso',
  BUG: 'Bug',
  OTHER: 'Outro',
};

const STATUS_META: Record<FeedbackStatus, { label: string; cls: string }> = {
  NEW: { label: 'Nova', cls: 'bg-sky-500/15 text-sky-400' },
  REVIEWING: { label: 'Em análise', cls: 'bg-amber-500/15 text-amber-400' },
  PLANNED: { label: 'Planejada', cls: 'bg-indigo-500/15 text-indigo-400' },
  DONE: { label: 'Concluída', cls: 'bg-emerald-500/15 text-emerald-400' },
  ARCHIVED: { label: 'Arquivada', cls: 'bg-slate-500/15 text-slate-400' },
};

export function FeedbackModal({ onClose, onSent }: FeedbackModalProps) {
  const [tab, setTab] = useState<'send' | 'mine'>('send');
  const [type, setType] = useState<'IMPROVEMENT' | 'BUG'>('IMPROVEMENT');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const [myItems, setMyItems] = useState<FeedbackItem[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);
  const [mineError, setMineError] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<string | null>(null);

  const loadMine = useCallback(async () => {
    setLoadingMine(true);
    setMineError(null);
    try {
      const page = await listMyFeedbacks(0, 20);
      setMyItems(page.content ?? []);
    } catch (err) {
      setMineError(
        err instanceof Error ? err.message : 'Não foi possível carregar suas sugestões.',
      );
    } finally {
      setLoadingMine(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'mine') {
      void loadMine();
    }
  }, [tab, loadMine]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (message.trim().length < 5) {
      setError('Escreva pelo menos 5 caracteres.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await sendFeedback(type, message.trim());
      setMessage('');
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSendReply(item: FeedbackItem) {
    const text = (replyDrafts[item.uuid] ?? '').trim();
    if (!text) return;
    setSendingReplyId(item.uuid);
    setMineError(null);
    try {
      const updated = await replyToFeedback(item.uuid, text);
      setMyItems((prev) =>
        prev.map((it) => (it.uuid === updated.uuid ? updated : it)),
      );
      setReplyDrafts((prev) => ({ ...prev, [item.uuid]: '' }));
    } catch (err) {
      setMineError(
        err instanceof Error ? err.message : 'Não foi possível enviar a resposta.',
      );
    } finally {
      setSendingReplyId(null);
    }
  }

  const header = (
    <div className="zp-card zp-border flex flex-col border-b">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquarePlus className="zp-accent-text h-4 w-4" />
          <h2 className="zp-text-primary text-sm font-semibold">Sugestões e Bugs</h2>
        </div>
        <button
          type="button"
          onClick={sent ? onSent : onClose}
          className="zp-text-muted zp-hover rounded-lg p-1.5 cursor-pointer"
          title="Fechar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 px-4 pb-2.5">
        <button
          type="button"
          onClick={() => {
            setSent(false);
            setTab('send');
          }}
          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
            tab === 'send'
              ? 'zp-accent-soft zp-accent-text border-[var(--zp-accent)]'
              : 'zp-elevated zp-border zp-text-muted zp-hover'
          }`}
        >
          Enviar nova
        </button>
        <button
          type="button"
          onClick={() => {
            setSent(false);
            setTab('mine');
          }}
          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
            tab === 'mine'
              ? 'zp-accent-soft zp-accent-text border-[var(--zp-accent)]'
              : 'zp-elevated zp-border zp-text-muted zp-hover'
          }`}
        >
          Minhas sugestões
        </button>
      </div>
    </div>
  );

  if (tab === 'send' && sent) {
    return (
      <div className="zp-bg flex h-full flex-col">
        {header}

        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h3 className="zp-text-primary text-sm font-semibold">
              Mensagem enviada com sucesso!
            </h3>
            <p className="zp-text-muted text-xs leading-relaxed">
              Obrigado pelo seu feedback. Você pode acompanhar respostas na aba Minhas sugestões.
            </p>
          </div>
        </div>

        <div className="zp-card zp-border flex gap-2 border-t px-4 py-3">
          <button
            type="button"
            onClick={() => {
              setSent(false);
              setTab('mine');
            }}
            className="zp-elevated zp-border zp-text-primary zp-hover flex-1 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer"
          >
            Ver minhas sugestões
          </button>
          <button
            type="button"
            onClick={onSent}
            className="zp-accent-bg flex-1 rounded-lg px-3 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    );
  }

  if (tab === 'mine') {
    return (
      <div className="zp-bg flex h-full flex-col">
        {header}

        <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="zp-text-muted text-[10px] font-semibold uppercase tracking-wider">
              Histórico ({myItems.length})
            </span>
            <button
              type="button"
              onClick={() => void loadMine()}
              disabled={loadingMine}
              className="zp-text-muted zp-hover rounded p-1 cursor-pointer"
              title="Atualizar"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingMine ? 'animate-spin' : ''}`}
              />
            </button>
          </div>

          {mineError && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
              {mineError}
            </div>
          )}

          {loadingMine && myItems.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-8">
              <Loader2 className="zp-accent-text h-5 w-5 animate-spin" />
            </div>
          ) : myItems.length === 0 ? (
            <p className="zp-text-muted py-8 text-center text-xs">
              Você ainda não enviou sugestões ou relatos.
            </p>
          ) : (
            myItems.map((item) => {
              const statusMeta = STATUS_META[item.status] ?? {
                label: item.status,
                cls: 'bg-slate-500/15 text-slate-400',
              };
              const replies =
                item.replies && item.replies.length > 0
                  ? item.replies
                  : item.adminReply
                    ? [
                        {
                          id: 'legacy-admin',
                          authorRole: 'ADMIN' as const,
                          authorName: item.repliedByName || 'Equipe ZLink',
                          message: item.adminReply,
                          createdAt: item.repliedAt,
                        },
                      ]
                    : [];

              return (
                <div
                  key={item.uuid}
                  className="zp-card zp-border flex flex-col gap-2 rounded-xl border p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="zp-accent-soft zp-accent-text rounded px-1.5 py-0.5 text-[10px] font-semibold">
                        {TYPE_LABELS[item.type] ?? item.type}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${statusMeta.cls}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <span className="zp-text-muted text-[10px]">
                      {new Date(item.createdAt).toLocaleDateString('pt-BR')}
                    </span>
                  </div>

                  <p className="zp-text-primary whitespace-pre-wrap text-xs leading-relaxed">
                    {item.message}
                  </p>

                  {replies.length > 0 && (
                    <div className="zp-border flex flex-col gap-1.5 border-t pt-2">
                      {replies.map((r) => (
                        <div
                          key={r.id}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] ${
                            r.authorRole === 'ADMIN'
                              ? 'zp-accent-soft'
                              : 'zp-elevated'
                          }`}
                        >
                          <div className="mb-0.5 flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-semibold ${
                                r.authorRole === 'ADMIN'
                                  ? 'zp-accent-text'
                                  : 'zp-text-primary'
                              }`}
                            >
                              {r.authorRole === 'ADMIN'
                                ? r.authorName || 'Equipe ZLink'
                                : 'Você'}
                            </span>
                            {r.createdAt && (
                              <span className="zp-text-muted text-[9px]">
                                {new Date(r.createdAt).toLocaleDateString('pt-BR')}
                              </span>
                            )}
                          </div>
                          <p className="zp-text-primary whitespace-pre-wrap leading-snug">
                            {r.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {item.status !== 'ARCHIVED' && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        type="text"
                        maxLength={1000}
                        value={replyDrafts[item.uuid] ?? ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [item.uuid]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void handleSendReply(item);
                          }
                        }}
                        placeholder="Responder..."
                        className="zp-elevated zp-border zp-text-primary min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-[11px] outline-none focus:border-[var(--zp-accent)]"
                      />
                      <button
                        type="button"
                        disabled={
                          sendingReplyId === item.uuid ||
                          !(replyDrafts[item.uuid] ?? '').trim()
                        }
                        onClick={() => void handleSendReply(item)}
                        className="zp-accent-bg flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white disabled:opacity-50 cursor-pointer"
                        title="Enviar resposta"
                      >
                        {sendingReplyId === item.uuid ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="zp-card zp-border border-t px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="zp-elevated zp-border zp-text-primary zp-hover w-full rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="zp-bg flex h-full flex-col">
      {header}

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setType('IMPROVEMENT')}
            className={`rounded-lg border px-3 py-2 text-xs font-medium transition cursor-pointer ${
              type === 'IMPROVEMENT'
                ? 'zp-accent-soft zp-accent-text border-[var(--zp-accent)]'
                : 'zp-card zp-border zp-text-muted zp-hover'
            }`}
          >
            Sugestão / Melhoria
          </button>
          <button
            type="button"
            onClick={() => setType('BUG')}
            className={`rounded-lg border px-3 py-2 text-xs font-medium transition cursor-pointer ${
              type === 'BUG'
                ? 'border-red-500/60 bg-red-500/15 text-red-400'
                : 'zp-card zp-border zp-text-muted zp-hover'
            }`}
          >
            Relatar Bug
          </button>
        </div>

        <label className="flex flex-1 flex-col gap-1.5">
          <span className="zp-text-muted text-[11px] font-medium">Mensagem</span>
          <textarea
            required
            minLength={5}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={
              type === 'BUG'
                ? 'Descreva o problema encontrado...'
                : 'Compartilhe sua ideia para melhorar o ZLink...'
            }
            className="zp-card zp-border zp-text-primary flex-1 resize-none rounded-xl border p-3 text-xs leading-relaxed outline-none focus:border-[var(--zp-accent)]"
          />
        </label>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
            {error}
          </div>
        )}
      </div>

      <div className="zp-card zp-border flex gap-2 border-t px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          className="zp-elevated zp-border zp-text-muted zp-hover flex-1 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={loading}
          className="zp-accent-bg flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Enviar
        </button>
      </div>
    </form>
  );
}
