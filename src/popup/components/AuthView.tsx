import { useEffect, useState, type FormEvent } from 'react';
import { Globe, Loader2, Lock, Mail, User } from 'lucide-react';
import { getOAuth2Providers, login, register } from '../../shared/api';
import {
  DEFAULT_API_URL,
  LOCAL_API_URL,
  getApiBaseUrl,
  setApiBaseUrl,
} from '../../shared/storage';
import type { SessionData } from '../../shared/types';
import { Logo } from './Logo';

interface AuthViewProps {
  onSuccess: (session: SessionData) => void;
}

export function AuthView({ onSuccess }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [apiUrl, setApiUrlState] = useState(DEFAULT_API_URL);
  const [showServer, setShowServer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getApiBaseUrl().then(setApiUrlState);
  }, []);

  async function handleServerChange(url: string) {
    setApiUrlState(url);
    await setApiBaseUrl(url);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await setApiBaseUrl(apiUrl);
      const res =
        mode === 'login'
          ? await login(email.trim(), password)
          : await register(name.trim(), email.trim(), password);

      onSuccess({
        token: res.token,
        user: {
          uuid: res.uuid,
          name: res.name,
          email: res.email,
          avatarUrl: res.avatarUrl,
          role: res.role,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível autenticar.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    try {
      await setApiBaseUrl(apiUrl);
      const providers = await getOAuth2Providers().catch(() => null);
      if (providers && !providers.google) {
        setError('Login com Google não configurado neste servidor.');
        return;
      }
      if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
        chrome.runtime.sendMessage({ type: 'START_OAUTH2', provider: 'google' });
      } else {
        setError('Login social disponível apenas na extensão.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao iniciar login com Google.');
    }
  }

  return (
    <div className="zp-bg flex h-full flex-col justify-between p-5">
      <div className="flex flex-col items-center pt-2 text-center">
        <Logo size={40} />
        <h1 className="zp-text-primary mt-2.5 text-lg font-bold tracking-tight">
          {mode === 'login' ? 'Entrar no ZLink' : 'Criar conta ZLink'}
        </h1>
        <p className="zp-text-muted mt-0.5 text-xs">
          Seus favoritos na nuvem em 1 clique.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
        {mode === 'register' && (
          <label className="flex flex-col gap-1">
            <span className="zp-text-muted text-[11px] font-medium">Nome</span>
            <div className="zp-card flex items-center gap-2 rounded-lg border px-3 py-2">
              <User className="zp-text-muted h-4 w-4 shrink-0" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome"
                className="zp-text-primary w-full bg-transparent text-sm outline-none"
              />
            </div>
          </label>
        )}

        <label className="flex flex-col gap-1">
          <span className="zp-text-muted text-[11px] font-medium">E-mail</span>
          <div className="zp-card flex items-center gap-2 rounded-lg border px-3 py-2">
            <Mail className="zp-text-muted h-4 w-4 shrink-0" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@exemplo.com"
              className="zp-text-primary w-full bg-transparent text-sm outline-none"
            />
          </div>
        </label>

        <label className="flex flex-col gap-1">
          <span className="zp-text-muted text-[11px] font-medium">Senha</span>
          <div className="zp-card flex items-center gap-2 rounded-lg border px-3 py-2">
            <Lock className="zp-text-muted h-4 w-4 shrink-0" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="zp-text-primary w-full bg-transparent text-sm outline-none"
            />
          </div>
        </label>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="zp-accent-bg mt-1 flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60 cursor-pointer"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {mode === 'login' ? 'Entrar' : 'Criar conta'}
        </button>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setMode(mode === 'login' ? 'register' : 'login');
          }}
          className="zp-accent-text text-center text-xs font-medium hover:underline cursor-pointer"
        >
          {mode === 'login' ? 'Não tem conta? Cadastre-se' : 'Já tem conta? Fazer login'}
        </button>

        <div className="relative my-0.5 flex items-center justify-center">
          <div className="zp-border w-full border-t" />
          <span className="zp-bg zp-text-muted px-2.5 text-[10px] whitespace-nowrap">
            ou continue com
          </span>
          <div className="zp-border w-full border-t" />
        </div>

        <button
          type="button"
          onClick={() => void handleGoogleLogin()}
          className="zp-card zp-border zp-text-primary zp-hover flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition cursor-pointer"
        >
          <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.1-4.8 9.1-7.3 0-.5-.1-.9-.1-1.3H12z"
            />
          </svg>
          <span>Continuar com Google</span>
        </button>
      </form>

      <div className="zp-border border-t pt-3">
        <button
          type="button"
          onClick={() => setShowServer((v) => !v)}
          className="zp-text-muted flex w-full items-center justify-between text-[11px] hover:underline cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5" />
            Servidor: {apiUrl.includes('localhost') ? 'Local (dev)' : 'Produção'}
          </span>
          <span>{showServer ? 'Ocultar' : 'Alterar'}</span>
        </button>

        {showServer && (
          <div className="mt-2 flex flex-col gap-1.5">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => void handleServerChange(DEFAULT_API_URL)}
                className={`flex-1 rounded border px-2 py-1 text-[11px] cursor-pointer ${
                  apiUrl === DEFAULT_API_URL
                    ? 'zp-accent-soft zp-accent-text border-indigo-500/50 font-medium'
                    : 'zp-card zp-text-muted'
                }`}
              >
                Produção
              </button>
              <button
                type="button"
                onClick={() => void handleServerChange(LOCAL_API_URL)}
                className={`flex-1 rounded border px-2 py-1 text-[11px] cursor-pointer ${
                  apiUrl === LOCAL_API_URL
                    ? 'zp-accent-soft zp-accent-text border-indigo-500/50 font-medium'
                    : 'zp-card zp-text-muted'
                }`}
              >
                Localhost:8080
              </button>
            </div>
            <input
              type="url"
              value={apiUrl}
              onChange={(e) => setApiUrlState(e.target.value)}
              onBlur={() => void setApiBaseUrl(apiUrl)}
              className="zp-card zp-text-primary rounded border px-2 py-1 text-[11px] outline-none"
            />
          </div>
        )}
      </div>
    </div>
  );
}
