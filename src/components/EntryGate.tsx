import React, { useState } from 'react';
import { ArrowLeft, GraduationCap, ShieldCheck, UserPlus } from 'lucide-react';
import { TurkishFlag } from './TurkishFlag';

interface EntryGateProps {
  adminSetupRequired: boolean;
  adminUsername: string;
  onSetupAdmin: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onLogin: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onRegister: (username: string, password: string) => Promise<{ ok: boolean; error?: string; message?: string }>;
}

type RoleChoice = 'choose' | 'teacher' | 'student-login' | 'student-register';

export const EntryGate: React.FC<EntryGateProps> = ({
  adminSetupRequired,
  adminUsername,
  onSetupAdmin,
  onLogin,
  onRegister,
}) => {
  const [step, setStep] = useState<RoleChoice>('choose');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const resetMessages = () => {
    setError('');
    setInfo('');
  };

  const goTo = (next: RoleChoice) => {
    resetMessages();
    setPassword('');
    if (next === 'teacher' && adminSetupRequired) {
      setUsername(adminUsername);
    } else if (next === 'choose') {
      setUsername('');
    }
    setStep(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setError('Kullanıcı adı ve parola gereklidir.');
      return;
    }

    setBusy(true);
    try {
      if (step === 'teacher' && adminSetupRequired) {
        const res = await onSetupAdmin(cleanUser, password);
        if (!res.ok) {
          setError(res.error || 'Öğretmen hesabı oluşturulamadı.');
        }
      } else if (step === 'student-register') {
        const res = await onRegister(cleanUser, password);
        if (!res.ok) {
          setError(res.error || 'Kayıt oluşturulamadı.');
        } else {
          setPassword('');
          setStep('student-login');
          setInfo(res.message || 'Kaydınız oluşturuldu. Şimdi kullanıcı adı ve parolanızla giriş yapabilirsiniz.');
        }
      } else {
        const res = await onLogin(cleanUser, password);
        if (!res.ok) {
          setError(res.error || 'Kullanıcı adı veya parola hatalı.');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[540px]">
        <div className="card hero-card !p-7 sm:!p-10">
          <div className="flex justify-center">
            <TurkishFlag />
          </div>

          <h1 className="text-[clamp(26px,4vw,36px)] font-semibold tracking-tight text-slate-900 leading-tight">
            Canan Yakut Eğitim Platformu
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
            {step === 'choose'
              ? 'Devam etmek için giriş türünüzü seçin.'
              : step === 'teacher'
              ? adminSetupRequired
                ? 'İlk kurulum: öğretmen hesabınız için parolanızı belirleyin.'
                : 'Öğretmen kullanıcı adı ve parolanızla giriş yapın.'
              : step === 'student-register'
              ? 'Kayıt olmak için yalnızca kullanıcı adı ve parola belirleyin.'
              : 'Öğrenci kullanıcı adı ve parolanızla giriş yapın.'}
          </p>

          {step === 'choose' ? (
            <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-left">
              <button
                type="button"
                onClick={() => goTo('teacher')}
                className="group rounded-2xl border border-[var(--border)] bg-white p-5 hover:border-[var(--navy)] hover:shadow-md transition-all cursor-pointer flex flex-col gap-3"
              >
                <div className="w-11 h-11 rounded-xl bg-indigo-50 text-[var(--navy)] flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 group-hover:text-[var(--navy)] transition-colors">
                    Öğretmen Girişi
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Tüm içerikleri düzenle, ödev ver, notlandır ve öğrencileri takip et.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => goTo('student-login')}
                className="group rounded-2xl border border-[var(--border)] bg-white p-5 hover:border-[var(--crimson)] hover:shadow-md transition-all cursor-pointer flex flex-col gap-3"
              >
                <div className="w-11 h-11 rounded-xl bg-rose-50 text-[var(--crimson)] flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 group-hover:text-[var(--crimson)] transition-colors">
                    Öğrenci Girişi
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Ödevlerini görüntüle, cevap gönder ve öğretmeninle mesajlaş.
                  </p>
                </div>
              </button>
            </div>
          ) : (
            <div className="mt-6 text-left">
              <button
                type="button"
                onClick={() => goTo('choose')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 mb-4 cursor-pointer bg-transparent border-0 p-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Giriş türü seçimine dön
              </button>

              {step !== 'teacher' && (
                <div className="segmented w-full mb-4">
                  <button
                    type="button"
                    className={`segmented-btn flex-1 ${step === 'student-login' ? 'active' : ''}`}
                    onClick={() => goTo('student-login')}
                  >
                    Öğrenci Girişi
                  </button>
                  <button
                    type="button"
                    className={`segmented-btn flex-1 ${step === 'student-register' ? 'active' : ''}`}
                    onClick={() => goTo('student-register')}
                  >
                    Kayıt Ol
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
                {step === 'teacher' && adminSetupRequired && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-900 leading-relaxed">
                    İlk girişte öğretmen parolanızı belirleyip kaydedin. Sonraki tüm girişlerde bu kullanıcı adı ve parola kullanılacaktır.
                  </div>
                )}

                <div>
                  <label className="label" htmlFor="entry-username">
                    Kullanıcı Adı
                  </label>
                  <input
                    id="entry-username"
                    className="input bg-white"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    readOnly={step === 'teacher' && adminSetupRequired}
                    placeholder={
                      step === 'teacher'
                        ? adminUsername
                        : step === 'student-register'
                        ? 'Örn: deniz_6a'
                        : 'Öğrenci kullanıcı adınız'
                    }
                    minLength={3}
                    maxLength={32}
                    required
                  />
                </div>

                <div>
                  <label className="label" htmlFor="entry-password">
                    {step === 'teacher' && adminSetupRequired ? 'Öğretmen Parolası Belirle' : 'Parola'}
                  </label>
                  <input
                    id="entry-password"
                    type="password"
                    className="input bg-white"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={
                      step === 'student-register' || (step === 'teacher' && adminSetupRequired)
                        ? 'new-password'
                        : 'current-password'
                    }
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

                <button
                  type="submit"
                  className={`btn w-full mt-1 ${step === 'teacher' ? 'btn-navy' : 'btn-crimson'}`}
                  disabled={busy}
                >
                  {busy ? (
                    'İşleniyor...'
                  ) : step === 'teacher' && adminSetupRequired ? (
                    <>
                      <ShieldCheck className="w-4 h-4" /> Parolayı Kaydet ve Giriş Yap
                    </>
                  ) : step === 'student-register' ? (
                    <>
                      <UserPlus className="w-4 h-4" /> Kaydı Tamamla
                    </>
                  ) : step === 'teacher' ? (
                    <>
                      <ShieldCheck className="w-4 h-4" /> Öğretmen Girişi Yap
                    </>
                  ) : (
                    <>
                      <GraduationCap className="w-4 h-4" /> Öğrenci Girişi Yap
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
