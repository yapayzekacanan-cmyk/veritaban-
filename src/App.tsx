import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarPlus,
  ClipboardCheck,
  Clock,
  Gamepad2,
  Hand,
  Lock,
  MessageSquare,
  Pin,
  ShieldCheck,
  User,
} from 'lucide-react';
import type {
  AdminStudentInfo,
  Assignment,
  AssignmentSubmission,
  AuthUser,
  ChatMessage,
  FileAttachmentPayload,
  LessonPlan,
  NavTab,
  PortalData,
  PortalResource,
} from './types';
import {
  ATTENDANCE_CYCLE,
  BUILTIN_QUOTES,
  HOMEWORK_CYCLE,
  createSeedData,
  genId,
  maskSurname,
} from './data/seed';
import { apiFetch, setApiToken } from './lib/api';
import { GamePanel } from './components/GamePanel';
import { LiveClockQuote } from './components/LiveClockQuote';
import { AuthModal } from './components/AuthModal';
import { EntryGate } from './components/EntryGate';
import { OverviewView } from './components/OverviewView';
import { TrackerView } from './components/TrackerView';
import { AssignmentsView } from './components/AssignmentsView';
import { MessagesView } from './components/MessagesView';
import { ParticipationView } from './components/ParticipationView';
import { PlansAndNotesView } from './components/PlansAndNotesView';
import { TeacherPanelView } from './components/TeacherPanelView';

const NAV_ITEMS: { id: Exclude<NavTab, 'yonetim'>; label: string }[] = [
  { id: 'ozet', label: 'Özet' },
  { id: 'takip', label: 'Takip' },
  { id: 'odevler', label: 'Ödevler' },
  { id: 'mesajlar', label: 'Mesajlar' },
  { id: 'soz-hakki', label: 'Söz Hakkı' },
  { id: 'plan-not', label: 'Plan & Not' },
];

const LAST_QUOTE_KEY = 'muallim_defteri_last_quote_id';

function pickInitialQuoteId(customQuotes: { id: string }[]): string {
  const pool = [...customQuotes, ...BUILTIN_QUOTES];
  let lastId: string | null = null;
  try {
    lastId = localStorage.getItem(LAST_QUOTE_KEY);
  } catch {
    // ignore
  }
  const candidates = pool.length > 1 ? pool.filter((q) => q.id !== lastId) : pool;
  const picked = candidates[Math.floor(Math.random() * candidates.length)] || BUILTIN_QUOTES[0];
  try {
    localStorage.setItem(LAST_QUOTE_KEY, picked.id);
  } catch {
    // ignore
  }
  return picked.id;
}

