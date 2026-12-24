import React, { useRef, useState } from 'react';
import { Check, Hand, Plus, RotateCcw, Shuffle, Trash2, X } from 'lucide-react';
import type { PortalData } from '../types';

interface ParticipationViewProps {
  data: PortalData;
  isAdmin: boolean;
  onAddStudent: (firstName: string, surname: string) => void;
  onDeleteStudent: (id: string) => void;
  onToggleHand: (id: string) => void;
  onGrantFloor: (id: string) => void;
  onClearHands: () => void;
  onResetSpoken: () => void;
  notify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export const ParticipationView: React.FC<ParticipationViewProps> = ({
  data,
  isAdmin,
  onAddStudent,
  onDeleteStudent,
  onToggleHand,
  onGrantFloor,
  onClearHands,
  onResetSpoken,
  notify,
}) => {
  const [poolFilter, setPoolFilter] = useState<'hands' | 'unspoken' | 'all'>('hands');
  const [isSpinning, setIsSpinning] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const timerRef = useRef<number | null>(null);

  const students = data.students;
  const raised = students.filter((s) => s.handRaised);
  const unspoken = students.filter((s) => s.spokenCount === 0);
  const sel = students.find((s) => s.id === selectedId) || null;
  const hl = students.find((s) => s.id === highlightedId) || null;

  const pickRandom = () => {
    if (students.length === 0) {
      notify('Havuzda öğrenci bulunmuyor.', 'error');
      return;
    }
    let pool = poolFilter === 'hands' ? raised : poolFilter === 'unspoken' ? unspoken : students;
    if (pool.length === 0) {
      pool = students;
      if (poolFilter === 'hands') {
        notify('Parmak kaldıran öğrenci olmadığı için tüm sınıftan seçim yapılıyor.', 'info');
      }
    }
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setIsSpinning(true);
    setSelectedId(null);

    let step = 0;
    const total = 14;
    const run = () => {
      const c = pool[Math.floor(Math.random() * pool.length)];
      setHighlightedId(c.id);
      step++;
      if (step < total) {
        timerRef.current = window.setTimeout(run, 55 + step * 14);
      } else {
        setSelectedId(c.id);
        setIsSpinning(false);
        notify(`Seçilen öğrenci: ${c.firstName} ${c.maskedSurname}`, 'success');
      }
    };
    run();
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) return;
    onAddStudent(firstName.trim(), surname.trim());
    setFirstName('');
    setSurname('');
    setShowAdd(false);
  };

  return (
    <div className="card">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <h1 className="text-[26px] font-semibold text-slate-900">Söz Hakkı Seçici</h1>
          <p className="text-sm text-slate-500 mt-1 tabular-nums">
            {students.length} öğrenci · {raised.length} parmak kaldıran · {unspoken.length} henüz söz almayan
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-navy btn-sm" onClick={() => setShowAdd((v) => !v)}>
              {showAdd ? (
                <>
                  <X className="w-3.5 h-3.5" /> Kapat
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" /> Öğrenci Ekle
                </>
              )}
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onResetSpoken}>
              <RotateCcw className="w-3.5 h-3.5" /> Sayıları Sıfırla
            </button>
          </div>
        )}
      </div>

      {isAdmin && showAdd && (
        <form onSubmit={handleAdd} className="mt-4 pb-4 border-b border-[var(--border)] grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="label">Ad</label>
            <input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Örn: Selin" required />
          </div>
          <div>
            <label className="label">Soyad (Gizlenir)</label>
            <input className="input" value={surname} onChange={(e) => setSurname(e.target.value)} placeholder="Örn: Yılmaz" />
          </div>
          <button type="submit" className="btn btn-crimson w-full">
            Havuza Ekle
          </button>
        </form>
      )}

      <div className="mt-5 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border)] p-6 text-center">
        <div className="segmented segmented-dark bg-white">
          <button
            type="button"
            className={`segmented-btn ${poolFilter === 'hands' ? 'active' : ''}`}
            onClick={() => setPoolFilter('hands')}
          >
            Parmak Kaldıranlar ({raised.length})
          </button>
          <button
            type="button"
            className={`segmented-btn ${poolFilter === 'unspoken' ? 'active' : ''}`}
            onClick={() => setPoolFilter('unspoken')}
          >
            Söz Almayanlar ({unspoken.length})
          </button>
          <button
            type="button"
            className={`segmented-btn ${poolFilter === 'all' ? 'active' : ''}`}
            onClick={() => setPoolFilter('all')}
          >
            Tüm Sınıf ({students.length})
          </button>
        </div>

        <div className="min-h-[96px] flex flex-col items-center justify-center my-4">
          {hl ? (
            <>
              <p className="text-xs text-slate-500 tabular-nums">
                Okul No {hl.number} · {hl.grade}
              </p>
              <p className="font-display text-[clamp(26px,3vw,34px)] font-semibold text-slate-900 mt-1">
                {hl.firstName} {hl.maskedSurname}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                {hl.handRaised ? 'Parmak kaldırıyor — söz hakkı verilebilir' : 'Şu an parmak kaldırmıyor'}
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-500 max-w-sm">
              Rastgele bir öğrenci belirlemek için aşağıdaki düğmeye tıklayın.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button type="button" className="btn btn-crimson" disabled={isSpinning || students.length === 0} onClick={pickRandom}>
            <Shuffle className="w-4 h-4" /> {isSpinning ? 'Seçiliyor...' : 'Rastgele Seç'}
          </button>
          {isAdmin && sel && !isSpinning && (
            <button type="button" className="btn btn-navy" onClick={() => onGrantFloor(sel.id)}>
              <Check className="w-4 h-4" /> Söz Hakkı Ver
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between mt-6">
        <h2 className="font-sans text-sm font-semibold text-slate-900">
          Sınıf Listesi ({students.length} Öğrenci)
        </h2>
        {isAdmin && raised.length > 0 && (
          <button type="button" className="text-xs font-medium text-slate-600 hover:underline cursor-pointer" onClick={onClearHands}>
            Tüm Elleri İndir
          </button>
        )}
      </div>

      <div className="roster-grid">
        {students.map((stu) => {
          let cls = 'stu-tile';
          if (selectedId === stu.id) cls += ' selected';
          else if (highlightedId === stu.id && isSpinning) cls += ' spinning';
          else if (stu.handRaised) cls += ' raised';
          return (
            <div key={stu.id} className={cls}>
              <button
                type="button"
                className="flex-1 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer"
                onClick={() => {
                  if (!isAdmin) {
                    notify('Parmak durumunu değiştirmek için öğretmen girişi yapın.', 'info');
                    return;
                  }
                  onToggleHand(stu.id);
                }}
              >
                <p className="font-mono text-[11px] text-slate-500">No {stu.number}</p>
                <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                  {stu.firstName} {stu.maskedSurname}
                </p>
                <div className="mt-1.5 text-[11px] text-slate-500 flex items-center gap-1.5 flex-wrap">
                  {stu.handRaised ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                      <Hand className="w-3 h-3" /> Parmak kaldırdı
                    </span>
                  ) : (
                    <span>Bekliyor</span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{stu.spokenCount} kez</span>
                </div>
              </button>
              {isAdmin && (
                <button type="button" className="icon-btn" onClick={() => onDeleteStudent(stu.id)} title="Öğrenciyi sil">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
