import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cloud,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  User,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import { SafeTextInput } from './SafeTextInput';
import { GameLogo } from './GameLogo';
import {
  enterGuestMode,
  FIREBASE_AUTH_PROVIDERS_URL,
  FIREBASE_PROJECT_ID,
  loginAccount,
  loginWithGoogle,
  registerAccount,
  requestPasswordRecovery,
} from '../services/authService';
import { UserAccount } from '../types/game';

interface AuthScreenProps {
  onAuthenticated: (user: UserAccount) => void | Promise<void>;
}

type AuthTab = 'login' | 'register' | 'recover';

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [tab, setTab] = useState<AuthTab>('login');

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);

  const [recEmail, setRecEmail] = useState('');

  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const resetMessages = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handlePlayAsGuest = async () => {
    resetMessages();
    setGuestLoading(true);
    try {
      const guestUser = await enterGuestMode();
      await onAuthenticated(guestUser);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível iniciar como convidado.');
    } finally {
      setGuestLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    resetMessages();
    setLoading(true);
    try {
      const { user } = await loginWithGoogle();
      await onAuthenticated(user);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao entrar com Google.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    resetMessages();
    const fd = new FormData(e.currentTarget);
    const liveEmail = String(fd.get('identifier') ?? loginEmail)
      .trim()
      .normalize('NFC');
    const livePassword = String(fd.get('password') ?? loginPassword);

    if (liveEmail !== loginEmail) setLoginEmail(liveEmail);
    if (livePassword !== loginPassword) setLoginPassword(livePassword);

    if (!liveEmail) {
      setErrorMsg('Informe seu e-mail.');
      return;
    }
    if (!livePassword) {
      setErrorMsg('Informe sua senha.');
      return;
    }

    setLoading(true);
    try {
      const { user } = await loginAccount({
        identifier: liveEmail,
        password: livePassword,
      });
      await onAuthenticated(user);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao entrar na conta.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    resetMessages();
    const fd = new FormData(e.currentTarget);
    const rawUser = String(fd.get('username') ?? regUsername);
    const rawEmail = String(fd.get('email') ?? regEmail);
    const rawPassword = String(fd.get('password') ?? regPassword);
    const rawConfirm = String(fd.get('confirmPassword') ?? regConfirmPassword);

    const cleanUser = rawUser.trim().normalize('NFC').replace(/\s+/g, ' ');
    const cleanEmail = rawEmail.trim().normalize('NFC').toLowerCase();

    if (cleanUser.length < 3 || cleanUser.length > 28) {
      setErrorMsg('O nome do piloto deve ter entre 3 e 28 caracteres.');
      return;
    }
    if (!/^[\p{L}\p{N}_.\-\s]+$/u.test(cleanUser)) {
      setErrorMsg('O nome do piloto contém caracteres não permitidos.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setErrorMsg('Informe um endereço de e-mail válido.');
      return;
    }
    if (rawPassword.length < 6 || rawPassword.length > 128) {
      setErrorMsg('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (rawPassword !== rawConfirm) {
      setErrorMsg('As senhas digitadas não conferem.');
      return;
    }

    setLoading(true);
    try {
      const { user } = await registerAccount({
        username: cleanUser,
        email: cleanEmail,
        password: rawPassword,
      });
      await onAuthenticated(user);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível criar a conta.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestRecovery = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    resetMessages();
    const fd = new FormData(e.currentTarget);
    const cleanEmail = String(fd.get('recoveryEmail') ?? recEmail)
      .trim()
      .normalize('NFC')
      .toLowerCase();
    setRecEmail(cleanEmail);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setErrorMsg('Informe um e-mail cadastrado válido.');
      return;
    }
    setLoading(true);
    try {
      const res = await requestPasswordRecovery(cleanEmail);
      setSuccessMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao enviar e-mail de redefinição.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center p-4 md:p-6 mobile-land:p-2.5 pointer-events-auto bg-[#050811]/94 overflow-y-auto">
      <div className="gt-enter w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 mobile-land:grid-cols-12 mobile-land:max-h-[95dvh] bg-[#0b101b] border border-white/15 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Left Column: Game Intro + Prominent Guest Mode CTA */}
        <div className="lg:col-span-5 mobile-land:col-span-5 p-6 md:p-7 mobile-land:p-4 bg-[#080c15] border-b lg:border-b-0 lg:border-r mobile-land:border-b-0 mobile-land:border-r border-white/10 flex flex-col justify-between gap-5 mobile-land:gap-3">
          <div>
            <div className="mb-1">
              <GameLogo size="medium" animated />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl mobile-land:text-lg font-black tracking-tight text-white mt-2 mobile-land:mt-1">
              Salve sua Carreira na Nuvem
            </h1>
            <p className="text-xs sm:text-sm mobile-land:text-[11px] text-slate-300 mt-2.5 mobile-land:mt-1 leading-relaxed">
              Entre com e-mail e senha para salvar piloto, Modo História, Minha Carreira, carros
              desbloqueados e configurações em qualquer dispositivo.
            </p>

            {isOffline && (
              <div className="mt-3 p-2.5 rounded-xl bg-amber-950/70 border border-amber-500/50 text-amber-200 text-xs flex items-center gap-2">
                <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Sem internet: salvamento automático em localStorage ativo.</span>
              </div>
            )}
          </div>

          <div className="space-y-3 mobile-land:space-y-2">
            {/* Prominent Guest Button */}
            <button
              type="button"
              onClick={handlePlayAsGuest}
              disabled={guestLoading || loading}
              className="w-full min-h-[54px] mobile-land:min-h-[44px] px-4 py-3 mobile-land:py-2 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 disabled:opacity-60 text-slate-950 rounded-xl shadow-lg flex items-center justify-between gap-3 transition-transform active:scale-[0.99]"
            >
              <div className="flex items-center gap-2.5 text-left">
                <UserCheck className="w-5 h-5 shrink-0" />
                <div>
                  <div className="font-display font-black text-sm sm:text-base mobile-land:text-xs leading-tight">
                    {guestLoading ? 'Entrando...' : 'Jogar como convidado'}
                  </div>
                  <div className="text-[11px] mobile-land:text-[10px] font-bold text-slate-900/80">
                    Acesso imediato · salva neste navegador
                  </div>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>

            <div className="text-[11px] mobile-land:hidden text-slate-400 flex items-center gap-2 pt-1">
              <Cloud className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>
                Com conta Firebase, você sincroniza no Firestore e mantém fallback offline automático.
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Simple Email & Password Auth */}
        <div className="lg:col-span-7 mobile-land:col-span-7 p-6 md:p-7 mobile-land:p-4 flex flex-col justify-center mobile-land:justify-start mobile-land:overflow-y-auto">
          <div className="grid grid-cols-3 gap-1.5 bg-[#080c15] p-1 rounded-xl border border-white/10 mb-5 mobile-land:mb-3 shrink-0">
            {(
              [
                { id: 'login', label: 'Entrar' },
                { id: 'register', label: 'Criar Conta' },
                { id: 'recover', label: 'Redefinir' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  resetMessages();
                  setTab(item.id);
                }}
                className={`min-h-[40px] mobile-land:min-h-[34px] py-2 mobile-land:py-1 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-amber-400 text-slate-950 font-extrabold shadow'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 mobile-land:mb-2.5 p-3 mobile-land:p-2 rounded-xl bg-rose-950/80 border border-rose-500/60 text-rose-200 text-xs font-semibold flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <div>{errorMsg}</div>
                {errorMsg.includes(FIREBASE_PROJECT_ID) && (
                  <a
                    href={FIREBASE_AUTH_PROVIDERS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300 hover:text-amber-200 underline underline-offset-2"
                  >
                    <span>Abrir Sign-in method de {FIREBASE_PROJECT_ID}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                )}
              </div>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 mobile-land:mb-2.5 p-3 mobile-land:p-2 rounded-xl bg-emerald-950/80 border border-emerald-500/60 text-emerald-200 text-xs font-semibold flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {tab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4 mobile-land:space-y-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <SafeTextInput
                    key="login-email"
                    id="auth-login-identifier"
                    name="identifier"
                    type="email"
                    autoComplete="email"
                    value={loginEmail}
                    onValueChange={setLoginEmail}
                    placeholder="piloto@exemplo.com"
                    className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-slate-900 border border-white/15 focus:border-amber-400 focus:outline-none rounded-xl text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <SafeTextInput
                    key="login-pass"
                    id="auth-login-password"
                    name="password"
                    type={showLoginPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onValueChange={setLoginPassword}
                    placeholder="Sua senha"
                    className="w-full min-h-[44px] pl-10 pr-11 py-2.5 bg-slate-900 border border-white/15 focus:border-amber-400 focus:outline-none rounded-xl text-sm text-white placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1.5"
                    aria-label="Mostrar ou ocultar senha"
                  >
                    {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setTab('recover');
                  }}
                  className="text-cyan-400 hover:text-cyan-300 font-semibold py-1"
                >
                  Esqueci minha senha
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setTab('register');
                  }}
                  className="text-slate-300 hover:text-white font-semibold py-1"
                >
                  Criar nova conta
                </button>
              </div>

              <button
                type="submit"
                disabled={loading || guestLoading}
                className="min-h-[48px] w-full py-3 px-6 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-display font-black text-sm sm:text-base rounded-xl shadow-xl flex items-center justify-center gap-2 transition-transform active:scale-[0.99]"
              >
                <span>{loading ? 'Entrando...' : 'Entrar com E-mail'}</span>
                <ArrowRight className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading || guestLoading}
                className="min-h-[44px] w-full py-2.5 px-5 bg-slate-900 hover:bg-slate-800 border border-white/20 disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 transition-colors"
              >
                <span>Entrar com Google (1 clique)</span>
              </button>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nome do Piloto
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <SafeTextInput
                    key="reg-user"
                    id="auth-reg-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    value={regUsername}
                    onValueChange={setRegUsername}
                    placeholder="Ex: Lucas Senna"
                    maxLength={28}
                    className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-slate-900 border border-white/15 focus:border-cyan-400 focus:outline-none rounded-xl text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <SafeTextInput
                    key="reg-email"
                    id="auth-reg-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={regEmail}
                    onValueChange={setRegEmail}
                    placeholder="voce@exemplo.com"
                    className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-slate-900 border border-white/15 focus:border-cyan-400 focus:outline-none rounded-xl text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Senha (mín. 6 caracteres)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <SafeTextInput
                      key="reg-pass"
                      id="auth-reg-password"
                      name="password"
                      type={showRegPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={regPassword}
                      onValueChange={setRegPassword}
                      placeholder="••••••"
                      className="w-full min-h-[44px] pl-10 pr-10 py-2 bg-slate-900 border border-white/15 focus:border-cyan-400 focus:outline-none rounded-xl text-sm text-white placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPass((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                    >
                      {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Confirmar Senha
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <SafeTextInput
                      key="reg-confirm"
                      id="auth-reg-confirm"
                      name="confirmPassword"
                      type={showRegPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={regConfirmPassword}
                      onValueChange={setRegConfirmPassword}
                      placeholder="••••••"
                      className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-slate-900 border border-white/15 focus:border-cyan-400 focus:outline-none rounded-xl text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || guestLoading}
                className="min-h-[48px] w-full py-3 px-6 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-display font-black text-sm sm:text-base rounded-xl shadow-xl flex items-center justify-center gap-2 transition-transform active:scale-[0.99]"
              >
                <span>{loading ? 'Criando Conta...' : 'Criar Conta e Salvar'}</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </form>
          )}

          {tab === 'recover' && (
            <form onSubmit={handleRequestRecovery} className="space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">
                Informe o e-mail cadastrado no Firebase para receber um link de redefinição de
                senha.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  E-mail da Conta
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <SafeTextInput
                    key="rec-email"
                    id="auth-rec-email"
                    name="recoveryEmail"
                    type="email"
                    autoComplete="email"
                    value={recEmail}
                    onValueChange={setRecEmail}
                    placeholder="voce@exemplo.com"
                    className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-slate-900 border border-white/15 focus:border-amber-400 focus:outline-none rounded-xl text-sm text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading || guestLoading}
                className="min-h-[46px] w-full py-3 px-6 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-display font-black text-sm rounded-xl shadow-lg flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>{loading ? 'Enviando...' : 'Enviar E-mail de Redefinição'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
