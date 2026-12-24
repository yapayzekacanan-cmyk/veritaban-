import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Plus, Trash2, X } from 'lucide-react';
import type { PortalData } from '../types';
import {
  ATTENDANCE_CYCLE,
  ATTENDANCE_META,
  HOMEWORK_CYCLE,
  HOMEWORK_META,
  WEEK_DAYS,
  downloadText,
} from '../data/seed';

interface TrackerViewProps {
  data: PortalData;
  isAdmin: boolean;
  onChangeWeek: (week: number) => void;
  onCycleCell: (studentId: string, dayKey: string, mode: 'odev' | 'devamsizlik') => void;
  onUpdateWeekNote: (note: string) => void;
  onAddStudent: (firstName: string, surname: string, number: number | null, grade: string, trackedWeekly: boolean) => void;
  onDeleteStudent: (id: string) => void;
  notify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export const TrackerView: React.FC<TrackerViewProps> = ({
  data,
  isAdmin,
  onChangeWeek,
  onCycleCell,
  onUpdateWeekNote,
  onAddStudent,
  onDeleteStudent,
  notify,
}) => {
  const [mode, setMode] = useState<'odev' | 'devamsizlik'>('odev');
  const [showAdd, setShowAdd] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [number, setNumber] = useState('');
  const [grade, setGrade] = useState('6-A');

  const tracked = data.students.filter((s) => s.trackedWeekly);
  const weekKey = `week-${data.currentWeek}`;
  const rec = data.weeklyTracking[weekKey] || { entries: {}, note: '' };

  const getEntry = (sid: string, day: string) =>
    rec.entries[`${sid}_${day}`] || { attendance: 'bos' as const, homework: 'bos' as const };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) return;
    onAddStudent(firstName.trim(), surname.trim(), number ? parseInt(number, 10) : null, grade.trim() || '6-A', true);
    setFirstName('');
    setSurname('');
    setNumber('');
    setShowAdd(false);
  };

  const handleExportCsv = () => {
    const headers = ['No', 'Öğrenci', 'Sınıf']
      .concat(WEEK_DAYS.map((w) => `${w.label} (${mode === 'odev' ? 'Ödev' : 'Devamsızlık'})`))
      .concat(['Özet']);
    const rows = tracked.map((s) => {
      const cols = WEEK_DAYS.map((w) => {
        const en = getEntry(s.id, w.key);
        return mode === 'odev' ? HOMEWORK_META[en.homework].label : ATTENDANCE_META[en.attendance].label;
      });
      const sum =
        mode === 'odev'
          ? `${WEEK_DAYS.filter((w) => getEntry(s.id, w.key).homework === 'yapildi').length} Tam`
          : `${WEEK_DAYS.filter((w) => getEntry(s.id, w.key).attendance === 'var').length} Var`;
      return [String(s.number), `${s.firstName} ${s.maskedSurname}`, s.grade, ...cols, sum];
    });
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'))
        .join('\n');
    downloadText(`hafta-${data.currentWeek}-${mode}.csv`, csv, 'text/csv;charset=utf-8');
    notify('Haftalık çizelge CSV olarak indirildi.', 'success');
  };

  return (
    <div className="card">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <h1 className="text-[26px] font-semibold text-slate-900">Haftalık Öğrenci Takibi</h1>
          <p className="text-sm text-slate-500 mt-1">
            Öğrenci soyadları gizlilik için maskelenmiştir ({tracked.length} öğrenci).{' '}
            {isAdmin ? 'Durumu değiştirmek için hücrelere tıklayın.' : 'Salt okunur görünüm.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" /> CSV İndir
          </button>
          {isAdmin && (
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
          )}
        </div>
      </div>

      {isAdmin && showAdd && (
        <form onSubmit={handleAdd} className="mt-4 pb-4 border-b border-[var(--border)] grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="label">Ad</label>
            <input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Örn: Deniz" required />
          </div>
          <div>
            <label className="label">Soyad (Gizlenir)</label>
            <input className="input" value={surname} onChange={(e) => setSurname(e.target.value)} placeholder="Kaya → K***" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">No</label>
              <input className="input tabular-nums" type="number" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="121" />
            </div>
            <div>
              <label className="label">Sınıf</label>
              <input className="input" value={grade} onChange={(e) => setGrade(e.target.value)} />
            </div>
          </div>
          <button type="submit" className="btn btn-crimson w-full">
            Listeye Ekle
          </button>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${mode === 'odev' ? 'active' : ''}`}
            onClick={() => setMode('odev')}
          >
            Ödev Takibi
          </button>
          <button
            type="button"
            className={`segmented-btn ${mode === 'devamsizlik' ? 'active' : ''}`}
            onClick={() => setMode('devamsizlik')}
          >
            Devamsızlık Takibi
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={data.currentWeek <= 1}
            onClick={() => onChangeWeek(data.currentWeek - 1)}
            aria-label="Önceki hafta"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="tabular-nums text-sm font-semibold px-1.5 whitespace-nowrap">
            {data.currentWeek}. Hafta
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => onChangeWeek(data.currentWeek + 1)}
            aria-label="Sonraki hafta"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="track-table">
          <thead>
            <tr>
              <th className="w-[52px]">No</th>
              <th>Öğrenci</th>
              {WEEK_DAYS.map((day) => (
                <th key={day.key} className="text-center">
                  {day.label}
                </th>
              ))}
              <th className="text-right">Özet</th>
              {isAdmin && <th className="w-10" />}
            </tr>
          </thead>
          <tbody>
            {tracked.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 9 : 8} className="text-center py-8 text-slate-500">
                  Haftalık takip listesinde öğrenci bulunmuyor.
                </td>
              </tr>
            ) : (
              tracked.map((stu) => {
                const summary =
                  mode === 'odev'
                    ? `${WEEK_DAYS.filter((d) => getEntry(stu.id, d.key).homework === 'yapildi').length} Tam · ${WEEK_DAYS.filter((d) => getEntry(stu.id, d.key).homework === 'eksik').length} Eksik`
                    : `${WEEK_DAYS.filter((d) => getEntry(stu.id, d.key).attendance === 'var').length} Var · ${WEEK_DAYS.filter((d) => getEntry(stu.id, d.key).attendance === 'yok').length} Yok`;

                return (
                  <tr key={stu.id}>
                    <td className="font-mono text-slate-500">{stu.number}</td>
                    <td>
                      <strong className="font-semibold text-slate-900">
                        {stu.firstName} {stu.maskedSurname}
                      </strong>
                      <span className="text-xs text-slate-500 ml-1.5">{stu.grade}</span>
                    </td>
                    {WEEK_DAYS.map((day) => {
                      const e = getEntry(stu.id, day.key);
                      const meta = mode === 'odev' ? HOMEWORK_META[e.homework] : ATTENDANCE_META[e.attendance];
                      return (
                        <td key={day.key} className="text-center">
                          <button
                            type="button"
                            className={`status-cell-btn ${meta.cls} ${isAdmin ? 'editable' : ''}`}
                            onClick={() => {
                              if (!isAdmin) {
                                notify('Değişiklik yapmak için öğretmen girişi yapın.', 'info');
                                return;
                              }
                              onCycleCell(stu.id, day.key, mode);
                            }}
                            title={`${stu.firstName} ${stu.maskedSurname} — ${day.label}: ${meta.label}`}
                          >
                            {meta.short}
                          </button>
                        </td>
                      );
                    })}
                    <td className="text-right tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {summary}
                    </td>
                    {isAdmin && (
                      <td className="text-right">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onDeleteStudent(stu.id)}
                          title="Öğrenciyi çıkar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-4 pt-3.5 border-t border-[var(--border)]">
        <strong className="text-slate-700">Açıklama:</strong>
        {mode === 'odev' ? (
          <>
            <span>Tam = Yapıldı ({HOMEWORK_CYCLE.length} durum)</span>
            <span aria-hidden="true">·</span>
            <span>Eksik = Kısmen</span>
            <span aria-hidden="true">·</span>
            <span>Yok = Yapılmadı</span>
            <span aria-hidden="true">·</span>
            <span>— = Girilmedi</span>
          </>
        ) : (
          <>
            <span>Var = Derste ({ATTENDANCE_CYCLE.length} durum)</span>
            <span aria-hidden="true">·</span>
            <span>Yok = Devamsız</span>
            <span aria-hidden="true">·</span>
            <span>İzin = İzinli</span>
            <span aria-hidden="true">·</span>
            <span>Geç = Geç kaldı</span>
          </>
        )}
      </div>

      <div className="mt-4 pt-4 border-t border-[var(--border)]">
        <label className="label">{data.currentWeek}. Hafta Genel Notu</label>
        {isAdmin ? (
          <textarea
            className="textarea"
            rows={2}
            value={rec.note || ''}
            onChange={(e) => onUpdateWeekNote(e.target.value)}
            placeholder="Bu haftaya dair genel gözlem veya hatırlatmanızı yazın..."
          />
        ) : (
          <p className="text-sm text-slate-600 leading-relaxed">
            {rec.note || 'Bu hafta için henüz genel değerlendirme notu eklenmedi.'}
          </p>
        )}
      </div>
    </div>
  );
};
