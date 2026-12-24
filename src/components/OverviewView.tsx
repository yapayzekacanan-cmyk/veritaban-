import React from 'react';
import { ArrowRight, CalendarPlus, Download, Pin } from 'lucide-react';
import type { Assignment, AuthUser, NavTab, PortalData } from '../types';
import { TurkishFlag } from './TurkishFlag';
import {
  buildGoogleCalUrl,
  downloadIcs,
  formatDateTimeTr,
  formatDateTr,
  isAssignmentActive,
} from '../data/seed';

interface OverviewViewProps {
  data: PortalData;
  assignments: Assignment[];
  user: AuthUser | null;
  onNavigate: (tab: NavTab) => void;
  onOpenMessages: () => void;
  onOpenPlansMessages: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  data,
  assignments,
  user,
  onNavigate,
  onOpenMessages,
  onOpenPlansMessages,
}) => {
  const trackedCount = data.students.filter((s) => s.trackedWeekly).length;
  const handsCount = data.students.filter((s) => s.handRaised).length;
  const weekPlans = data.lessonPlans.filter((p) => p.weekNumber === data.currentWeek);
  const donePlans = weekPlans.filter((p) => p.completed).length;
  const activeAssignments = assignments.filter((a) => isAssignmentActive(a));

  const pinned = data.announcements
    .slice()
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 2);

  const upcoming = assignments.slice(0, 3);

  return (
    <div className="flex flex-col gap-6">
      <section className="card hero-card">
        <TurkishFlag />
        <h1 className="text-[clamp(26px,3.2vw,36px)] font-semibold tracking-tight text-slate-900">
          Canan Yakut Eğitim Platformu
        </h1>
        <p className="mt-2.5 mx-auto max-w-[560px] text-[15px] leading-relaxed text-slate-600">
          Haftalık öğrenci ödev ve devamsızlık takibi, dosya destekli ödev teslimleri, mesajlaşma, ders planları ve söz hakkı portalı.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span className="tabular-nums">{data.currentWeek}. Hafta Aktif</span>
          <span aria-hidden="true">·</span>
          <span>
            {user?.role === 'admin'
              ? 'Yönetici Modu (Düzenleme Açık)'
              : user?.role === 'student'
              ? `Öğrenci Girişi (@${user.display_username})`
              : 'Ziyaretçi Görüntüleme Modu'}
          </span>
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <button type="button" className="btn btn-navy" onClick={() => onNavigate('odevler')}>
            Ödevleri Gör <ArrowRight className="w-4 h-4" />
          </button>
          <button type="button" className="btn btn-crimson" onClick={onOpenMessages}>
            Mesajlaşma
          </button>
        </div>
      </section>

      <section className="summary-strip">
        <button type="button" className="summary-cell tone-sky" onClick={() => onNavigate('takip')}>
          <p className="summary-label">Takipli Öğrenci</p>
          <p className="summary-value">{trackedCount}</p>
          <p className="summary-sub">Haftalık çizelge</p>
        </button>
        <button type="button" className="summary-cell tone-amber" onClick={() => onNavigate('odevler')}>
          <p className="summary-label">Aktif Ödev</p>
          <p className="summary-value">{activeAssignments.length}</p>
          <p className="summary-sub">Toplam {assignments.length} ödev</p>
        </button>
        <button type="button" className="summary-cell tone-mint" onClick={() => onNavigate('soz-hakki')}>
          <p className="summary-label">Söz Hakkı Havuzu</p>
          <p className="summary-value">{data.students.length}</p>
          <p className="summary-sub tabular-nums">{handsCount} parmak kaldıran</p>
        </button>
        <button type="button" className="summary-cell tone-violet" onClick={() => onNavigate('plan-not')}>
          <p className="summary-label">Ders Planı</p>
          <p className="summary-value">
            {donePlans}/{weekPlans.length}
          </p>
          <p className="summary-sub tabular-nums">{data.currentWeek}. hafta tamamlandı</p>
        </button>
      </section>

      {pinned.length > 0 && (
        <section className="card">
          <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[var(--border)]">
            <h2 className="text-[21px] font-semibold text-slate-900">Öğretmen Duyuruları</h2>
            <button
              type="button"
              className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
              onClick={onOpenPlansMessages}
            >
              Tümünü Gör
            </button>
          </div>
          <div className="list-divide">
            {pinned.map((item) => (
              <article key={item.id}>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  {item.pinned && (
                    <>
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                        <Pin className="w-3 h-3" /> Sabitlenmiş
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>{item.author}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatDateTr(item.createdAt)}</span>
                </div>
                <h3 className="font-sans text-base font-semibold text-slate-900 mt-1">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed mt-1 whitespace-pre-line">{item.content}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="card">
        <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[var(--border)]">
          <h2 className="text-[21px] font-semibold text-slate-900">Yaklaşan Ödevler</h2>
          <button
            type="button"
            className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
            onClick={() => onNavigate('odevler')}
          >
            Ödev Sayfası
          </button>
        </div>
        {upcoming.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-semibold text-slate-700">Şu an kayıtlı ödev bulunmuyor.</p>
          </div>
        ) : (
          <div className="list-divide">
            {upcoming.map((hw) => {
              const active = isAssignmentActive(hw);
              return (
                <article key={hw.id} className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">{hw.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span className={active ? 'font-semibold text-emerald-700' : 'text-slate-500'}>
                        {active ? 'Aktif' : 'Pasif'}
                      </span>
                      {hw.due_at && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">Son teslim: {formatDateTimeTr(hw.due_at)}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-sans text-base font-semibold text-slate-900 mt-1">{hw.title}</h3>
                    {hw.description && (
                      <p className="text-sm text-slate-600 leading-relaxed mt-1 whitespace-pre-line">
                        {hw.description}
                      </p>
                    )}
                  </div>
                  {hw.due_at && (
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        className="btn btn-navy btn-sm"
                        href={buildGoogleCalUrl(hw)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" /> Google Takvim
                      </a>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => downloadIcs(hw)}
                        title="Takvim dosyası (.ics) indir"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
