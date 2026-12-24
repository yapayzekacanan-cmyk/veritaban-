import React, { useMemo, useState } from 'react';
import {
  Download,
  Lock,
  MessageSquare,
  Paperclip,
  Send,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { AdminStudentInfo, AuthUser, ChatMessage, FileAttachmentPayload } from '../types';
import { ADMIN_USERNAME, formatDateTimeTr, formatFileSize } from '../data/seed';
import { downloadAttachment, uploadPortalFile } from '../lib/api';

interface MessagesViewProps {
  user: AuthUser | null;
  myMessages: ChatMessage[];
  allMessagesAdmin: ChatMessage[];
  adminStudents: AdminStudentInfo[];
  initialPartner?: string | null;
  onOpenAuth: () => void;
  onSendMessage: (
    recipientUsername: string,
    content: string,
    attachment: FileAttachmentPayload | null
  ) => Promise<{ ok: boolean; error?: string }>;
  onMarkRead: (otherUsername: string) => Promise<void>;
  notify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

function pairKey(a: string, b: string): string {
  return [a.toLowerCase(), b.toLowerCase()].sort().join('__');
}

export const MessagesView: React.FC<MessagesViewProps> = ({
  user,
  myMessages,
  allMessagesAdmin,
  adminStudents,
  initialPartner,
  onOpenAuth,
  onSendMessage,
  onMarkRead,
  notify,
}) => {
  const isAdmin = user?.role === 'admin';
  const [adminScope, setAdminScope] = useState<'inbox' | 'audit'>('inbox');
  const [selectedPartner, setSelectedPartner] = useState<string>(
    initialPartner || (user?.role === 'student' ? ADMIN_USERNAME : '')
  );
  const [selectedAuditPair, setSelectedAuditPair] = useState<string>('');
  const [newRecipient, setNewRecipient] = useState('');
  const [draft, setDraft] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);

  // Student conversations (ONLY teacher + users they have already messaged — NEVER a full student directory!)
  const myThreads = useMemo(() => {
    if (!user) return [];
    const map = new Map<
      string,
      { username: string; display: string; role: 'admin' | 'student'; lastMsg: ChatMessage; unread: number }
    >();

    if (!isAdmin) {
      map.set(ADMIN_USERNAME, {
        username: ADMIN_USERNAME,
        display: `${ADMIN_USERNAME} (Öğretmen)`,
        role: 'admin',
        lastMsg: {
          id: 'placeholder-teacher',
          sender_id: '',
          sender_username: ADMIN_USERNAME,
          sender_display: ADMIN_USERNAME,
          sender_role: 'admin',
          recipient_id: user.id,
          recipient_username: user.username,
          recipient_display: user.display_username,
          recipient_role: 'student',
          content: 'Öğretmeninize mesaj veya dosya gönderebilirsiniz.',
          file_name: null,
          file_type: null,
          file_size: null,
          file_url: null,
          file_data: null,
          is_read: true,
          created_at: '',
        },
        unread: 0,
      });
    }

    myMessages.forEach((m) => {
      const otherIsSender = m.sender_username !== user.username;
      const otherUsername = otherIsSender ? m.sender_username : m.recipient_username;
      const otherDisplay = otherIsSender ? m.sender_display : m.recipient_display;
      const otherRole = otherIsSender ? m.sender_role : m.recipient_role;

      const prev = map.get(otherUsername);
      const unreadInc = otherIsSender && !m.is_read ? 1 : 0;
      map.set(otherUsername, {
        username: otherUsername,
        display: otherRole === 'admin' ? `${otherDisplay} (Öğretmen)` : `@${otherDisplay}`,
        role: otherRole,
        lastMsg: m,
        unread: (prev?.unread || 0) + unreadInc,
      });
    });

    // For admin, also list registered students even if no message yet so teacher can initiate any chat
    if (isAdmin) {
      adminStudents.forEach((stu) => {
        if (!map.has(stu.username)) {
          map.set(stu.username, {
            username: stu.username,
            display: `@${stu.display_username}`,
            role: 'student',
            lastMsg: {
              id: `empty-${stu.id}`,
              sender_id: stu.id,
              sender_username: stu.username,
              sender_display: stu.display_username,
              sender_role: 'student',
              recipient_id: user.id,
              recipient_username: user.username,
              recipient_display: user.display_username,
              recipient_role: 'admin',
              content: 'Henüz mesaj yok',
              file_name: null,
              file_type: null,
              file_size: null,
              file_url: null,
              file_data: null,
              is_read: true,
              created_at: '',
            },
            unread: 0,
          });
        }
      });
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.role === 'admin' && b.role !== 'admin') return -1;
      if (b.role === 'admin' && a.role !== 'admin') return 1;
      return (b.lastMsg.created_at || '').localeCompare(a.lastMsg.created_at || '');
    });
  }, [user, isAdmin, myMessages, adminStudents]);

  // Teacher audit: student-to-student conversations only
  const studentPairs = useMemo(() => {
    if (!isAdmin) return [];
    const map = new Map<
      string,
      { key: string; userA: string; userB: string; messages: ChatMessage[]; lastAt: string }
    >();
    allMessagesAdmin.forEach((m) => {
      if (m.sender_role === 'admin' || m.recipient_role === 'admin') return;
      const key = pairKey(m.sender_username, m.recipient_username);
      const existing = map.get(key);
      if (!existing) {
        const names = [m.sender_display, m.recipient_display].sort((a, b) => a.localeCompare(b, 'tr'));
        map.set(key, { key, userA: names[0], userB: names[1], messages: [m], lastAt: m.created_at });
      } else {
        existing.messages.push(m);
        existing.lastAt = m.created_at;
      }
    });
    return Array.from(map.values()).sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  }, [isAdmin, allMessagesAdmin]);

  const activeThreadMessages = useMemo(() => {
    if (!user || !selectedPartner) return [];
    const pNorm = selectedPartner.toLowerCase();
    return myMessages.filter(
      (m) =>
        (m.sender_username === user.username && m.recipient_username === pNorm) ||
        (m.recipient_username === user.username && m.sender_username === pNorm)
    );
  }, [user, myMessages, selectedPartner]);

  const activeAuditThread = useMemo(
    () => studentPairs.find((p) => p.key === selectedAuditPair) || studentPairs[0] || null,
    [studentPairs, selectedAuditPair]
  );

  const handleSelectThread = async (username: string) => {
    setSelectedPartner(username);
    await onMarkRead(username);
  };

  const handleStartByUsername = (e: React.FormEvent) => {
    e.preventDefault();
    const target = newRecipient.trim().toLowerCase();
    if (!target) return;
    if (user && target === user.username) {
      notify('Kendinize mesaj gönderemezsiniz.', 'error');
      return;
    }
    setSelectedPartner(target);
    setNewRecipient('');
    notify(`@${target} ile mesaj penceresi açıldı. Mesajınızı aşağıdan gönderebilirsiniz.`, 'info');
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = selectedPartner.trim().toLowerCase();
    if (!target) {
      notify('Önce bir alıcı seçin veya kullanıcı adı girin.', 'error');
      return;
    }
    if (!draft.trim() && !file) {
      notify('Mesaj metni yazın veya dosya ekleyin.', 'error');
      return;
    }
    setSending(true);
    try {
      let attachment: FileAttachmentPayload | null = null;
      if (file) {
        const up = await uploadPortalFile(file, 'messages');
        if (up.error) {
          notify(up.error, 'error');
          setSending(false);
          return;
        }
        attachment = up.payload || null;
      }
      const res = await onSendMessage(target, draft.trim(), attachment);
      if (res.ok) {
        setDraft('');
        setFile(null);
      } else if (res.error) {
        notify(res.error, 'error');
      }
    } finally {
      setSending(false);
    }
  };

  if (!user) {
    return (
      <div className="card text-center py-12 px-6">
        <Lock className="w-8 h-8 text-indigo-700 mx-auto mb-3" />
        <h1 className="text-[24px] font-semibold text-slate-900">Mesajlaşma Alanı</h1>
        <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto leading-relaxed">
          Öğretmeninize veya arkadaşınızın tam kullanıcı adını yazarak mesaj ve dosya göndermek için giriş yapın.
        </p>
        <div className="mt-5">
          <button type="button" className="btn btn-navy" onClick={onOpenAuth}>
            Giriş Yap / Öğrenci Kayıt Ol
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <h1 className="text-[26px] font-semibold text-slate-900">Mesajlaşma</h1>
          <p className="text-sm text-slate-500 mt-1">
            {isAdmin
              ? 'Öğrencilerden gelen mesajları yanıtlayabilir ve öğrencilerin kendi aralarındaki tüm mesajlaşmaları inceleyebilirsiniz.'
              : 'Öğretmeninize doğrudan yazabilir; arkadaşınızla mesajlaşmak için onun tam kullanıcı adını yazabilirsiniz.'}
          </p>
        </div>
        {isAdmin && (
          <div className="segmented">
            <button
              type="button"
              className={`segmented-btn ${adminScope === 'inbox' ? 'active' : ''}`}
              onClick={() => setAdminScope('inbox')}
            >
              Gelen Mesajlarım
            </button>
            <button
              type="button"
              className={`segmented-btn ${adminScope === 'audit' ? 'active' : ''}`}
              onClick={() => setAdminScope('audit')}
            >
              Öğrenci Sohbet Denetimi ({studentPairs.length})
            </button>
          </div>
        )}
      </div>

      {/* TEACHER AUDIT MODE: Student-to-Student Conversations */}
      {isAdmin && adminScope === 'audit' ? (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-4 min-h-[420px]">
          <div className="border-r border-[var(--border)] pr-3 flex flex-col gap-1.5">
            <p className="text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" /> Öğrenci-Öğrenci Sohbetleri
            </p>
            {studentPairs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">Henüz öğrenciler arasında mesajlaşma yok.</p>
            ) : (
              studentPairs.map((pair) => (
                <button
                  key={pair.key}
                  type="button"
                  onClick={() => setSelectedAuditPair(pair.key)}
                  className={`text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                    activeAuditThread?.key === pair.key
                      ? 'bg-[#EEF2FF] text-[var(--navy)]'
                      : 'hover:bg-[var(--bg)] text-slate-700'
                  }`}
                >
                  <p className="text-xs font-semibold truncate">
                    @{pair.userA} ↔ @{pair.userB}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {pair.messages.length} mesaj · {formatDateTimeTr(pair.lastAt)}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="flex flex-col gap-3 max-h-[520px] overflow-y-auto pr-1">
            {!activeAuditThread ? (
              <div className="py-12 text-center text-sm text-slate-500">
                İncelemek için sol taraftan bir sohbet seçin.
              </div>
            ) : (
              activeAuditThread.messages.map((m) => (
                <div key={m.id} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                    <span className="font-semibold text-slate-900">
                      @{m.sender_display} → @{m.recipient_display}
                    </span>
                    <span className="tabular-nums">{formatDateTimeTr(m.created_at)}</span>
                  </div>
                  {m.content && (
                    <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">{m.content}</p>
                  )}
                  {m.file_name && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm bg-white mt-2"
                      onClick={() => downloadAttachment(m)}
                    >
                      <Download className="w-3.5 h-3.5" /> {m.file_name}
                      {m.file_size ? ` (${formatFileSize(m.file_size)})` : ''}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-5 min-h-[440px]">
          {/* Left Thread List */}
          <div className="flex flex-col gap-3 md:border-r md:border-[var(--border)] md:pr-4">
            {!isAdmin && (
              <form onSubmit={handleStartByUsername} className="flex flex-col gap-1.5 pb-3 border-b border-[var(--border)]">
                <label className="text-xs font-semibold text-slate-700">Arkadaşına Mesaj Yaz</label>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Gizlilik nedeniyle öğrenci listesi gösterilmez. Arkadaşınızın tam kullanıcı adını yazın.
                </p>
                <div className="flex items-center gap-1.5 mt-1">
                  <input
                    className="input input-sm"
                    value={newRecipient}
                    onChange={(e) => setNewRecipient(e.target.value)}
                    placeholder="Örn: efe_6a"
                  />
                  <button type="submit" className="btn btn-navy btn-sm shrink-0">
                    Aç
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col gap-1">
              <p className="text-xs font-semibold text-slate-500 mb-1">
                {isAdmin ? 'Kayıtlı Öğrenciler' : 'Konuşmalarım'}
              </p>
              {myThreads.map((t) => (
                <button
                  key={t.username}
                  type="button"
                  onClick={() => handleSelectThread(t.username)}
                  className={`text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                    selectedPartner.toLowerCase() === t.username
                      ? 'bg-[#EEF2FF] text-[var(--navy)]'
                      : 'hover:bg-[var(--bg)] text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold truncate">{t.display}</span>
                    {t.unread > 0 && (
                      <span className="text-[11px] font-mono font-semibold text-rose-600 shrink-0">
                        {t.unread} yeni
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {t.lastMsg.content || t.lastMsg.file_name || 'Henüz mesaj yok'}
                  </p>
                </button>
              ))}
              {myThreads.length === 0 && (
                <p className="text-xs text-slate-500 py-3">Henüz kayıtlı öğrenci bulunmuyor.</p>
              )}
            </div>
          </div>

          {/* Right Conversation */}
          <div className="flex flex-col justify-between gap-3">
            <div className="pb-2.5 border-b border-[var(--border)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-indigo-700" />
                <span className="text-sm font-semibold text-slate-900">
                  {selectedPartner
                    ? selectedPartner === ADMIN_USERNAME
                      ? `${ADMIN_USERNAME} (Öğretmen)`
                      : `@${selectedPartner}`
                    : 'Konuşma seçin'}
                </span>
              </div>
              {selectedPartner && activeThreadMessages.length > 0 && (
                <span className="text-xs text-slate-500 tabular-nums">
                  {activeThreadMessages.length} mesaj
                </span>
              )}
            </div>

            <div className="flex-1 min-h-[240px] max-h-[400px] overflow-y-auto flex flex-col gap-2.5 pr-1">
              {!selectedPartner ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Mesajlaşmak için soldan bir kişi seçin.
                </div>
              ) : activeThreadMessages.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  Henüz mesaj yok. Aşağıdan ilk mesajınızı veya dosyanızı gönderebilirsiniz.
                </div>
              ) : (
                activeThreadMessages.map((m) => {
                  const mine = m.sender_username === user.username;
                  return (
                    <div
                      key={m.id}
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${
                        mine
                          ? 'self-end bg-[var(--navy)] text-white'
                          : 'self-start bg-[var(--bg)] border border-[var(--border)] text-slate-800'
                      }`}
                    >
                      <div
                        className={`text-[11px] mb-1 flex items-center gap-1.5 ${
                          mine ? 'text-indigo-200' : 'text-slate-500'
                        }`}
                      >
                        <span className="font-semibold">
                          {mine ? 'Siz' : m.sender_role === 'admin' ? `${m.sender_display} (Öğretmen)` : `@${m.sender_display}`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatDateTimeTr(m.created_at)}</span>
                      </div>
                      {m.content && <p className="whitespace-pre-line leading-relaxed">{m.content}</p>}
                      {m.file_name && (
                        <button
                          type="button"
                          onClick={() => downloadAttachment(m)}
                          className={`mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                            mine
                              ? 'bg-white/15 text-white hover:bg-white/25'
                              : 'bg-white border border-[var(--border)] text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          <Download className="w-3.5 h-3.5" /> {m.file_name}
                          {m.file_size ? ` (${formatFileSize(m.file_size)})` : ''}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {selectedPartner && (
              <form onSubmit={handleSend} className="pt-3 border-t border-[var(--border)] flex flex-col gap-2">
                {file && (
                  <div className="flex items-center gap-2 text-xs text-emerald-700 font-medium">
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>
                      {file.name} ({formatFileSize(file.size)})
                    </span>
                    <button
                      type="button"
                      className="text-rose-600 hover:underline inline-flex items-center gap-0.5"
                      onClick={() => setFile(null)}
                    >
                      <X className="w-3 h-3" /> Kaldır
                    </button>
                  </div>
                )}
                <div className="flex items-end gap-2">
                  <label
                    className="btn btn-outline btn-sm h-[42px] cursor-pointer shrink-0"
                    title="Dosya ekle"
                  >
                    <Upload className="w-4 h-4" />
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.doc,.docx,.txt,.md,.csv,.xlsx,.ppt,.pptx,.zip,image/*"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                    />
                  </label>
                  <textarea
                    className="textarea flex-1 min-h-[42px] max-h-[120px] py-2"
                    rows={1}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`@${selectedPartner} kullanıcısına mesaj yazın...`}
                  />
                  <button type="submit" className="btn btn-crimson h-[42px] shrink-0" disabled={sending}>
                    <Send className="w-4 h-4" /> {sending ? '...' : 'Gönder'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
