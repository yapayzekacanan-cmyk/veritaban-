import React, { useState } from 'react';
import { Clock, Lock, LogOut, ShieldCheck, UserPlus, X } from 'lucide-react';
import type { AuthUser } from '../types';
import { formatDurationTr } from '../data/seed';

interface AuthModalProps {
  open: boolean;
  user: AuthUser | null;
  schemaMissing: boolean;
  onClose: () => void;
  onLogin: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onRegister: (username: string, password: string) => Promise<{ ok: boolean; error?: string; message?: string }>;
  onLogout: () => Promise<void>;
  onOpenTeacherPanel: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  user,
  schemaMissing,
  onClose,
  onLogin,
  onRegister,
  onLogout,
  onOpenTeacherPanel,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setError('Kullanıcı adı ve parola gereklidir.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'register') {
        const res = await onRegister(cleanUser, password);
        if (!res.ok) {
          setError(res.error || 'Kayıt oluşturulamadı.');
        } else {
          // Requirement: redirect student to login screen after registration
          setMode('login');
          setPassword('');
          setInfo(res.message || 'Kaydınız oluşturuldu. Şimdi giriş yapabilirsiniz.');
        }
      } else {
        const res = await onLogin(cleanUser, password);
        if (!res.ok) {
          setError(res.error || 'Giriş yapılamadı.');
        } else {
          setPassword('');
          setError('');
          setInfo('');
          onClose();
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-label={user ? 'Hesap Bilgileri' : 'Giriş ve Kayıt'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box">
        <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[var(--border)]">
          <div className="flex items-center gap-2">
            {user?.role === 'admin' ? (
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
            ) : mode === 'register' && !user ? (
              <UserPlus className="w-5 h-5 text-indigo-700" />
            ) : (
              <Lock className="w-5 h-5 text-rose-600" />
            )}
            <h2 className="text-[21px] font-semibold text-slate-900">
              {user
                ? user.role === 'admin'
                  ? 'Öğretmen Hesabı'
                  : 'Öğrenci Hesabı'
                : mode === 'register'
                ? 'Öğrenci Kayıt Ol'
                : 'Portal Girişi'}
            </h2>
          </div>
          <button type="button" className="icon-btn icon-btn-neutral" onClick={onClose} aria-label="Kapat">
            <X className="w-4 h-4" />
          </button>
        </div>

        {user ? (
          <div className="mt-4 flex flex-col gap-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
              <p className="text-sm font-semibold text-slate-900">@{user.display_username}</p>
              <p className="text-xs text-slate-600 mt-1">
                {user.role === 'admin'
                  ? 'Yönetici (Öğretmen) — Tüm içerikleri düzenleyebilir, öğrencileri ve mesajları takip edebilir.'
                  : 'Öğrenci — Görüntüleme, ödev teslim etme ve mesajlaşma yetkisi aktif.'}
              </p>
              <div className="mt-3 pt-3 border-t border-[var(--border)] flex items-center gap-2 text-xs text-slate-600 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-indigo-700" />
                <span>Toplam aktif süre: {formatDurationTr(user.total_active_seconds)}</span>
              </div>
            </div>

            {user.role === 'admin' && (
              <button
                type="button"
                className="btn btn-navy w-full"
                onClick={() => {
                  onOpenTeacherPanel();
                  onClose();
                }}
              >
                <ShieldCheck className="w-4 h-4" /> Yönetim Panelini Aç
              </button>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-[var(--border)]">
              <button
                type="button"
                className="btn btn-danger-ghost"
                onClick={async () => {
                  await onLogout();
                  onClose();
                }}
              >
                <LogOut className="w-4 h-4" /> Çıkış Yap
              </button>
              <button type="button" className="btn btn-outline" onClick={onClose}>
                Kapat
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4">
            {schemaMissing && (
              <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 leading-relaxed">
                Supabase tabloları henüz oluşturulmamış görünüyor. Lütfen proje klasöründeki{' '}
                <strong className="font-mono">supabase_schema.sql</strong> dosyasını Supabase SQL Editor içinde çalıştırın.
              </div>
            )}

            <div className="segmented w-full mb-4">
              <button
                type="button"
                className={`segmented-btn flex-1 ${mode === 'login' ? 'active' : ''}`}
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfo('');
                }}
              >
                Giriş Yap
              </button>
              <button
                type="button"
                className={`segmented-btn flex-1 ${mode === 'register' ? 'active' : ''}`}
                onClick={() => {
                  setMode('register');
                  setError('');
                  setInfo('');
                }}
              >
                Öğrenci Kayıt Ol
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              <p className="text-xs text-slate-600 leading-relaxed">
                {mode === 'register'
                  ? 'Kayıt için yalnızca bir kullanıcı adı ve parola belirleyin. Kayıttan sonra giriş ekranına yönlendirilirsiniz.'
                  : 'Öğretmen (yönetici) veya öğrenci kullanıcı adı ve parolanızla giriş yapın.'}
              </p>

              <div>
                <label className="label" htmlFor="auth-username">
                  Kullanıcı Adı
                </label>
                <input
                  id="auth-username"
                  className="input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder={mode === 'register' ? 'Örn: deniz_6a' : 'Kullanıcı adınız'}
                  minLength={3}
                  maxLength={32}
                  required
                />
              </div>

              <div>
                <label className="label" htmlFor="auth-password">
                  Parola
                </label>
                <input
                  id="auth-password"
                  type="password"
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  placeholder="••••••••"
                  minLength={4}
                  required
                />
              </div>

              {info && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  {info}
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 mt-2">
                <button type="button" className="btn btn-outline" onClick={onClose}>
                  Vazgeç
                </button>
                <button type="submit" className="btn btn-navy" disabled={busy}>
                  {busy
                    ? 'İşleniyor...'
                    : mode === 'register'
                    ? 'Kaydı Tamamla'
                    : 'Giriş Yap'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
