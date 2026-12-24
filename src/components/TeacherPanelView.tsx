import React, { useMemo, useState } from 'react';
import {
  Clock,
  Database,
  Download,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { AdminStudentInfo, PortalData } from '../types';
import { downloadText, formatDateTimeTr, formatDurationTr, offsetDate } from '../data/seed';

interface TeacherPanelViewProps {
  students: AdminStudentInfo[];
  portalData: PortalData;
  assignmentsCount: number;
  allMessagesCount: number;
  schemaMissing: boolean;
  onRefreshStudents: () => Promise<void>;
  onMessageStudent: (username: string) => void;
  onImportJson: (data: PortalData) => void;
  onResetSeed: () => void;
}

export const TeacherPanelView: React.FC<TeacherPanelViewProps> = ({
  students,
  portalData,
  assignmentsCount,
  allMessagesCount,
  schemaMissing,
  onRefreshStudents,
  onMessageStudent,
  onImportJson,
  onResetSeed,
}) => {
  const [query, setQuery] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => s.username.includes(q) || s.display_username.toLowerCase().includes(q));
  }, [students, query]);

  const onlineCount = useMemo(() => students.filter((s) => s.is_online).length, [students]);
  const totalSeconds = useMemo(
    () => students.reduce((sum, s) => sum + (Number(s.total_active_seconds) || 0), 0),
    [students]
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshStudents();
    } finally {
      setRefreshing(false);
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && Array.isArray(parsed.students)) {
          onImportJson(parsed as PortalData);
        }
      } catch {
        // Handled silently
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="card">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border)]">
          <div>
            <h1 className="text-[26px] font-semibold text-slate-900">Öğretmen Yönetim Paneli</h1>
            <p className="text-sm text-slate-500 mt-1">
              Sisteme kayıtlı öğrencileri, sitede aktif kalma sürelerini ve etkinliklerini buradan takip edin.
            </p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Yenile
          </button>
        </div>

        {schemaMissing && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 leading-relaxed">
            Supabase bağlantısı hazır ancak tablolar henüz oluşturulmamış. Proje klasöründeki{' '}
            <strong className="font-mono">supabase_schema.sql</strong> dosyasını Supabase SQL Editor içinde çalıştırın.
          </div>
        )}

        <div className="summary-strip mt-5">
          <div className="summary-cell tone-sky !cursor-default">
            <p className="summary-label">Kayıtlı Öğrenci</p>
            <p className="summary-value">{students.length}</p>
            <p className="summary-sub tabular-nums">{onlineCount} çevrimiçi</p>
          </div>
          <div className="summary-cell tone-mint !cursor-default">
            <p className="summary-label">Toplam Aktif Süre</p>
            <p className="summary-value text-[22px]">{formatDurationTr(totalSeconds)}</p>
            <p className="summary-sub">Tüm öğrenciler</p>
          </div>
          <div className="summary-cell tone-amber !cursor-default">
            <p className="summary-label">Yayınlanan Ödev</p>
            <p className="summary-value">{assignmentsCount}</p>
            <p className="summary-sub">Zaman &amp; dosya destekli</p>
          </div>
          <div className="summary-cell tone-violet !cursor-default">
            <p className="summary-label">Toplam Mesaj</p>
            <p className="summary-value">{allMessagesCount}</p>
            <p className="summary-sub">Denetlenebilir kayıt</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-sans text-sm font-semibold text-slate-900">
            Kayıtlı Öğrenciler ve Aktif Süre Takibi
          </h2>
          <input
            className="input input-sm max-w-[240px]"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kullanıcı adı ara..."
          />
        </div>

        <div className="table-wrap">
          <table className="track-table">
            <thead>
              <tr>
                <th>Kullanıcı Adı</th>
                <th>Durum</th>
                <th>Aktif Kalma Süresi</th>
                <th>Son Görülme</th>
                <th className="text-center">Ödev Teslimi</th>
                <th className="text-center">Mesaj</th>
                <th className="text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-500">
                    {students.length === 0
                      ? 'Henüz kayıt olan öğrenci bulunmuyor.'
                      : 'Arama kriterine uyan öğrenci bulunamadı.'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((stu) => (
                  <tr key={stu.id}>
                    <td className="font-semibold text-slate-900">@{stu.display_username}</td>
                    <td>
                      <span
                        className={`text-xs font-semibold ${
                          stu.is_online ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {stu.is_online ? 'Çevrimiçi' : 'Çevrimdışı'}
                      </span>
                    </td>
                    <td className="font-mono text-xs text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-indigo-600" />
                        {formatDurationTr(stu.total_active_seconds)}
                      </span>
                    </td>
                    <td className="tabular-nums text-xs text-slate-600">
                      {formatDateTimeTr(stu.last_seen_at)}
                    </td>
                    <td className="text-center tabular-nums font-medium">{stu.submission_count}</td>
                    <td className="text-center tabular-nums font-medium">
                      {stu.sent_message_count}
                      {stu.unread_to_admin > 0 && (
                        <span className="ml-1.5 text-xs font-semibold text-rose-600">
                          ({stu.unread_to_admin} yeni)
                        </span>
                      )}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => onMessageStudent(stu.username)}
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> Mesaj Yaz
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="flex items-center gap-2 pb-3 border-b border-[var(--border)]">
          <Database className="w-4 h-4 text-indigo-700" />
          <h2 className="text-[19px] font-semibold text-slate-900">Veritabanı &amp; Yedekleme</h2>
        </div>
        <p className="text-sm text-slate-500 mt-3 leading-relaxed">
          Tüm portal verileri Supabase PostgreSQL üzerinde tutulur. Dilerseniz ek olarak JSON yedeği alabilir veya başlangıç verilerine dönebilirsiniz.
        </p>

        <div className="flex flex-wrap items-center gap-3 mt-4">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() =>
              downloadText(
                `muallim-defteri-yedek-${offsetDate(0)}.json`,
                JSON.stringify(portalData, null, 2),
                'application/json;charset=utf-8'
              )
            }
          >
            <Download className="w-3.5 h-3.5" /> Yedeği İndir (.json)
          </button>

          <label className="btn btn-outline btn-sm cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Yedeği Yükle
            <input type="file" accept="application/json,.json" className="hidden" onChange={handleFileImport} />
          </label>

          {!confirmReset ? (
            <button
              type="button"
              className="btn btn-danger-ghost btn-sm"
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Başlangıç Verilerine Sıfırla
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs">
              <span className="font-medium text-rose-800">Emin misiniz?</span>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmReset(false)}>
                İptal
              </button>
              <button
                type="button"
                className="btn btn-crimson btn-sm"
                onClick={() => {
                  onResetSeed();
                  setConfirmReset(false);
                }}
              >
                Sıfırla
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-[var(--border-soft)] flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>
            Tüm kullanıcı parolaları sunucu tarafında scrypt ile güvenli biçimde saklanır; dosyalar ve mesajlar kalıcı olarak kaydedilir.
          </span>
        </div>
      </div>
    </div>
  );
};
