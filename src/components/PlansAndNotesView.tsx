import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  FileText,
  Pin,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { LessonPlan, PortalData, PortalResource } from '../types';
import { SUBJECT_OPTIONS, WEEK_DAYS, formatDateTr, sanitizeUrl } from '../data/seed';
import { downloadAttachment } from '../lib/api';

interface PlansAndNotesViewProps {
  data: PortalData;
  isAdmin: boolean;
  initialSubTab?: 'planlar' | 'kaynaklar' | 'mesajlar';
  onAddPlan: (plan: Omit<LessonPlan, 'id' | 'createdAt' | 'completed'>) => void;
  onTogglePlan: (id: string) => void;
  onDeletePlan: (id: string) => void;
  onAddResource: (res: Omit<PortalResource, 'id' | 'createdAt'>) => void;
  onDeleteResource: (id: string) => void;
  onAddAnnouncement: (title: string, content: string, author: string, pinned: boolean) => void;
  onTogglePinAnnouncement: (id: string) => void;
  onDeleteAnnouncement: (id: string) => void;
  notify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

function readLocalAttachment(file: File): Promise<{ name: string; type: string; content: string } | null> {
  return new Promise((resolve) => {
    if (file.size > 1.5 * 1024 * 1024) {
      resolve(null);
      return;
    }
    const isText = file.type.startsWith('text/') || /\.(txt|md|csv|json)$/i.test(file.name);
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        name: file.name,
        type: isText ? 'text/plain' : file.type || 'application/octet-stream',
        content: String(reader.result || ''),
      });
    reader.onerror = () => resolve(null);
    if (isText) reader.readAsText(file, 'utf-8');
    else reader.readAsDataURL(file);
  });
}

