import { useState, type FormEvent } from 'react';
import { Loader2, MessageSquarePlus, X } from 'lucide-react';
import { sendFeedback } from '../../shared/api';

interface FeedbackModalProps {
  onClose: () => void;
  onSent: () => void;
}

export function FeedbackModal({ onClose, onSent }: FeedbackModalProps) {
  const [type, setType] = useState<'SUGESTAO' | 'BUG'>('SUGESTAO');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      onSent();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="zp-bg flex h-full flex-col">
      <div className="zp-card zp-border flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquarePlus className="zp-accent-text h-4 w-4" />
          <h2 className="zp-text-primary text-sm font-semibold">Sugestões e Bugs</h2>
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

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setType('SUGESTAO')}
            className={`rounded-lg border px-3 py-2 text-xs font-medium transition cursor-pointer ${
              type === 'SUGESTAO'
                ? 'zp-accent-soft zp-accent-text border-indigo-500/60'
                : 'zp-card zp-border zp-text-muted'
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
                : 'zp-card zp-border zp-text-muted'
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
            className="zp-card zp-border zp-text-primary flex-1 resize-none rounded-xl border p-3 text-xs leading-relaxed outline-none focus:border-indigo-500"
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
          Enviar
        </button>
      </div>
    </form>
  );
}
