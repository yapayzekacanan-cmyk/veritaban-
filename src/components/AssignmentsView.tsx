import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Paperclip,
  Plus,
  Send,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { Assignment, AssignmentSubmission, AuthUser, FileAttachmentPayload } from '../types';
import {
  SUBJECT_OPTIONS,
  buildGoogleCalUrl,
  downloadIcs,
  formatDateTimeTr,
  formatFileSize,
  isAssignmentActive,
  offsetDate,
} from '../data/seed';
import { downloadAttachment, uploadPortalFile } from '../lib/api';

interface AssignmentsViewProps {
  user: AuthUser | null;
  assignments: Assignment[];
  submissions: AssignmentSubmission[];
  currentWeek: number;
  schemaMissing: boolean;
  onOpenAuth: () => void;
  onCreateAssignment: (payload: {
    title: string;
    subject: string;
    description: string;
    reminder_note: string;
    week_number: number;
    due_at: string | null;
    attachment: FileAttachmentPayload | null;
  }) => Promise<boolean>;
  onToggleActive: (id: string, isActive: boolean) => Promise<void>;
  onDeleteAssignment: (id: string) => Promise<void>;
  onSubmitAssignment: (payload: {
    assignment_id: string;
    text_response: string;
    attachment: FileAttachmentPayload | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  onGradeSubmission: (submissionId: string, score: number | null, feedback: string) => Promise<boolean>;
  notify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export const AssignmentsView: React.FC<AssignmentsViewProps> = ({
  user,
  assignments,
  submissions,
  currentWeek,
  schemaMissing,
  onOpenAuth,
  onCreateAssignment,
  onToggleActive,
  onDeleteAssignment,
  onSubmitAssignment,
  onGradeSubmission,
  notify,
}) => {
  const isAdmin = user?.role === 'admin';
  const isStudent = user?.role === 'student';

  const [subjectFilter, setSubjectFilter] = useState('Tümü');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'passive'>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create form state
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(SUBJECT_OPTIONS[1]);
  const [dueDate, setDueDate] = useState(offsetDate(3));
  const [dueTime, setDueTime] = useState('18:00');
  const [hasDeadline, setHasDeadline] = useState(true);
  const [weekNumber, setWeekNumber] = useState(currentWeek);
  const [description, setDescription] = useState('');
  const [reminderNote, setReminderNote] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);

  // Student submission UI state
  const [openSubmitId, setOpenSubmitId] = useState<string | null>(null);
  const [subText, setSubText] = useState('');
  const [subFile, setSubFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Teacher submissions view & grading state
  const [openSubsId, setOpenSubsId] = useState<string | null>(null);
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [draftFeedback, setDraftFeedback] = useState<Record<string, string>>({});
  const [gradingId, setGradingId] = useState<string | null>(null);

  const subjects = useMemo(() => {
    const set = new Set<string>(['Tümü']);
    assignments.forEach((a) => set.add(a.subject));
    return Array.from(set);
  }, [assignments]);

  const filtered = useMemo(() => {
    return assignments.filter((a) => {
      if (subjectFilter !== 'Tümü' && a.subject !== subjectFilter) return false;
      const active = isAssignmentActive(a);
      if (statusFilter === 'active' && !active) return false;
      if (statusFilter === 'passive' && active) return false;
      return true;
    });
  }, [assignments, subjectFilter, statusFilter]);

  const subsByAssignment = useMemo(() => {
    const map = new Map<string, AssignmentSubmission[]>();
    submissions.forEach((s) => {
      const list = map.get(s.assignment_id) || [];
      list.push(s);
      map.set(s.assignment_id, list);
    });
    return map;
  }, [submissions]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      let attachment: FileAttachmentPayload | null = null;
      if (pendingFile) {
        const up = await uploadPortalFile(pendingFile, 'assignments');
        if (up.error) {
          notify(up.error, 'error');
          setCreating(false);
          return;
        }
        attachment = up.payload || null;
      }

      const dueAt = hasDeadline && dueDate ? new Date(`${dueDate}T${dueTime || '23:59'}:00`).toISOString() : null;
      const ok = await onCreateAssignment({
        title: title.trim(),
        subject,
        description: description.trim(),
        reminder_note: reminderNote.trim(),
        week_number: weekNumber || currentWeek,
        due_at: dueAt,
        attachment,
      });

      if (ok) {
        setTitle('');
        setDescription('');
        setReminderNote('');
        setPendingFile(null);
        setShowCreateForm(false);
      }
    } finally {
      setCreating(false);
    }
  };

  const openStudentSubmit = (hw: Assignment, existing?: AssignmentSubmission) => {
    setOpenSubmitId((cur) => (cur === hw.id ? null : hw.id));
    setSubText(existing?.text_response || '');
    setSubFile(null);
  };

  const handleStudentSubmit = async (e: React.FormEvent, hw: Assignment) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let attachment: FileAttachmentPayload | null = null;
      if (subFile) {
        const up = await uploadPortalFile(subFile, 'submissions');
        if (up.error) {
          notify(up.error, 'error');
          setSubmitting(false);
          return;
        }
        attachment = up.payload || null;
      }
      const res = await onSubmitAssignment({
        assignment_id: hw.id,
        text_response: subText.trim(),
        attachment,
      });
      if (res.ok) {
        setOpenSubmitId(null);
        setSubText('');
        setSubFile(null);
      } else if (res.error) {
        notify(res.error, 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGrade = async (sub: AssignmentSubmission) => {
    const rawScore = draftScores[sub.id] !== undefined ? draftScores[sub.id] : sub.score !== null ? String(sub.score) : '';
    const feedback = draftFeedback[sub.id] !== undefined ? draftFeedback[sub.id] : sub.teacher_feedback || '';
    const trimmed = rawScore.trim();
    const score = trimmed === '' ? null : Math.max(0, Math.min(100, parseInt(trimmed, 10)));
    if (trimmed !== '' && Number.isNaN(score)) {
      notify('Not 0 ile 100 arasında bir sayı olmalıdır.', 'error');
      return;
    }
    setGradingId(sub.id);
    try {
      await onGradeSubmission(sub.id, score, feedback.trim());
    } finally {
      setGradingId(null);
    }
  };

  return (
    <div className="card">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <h1 className="text-[26px] font-semibold text-slate-900">Haftalık Ödevler</h1>
          <p className="text-sm text-slate-500 mt-1">
            Dosya veya metin cevabı yükleyebilir, süresi dolan ödevleri takip edip değerlendirmelerinizi görebilirsiniz.
          </p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-navy btn-sm" onClick={() => setShowCreateForm((v) => !v)}>
            {showCreateForm ? (
              <>
                <X className="w-3.5 h-3.5" /> Formu Kapat
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" /> Yeni Ödev Gönder
              </>
            )}
          </button>
        )}
      </div>

      {schemaMissing && (
        <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 leading-relaxed">
          Ödev sistemi ve teslimlerin veritabanında çalışması için{' '}
          <strong className="font-mono">supabase_schema.sql</strong> dosyasını Supabase SQL Editor içinde çalıştırın.
        </div>
      )}

      {isAdmin && showCreateForm && (
        <form onSubmit={handleCreate} className="mt-5 pb-5 border-b border-[var(--border)] flex flex-col gap-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="label">Ödev Başlığı</label>
              <input
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Örn: Kesirler Çalışma Yaprağı"
                required
              />
            </div>
            <div>
              <label className="label">Ders</label>
              <select className="select" value={subject} onChange={(e) => setSubject(e.target.value)}>
                {SUBJECT_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div>
              <label className="label flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={hasDeadline}
                  onChange={(e) => setHasDeadline(e.target.checked)}
                />
                <span>Son Teslim Tarihi</span>
              </label>
              <input
                className="input tabular-nums"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                disabled={!hasDeadline}
                required={hasDeadline}
              />
            </div>
            <div>
              <label className="label">Son Teslim Saati</label>
              <input
                className="input tabular-nums"
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                disabled={!hasDeadline}
              />
            </div>
            <div>
              <label className="label">Hafta</label>
              <input
                className="input tabular-nums"
                type="number"
                min={1}
                max={52}
                value={weekNumber}
                onChange={(e) => setWeekNumber(parseInt(e.target.value, 10) || 1)}
              />
            </div>
          </div>

          <div>
            <label className="label">Ödev Açıklaması</label>
            <textarea
              className="textarea"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Öğrencilerin yapması gerekenleri ve teslim beklentilerini yazın..."
            />
          </div>

          <div>
            <label className="label">Hatırlatma Notu (İsteğe bağlı)</label>
            <input
              className="input"
              value={reminderNote}
              onChange={(e) => setReminderNote(e.target.value)}
              placeholder="Örn: Çözümleri PDF veya fotoğraf olarak yükleyebilirsiniz."
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <label className="btn btn-outline btn-sm cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Ödev Dosyası Ekle
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.doc,.docx,.txt,.md,.csv,.xlsx,.ppt,.pptx,.zip,image/*"
                  onChange={(e) => setPendingFile(e.target.files?.[0] || null)}
                />
              </label>
              {pendingFile && (
                <span className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5" />
                  {pendingFile.name} ({formatFileSize(pendingFile.size)})
                  <button
                    type="button"
                    className="text-rose-600 hover:underline ml-1"
                    onClick={() => setPendingFile(null)}
                  >
                    Kaldır
                  </button>
                </span>
              )}
            </div>

            <button type="submit" className="btn btn-crimson" disabled={creating}>
              {creating ? 'Yayınlanıyor...' : 'Ödevi Yayınla'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
        <div className="flex flex-wrap gap-1.5">
          {subjects.map((s) => (
            <button
              key={s}
              type="button"
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                subjectFilter === s
                  ? 'bg-[var(--navy)] text-white'
                  : 'bg-[var(--bg)] text-slate-600 hover:text-slate-900'
              }`}
              onClick={() => setSubjectFilter(s)}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            Tümü
          </button>
          <button
            type="button"
            className={`segmented-btn ${statusFilter === 'active' ? 'active' : ''}`}
            onClick={() => setStatusFilter('active')}
          >
            Aktif
          </button>
          <button
            type="button"
            className={`segmented-btn ${statusFilter === 'passive' ? 'active' : ''}`}
            onClick={() => setStatusFilter('passive')}
          >
            Süresi Dolan / Pasif
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm font-semibold text-slate-700">Gösterilecek ödev bulunmuyor</p>
          <p className="text-xs text-slate-500 mt-1.5">
            {isAdmin
              ? '"Yeni Ödev Gönder" düğmesiyle öğrencilerinize dosya ve zaman kriterli ödev ekleyebilirsiniz.'
              : 'Öğretmeniniz yeni ödev eklediğinde burada listelenecektir.'}
          </p>
        </div>
      ) : (
        <div className="list-divide mt-2">
          {filtered.map((hw) => {
            const active = isAssignmentActive(hw);
            const hwSubs = subsByAssignment.get(hw.id) || [];
            const mySub = isStudent ? hwSubs[0] : undefined;
            const expired = hw.due_at ? new Date(hw.due_at).getTime() <= Date.now() : false;

            return (
              <article key={hw.id} className="flex flex-col gap-3">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-semibold text-rose-600">{hw.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{hw.week_number}. Hafta</span>
                      <span aria-hidden="true">·</span>
                      <span className={active ? 'font-semibold text-emerald-700' : 'font-semibold text-slate-500'}>
                        {active ? 'Aktif' : expired ? 'Pasif (Süre Doldu)' : 'Pasif'}
                      </span>
                      {hw.due_at && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3 h-3" /> Son teslim: {formatDateTimeTr(hw.due_at)}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="font-display text-[19px] font-semibold text-slate-900 mt-1">
                      {hw.title}
                    </h2>
                    {hw.description && (
                      <p className="text-sm text-slate-600 leading-relaxed mt-1.5 whitespace-pre-line">
                        {hw.description}
                      </p>
                    )}
                    {hw.reminder_note && (
                      <p className="text-xs text-slate-500 mt-1.5">Not: {hw.reminder_note}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      {hw.file_name && (
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => downloadAttachment(hw)}
                        >
                          <Download className="w-3.5 h-3.5" /> {hw.file_name}
                          {hw.file_size ? ` (${formatFileSize(hw.file_size)})` : ''}
                        </button>
                      )}

                      {isStudent && mySub && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Teslim edildi ({formatDateTimeTr(mySub.submitted_at)})
                          {mySub.score !== null && ` · Not: ${mySub.score}/100`}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap md:flex-col items-start md:items-end gap-2 shrink-0">
                    {hw.due_at && (
                      <a
                        className="btn btn-outline btn-sm"
                        href={buildGoogleCalUrl(hw)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" /> Google Takvim
                      </a>
                    )}

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {hw.due_at && (
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => downloadIcs(hw)}
                          title="Takvim dosyası (.ics) indir"
                        >
                          <Download className="w-3.5 h-3.5" /> .ics
                        </button>
                      )}

                      {isStudent && active && (
                        <button
                          type="button"
                          className="btn btn-navy btn-sm"
                          onClick={() => openStudentSubmit(hw, mySub)}
                        >
                          <Send className="w-3.5 h-3.5" />
                          {mySub ? 'Cevabı Güncelle' : 'Ödevi Teslim Et'}
                        </button>
                      )}

                      {!user && active && (
                        <button type="button" className="btn btn-navy btn-sm" onClick={onOpenAuth}>
                          Cevaplamak için Giriş Yap
                        </button>
                      )}

                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            className="btn btn-navy btn-sm"
                            onClick={() => setOpenSubsId((cur) => (cur === hw.id ? null : hw.id))}
                          >
                            <Users className="w-3.5 h-3.5" /> Teslimler ({hwSubs.length})
                          </button>
                          <button
                            type="button"
                            className="btn btn-soft btn-sm"
                            onClick={() => onToggleActive(hw.id, !hw.is_active)}
                          >
                            {hw.is_active ? 'Pasife Al' : 'Aktifleştir'}
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => onDeleteAssignment(hw.id)}
                            title="Ödevi sil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Student existing grade & feedback */}
                {isStudent && mySub && (mySub.score !== null || mySub.teacher_feedback) && (
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-4 py-3 text-xs text-slate-700">
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-emerald-800">
                      <span>Öğretmen Değerlendirmesi</span>
                      {mySub.score !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{mySub.score} / 100</span>
                        </>
                      )}
                    </div>
                    {mySub.teacher_feedback && (
                      <p className="mt-1 leading-relaxed text-slate-700">{mySub.teacher_feedback}</p>
                    )}
                  </div>
                )}

                {/* Student submission form */}
                {isStudent && active && openSubmitId === hw.id && (
                  <form
                    onSubmit={(e) => handleStudentSubmit(e, hw)}
                    className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-4 flex flex-col gap-3"
                  >
                    <p className="text-xs font-semibold text-slate-700">
                      Ödev Cevabınız (metin yazabilir ve/veya dosya yükleyebilirsiniz)
                    </p>
                    <textarea
                      className="textarea bg-white"
                      rows={3}
                      value={subText}
                      onChange={(e) => setSubText(e.target.value)}
                      placeholder="Cevabınızı buraya yazın..."
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <label className="btn btn-outline btn-sm cursor-pointer bg-white">
                          <Upload className="w-3.5 h-3.5" /> Dosya Yükle
                          <input
                            type="file"
                            className="hidden"
                            accept=".pdf,.doc,.docx,.txt,.md,.csv,.xlsx,.ppt,.pptx,.zip,image/*"
                            onChange={(e) => setSubFile(e.target.files?.[0] || null)}
                          />
                        </label>
                        {subFile ? (
                          <span className="text-xs font-medium text-emerald-700">
                            {subFile.name} ({formatFileSize(subFile.size)})
                          </span>
                        ) : mySub?.file_name ? (
                          <span className="text-xs text-slate-500">Mevcut dosya: {mySub.file_name}</span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setOpenSubmitId(null)}
                        >
                          İptal
                        </button>
                        <button type="submit" className="btn btn-crimson btn-sm" disabled={submitting}>
                          {submitting ? 'Gönderiliyor...' : 'Cevabı Gönder'}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* Teacher submissions & grading panel */}
                {isAdmin && openSubsId === hw.id && (
                  <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-4">
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border)]">
                      <h3 className="font-sans text-sm font-semibold text-slate-900">
                        Öğrenci Teslimleri ({hwSubs.length})
                      </h3>
                      <button
                        type="button"
                        className="icon-btn icon-btn-neutral"
                        onClick={() => setOpenSubsId(null)}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {hwSubs.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        Bu ödeve henüz öğrenci teslimi gelmedi.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--border)]">
                        {hwSubs.map((sub) => {
                          const scoreVal =
                            draftScores[sub.id] !== undefined
                              ? draftScores[sub.id]
                              : sub.score !== null
                              ? String(sub.score)
                              : '';
                          const fbVal =
                            draftFeedback[sub.id] !== undefined
                              ? draftFeedback[sub.id]
                              : sub.teacher_feedback || '';

                          return (
                            <div key={sub.id} className="py-3.5 flex flex-col gap-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-semibold text-slate-900 text-sm">
                                    @{sub.student_display}
                                  </span>
                                  <span aria-hidden="true" className="text-slate-400">
                                    ·
                                  </span>
                                  <span className="text-slate-500 tabular-nums">
                                    {formatDateTimeTr(sub.submitted_at)}
                                  </span>
                                  {sub.score !== null && (
                                    <>
                                      <span aria-hidden="true" className="text-slate-400">
                                        ·
                                      </span>
                                      <span className="font-mono font-semibold text-emerald-700">
                                        Not: {sub.score}/100
                                      </span>
                                    </>
                                  )}
                                </div>

                                {sub.file_name && (
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm bg-white"
                                    onClick={() => downloadAttachment(sub)}
                                  >
                                    <FileText className="w-3.5 h-3.5" /> {sub.file_name}
                                  </button>
                                )}
                              </div>

                              {sub.text_response && (
                                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-white border border-[var(--border)] rounded-lg px-3 py-2">
                                  {sub.text_response}
                                </p>
                              )}

                              <div className="grid grid-cols-1 md:grid-cols-[110px_1fr_auto] gap-2 items-end">
                                <div>
                                  <label className="label">Not (0–100)</label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    className="input input-sm bg-white tabular-nums"
                                    value={scoreVal}
                                    onChange={(e) =>
                                      setDraftScores((prev) => ({ ...prev, [sub.id]: e.target.value }))
                                    }
                                    placeholder="85"
                                  />
                                </div>
                                <div>
                                  <label className="label">Öğretmen Yorumu</label>
                                  <input
                                    className="input input-sm bg-white"
                                    value={fbVal}
                                    onChange={(e) =>
                                      setDraftFeedback((prev) => ({ ...prev, [sub.id]: e.target.value }))
                                    }
                                    placeholder="Ödeviniz çok düzenli hazırlanmış..."
                                  />
                                </div>
                                <button
                                  type="button"
                                  className="btn btn-green btn-sm"
                                  disabled={gradingId === sub.id}
                                  onClick={() => handleGrade(sub)}
                                >
                                  {gradingId === sub.id ? 'Kaydediliyor...' : 'Değerlendir'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
