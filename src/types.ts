export type NavTab = 'ozet' | 'takip' | 'odevler' | 'mesajlar' | 'soz-hakki' | 'plan-not' | 'yonetim';

export type AttendanceStatus = 'bos' | 'var' | 'yok' | 'izinli' | 'gec';
export type HomeworkStatus = 'bos' | 'yapildi' | 'eksik' | 'yapilmadi';

export interface StudentEntry {
  id: string;
  firstName: string;
  maskedSurname: string;
  number: number;
  grade: string;
  trackedWeekly: boolean;
  handRaised: boolean;
  spokenCount: number;
}

export interface WeekRecord {
  entries: Record<string, { attendance: AttendanceStatus; homework: HomeworkStatus }>;
  note: string;
}

export interface PortalGame {
  id: string;
  title: string;
  url: string;
  category: string;
  description?: string;
  createdAt: string;
}

export interface LessonPlan {
  id: string;
  weekNumber: number;
  day: string;
  lessonHour: string;
  subject: string;
  topic: string;
  objectives: string;
  notes?: string;
  completed: boolean;
  attachmentName?: string;
  attachmentType?: string;
  attachmentContent?: string;
  createdAt: string;
}

export interface PortalResource {
  id: string;
  title: string;
  subject: string;
  kind: 'baglanti' | 'not' | 'dosya';
  url?: string;
  description?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentContent?: string;
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  author: string;
  pinned: boolean;
  createdAt: string;
}

export interface QuoteItem {
  id: string;
  text: string;
  author: string;
  source?: string;
  isCustom?: boolean;
}

export interface PortalData {
  version: number;
  currentWeek: number;
  students: StudentEntry[];
  weeklyTracking: Record<string, WeekRecord>;
  games: PortalGame[];
  lessonPlans: LessonPlan[];
  resources: PortalResource[];
  announcements: Announcement[];
  customQuotes: QuoteItem[];
}

export interface AuthUser {
  id: string;
  username: string;
  display_username: string;
  role: 'admin' | 'student';
  total_active_seconds: number;
  last_seen_at: string | null;
  created_at: string;
}

export interface AdminStudentInfo {
  id: string;
  username: string;
  display_username: string;
  total_active_seconds: number;
  last_seen_at: string | null;
  created_at: string;
  is_online: boolean;
  submission_count: number;
  sent_message_count: number;
  unread_to_admin: number;
}

export interface FileAttachmentPayload {
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  file_url: string | null;
  file_data: string | null;
}

export interface ChatMessage {
  id: string;
  sender_id: string;
  sender_username: string;
  sender_display: string;
  sender_role: 'admin' | 'student';
  recipient_id: string;
  recipient_username: string;
  recipient_display: string;
  recipient_role: 'admin' | 'student';
  content: string;
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  file_url: string | null;
  file_data: string | null;
  is_read: boolean;
  created_at: string;
}

export interface Assignment {
  id: string;
  created_by: string | null;
  title: string;
  subject: string;
  description: string;
  reminder_note: string;
  week_number: number;
  due_at: string | null;
  is_active: boolean;
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  file_url: string | null;
  file_data: string | null;
  created_at: string;
}

export interface AssignmentSubmission {
  id: string;
  assignment_id: string;
  student_id: string;
  student_username: string;
  student_display: string;
  text_response: string;
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  file_url: string | null;
  file_data: string | null;
  score: number | null;
  teacher_feedback: string;
  submitted_at: string;
  graded_at: string | null;
}