export const PlansAndNotesView: React.FC<PlansAndNotesViewProps> = ({
  data,
  isAdmin,
  initialSubTab = 'planlar',
  onAddPlan,
  onTogglePlan,
  onDeletePlan,
  onAddResource,
  onDeleteResource,
  onAddAnnouncement,
  onTogglePinAnnouncement,
  onDeleteAnnouncement,
  notify,
}) => {
  const [sub, setSub] = useState<'planlar' | 'kaynaklar' | 'mesajlar'>(initialSubTab);
  const [showForm, setShowForm] = useState(false);
  const [weekFilter, setWeekFilter] = useState<number | 'all'>('all');
  const [previewPlanId, setPreviewPlanId] = useState<string | null>(null);

  // Plan form
  const [pWeek, setPWeek] = useState(data.currentWeek);
  const [pDay, setPDay] = useState<string>(WEEK_DAYS[0].key);
  const [pHour, setPHour] = useState('1. Ders');
  const [pSubject, setPSubject] = useState(SUBJECT_OPTIONS[0]);
  const [pTopic, setPTopic] = useState('');
  const [pObj, setPObj] = useState('');
  const [pNotes, setPNotes] = useState('');
  const [pAtt, setPAtt] = useState<{ name: string; type: string; content: string } | null>(null);

  // Resource form
  const [rTitle, setRTitle] = useState('');
  const [rSubject, setRSubject] = useState(SUBJECT_OPTIONS[0]);
  const [rKind, setRKind] = useState<'baglanti' | 'not' | 'dosya'>('baglanti');
  const [rUrl, setRUrl] = useState('');
  const [rDesc, setRDesc] = useState('');
  const [rAtt, setRAtt] = useState<{ name: string; type: string; content: string } | null>(null);

  // Announcement form
  const [aTitle, setATitle] = useState('');
  const [aAuthor, setAAuthor] = useState('Canan Yakut');
  const [aContent, setAContent] = useState('');
  const [aPinned, setAPinned] = useState(true);

  const planWeeks = useMemo(() => {
    const s = new Set<number>();
    data.lessonPlans.forEach((p) => s.add(p.weekNumber));
    return Array.from(s).sort((a, b) => a - b);
  }, [data.lessonPlans]);

  const filteredPlans = useMemo(() => {
    const order: Record<string, number> = { pazartesi: 0, sali: 1, carsamba: 2, persembe: 3, cuma: 4 };
    return data.lessonPlans
      .filter((p) => weekFilter === 'all' || p.weekNumber === weekFilter)
      .sort((a, b) => a.weekNumber - b.weekNumber || (order[a.day] || 0) - (order[b.day] || 0));
  }, [data.lessonPlans, weekFilter]);

  const sortedAnn = useMemo(
    () =>
      data.announcements
        .slice()
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt)),
    [data.announcements]
  );

  const handlePlanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pTopic.trim()) return;
    onAddPlan({
      weekNumber: pWeek || data.currentWeek,
      day: pDay,
      lessonHour: pHour.trim() || '1. Ders',
      subject: pSubject,
      topic: pTopic.trim(),
      objectives: pObj.trim() || 'Belirtilmedi',
      notes: pNotes.trim(),
      attachmentName: pAtt?.name,
      attachmentType: pAtt?.type,
      attachmentContent: pAtt?.content,
    });
    setPTopic('');
    setPObj('');
    setPNotes('');
    setPAtt(null);
    setShowForm(false);
  };

  const handleResSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rTitle.trim()) return;
    let urlVal: string | undefined;
    if (rKind === 'baglanti') {
      const safe = sanitizeUrl(rUrl);
      if (!safe) {
        notify('Geçerli bir bağlantı adresi girin.', 'error');
        return;
      }
      urlVal = safe;
    }
    onAddResource({
      title: rTitle.trim(),
      subject: rSubject,
      kind: rKind,
      url: urlVal,
      description: rDesc.trim(),
      attachmentName: rAtt?.name,
      attachmentType: rAtt?.type,
      attachmentContent: rAtt?.content,
    });
    setRTitle('');
    setRUrl('');
    setRDesc('');
    setRAtt(null);
    setShowForm(false);
  };

  const handleAnnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aTitle.trim() || !aContent.trim()) return;
    onAddAnnouncement(aTitle.trim(), aContent.trim(), aAuthor.trim() || 'Canan Yakut', aPinned);
    setATitle('');
    setAContent('');
    setShowForm(false);
  };

  return (
    <div className="card">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <h1 className="text-[26px] font-semibold text-slate-900">Ders Planları, Kaynak &amp; Notlar</h1>
          <p className="text-sm text-slate-500 mt-1">
            Haftalık ders planları, paylaşılan çalışma kaynakları ve öğretmen duyuruları.
          </p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-navy btn-sm" onClick={() => setShowForm((v) => !v)}>
            {showForm ? (
              <>
                <X className="w-3.5 h-3.5" /> Formu Kapat
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />{' '}
                {sub === 'planlar' ? 'Plan Ekle' : sub === 'kaynaklar' ? 'Kaynak Ekle' : 'Duyuru Ekle'}
              </>
            )}
          </button>
        )}
      </div>

      <div className="segmented mt-4">
        <button
          type="button"
          className={`segmented-btn ${sub === 'planlar' ? 'active' : ''}`}
          onClick={() => {
            setSub('planlar');
            setShowForm(false);
          }}
        >
          Ders Planları ({data.lessonPlans.length})
        </button>
        <button
          type="button"
          className={`segmented-btn ${sub === 'kaynaklar' ? 'active' : ''}`}
          onClick={() => {
            setSub('kaynaklar');
            setShowForm(false);
          }}
        >
          Kaynak &amp; Notlar ({data.resources.length})
        </button>
        <button
          type="button"
          className={`segmented-btn ${sub === 'mesajlar' ? 'active' : ''}`}
          onClick={() => {
            setSub('mesajlar');
            setShowForm(false);
          }}
        >
          Duyurular ({data.announcements.length})
        </button>
      </div>

      {sub === 'planlar' && (
        <>
          {isAdmin && showForm && (
            <form onSubmit={handlePlanSubmit} className="mt-4 pb-4 border-b border-[var(--border)] flex flex-col gap-3">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="label">Hafta</label>
                  <input className="input tabular-nums" type="number" min={1} max={52} value={pWeek} onChange={(e) => setPWeek(parseInt(e.target.value, 10) || 1)} />
                </div>
                <div>
                  <label className="label">Gün</label>
                  <select className="select" value={pDay} onChange={(e) => setPDay(e.target.value)}>
                    {WEEK_DAYS.map((w) => (
                      <option key={w.key} value={w.key}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Ders Saati</label>
                  <input className="input" value={pHour} onChange={(e) => setPHour(e.target.value)} />
                </div>
                <div>
                  <label className="label">Ders</label>
                  <select className="select" value={pSubject} onChange={(e) => setPSubject(e.target.value)}>
                    {SUBJECT_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Konu</label>
                <input className="input" value={pTopic} onChange={(e) => setPTopic(e.target.value)} placeholder="Dersin konusu" required />
              </div>
              <div>
                <label className="label">Kazanım / Hedef</label>
                <textarea className="textarea" rows={2} value={pObj} onChange={(e) => setPObj(e.target.value)} />
              </div>
              <div>
                <label className="label">Not (İsteğe bağlı)</label>
                <input className="input" value={pNotes} onChange={(e) => setPNotes(e.target.value)} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <label className="btn btn-outline btn-sm cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Dosya Yükle
                    <input
                      type="file"
                      className="hidden"
                      accept=".txt,.md,.csv,.json,.pdf,image/*"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const att = await readLocalAttachment(f);
                        if (!att) notify('Dosya 1,5 MB sınırını aşıyor.', 'error');
                        else setPAtt(att);
                      }}
                    />
                  </label>
                  {pAtt && <span className="text-xs text-emerald-700 font-medium">{pAtt.name}</span>}
                </div>
                <button type="submit" className="btn btn-crimson">
                  Planı Kaydet
                </button>
              </div>
            </form>
          )}

          {planWeeks.length > 1 && (
            <div className="flex flex-wrap gap-1.5 mt-4">
              <button
                type="button"
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  weekFilter === 'all' ? 'bg-[var(--navy)] text-white' : 'bg-[var(--bg)] text-slate-600'
                }`}
                onClick={() => setWeekFilter('all')}
              >
                Tüm Haftalar
              </button>
              {planWeeks.map((w) => (
                <button
                  key={w}
                  type="button"
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    weekFilter === w ? 'bg-[var(--navy)] text-white' : 'bg-[var(--bg)] text-slate-600'
                  }`}
                  onClick={() => setWeekFilter(w)}
                >
                  {w}. Hafta
                </button>
              ))}
            </div>
          )}

          <div className="list-divide mt-2">
            {filteredPlans.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Henüz ders planı eklenmedi.</p>
            ) : (
              filteredPlans.map((p) => {
                const dayLabel = WEEK_DAYS.find((w) => w.key === p.day)?.label || p.day;
                const isText = p.attachmentContent && !p.attachmentContent.startsWith('data:');
                return (
                  <article key={p.id} className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <button
                        type="button"
                        className="mt-0.5 bg-transparent border-0 p-0 cursor-pointer shrink-0"
                        onClick={() => isAdmin && onTogglePlan(p.id)}
                        title={p.completed ? 'Tamamlandı' : 'Planlandı'}
                      >
                        {p.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-300" />
                        )}
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                          <span className="font-semibold text-rose-600">{p.subject}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{p.weekNumber}. Hafta</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {dayLabel}, {p.lessonHour}
                          </span>
                        </div>
                        <h3 className="font-sans text-base font-semibold text-slate-900 mt-1">{p.topic}</h3>
                        <p className="text-sm text-slate-600 leading-relaxed mt-1">{p.objectives}</p>
                        {p.notes && <p className="text-xs text-slate-500 mt-1">Not: {p.notes}</p>}
                        {p.attachmentName && p.attachmentContent && (
                          <div className="flex items-center gap-2 mt-2">
                            <button
                              type="button"
                              className="btn btn-soft btn-sm"
                              onClick={() =>
                                downloadAttachment({
                                  file_name: p.attachmentName || 'ek',
                                  file_url: null,
                                  file_data: p.attachmentContent || null,
                                })
                              }
                            >
                              <Download className="w-3.5 h-3.5" /> {p.attachmentName}
                            </button>
                            {isText && (
                              <button
                                type="button"
                                className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                                onClick={() => setPreviewPlanId((cur) => (cur === p.id ? null : p.id))}
                              >
                                {previewPlanId === p.id ? 'Önizlemeyi Gizle' : 'Önizle'}
                              </button>
                            )}
                          </div>
                        )}
                        {previewPlanId === p.id && isText && (
                          <pre className="mt-2 p-3 font-mono text-xs bg-[var(--bg)] border border-[var(--border)] rounded-lg whitespace-pre-wrap overflow-x-auto">
                            {p.attachmentContent}
                          </pre>
                        )}
                      </div>
                    </div>
                    {isAdmin && (
                      <button type="button" className="icon-btn" onClick={() => onDeletePlan(p.id)} title="Planı sil">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </>
      )}

      {sub === 'kaynaklar' && (
        <>
          {isAdmin && showForm && (
            <form onSubmit={handleResSubmit} className="mt-4 pb-4 border-b border-[var(--border)] flex flex-col gap-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="label">Başlık</label>
                  <input className="input" value={rTitle} onChange={(e) => setRTitle(e.target.value)} required />
                </div>
                <div>
                  <label className="label">Ders</label>
                  <select className="select" value={rSubject} onChange={(e) => setRSubject(e.target.value)}>
                    {SUBJECT_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="label">Tür</label>
                  <select className="select" value={rKind} onChange={(e) => setRKind(e.target.value as 'baglanti' | 'not' | 'dosya')}>
                    <option value="baglanti">Web Bağlantısı</option>
                    <option value="not">Ders Notu</option>
                    <option value="dosya">Dosya Eki</option>
                  </select>
                </div>
                {rKind === 'baglanti' && (
                  <div className="md:col-span-2">
                    <label className="label">Bağlantı (URL)</label>
                    <input className="input" value={rUrl} onChange={(e) => setRUrl(e.target.value)} placeholder="https://..." />
                  </div>
                )}
                {rKind === 'dosya' && (
                  <div className="md:col-span-2 flex items-end gap-2">
                    <label className="btn btn-outline btn-sm cursor-pointer">
                      <Upload className="w-3.5 h-3.5" /> Dosya Seç
                      <input
                        type="file"
                        className="hidden"
                        accept=".txt,.md,.csv,.json,.pdf,image/*"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const att = await readLocalAttachment(f);
                          if (!att) notify('Dosya 1,5 MB sınırını aşıyor.', 'error');
                          else setRAtt(att);
                        }}
                      />
                    </label>
                    {rAtt && <span className="text-xs text-emerald-700 font-medium">{rAtt.name}</span>}
                  </div>
                )}
              </div>
              <div>
                <label className="label">İçerik / Açıklama</label>
                <textarea className="textarea" rows={3} value={rDesc} onChange={(e) => setRDesc(e.target.value)} />
              </div>
              <div className="flex justify-end">
                <button type="submit" className="btn btn-crimson">
                  Kaynağı Paylaş
                </button>
              </div>
            </form>
          )}

          <div className="list-divide mt-2">
            {data.resources.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Henüz kaynak eklenmedi.</p>
            ) : (
              data.resources.map((r) => (
                <article key={r.id} className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                      <span className="font-semibold text-rose-600">{r.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>{r.kind === 'baglanti' ? 'Web Bağlantısı' : r.kind === 'dosya' ? 'Dosya' : 'Ders Notu'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateTr(r.createdAt)}</span>
                    </div>
                    <h3 className="font-sans text-base font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{r.title}</span>
                    </h3>
                    {r.description && (
                      <p className="text-sm text-slate-600 leading-relaxed mt-1 whitespace-pre-line">{r.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-2.5">
                      {r.url && (
                        <a className="btn btn-navy btn-sm" href={r.url} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="w-3.5 h-3.5" /> Kaynağı Aç
                        </a>
                      )}
                      {r.attachmentName && r.attachmentContent && (
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() =>
                            downloadAttachment({
                              file_name: r.attachmentName || 'ek',
                              file_url: null,
                              file_data: r.attachmentContent || null,
                            })
                          }
                        >
                          <Download className="w-3.5 h-3.5" /> {r.attachmentName}
                        </button>
                      )}
                    </div>
                  </div>
                  {isAdmin && (
                    <button type="button" className="icon-btn" onClick={() => onDeleteResource(r.id)} title="Kaynağı sil">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </article>
              ))
            )}
          </div>
        </>
      )}

      {sub === 'mesajlar' && (
        <>
          {isAdmin && showForm && (
            <form onSubmit={handleAnnSubmit} className="mt-4 pb-4 border-b border-[var(--border)] flex flex-col gap-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="label">Duyuru Başlığı</label>
                  <input className="input" value={aTitle} onChange={(e) => setATitle(e.target.value)} required />
                </div>
                <div>
                  <label className="label">Gönderen</label>
                  <input className="input" value={aAuthor} onChange={(e) => setAAuthor(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="label">Mesaj Metni</label>
                <textarea className="textarea" rows={3} value={aContent} onChange={(e) => setAContent(e.target.value)} required />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input type="checkbox" checked={aPinned} onChange={(e) => setAPinned(e.target.checked)} />
                  Özet sayfasında üstte sabitle
                </label>
                <button type="submit" className="btn btn-crimson">
                  Duyuruyu Yayınla
                </button>
              </div>
            </form>
          )}

          <div className="list-divide mt-2">
            {sortedAnn.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Henüz duyuru eklenmedi.</p>
            ) : (
              sortedAnn.map((a) => (
                <article key={a.id} className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                      {a.pinned && (
                        <>
                          <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                            <Pin className="w-3 h-3" /> Sabitlenmiş
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>{a.author}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateTr(a.createdAt)}</span>
                    </div>
                    <h3 className="font-sans text-base font-semibold text-slate-900 mt-1">{a.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed mt-1 whitespace-pre-line">{a.content}</p>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        className="icon-btn icon-btn-neutral"
                        style={a.pinned ? { color: 'var(--crimson)', background: 'var(--crimson-soft)' } : undefined}
                        onClick={() => onTogglePinAnnouncement(a.id)}
                        title={a.pinned ? 'Sabitlemeyi kaldır' : 'Üste sabitle'}
                      >
                        <Pin className="w-4 h-4" />
                      </button>
                      <button type="button" className="icon-btn" onClick={() => onDeleteAnnouncement(a.id)} title="Duyuruyu sil">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
};