export function App() {
  const [portalData, setPortalData] = useState<PortalData>(() => createSeedData());
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [myMessages, setMyMessages] = useState<ChatMessage[]>([]);
  const [allMessagesAdmin, setAllMessagesAdmin] = useState<ChatMessage[]>([]);
  const [adminStudents, setAdminStudents] = useState<AdminStudentInfo[]>([]);

  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [adminSetupRequired, setAdminSetupRequired] = useState(false);
  const [adminUsername, setAdminUsername] = useState('burak');

  const [activeTab, setActiveTab] = useState<NavTab>('ozet');
  const [plansInitialSubTab, setPlansInitialSubTab] = useState<'planlar' | 'kaynaklar' | 'mesajlar'>('planlar');
  const [messageInitialPartner, setMessageInitialPartner] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileGamesOpen, setMobileGamesOpen] = useState(false);
  const [mobileRightOpen, setMobileRightOpen] = useState(false);
  const [currentQuoteId, setCurrentQuoteId] = useState(() => pickInitialQuoteId([]));
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'success' | 'error' } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const activeSecondsBufferRef = useRef(0);
  const isAdmin = user?.role === 'admin';

  const notify = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  // Check first-run teacher password status
  const fetchAuthStatus = useCallback(async () => {
    const res = await apiFetch<{ adminSetupRequired?: boolean; adminUsername?: string }>('/api/auth/status');
    if (res.ok) {
      setAdminSetupRequired(Boolean(res.adminSetupRequired));
      if (res.adminUsername) setAdminUsername(res.adminUsername);
    }
  }, []);

  useEffect(() => {
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  const fetchPortalState = useCallback(async (token: string) => {
    const res = await apiFetch<{ data?: PortalData | null }>('/api/portal', { token });
    if (res.ok && res.data && Array.isArray(res.data.students)) {
      setPortalData(res.data);
    }
  }, []);

  const fetchAssignments = useCallback(async (token: string) => {
    const res = await apiFetch<{ assignments?: Assignment[] }>('/api/assignments', { token });
    if (res.ok && Array.isArray(res.assignments)) {
      setAssignments(res.assignments);
    }
  }, []);

  const fetchSubmissions = useCallback(async (token: string) => {
    const res = await apiFetch<{ submissions?: AssignmentSubmission[] }>('/api/submissions', { token });
    if (res.ok && Array.isArray(res.submissions)) {
      setSubmissions(res.submissions);
    }
  }, []);

  const fetchMessages = useCallback(async (token: string) => {
    const res = await apiFetch<{ messages?: ChatMessage[]; allMessages?: ChatMessage[] }>('/api/messages', { token });
    if (res.ok) {
      setMyMessages(res.messages || []);
      setAllMessagesAdmin(res.allMessages || []);
    }
  }, []);

  const fetchAdminStudents = useCallback(async (token: string) => {
    const res = await apiFetch<{ students?: AdminStudentInfo[] }>('/api/admin/students', { token });
    if (res.ok && Array.isArray(res.students)) {
      setAdminStudents(res.students);
    }
  }, []);

  const refreshAllAuthed = useCallback(
    async (token: string, role: 'admin' | 'student') => {
      await Promise.all([
        fetchPortalState(token),
        fetchAssignments(token),
        fetchSubmissions(token),
        fetchMessages(token),
        role === 'admin' ? fetchAdminStudents(token) : Promise.resolve(),
      ]);
    },
    [fetchPortalState, fetchAssignments, fetchSubmissions, fetchMessages, fetchAdminStudents]
  );

  // Sync data when authenticated & on tab focus
  useEffect(() => {
    if (!sessionToken || !user) {
      setAssignments([]);
      setSubmissions([]);
      setMyMessages([]);
      setAllMessagesAdmin([]);
      setAdminStudents([]);
      return;
    }
    void refreshAllAuthed(sessionToken, user.role);

    const onFocus = () => {
      void refreshAllAuthed(sessionToken, user.role);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [sessionToken, user?.id, user?.role, refreshAllAuthed]);

  // Track real active duration on the site while visible
  useEffect(() => {
    if (!sessionToken || !user) return;
    activeSecondsBufferRef.current = 0;

    const flushHeartbeat = async () => {
      const secs = Math.min(120, Math.round(activeSecondsBufferRef.current));
      activeSecondsBufferRef.current = 0;
      if (secs <= 0) return;
      const res = await apiFetch<{ total_active_seconds?: number; last_seen_at?: string }>(
        '/api/auth/heartbeat',
        { method: 'POST', token: sessionToken, body: { seconds: secs } }
      );
      if (res.ok) {
        setUser((prev) =>
          prev
            ? {
                ...prev,
                total_active_seconds: Number(res.total_active_seconds) || prev.total_active_seconds,
                last_seen_at: res.last_seen_at || prev.last_seen_at,
              }
            : null
        );
      }
    };

    const tickId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        activeSecondsBufferRef.current += 10;
        if (activeSecondsBufferRef.current >= 30) {
          void flushHeartbeat();
        }
      }
    }, 10000);

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushHeartbeat();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(tickId);
      document.removeEventListener('visibilitychange', onVisibility);
      void flushHeartbeat();
    };
  }, [sessionToken, user?.id]);

  // Persist portal data updates (admin only)
  const updatePortalData = useCallback(
    async (updater: (prev: PortalData) => PortalData, successMsg?: string) => {
      if (!isAdmin || !sessionToken) {
        notify('Bu işlem için öğretmen girişi yapmalısınız.', 'error');
        return;
      }
      const next = updater(portalData);
      setPortalData(next);
      const res = await apiFetch('/api/portal', {
        method: 'PUT',
        token: sessionToken,
        body: { data: next },
      });
      if (!res.ok) {
        notify(res.error || 'Değişiklik kaydedilemedi.', 'error');
        return;
      }
      if (successMsg) notify(successMsg, 'success');
    },
    [isAdmin, sessionToken, portalData, notify]
  );

  // Auth handlers
  const handleSetupAdmin = async (username: string, password: string) => {
    const res = await apiFetch<{ token?: string; user?: AuthUser }>('/api/auth/setup-admin', {
      method: 'POST',
      token: null,
      body: { username, password },
    });
    if (!res.ok || !res.token || !res.user) {
      return { ok: false, error: res.error || 'Öğretmen hesabı oluşturulamadı.' };
    }
    setApiToken(res.token);
    setSessionToken(res.token);
    setUser(res.user);
    setAdminSetupRequired(false);
    notify('Öğretmen parolanız kaydedildi ve giriş yapıldı.', 'success');
    return { ok: true };
  };

  const handleLogin = async (username: string, password: string) => {
    const res = await apiFetch<{ token?: string; user?: AuthUser }>('/api/auth/login', {
      method: 'POST',
      token: null,
      body: { username, password },
    });
    if (!res.ok || !res.token || !res.user) {
      return { ok: false, error: res.error || 'Kullanıcı adı veya parola hatalı.' };
    }
    setApiToken(res.token);
    setSessionToken(res.token);
    setUser(res.user);
    notify(
      res.user.role === 'admin'
        ? 'Öğretmen girişi başarılı. Tüm yönetim araçları açık.'
        : `Hoş geldiniz, @${res.user.display_username}!`,
      'success'
    );
    return { ok: true };
  };

  const handleRegister = async (username: string, password: string) => {
    const res = await apiFetch<{ message?: string }>('/api/auth/register', {
      method: 'POST',
      token: null,
      body: { username, password },
    });
    if (!res.ok) {
      return { ok: false, error: res.error || 'Kayıt oluşturulamadı.' };
    }
    return { ok: true, message: res.message };
  };

  const handleLogout = async () => {
    if (sessionToken) {
      await apiFetch('/api/auth/logout', { method: 'POST', token: sessionToken });
    }
    setApiToken(null);
    setSessionToken(null);
    setUser(null);
    setActiveTab('ozet');
    void fetchAuthStatus();
    notify('Oturum kapatıldı.', 'info');
  };

  // Assignments handlers
  const handleCreateAssignment = async (payload: {
    title: string;
    subject: string;
    description: string;
    reminder_note: string;
    week_number: number;
    due_at: string | null;
    attachment: FileAttachmentPayload | null;
  }): Promise<boolean> => {
    if (!sessionToken) return false;
    const res = await apiFetch('/api/assignments', {
      method: 'POST',
      token: sessionToken,
      body: {
        title: payload.title,
        subject: payload.subject,
        description: payload.description,
        reminder_note: payload.reminder_note,
        week_number: payload.week_number,
        due_at: payload.due_at,
        file_name: payload.attachment?.file_name || null,
        file_type: payload.attachment?.file_type || null,
        file_size: payload.attachment?.file_size || null,
        file_url: payload.attachment?.file_url || null,
      },
    });
    if (!res.ok) {
      notify(res.error || 'Ödev kaydedilemedi.', 'error');
      return false;
    }
    await fetchAssignments(sessionToken);
    notify('Ödev yayınlandı.', 'success');
    return true;
  };

  const handleToggleAssignmentActive = async (id: string, isActive: boolean) => {
    if (!sessionToken) return;
    const res = await apiFetch(`/api/assignments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token: sessionToken,
      body: { is_active: isActive },
    });
    if (res.ok) {
      await fetchAssignments(sessionToken);
      notify(isActive ? 'Ödev tekrar aktifleştirildi.' : 'Ödev pasife alındı.', 'info');
    }
  };

  const handleDeleteAssignment = async (id: string) => {
    if (!sessionToken) return;
    const res = await apiFetch(`/api/assignments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token: sessionToken,
    });
    if (res.ok) {
      await fetchAssignments(sessionToken);
      await fetchSubmissions(sessionToken);
      notify('Ödev silindi.', 'info');
    }
  };

  const handleSubmitAssignment = async (payload: {
    assignment_id: string;
    text_response: string;
    attachment: FileAttachmentPayload | null;
  }) => {
    if (!sessionToken) return { ok: false, error: 'Önce giriş yapmalısınız.' };
    const res = await apiFetch('/api/submissions', {
      method: 'POST',
      token: sessionToken,
      body: {
        assignment_id: payload.assignment_id,
        text_response: payload.text_response,
        file_name: payload.attachment?.file_name || null,
        file_type: payload.attachment?.file_type || null,
        file_size: payload.attachment?.file_size || null,
        file_url: payload.attachment?.file_url || null,
      },
    });
    if (!res.ok) {
      return { ok: false, error: res.error || 'Ödev teslim edilemedi.' };
    }
    await fetchSubmissions(sessionToken);
    notify('Ödev cevabınız başarıyla teslim edildi.', 'success');
    return { ok: true };
  };

  const handleGradeSubmission = async (submissionId: string, score: number | null, feedback: string) => {
    if (!sessionToken) return false;
    const res = await apiFetch(`/api/submissions/${encodeURIComponent(submissionId)}/grade`, {
      method: 'POST',
      token: sessionToken,
      body: { score, feedback },
    });
    if (!res.ok) {
      notify(res.error || 'Not kaydedilemedi.', 'error');
      return false;
    }
    await fetchSubmissions(sessionToken);
    notify('Değerlendirme ve not kaydedildi.', 'success');
    return true;
  };

  // Messaging handlers
  const handleSendMessage = async (
    recipientUsername: string,
    content: string,
    attachment: FileAttachmentPayload | null
  ) => {
    if (!sessionToken) return { ok: false, error: 'Önce giriş yapmalısınız.' };
    const res = await apiFetch('/api/messages', {
      method: 'POST',
      token: sessionToken,
      body: {
        recipient_username: recipientUsername,
        content,
        file_name: attachment?.file_name || null,
        file_type: attachment?.file_type || null,
        file_size: attachment?.file_size || null,
        file_url: attachment?.file_url || null,
      },
    });
    if (!res.ok) {
      return { ok: false, error: res.error || 'Mesaj gönderilemedi.' };
    }
    await fetchMessages(sessionToken);
    return { ok: true };
  };

  const handleMarkRead = async (otherUsername: string) => {
    if (!sessionToken || !user) return;
    await apiFetch('/api/messages/read', {
      method: 'POST',
      token: sessionToken,
      body: { other_username: otherUsername },
    });
    await fetchMessages(sessionToken);
    if (user.role === 'admin') await fetchAdminStudents(sessionToken);
  };

  const allQuotes = useMemo(() => [...portalData.customQuotes, ...BUILTIN_QUOTES], [portalData.customQuotes]);
  const currentQuote = useMemo(
    () => allQuotes.find((q) => q.id === currentQuoteId) || allQuotes[0] || BUILTIN_QUOTES[0],
    [allQuotes, currentQuoteId]
  );

  const handleNextQuote = () => {
    const candidates = allQuotes.length > 1 ? allQuotes.filter((q) => q.id !== currentQuoteId) : allQuotes;
    const picked = candidates[Math.floor(Math.random() * candidates.length)] || allQuotes[0];
    setCurrentQuoteId(picked.id);
    try {
      localStorage.setItem(LAST_QUOTE_KEY, picked.id);
    } catch {
      // ignore
    }
  };

  const unreadCount = useMemo(() => {
    if (!user) return 0;
    return myMessages.filter((m) => m.recipient_username === user.username && !m.is_read).length;
  }, [myMessages, user]);

  const navigate = (tab: NavTab) => {
    setActiveTab(tab);
    if (sessionToken && user) {
      if (tab === 'mesajlar') void fetchMessages(sessionToken);
      if (tab === 'odevler') {
        void fetchAssignments(sessionToken);
        void fetchSubmissions(sessionToken);
      }
      if (tab === 'yonetim' && user.role === 'admin') {
        void fetchAdminStudents(sessionToken);
        void fetchMessages(sessionToken);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const tabIcon = (id: Exclude<NavTab, 'yonetim'>) => {
    switch (id) {
      case 'ozet':
        return <Pin className="w-4 h-4" />;
      case 'takip':
        return <ClipboardCheck className="w-4 h-4" />;
      case 'odevler':
        return <CalendarPlus className="w-4 h-4" />;
      case 'mesajlar':
        return <MessageSquare className="w-4 h-4" />;
      case 'soz-hakki':
        return <Hand className="w-4 h-4" />;
      case 'plan-not':
        return <BookOpen className="w-4 h-4" />;
    }
  };

  const handleAddStudent = (
    firstName: string,
    surname: string,
    number: number | null,
    grade: string,
    trackedWeekly: boolean
  ) => {
    void updatePortalData(
      (prev) => {
        const maxNum = prev.students.reduce((m, s) => Math.max(m, s.number || 100), 100);
        return {
          ...prev,
          students: [
            ...prev.students,
            {
              id: genId('stu'),
              firstName,
              maskedSurname: maskSurname(surname),
              number: number || maxNum + 1,
              grade,
              trackedWeekly,
              handRaised: false,
              spokenCount: 0,
            },
          ],
        };
      },
      `${firstName} ${maskSurname(surname)} listeye eklendi.`
    );
  };

  if (!user) {
    return (
      <>
        <EntryGate
          adminSetupRequired={adminSetupRequired}
          adminUsername={adminUsername}
          onSetupAdmin={handleSetupAdmin}
          onLogin={handleLogin}
          onRegister={handleRegister}
        />
        {toast && (
          <div className={`toast ${toast.tone}`} role="status">
            {toast.text}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="brand bg-transparent border-0 p-0 cursor-pointer"
            onClick={() => navigate('ozet')}
          >
            Canan Yakut
          </button>

          <nav className="topnav" aria-label="Ana menü">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`topnav-link ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => navigate(item.id)}
              >
                {item.label}
                {item.id === 'mesajlar' && unreadCount > 0 ? ` (${unreadCount})` : ''}
              </button>
            ))}
          </nav>

          <button
            type="button"
            className={`btn btn-sm ${user.role === 'admin' ? 'btn-green' : 'btn-outline'}`}
            onClick={() => setAuthModalOpen(true)}
          >
            {user.role === 'admin' ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5" /> Yönetici
              </>
            ) : (
              <>
                <User className="w-3.5 h-3.5" /> @{user.display_username}
              </>
            )}
          </button>
        </div>
      </header>

      <div className="mobile-strip">
        <div className="mobile-strip-inner">
          <button type="button" className="mobile-quick-btn q-violet" onClick={() => setMobileGamesOpen(true)}>
            <Gamepad2 className="w-4 h-4" /> Oyun Alanım ({portalData.games.length})
          </button>
          <button type="button" className="mobile-quick-btn q-amber" onClick={() => setMobileRightOpen(true)}>
            <Clock className="w-4 h-4" /> Saat &amp; Söz
          </button>
        </div>
      </div>

      <main className="workspace">
        <aside className="sidebar-left">
          <GamePanel
            games={portalData.games}
            isAdmin={isAdmin}
            onAddGame={(title, url, category, description) =>
              void updatePortalData(
                (prev) => ({
                  ...prev,
                  games: [
                    { id: genId('game'), title, url, category, description, createdAt: new Date().toISOString() },
                    ...prev.games,
                  ],
                }),
                `"${title}" oyun alanına eklendi.`
              )
            }
            onDeleteGame={(id) =>
              void updatePortalData(
                (prev) => ({ ...prev, games: prev.games.filter((g) => g.id !== id) }),
                'Oyun kaldırıldı.'
              )
            }
          />
        </aside>

        <div className="main-col">
          {activeTab === 'ozet' && (
            <OverviewView
              data={portalData}
              assignments={assignments}
              user={user}
              onNavigate={navigate}
              onOpenMessages={() => navigate('mesajlar')}
              onOpenPlansMessages={() => {
                setPlansInitialSubTab('mesajlar');
                navigate('plan-not');
              }}
            />
          )}

          {activeTab === 'takip' && (
            <TrackerView
              data={portalData}
              isAdmin={isAdmin}
              onChangeWeek={(week) =>
                void updatePortalData((prev) => ({ ...prev, currentWeek: Math.max(1, week) }))
              }
              onCycleCell={(studentId, dayKey, mode) =>
                void updatePortalData((prev) => {
                  const wk = `week-${prev.currentWeek}`;
                  const rec = prev.weeklyTracking[wk] || { entries: {}, note: '' };
                  const key = `${studentId}_${dayKey}`;
                  const cur = rec.entries[key] || { attendance: 'bos', homework: 'bos' };
                  const updated =
                    mode === 'devamsizlik'
                      ? {
                          ...cur,
                          attendance:
                            ATTENDANCE_CYCLE[(ATTENDANCE_CYCLE.indexOf(cur.attendance) + 1) % ATTENDANCE_CYCLE.length],
                        }
                      : {
                          ...cur,
                          homework:
                            HOMEWORK_CYCLE[(HOMEWORK_CYCLE.indexOf(cur.homework) + 1) % HOMEWORK_CYCLE.length],
                        };
                  return {
                    ...prev,
                    weeklyTracking: {
                      ...prev.weeklyTracking,
                      [wk]: { ...rec, entries: { ...rec.entries, [key]: updated } },
                    },
                  };
                })
              }
              onUpdateWeekNote={(note) =>
                void updatePortalData((prev) => {
                  const wk = `week-${prev.currentWeek}`;
                  const rec = prev.weeklyTracking[wk] || { entries: {}, note: '' };
                  return { ...prev, weeklyTracking: { ...prev.weeklyTracking, [wk]: { ...rec, note } } };
                })
              }
              onAddStudent={handleAddStudent}
              onDeleteStudent={(id) =>
                void updatePortalData(
                  (prev) => ({ ...prev, students: prev.students.filter((s) => s.id !== id) }),
                  'Öğrenci listeden çıkarıldı.'
                )
              }
              notify={notify}
            />
          )}

          {activeTab === 'odevler' && (
            <AssignmentsView
              user={user}
              assignments={assignments}
              submissions={submissions}
              currentWeek={portalData.currentWeek}
              schemaMissing={false}
              onOpenAuth={() => setAuthModalOpen(true)}
              onCreateAssignment={handleCreateAssignment}
              onToggleActive={handleToggleAssignmentActive}
              onDeleteAssignment={handleDeleteAssignment}
              onSubmitAssignment={handleSubmitAssignment}
              onGradeSubmission={handleGradeSubmission}
              notify={notify}
            />
          )}

          {activeTab === 'mesajlar' && (
            <MessagesView
              key={messageInitialPartner || 'default-msg'}
              user={user}
              myMessages={myMessages}
              allMessagesAdmin={allMessagesAdmin}
              adminStudents={adminStudents}
              initialPartner={messageInitialPartner}
              onOpenAuth={() => setAuthModalOpen(true)}
              onSendMessage={handleSendMessage}
              onMarkRead={handleMarkRead}
              notify={notify}
            />
          )}

          {activeTab === 'soz-hakki' && (
            <ParticipationView
              data={portalData}
              isAdmin={isAdmin}
              onAddStudent={(firstName, surname) => handleAddStudent(firstName, surname, null, '6-A', false)}
              onDeleteStudent={(id) =>
                void updatePortalData(
                  (prev) => ({ ...prev, students: prev.students.filter((s) => s.id !== id) }),
                  'Öğrenci silindi.'
                )
              }
              onToggleHand={(id) =>
                void updatePortalData((prev) => ({
                  ...prev,
                  students: prev.students.map((s) => (s.id === id ? { ...s, handRaised: !s.handRaised } : s)),
                }))
              }
              onGrantFloor={(id) =>
                void updatePortalData(
                  (prev) => ({
                    ...prev,
                    students: prev.students.map((s) =>
                      s.id === id ? { ...s, spokenCount: (s.spokenCount || 0) + 1, handRaised: false } : s
                    ),
                  }),
                  'Öğrenciye söz hakkı verildi.'
                )
              }
              onClearHands={() =>
                void updatePortalData(
                  (prev) => ({ ...prev, students: prev.students.map((s) => ({ ...s, handRaised: false })) }),
                  'Tüm parmak kaldırma işaretleri temizlendi.'
                )
              }
              onResetSpoken={() =>
                void updatePortalData(
                  (prev) => ({ ...prev, students: prev.students.map((s) => ({ ...s, spokenCount: 0 })) }),
                  'Söz alma sayıları sıfırlandı.'
                )
              }
              notify={notify}
            />
          )}

          {activeTab === 'plan-not' && (
            <PlansAndNotesView
              key={plansInitialSubTab}
              data={portalData}
              isAdmin={isAdmin}
              initialSubTab={plansInitialSubTab}
              onAddPlan={(plan: Omit<LessonPlan, 'id' | 'createdAt' | 'completed'>) =>
                void updatePortalData(
                  (prev) => ({
                    ...prev,
                    lessonPlans: [
                      ...prev.lessonPlans,
                      { ...plan, id: genId('lp'), completed: false, createdAt: new Date().toISOString() },
                    ],
                  }),
                  'Ders planı eklendi.'
                )
              }
              onTogglePlan={(id) =>
                void updatePortalData((prev) => ({
                  ...prev,
                  lessonPlans: prev.lessonPlans.map((p) => (p.id === id ? { ...p, completed: !p.completed } : p)),
                }))
              }
              onDeletePlan={(id) =>
                void updatePortalData(
                  (prev) => ({ ...prev, lessonPlans: prev.lessonPlans.filter((p) => p.id !== id) }),
                  'Ders planı silindi.'
                )
              }
              onAddResource={(res: Omit<PortalResource, 'id' | 'createdAt'>) =>
                void updatePortalData(
                  (prev) => ({
                    ...prev,
                    resources: [{ ...res, id: genId('res'), createdAt: new Date().toISOString() }, ...prev.resources],
                  }),
                  'Kaynak paylaşıldı.'
                )
              }
              onDeleteResource={(id) =>
                void updatePortalData(
                  (prev) => ({ ...prev, resources: prev.resources.filter((r) => r.id !== id) }),
                  'Kaynak kaldırıldı.'
                )
              }
              onAddAnnouncement={(title, content, author, pinned) =>
                void updatePortalData(
                  (prev) => ({
                    ...prev,
                    announcements: [
                      { id: genId('ann'), title, content, author, pinned, createdAt: new Date().toISOString() },
                      ...prev.announcements,
                    ],
                  }),
                  'Duyuru yayınlandı.'
                )
              }
              onTogglePinAnnouncement={(id) =>
                void updatePortalData((prev) => ({
                  ...prev,
                  announcements: prev.announcements.map((a) => (a.id === id ? { ...a, pinned: !a.pinned } : a)),
                }))
              }
              onDeleteAnnouncement={(id) =>
                void updatePortalData(
                  (prev) => ({ ...prev, announcements: prev.announcements.filter((a) => a.id !== id) }),
                  'Duyuru silindi.'
                )
              }
              notify={notify}
            />
          )}

          {activeTab === 'yonetim' && isAdmin && (
            <TeacherPanelView
              students={adminStudents}
              portalData={portalData}
              assignmentsCount={assignments.length}
              allMessagesCount={allMessagesAdmin.length}
              schemaMissing={false}
              onRefreshStudents={async () => {
                if (sessionToken) {
                  await fetchAdminStudents(sessionToken);
                  await fetchMessages(sessionToken);
                }
              }}
              onMessageStudent={(username) => {
                setMessageInitialPartner(username);
                navigate('mesajlar');
              }}
              onImportJson={(imported) =>
                void updatePortalData(() => imported, 'Yedek veriler başarıyla yüklendi.')
              }
              onResetSeed={() =>
                void updatePortalData(() => createSeedData(), 'Portal başlangıç verilerine sıfırlandı.')
              }
            />
          )}
        </div>

        <aside className="sidebar-right">
          <LiveClockQuote
            quote={currentQuote}
            isAdmin={isAdmin}
            onNextQuote={handleNextQuote}
            onAddQuote={(text, author, source) => {
              const qObj = { id: genId('quote'), text, author, source, isCustom: true };
              setCurrentQuoteId(qObj.id);
              void updatePortalData(
                (prev) => ({ ...prev, customQuotes: [qObj, ...prev.customQuotes] }),
                'Yeni söz eklendi.'
              );
            }}
            onDeleteQuote={(id) => {
              void updatePortalData(
                (prev) => ({ ...prev, customQuotes: prev.customQuotes.filter((q) => q.id !== id) }),
                'Özel söz silindi.'
              );
              handleNextQuote();
            }}
          />
        </aside>
      </main>

      <footer className="border-t border-[var(--border)] bg-white mt-auto">
        <div className="max-w-[1480px] mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>Canan Yakut Eğitim Platformu</span>
          <div className="flex items-center gap-4">
            {isAdmin && (
              <button
                type="button"
                className="text-slate-700 font-semibold hover:underline cursor-pointer"
                onClick={() => navigate('yonetim')}
              >
                Öğretmen Yönetim Paneli
              </button>
            )}
            <button
              type="button"
              className="text-slate-600 hover:underline cursor-pointer inline-flex items-center gap-1"
              onClick={() => setAuthModalOpen(true)}
            >
              <Lock className="w-3 h-3" /> Hesabım (@{user.display_username})
            </button>
          </div>
        </div>
      </footer>

      <nav className="bottom-nav" aria-label="Mobil alt menü">
        <div className="bottom-nav-inner">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => navigate(item.id)}
            >
              {tabIcon(item.id)}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {mobileGamesOpen && (
        <div className="overlay left" onClick={(e) => e.target === e.currentTarget && setMobileGamesOpen(false)}>
          <div className="drawer-box">
            <GamePanel
              games={portalData.games}
              isAdmin={isAdmin}
              isMobile
              onClose={() => setMobileGamesOpen(false)}
              onAddGame={(title, url, category, description) =>
                void updatePortalData(
                  (prev) => ({
                    ...prev,
                    games: [
                      { id: genId('game'), title, url, category, description, createdAt: new Date().toISOString() },
                      ...prev.games,
                    ],
                  }),
                  `"${title}" oyun alanına eklendi.`
                )
              }
              onDeleteGame={(id) =>
                void updatePortalData(
                  (prev) => ({ ...prev, games: prev.games.filter((g) => g.id !== id) }),
                  'Oyun kaldırıldı.'
                )
              }
            />
          </div>
        </div>
      )}

      {mobileRightOpen && (
        <div className="overlay right" onClick={(e) => e.target === e.currentTarget && setMobileRightOpen(false)}>
          <div className="drawer-box">
            <LiveClockQuote
              quote={currentQuote}
              isAdmin={isAdmin}
              isMobile
              onClose={() => setMobileRightOpen(false)}
              onNextQuote={handleNextQuote}
              onAddQuote={(text, author, source) => {
                const qObj = { id: genId('quote'), text, author, source, isCustom: true };
                setCurrentQuoteId(qObj.id);
                void updatePortalData(
                  (prev) => ({ ...prev, customQuotes: [qObj, ...prev.customQuotes] }),
                  'Yeni söz eklendi.'
                );
              }}
              onDeleteQuote={(id) => {
                void updatePortalData(
                  (prev) => ({ ...prev, customQuotes: prev.customQuotes.filter((q) => q.id !== id) }),
                  'Özel söz silindi.'
                );
                handleNextQuote();
              }}
            />
          </div>
        </div>
      )}

      <AuthModal
        open={authModalOpen}
        user={user}
        schemaMissing={false}
        onClose={() => setAuthModalOpen(false)}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onLogout={handleLogout}
        onOpenTeacherPanel={() => navigate('yonetim')}
      />

      {toast && (
        <div className={`toast ${toast.tone}`} role="status">
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default App;
