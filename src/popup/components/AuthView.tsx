import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Globe, KeyRound, Loader2, Lock, Mail, User } from 'lucide-react';
import {
  forgotPassword,
  getOAuth2Providers,
  login,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
  verifyTwoFactor,
} from '../../shared/api';
import {
  DEFAULT_API_URL,
  LOCAL_API_URL,
  getApiBaseUrl,
  setApiBaseUrl,
} from '../../shared/storage';
import type { AuthResponse, SessionData } from '../../shared/types';
import { Logo } from './Logo';

interface AuthViewProps {
  onSuccess: (session: SessionData) => void;
}

type AuthStep = 'login' | 'register' | 'verify-email' | '2fa' | 'forgot' | 'reset';

export function AuthView({ onSuccess }: AuthViewProps) {
  const [step, setStep] = useState<AuthStep>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [apiUrl, setApiUrlState] = useState(DEFAULT_API_URL);
  const [showServer, setShowServer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [providers, setProviders] = useState<Record<'google' | 'facebook' | 'apple', boolean>>({
    google: true,
    facebook: false,
    apple: false,
  });

  useEffect(() => {
    void (async () => {
      const url = await getApiBaseUrl();
      setApiUrlState(url);
      const map = await getOAuth2Providers().catch(() => null);
      if (map) setProviders(map);
    })();
  }, []);

  async function handleServerChange(url: string) {
    setApiUrlState(url);
    await setApiBaseUrl(url);
    const map = await getOAuth2Providers().catch(() => null);
    if (map) setProviders(map);
  }

  function finishAuth(res: AuthResponse) {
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
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      await setApiBaseUrl(apiUrl);
      const trimmedEmail = email.trim();
      const res =
        step === 'login'
          ? await login(trimmedEmail, password)
          : await register(name.trim(), trimmedEmail, password);

      if (res.requiresTwoFactor) {
        setCode('');
        setStep('2fa');
        return;
      }
      if (res.requiresEmailVerification) {
        setCode('');
        setStep('verify-email');
        return;
      }

      finishAuth(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível autenticar.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      const trimmedEmail = email.trim();
      const res =
        step === '2fa'
          ? await verifyTwoFactor(trimmedEmail, code.trim())
          : await verifyEmail(trimmedEmail, code.trim());
      finishAuth(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código inválido ou expirado.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResendCode() {
    setError(null);
    setInfo(null);
    try {
      await resendVerification(email.trim());
      setInfo('Novo código enviado para o seu e-mail.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível reenviar o código.');
    }
  }

  async function handleForgotSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      await setApiBaseUrl(apiUrl);
      await forgotPassword(email.trim());
      setCode('');
      setNewPassword('');
      setInfo('Se o e-mail estiver cadastrado, enviamos um código de 6 dígitos.');
      setStep('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao solicitar recuperação.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      await resetPassword(email.trim(), code.trim(), newPassword);
      setPassword('');
      setCode('');
      setNewPassword('');
      setInfo('Senha redefinida! Entre com sua nova senha.');
      setStep('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível redefinir a senha.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSocialLogin(provider: 'google' | 'facebook' | 'apple', label: string) {
    setError(null);
    setInfo(null);
    try {
      await setApiBaseUrl(apiUrl);
      const map = await getOAuth2Providers().catch(() => null);
      if (map && !map[provider]) {
        setError(`Login com ${label} não configurado neste servidor.`);
        return;
      }
      if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
        chrome.runtime.sendMessage({ type: 'START_OAUTH2', provider });
      } else {
        setError('Login social disponível apenas na extensão.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : `Erro ao iniciar login com ${label}.`);
    }
  }

  const titleText =
    step === 'register'
      ? 'Criar conta ZLink'
      : step === '2fa'
        ? 'Verificação em 2 etapas'
        : step === 'verify-email'
          ? 'Confirmar e-mail'
          : step === 'forgot'
            ? 'Recuperar senha'
            : step === 'reset'
              ? 'Redefinir senha'
              : 'Entrar no ZLink';

  return (
    <div className="zp-bg flex h-full flex-col justify-between overflow-y-auto p-5">
      <div className="flex flex-col items-center pt-1 text-center">
        <Logo size={38} />
        <h1 className="zp-text-primary mt-2 text-lg font-bold tracking-tight">
          {titleText}
        </h1>
        <p className="zp-text-muted mt-0.5 text-xs">
          Seus favoritos na nuvem em 1 clique.
        </p>
      </div>

      <div className="my-auto py-3">
        {error && (
          <div className="mb-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
            {error}
          </div>
        )}
        {info && (
          <div className="mb-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
            {info}
          </div>
        )}

        {(step === 'login' || step === 'register') && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
            {step === 'register' && (
              <label className="flex flex-col gap-1">
                <span className="zp-text-muted text-[11px] font-medium">Nome</span>
                <div className="zp-card zp-border flex items-center gap-2 rounded-lg border px-3 py-2">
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
              <div className="zp-card zp-border flex items-center gap-2 rounded-lg border px-3 py-2">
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
              <div className="flex items-center justify-between">
                <span className="zp-text-muted text-[11px] font-medium">Senha</span>
                {step === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setInfo(null);
                      setStep('forgot');
                    }}
                    className="zp-accent-text text-[11px] font-medium hover:underline cursor-pointer"
                  >
                    Esqueci minha senha
                  </button>
                )}
              </div>
              <div className="zp-card zp-border flex items-center gap-2 rounded-lg border px-3 py-2">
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

            <button
              type="submit"
              disabled={loading}
              className="zp-accent-bg mt-1 flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60 cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {step === 'login' ? 'Entrar' : 'Criar conta'}
            </button>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setInfo(null);
                setStep(step === 'login' ? 'register' : 'login');
              }}
              className="zp-accent-text text-center text-xs font-medium hover:underline cursor-pointer"
            >
              {step === 'login' ? 'Não tem conta? Cadastre-se' : 'Já tem conta? Fazer login'}
            </button>

            <div className="relative my-0.5 flex items-center justify-center">
              <div className="zp-border w-full border-t" />
              <span className="zp-bg zp-text-muted px-2.5 text-[10px] whitespace-nowrap">
                ou continue com
              </span>
              <div className="zp-border w-full border-t" />
            </div>

            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => void handleSocialLogin('google', 'Google')}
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

              {providers.facebook && (
                <button
                  type="button"
                  onClick={() => void handleSocialLogin('facebook', 'Facebook')}
                  className="zp-card zp-border zp-text-primary zp-hover flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition cursor-pointer"
                >
                  <span>Continuar com Facebook</span>
                </button>
              )}

              {providers.apple && (
                <button
                  type="button"
                  onClick={() => void handleSocialLogin('apple', 'Apple')}
                  className="zp-card zp-border zp-text-primary zp-hover flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition cursor-pointer"
                >
                  <span>Continuar com Apple</span>
                </button>
              )}
            </div>
          </form>
        )}

        {(step === '2fa' || step === 'verify-email') && (
          <form onSubmit={handleVerifyCode} className="flex flex-col gap-3">
            <div className="zp-accent-soft zp-accent-text rounded-lg border border-indigo-500/30 px-3 py-2 text-xs">
              {step === '2fa'
                ? `Enviamos um código de 6 dígitos para ${email}.`
                : `Confirme seu e-mail com o código de 6 dígitos enviado para ${email}.`}
            </div>

            <label className="flex flex-col gap-1">
              <span className="zp-text-muted text-[11px] font-medium">Código de 6 dígitos</span>
              <div className="zp-card zp-border flex items-center gap-2 rounded-lg border px-3 py-2">
                <KeyRound className="zp-text-muted h-4 w-4 shrink-0" />
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="000000"
                  className="zp-text-primary w-full bg-transparent text-center font-mono text-sm tracking-widest outline-none"
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={loading || code.trim().length < 6}
              className="zp-accent-bg flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirmar
            </button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setInfo(null);
                  setStep('login');
                }}
                className="zp-text-muted flex items-center gap-1 hover:underline cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Voltar
              </button>
              {step === 'verify-email' && (
                <button
                  type="button"
                  onClick={() => void handleResendCode()}
                  className="zp-accent-text font-medium hover:underline cursor-pointer"
                >
                  Reenviar código
                </button>
              )}
            </div>
          </form>
        )}

        {step === 'forgot' && (
          <form onSubmit={handleForgotSubmit} className="flex flex-col gap-3">
            <p className="zp-text-muted text-xs">
              Informe seu e-mail para receber o código de redefinição de senha.
            </p>
            <label className="flex flex-col gap-1">
              <span className="zp-text-muted text-[11px] font-medium">E-mail</span>
              <div className="zp-card zp-border flex items-center gap-2 rounded-lg border px-3 py-2">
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

            <button
              type="submit"
              disabled={loading}
              className="zp-accent-bg flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Enviar código
            </button>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setInfo(null);
                setStep('login');
              }}
              className="zp-text-muted flex items-center justify-center gap-1 text-xs hover:underline cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Voltar para login
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={handleResetSubmit} className="flex flex-col gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="zp-text-muted text-[11px] font-medium">Código de 6 dígitos</span>
              <div className="zp-card zp-border flex items-center gap-2 rounded-lg border px-3 py-2">
                <KeyRound className="zp-text-muted h-4 w-4 shrink-0" />
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="000000"
                  className="zp-text-primary w-full bg-transparent font-mono text-sm tracking-widest outline-none"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1">
              <span className="zp-text-muted text-[11px] font-medium">Nova senha</span>
              <div className="zp-card zp-border flex items-center gap-2 rounded-lg border px-3 py-2">
                <Lock className="zp-text-muted h-4 w-4 shrink-0" />
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mín. 8 caracteres (maiúscula, número, símbolo)"
                  className="zp-text-primary w-full bg-transparent text-xs outline-none"
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="zp-accent-bg mt-1 flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Redefinir senha
            </button>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setInfo(null);
                setStep('login');
              }}
              className="zp-text-muted flex items-center justify-center gap-1 text-xs hover:underline cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Cancelar
            </button>
          </form>
        )}
      </div>

      <div className="zp-border border-t pt-2.5">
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
