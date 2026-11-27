import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  CloudCheck,
  HardDrive,
  LogIn,
  LogOut,
  Mail,
  Save,
  Trash2,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { MyCareerSave, UserAccount } from '../types/game';
import { deleteUserAccount, isGuestUser, updateUserProfile } from '../services/authService';
import { CAREER_TIERS, formatCredits, getDriverFullName } from '../data/myCareerData';
import { SafeTextInput } from './SafeTextInput';
import { STORY_CHAPTERS } from '../data/storyChapters';

interface AccountModalProps {
  user: UserAccount;
  storyUnlockedIndex: number;
  myCareerSave: MyCareerSave | null;
  trophyCount: number;
  totalTrophies: number;
  lastSyncedAt: string | null;
  onUserUpdated: (user: UserAccount) => void;
  onLogout: () => void;
  onAccountDeleted: () => void;
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  user,
  storyUnlockedIndex,
  myCareerSave,
  trophyCount,
  totalTrophies,
  lastSyncedAt,
  onUserUpdated,
  onLogout,
  onAccountDeleted,
  onClose,
}) => {
  const isGuest = isGuestUser(user);
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const fd = new FormData(e.currentTarget);
    const liveUsername = String(fd.get('username') ?? username).trim();
    const liveEmail = String(fd.get('email') ?? email).trim();
    const liveCurrentPassword = String(fd.get('currentPassword') ?? currentPassword);
    const liveNewPassword = String(fd.get('newPassword') ?? newPassword);

    setSaving(true);
    try {
      const updated = await updateUserProfile({
        username: liveUsername,
        email: liveEmail,
        currentPassword: liveCurrentPassword || undefined,
        newPassword: liveNewPassword || undefined,
      });
      onUserUpdated(updated);
      setUsername(updated.username);
      setEmail(updated.email);
      setCurrentPassword('');
      setNewPassword('');
      setSuccessMsg('Dados da conta atualizados e sincronizados no Firebase.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao atualizar perfil.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    const fd = new FormData(e.currentTarget);
    const liveDeletePass = String(fd.get('deletePassword') ?? deletePassword);
    if (!liveDeletePass) {
      setErrorMsg('Digite sua senha atual para confirmar a exclusão da conta.');
      return;
    }
    setDeleting(true);
    try {
      await deleteUserAccount(liveDeletePass);
      onAccountDeleted();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível excluir a conta.');
      setDeleting(false);
    }
  };

  const careerTier = myCareerSave ? CAREER_TIERS[myCareerSave.tier] : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 mobile-land:p-2 bg-[#04070f]/92 pointer-events-auto overflow-y-auto">
      <div className="gt-enter w-full max-w-2xl mobile-land:max-w-3xl mobile-land:max-h-[95dvh] mobile-land:flex mobile-land:flex-col bg-[#0b101b] border border-white/15 rounded-2xl shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 mobile-land:px-4 mobile-land:py-2.5 bg-[#080c15] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 mobile-land:gap-2">
            <div className="w-10 h-10 mobile-land:w-8 mobile-land:h-8 rounded-xl bg-gradient-to-br from-amber-400 to-emerald-400 text-slate-950 flex items-center justify-center font-display font-black text-lg mobile-land:text-sm uppercase">
              {user.username.slice(0, 1)}
            </div>
            <div>
              <div className="text-xs mobile-land:text-[10px] font-semibold text-cyan-400">
                {isGuest ? 'Sessão de Convidado' : 'Conta Firebase'}
              </div>
              <h2 className="font-display text-lg mobile-land:text-sm font-black text-white">
                {user.username}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] mobile-land:min-h-[34px] mobile-land:min-w-[34px] flex items-center justify-center rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 mobile-land:p-3.5 space-y-5 mobile-land:space-y-3 max-h-[82vh] mobile-land:max-h-none mobile-land:flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 mobile-land:grid-cols-3 gap-3 mobile-land:gap-2 tabular-nums">
            <div className="bg-[#080c15] border border-white/10 rounded-xl p-3.5">
              <div className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-400" /> História Senna
              </div>
              <div className="font-display text-base font-bold text-white mt-1">
                Capítulo {storyUnlockedIndex + 1} / {STORY_CHAPTERS.length}
              </div>
              <div className="text-xs text-slate-400">Progresso salvo</div>
            </div>

            <div className="bg-[#080c15] border border-white/10 rounded-xl p-3.5">
              <div className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-cyan-400" /> Minha Carreira
              </div>
              {myCareerSave ? (
                <>
                  <div className="font-display text-base font-bold text-white mt-1 truncate">
                    {getDriverFullName(myCareerSave.driver)}
                  </div>
                  <div className="text-xs text-emerald-400">
                    {careerTier?.shortName} · {formatCredits(myCareerSave.credits || 0)}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-base font-bold text-slate-400 mt-1">Não iniciada</div>
                  <div className="text-xs text-slate-500">Crie seu piloto no menu</div>
                </>
              )}
            </div>

            <div className="bg-[#080c15] border border-white/10 rounded-xl p-3.5">
              <div className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-400" /> Armazenamento
              </div>
              <div className="font-display text-base font-bold text-white mt-1">
                {trophyCount} / {totalTrophies} troféus
              </div>
              <div className="text-xs text-emerald-400 flex items-center gap-1">
                {isGuest || isOffline ? (
                  <>
                    <HardDrive className="w-3.5 h-3.5 shrink-0" />
                    <span>{isGuest ? 'localStorage local' : 'Offline (localStorage)'}</span>
                  </>
                ) : (
                  <>
                    <CloudCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {lastSyncedAt
                        ? `Firestore · ${new Date(lastSyncedAt).toLocaleTimeString('pt-BR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : 'Sincronizado'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {isGuest ? (
            <div className="bg-[#080c15] border border-cyan-500/35 rounded-xl p-4 space-y-3">
              <div className="text-sm font-bold text-white">
                Você está jogando como Convidado
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Seu progresso atual (História, Minha Carreira, carros desbloqueados e configurações)
                está salvo neste navegador em <code className="text-cyan-300">localStorage</code>.
                Crie uma conta ou faça login com e-mail e senha para salvar na nuvem e migrar seu
                progresso automaticamente.
              </p>
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[44px] w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-xs rounded-xl flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" /> Entrar ou Criar Conta na Nuvem
              </button>
            </div>
          ) : (
            <>
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/60 text-rose-200 text-xs font-semibold">
                  {errorMsg}
                </div>
              )}
              {successMsg && (
                <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/60 text-emerald-200 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <form
                onSubmit={handleSaveProfile}
                className="bg-[#080c15] border border-white/10 rounded-xl p-4 space-y-3.5"
              >
                <div className="text-xs font-bold text-white">Editar Informações da Conta</div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">
                      Nome do Piloto
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <SafeTextInput
                        name="username"
                        type="text"
                        value={username}
                        onValueChange={setUsername}
                        maxLength={28}
                        className="w-full min-h-[42px] pl-9 pr-3 py-2 bg-slate-900 border border-white/15 focus:border-cyan-400 focus:outline-none rounded-xl text-xs text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">
                      E-mail
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <SafeTextInput
                        name="email"
                        type="email"
                        value={email}
                        onValueChange={setEmail}
                        className="w-full min-h-[42px] pl-9 pr-3 py-2 bg-slate-900 border border-white/15 focus:border-cyan-400 focus:outline-none rounded-xl text-xs text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">
                      Senha Atual (para alterar e-mail ou senha)
                    </label>
                    <SafeTextInput
                      name="currentPassword"
                      type="password"
                      value={currentPassword}
                      onValueChange={setCurrentPassword}
                      placeholder="Opcional"
                      className="w-full min-h-[42px] px-3 py-2 bg-slate-900 border border-white/15 focus:border-cyan-400 focus:outline-none rounded-xl text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">
                      Nova Senha
                    </label>
                    <SafeTextInput
                      name="newPassword"
                      type="password"
                      value={newPassword}
                      onValueChange={setNewPassword}
                      placeholder="Deixe vazio para manter"
                      className="w-full min-h-[42px] px-3 py-2 bg-slate-900 border border-white/15 focus:border-cyan-400 focus:outline-none rounded-xl text-xs text-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[42px] px-4 py-2 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Salvando...' : 'Salvar Alterações'}
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[42px] px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4 text-amber-400" /> Sair da Conta
                </button>

                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm((v) => !v)}
                  className="min-h-[42px] px-4 py-2 bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/40 text-rose-200 font-bold text-xs rounded-xl flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4 text-rose-400" /> Excluir Minha Conta
                </button>
              </div>

              {showDeleteConfirm && (
                <form
                  onSubmit={handleConfirmDelete}
                  className="bg-rose-950/40 border border-rose-500/60 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start gap-2.5 text-xs text-rose-200">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>
                      Esta ação é irreversível e apagará permanentemente sua conta e todo o
                      progresso salvo no Firestore. Digite sua senha para confirmar:
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <SafeTextInput
                      name="deletePassword"
                      type="password"
                      value={deletePassword}
                      onValueChange={setDeletePassword}
                      placeholder="Sua senha atual"
                      className="flex-1 min-h-[42px] px-3 py-2 bg-slate-950 border border-rose-500/50 rounded-xl text-xs text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={deleting}
                      className="min-h-[42px] px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl whitespace-nowrap"
                    >
                      {deleting ? 'Excluindo...' : 'Confirmar Exclusão'}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
