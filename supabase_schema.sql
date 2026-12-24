-- ============================================================================
-- CANAN YAKUT EĞİTİM PLATFORMU (MUALLİM DEFTERİ) — SUPABASE VERİTABANI ŞEMASI
-- ============================================================================
-- Supabase Dashboard > SQL Editor bölümünde çalıştırın.
-- NOT: Supabase'te pgcrypto eklentisi "extensions" şemasına kurulur; bu nedenle
-- tüm fonksiyonlarda search_path = public, extensions kullanılır ve anon/authenticated
-- rollerine gerekli GRANT yetkileri açıkça tanımlanır.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1. KULLANICILAR TABLOSU
CREATE TABLE IF NOT EXISTS public.portal_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE,
  display_username text NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('admin', 'student')),
  total_active_seconds bigint NOT NULL DEFAULT 0,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. OTURUM TABLOSU
CREATE TABLE IF NOT EXISTS public.portal_sessions (
  token text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.portal_users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days')
);

CREATE INDEX IF NOT EXISTS idx_portal_sessions_user ON public.portal_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_portal_sessions_expires ON public.portal_sessions(expires_at);

-- 3. PORTAL GENEL İÇERİĞİ
CREATE TABLE IF NOT EXISTS public.portal_state (
  id text PRIMARY KEY DEFAULT 'main',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. MESAJLAR TABLOSU
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.portal_users(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.portal_users(id) ON DELETE CASCADE,
  content text NOT NULL DEFAULT '',
  file_name text,
  file_type text,
  file_size bigint,
  file_url text,
  file_data text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_sender ON public.messages(sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_recipient ON public.messages(recipient_id, created_at DESC);

-- 5. ÖDEVLER TABLOSU
CREATE TABLE IF NOT EXISTS public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid REFERENCES public.portal_users(id) ON DELETE SET NULL,
  title text NOT NULL,
  subject text NOT NULL DEFAULT 'Genel',
  description text NOT NULL DEFAULT '',
  reminder_note text NOT NULL DEFAULT '',
  week_number integer NOT NULL DEFAULT 1,
  due_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  file_name text,
  file_type text,
  file_size bigint,
  file_url text,
  file_data text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_assignments_due ON public.assignments(due_at);

-- 6. ÖDEV TESLİMLERİ TABLOSU
CREATE TABLE IF NOT EXISTS public.assignment_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.portal_users(id) ON DELETE CASCADE,
  text_response text NOT NULL DEFAULT '',
  file_name text,
  file_type text,
  file_size bigint,
  file_url text,
  file_data text,
  score integer CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  teacher_feedback text NOT NULL DEFAULT '',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  graded_at timestamptz,
  UNIQUE(assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON public.assignment_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student ON public.assignment_submissions(student_id);

-- VARSAYILAN YÖNETİCİ: burak / 123456
INSERT INTO public.portal_users (username, display_username, password_hash, role)
VALUES ('burak', 'burak', extensions.crypt('123456', extensions.gen_salt('bf')), 'admin')
ON CONFLICT (username) DO UPDATE
SET password_hash = EXCLUDED.password_hash,
    role = 'admin';

-- ROW LEVEL SECURITY (RLS)
ALTER TABLE public.portal_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "portal_state_read" ON public.portal_state;
CREATE POLICY "portal_state_read" ON public.portal_state FOR SELECT USING (true);

DROP POLICY IF EXISTS "assignments_read" ON public.assignments;
CREATE POLICY "assignments_read" ON public.assignments FOR SELECT USING (true);

-- YETKİLER (GRANT)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT USAGE ON SCHEMA extensions TO anon, authenticated;
GRANT SELECT ON public.portal_state TO anon, authenticated;
GRANT SELECT ON public.assignments TO anon, authenticated;

-- DAHİLİ OTURUM ÇÖZÜCÜ
CREATE OR REPLACE FUNCTION public._resolve_session(p_token text)
RETURNS public.portal_users
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
BEGIN
  IF p_token IS NULL OR length(trim(p_token)) = 0 THEN
    RETURN NULL;
  END IF;

  SELECT u.* INTO v_user
  FROM public.portal_sessions s
  JOIN public.portal_users u ON u.id = s.user_id
  WHERE s.token = p_token
    AND s.expires_at > now()
  LIMIT 1;

  RETURN v_user;
END;
$$;

REVOKE ALL ON FUNCTION public._resolve_session(text) FROM PUBLIC;

-- 1) ÖĞRENCİ KAYIT RPC
CREATE OR REPLACE FUNCTION public.register_student(p_username text, p_password text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_display text := trim(coalesce(p_username, ''));
  v_norm text := lower(v_display);
BEGIN
  IF length(v_norm) < 3 OR length(v_norm) > 32 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Kullanıcı adı 3 ile 32 karakter arasında olmalıdır.');
  END IF;

  IF v_norm ~ '\s' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Kullanıcı adı boşluk içeremez.');
  END IF;

  IF length(coalesce(p_password, '')) < 4 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Parola en az 4 karakter olmalıdır.');
  END IF;

  IF v_norm = 'burak' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Bu kullanıcı adı ayrılmıştır.');
  END IF;

  IF EXISTS (SELECT 1 FROM public.portal_users WHERE username = v_norm) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Bu kullanıcı adı zaten kayıtlı. Lütfen giriş yapın.');
  END IF;

  INSERT INTO public.portal_users (username, display_username, password_hash, role)
  VALUES (v_norm, v_display, extensions.crypt(p_password, extensions.gen_salt('bf')), 'student');

  RETURN jsonb_build_object(
    'ok', true,
    'username', v_display,
    'message', 'Kaydınız oluşturuldu. Şimdi kullanıcı adı ve parolanızla giriş yapabilirsiniz.'
  );
END;
$$;

-- 2) GİRİŞ RPC
CREATE OR REPLACE FUNCTION public.login_user(p_username text, p_password text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_norm text := lower(trim(coalesce(p_username, '')));
  v_user public.portal_users;
  v_token text;
BEGIN
  SELECT * INTO v_user
  FROM public.portal_users
  WHERE username = v_norm
  LIMIT 1;

  IF v_user.id IS NULL OR v_user.password_hash <> extensions.crypt(coalesce(p_password, ''), v_user.password_hash) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Kullanıcı adı veya parola hatalı.');
  END IF;

  DELETE FROM public.portal_sessions WHERE expires_at < now();

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  INSERT INTO public.portal_sessions (token, user_id, expires_at)
  VALUES (v_token, v_user.id, now() + interval '7 days');

  UPDATE public.portal_users
  SET last_seen_at = now()
  WHERE id = v_user.id;

  RETURN jsonb_build_object(
    'ok', true,
    'token', v_token,
    'user', jsonb_build_object(
      'id', v_user.id,
      'username', v_user.username,
      'display_username', v_user.display_username,
      'role', v_user.role,
      'total_active_seconds', v_user.total_active_seconds,
      'last_seen_at', now(),
      'created_at', v_user.created_at
    )
  );
END;
$$;

-- 3) OTURUM, ÇIKIŞ VE AKTİF SÜRE
CREATE OR REPLACE FUNCTION public.get_session_user(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
BEGIN
  v_user := public._resolve_session(p_token);
  IF v_user.id IS NULL THEN
    RETURN jsonb_build_object('ok', false);
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'user', jsonb_build_object(
      'id', v_user.id,
      'username', v_user.username,
      'display_username', v_user.display_username,
      'role', v_user.role,
      'total_active_seconds', v_user.total_active_seconds,
      'last_seen_at', v_user.last_seen_at,
      'created_at', v_user.created_at
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.logout_user(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  DELETE FROM public.portal_sessions WHERE token = p_token;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.update_heartbeat(p_token text, p_seconds integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
  v_inc integer := greatest(0, least(coalesce(p_seconds, 0), 120));
  v_total bigint;
BEGIN
  v_user := public._resolve_session(p_token);
  IF v_user.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Oturum geçersiz.');
  END IF;

  UPDATE public.portal_users
  SET total_active_seconds = total_active_seconds + v_inc,
      last_seen_at = now()
  WHERE id = v_user.id
  RETURNING total_active_seconds INTO v_total;

  RETURN jsonb_build_object('ok', true, 'total_active_seconds', v_total, 'last_seen_at', now());
END;
$$;

-- 4) PORTAL GENEL VERİSİ
CREATE OR REPLACE FUNCTION public.save_portal_state(p_token text, p_data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
BEGIN
  v_user := public._resolve_session(p_token);
  IF v_user.id IS NULL OR v_user.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Bu işlem için öğretmen yetkisi gereklidir.');
  END IF;

  INSERT INTO public.portal_state (id, data, updated_at)
  VALUES ('main', coalesce(p_data, '{}'::jsonb), now())
  ON CONFLICT (id) DO UPDATE
  SET data = EXCLUDED.data,
      updated_at = now();

  RETURN jsonb_build_object('ok', true, 'updated_at', now());
END;
$$;

-- 5) YÖNETİCİ ÖĞRENCİ LİSTESİ
CREATE OR REPLACE FUNCTION public.get_admin_students(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
  v_list jsonb;
BEGIN
  v_user := public._resolve_session(p_token);
  IF v_user.id IS NULL OR v_user.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Yetkisiz erişim.');
  END IF;

  SELECT coalesce(jsonb_agg(row_to_json(t) ORDER BY t.last_seen_at DESC NULLS LAST, t.created_at DESC), '[]'::jsonb)
  INTO v_list
  FROM (
    SELECT
      u.id,
      u.username,
      u.display_username,
      u.total_active_seconds,
      u.last_seen_at,
      u.created_at,
      (u.last_seen_at IS NOT NULL AND u.last_seen_at > now() - interval '2 minutes') AS is_online,
      (SELECT count(*)::int FROM public.assignment_submissions s WHERE s.student_id = u.id) AS submission_count,
      (SELECT count(*)::int FROM public.messages m WHERE m.sender_id = u.id) AS sent_message_count,
      (SELECT count(*)::int FROM public.messages m WHERE m.sender_id = u.id AND m.recipient_id = v_user.id AND m.is_read = false) AS unread_to_admin
    FROM public.portal_users u
    WHERE u.role = 'student'
  ) t;

  RETURN jsonb_build_object('ok', true, 'students', v_list);
END;
$$;

-- 6) MESAJLAŞMA
CREATE OR REPLACE FUNCTION public.send_message(
  p_token text,
  p_recipient_username text,
  p_content text DEFAULT '',
  p_file_name text DEFAULT NULL,
  p_file_type text DEFAULT NULL,
  p_file_size bigint DEFAULT NULL,
  p_file_url text DEFAULT NULL,
  p_file_data text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_sender public.portal_users;
  v_recipient public.portal_users;
  v_rec_norm text := lower(trim(coalesce(p_recipient_username, '')));
  v_clean_content text := trim(coalesce(p_content, ''));
  v_msg public.messages;
BEGIN
  v_sender := public._resolve_session(p_token);
  IF v_sender.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Mesaj göndermek için giriş yapmalısınız.');
  END IF;

  IF v_clean_content = '' AND (p_file_name IS NULL OR trim(p_file_name) = '') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Lütfen bir mesaj yazın veya dosya ekleyin.');
  END IF;

  IF v_rec_norm = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Lütfen alıcının kullanıcı adını girin.');
  END IF;

  SELECT * INTO v_recipient FROM public.portal_users WHERE username = v_rec_norm LIMIT 1;
  IF v_recipient.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Bu kullanıcı adına sahip bir hesap bulunamadı.');
  END IF;

  IF v_recipient.id = v_sender.id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Kendinize mesaj gönderemezsiniz.');
  END IF;

  INSERT INTO public.messages (
    sender_id, recipient_id, content, file_name, file_type, file_size, file_url, file_data
  ) VALUES (
    v_sender.id, v_recipient.id, v_clean_content,
    NULLIF(trim(coalesce(p_file_name, '')), ''),
    p_file_type, p_file_size, p_file_url, p_file_data
  )
  RETURNING * INTO v_msg;

  RETURN jsonb_build_object(
    'ok', true,
    'message', jsonb_build_object(
      'id', v_msg.id,
      'sender_id', v_sender.id,
      'sender_username', v_sender.username,
      'sender_display', v_sender.display_username,
      'sender_role', v_sender.role,
      'recipient_id', v_recipient.id,
      'recipient_username', v_recipient.username,
      'recipient_display', v_recipient.display_username,
      'recipient_role', v_recipient.role,
      'content', v_msg.content,
      'file_name', v_msg.file_name,
      'file_type', v_msg.file_type,
      'file_size', v_msg.file_size,
      'file_url', v_msg.file_url,
      'file_data', v_msg.file_data,
      'is_read', v_msg.is_read,
      'created_at', v_msg.created_at
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_messages(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
  v_list jsonb;
BEGIN
  v_user := public._resolve_session(p_token);
  IF v_user.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Oturum geçersiz.');
  END IF;

  SELECT coalesce(jsonb_agg(row_to_json(t) ORDER BY t.created_at ASC), '[]'::jsonb)
  INTO v_list
  FROM (
    SELECT
      m.id,
      m.sender_id,
      su.username AS sender_username,
      su.display_username AS sender_display,
      su.role AS sender_role,
      m.recipient_id,
      ru.username AS recipient_username,
      ru.display_username AS recipient_display,
      ru.role AS recipient_role,
      m.content,
      m.file_name,
      m.file_type,
      m.file_size,
      m.file_url,
      m.file_data,
      m.is_read,
      m.created_at
    FROM public.messages m
    JOIN public.portal_users su ON su.id = m.sender_id
    JOIN public.portal_users ru ON ru.id = m.recipient_id
    WHERE m.sender_id = v_user.id OR m.recipient_id = v_user.id
  ) t;

  RETURN jsonb_build_object('ok', true, 'messages', v_list);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_all_messages_admin(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
  v_list jsonb;
BEGIN
  v_user := public._resolve_session(p_token);
  IF v_user.id IS NULL OR v_user.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Yetkisiz erişim.');
  END IF;

  SELECT coalesce(jsonb_agg(row_to_json(t) ORDER BY t.created_at ASC), '[]'::jsonb)
  INTO v_list
  FROM (
    SELECT
      m.id,
      m.sender_id,
      su.username AS sender_username,
      su.display_username AS sender_display,
      su.role AS sender_role,
      m.recipient_id,
      ru.username AS recipient_username,
      ru.display_username AS recipient_display,
      ru.role AS recipient_role,
      m.content,
      m.file_name,
      m.file_type,
      m.file_size,
      m.file_url,
      m.file_data,
      m.is_read,
      m.created_at
    FROM public.messages m
    JOIN public.portal_users su ON su.id = m.sender_id
    JOIN public.portal_users ru ON ru.id = m.recipient_id
  ) t;

  RETURN jsonb_build_object('ok', true, 'messages', v_list);
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_thread_read(p_token text, p_other_username text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
  v_other_id uuid;
BEGIN
  v_user := public._resolve_session(p_token);
  IF v_user.id IS NULL THEN
    RETURN jsonb_build_object('ok', false);
  END IF;

  SELECT id INTO v_other_id FROM public.portal_users WHERE username = lower(trim(coalesce(p_other_username, ''))) LIMIT 1;
  IF v_other_id IS NULL THEN
    RETURN jsonb_build_object('ok', false);
  END IF;

  UPDATE public.messages
  SET is_read = true
  WHERE recipient_id = v_user.id AND sender_id = v_other_id AND is_read = false;

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- 7) ÖDEV & TESLİM & NOTLANDIRMA
CREATE OR REPLACE FUNCTION public.create_assignment(
  p_token text,
  p_title text,
  p_subject text,
  p_description text,
  p_reminder_note text DEFAULT '',
  p_week_number integer DEFAULT 1,
  p_due_at timestamptz DEFAULT NULL,
  p_file_name text DEFAULT NULL,
  p_file_type text DEFAULT NULL,
  p_file_size bigint DEFAULT NULL,
  p_file_url text DEFAULT NULL,
  p_file_data text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
  v_row public.assignments;
BEGIN
  v_user := public._resolve_session(p_token);
  IF v_user.id IS NULL OR v_user.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Ödev oluşturmak için öğretmen girişi gereklidir.');
  END IF;

  INSERT INTO public.assignments (
    created_by, title, subject, description, reminder_note, week_number,
    due_at, is_active, file_name, file_type, file_size, file_url, file_data
  ) VALUES (
    v_user.id, trim(p_title), coalesce(nullif(trim(p_subject), ''), 'Genel'),
    trim(coalesce(p_description, '')), trim(coalesce(p_reminder_note, '')),
    greatest(1, least(coalesce(p_week_number, 1), 52)),
    p_due_at, true,
    NULLIF(trim(coalesce(p_file_name, '')), ''),
    p_file_type, p_file_size, p_file_url, p_file_data
  )
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('ok', true, 'assignment', row_to_json(v_row)::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.toggle_assignment_active(p_token text, p_assignment_id uuid, p_is_active boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
BEGIN
  v_user := public._resolve_session(p_token);
  IF v_user.id IS NULL OR v_user.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Yetkisiz erişim.');
  END IF;

  UPDATE public.assignments SET is_active = coalesce(p_is_active, false) WHERE id = p_assignment_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_assignment(p_token text, p_assignment_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
BEGIN
  v_user := public._resolve_session(p_token);
  IF v_user.id IS NULL OR v_user.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Yetkisiz erişim.');
  END IF;

  DELETE FROM public.assignments WHERE id = p_assignment_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_assignment(
  p_token text,
  p_assignment_id uuid,
  p_text_response text DEFAULT '',
  p_file_name text DEFAULT NULL,
  p_file_type text DEFAULT NULL,
  p_file_size bigint DEFAULT NULL,
  p_file_url text DEFAULT NULL,
  p_file_data text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
  v_hw public.assignments;
  v_sub public.assignment_submissions;
BEGIN
  v_user := public._resolve_session(p_token);
  IF v_user.id IS NULL OR v_user.role <> 'student' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Ödev teslim etmek için öğrenci girişi yapmalısınız.');
  END IF;

  SELECT * INTO v_hw FROM public.assignments WHERE id = p_assignment_id LIMIT 1;
  IF v_hw.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Ödev bulunamadı.');
  END IF;

  IF NOT v_hw.is_active OR (v_hw.due_at IS NOT NULL AND v_hw.due_at <= now()) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Bu ödevin süresi dolduğu veya pasife alındığı için artık teslim yapılamaz.');
  END IF;

  IF trim(coalesce(p_text_response, '')) = '' AND (p_file_name IS NULL OR trim(p_file_name) = '') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Lütfen metin cevabı yazın veya dosya yükleyin.');
  END IF;

  INSERT INTO public.assignment_submissions (
    assignment_id, student_id, text_response,
    file_name, file_type, file_size, file_url, file_data, submitted_at
  ) VALUES (
    v_hw.id, v_user.id, trim(coalesce(p_text_response, '')),
    NULLIF(trim(coalesce(p_file_name, '')), ''),
    p_file_type, p_file_size, p_file_url, p_file_data, now()
  )
  ON CONFLICT (assignment_id, student_id) DO UPDATE
  SET text_response = EXCLUDED.text_response,
      file_name = COALESCE(EXCLUDED.file_name, assignment_submissions.file_name),
      file_type = COALESCE(EXCLUDED.file_type, assignment_submissions.file_type),
      file_size = COALESCE(EXCLUDED.file_size, assignment_submissions.file_size),
      file_url = COALESCE(EXCLUDED.file_url, assignment_submissions.file_url),
      file_data = COALESCE(EXCLUDED.file_data, assignment_submissions.file_data),
      submitted_at = now()
  RETURNING * INTO v_sub;

  RETURN jsonb_build_object(
    'ok', true,
    'submission', jsonb_build_object(
      'id', v_sub.id,
      'assignment_id', v_sub.assignment_id,
      'student_id', v_user.id,
      'student_username', v_user.username,
      'student_display', v_user.display_username,
      'text_response', v_sub.text_response,
      'file_name', v_sub.file_name,
      'file_type', v_sub.file_type,
      'file_size', v_sub.file_size,
      'file_url', v_sub.file_url,
      'file_data', v_sub.file_data,
      'score', v_sub.score,
      'teacher_feedback', v_sub.teacher_feedback,
      'submitted_at', v_sub.submitted_at,
      'graded_at', v_sub.graded_at
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_submissions(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
  v_list jsonb;
BEGIN
  v_user := public._resolve_session(p_token);
  IF v_user.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Oturum geçersiz.');
  END IF;

  SELECT coalesce(jsonb_agg(row_to_json(t) ORDER BY t.submitted_at DESC), '[]'::jsonb)
  INTO v_list
  FROM (
    SELECT
      s.id,
      s.assignment_id,
      s.student_id,
      u.username AS student_username,
      u.display_username AS student_display,
      s.text_response,
      s.file_name,
      s.file_type,
      s.file_size,
      s.file_url,
      s.file_data,
      s.score,
      s.teacher_feedback,
      s.submitted_at,
      s.graded_at
    FROM public.assignment_submissions s
    JOIN public.portal_users u ON u.id = s.student_id
    WHERE (v_user.role = 'admin' OR s.student_id = v_user.id)
  ) t;

  RETURN jsonb_build_object('ok', true, 'submissions', v_list);
END;
$$;

CREATE OR REPLACE FUNCTION public.grade_submission(
  p_token text,
  p_submission_id uuid,
  p_score integer,
  p_feedback text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users;
  v_sub public.assignment_submissions;
BEGIN
  v_user := public._resolve_session(p_token);
  IF v_user.id IS NULL OR v_user.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Not verme işlemi yalnızca öğretmen tarafından yapılabilir.');
  END IF;

  IF p_score IS NOT NULL AND (p_score < 0 OR p_score > 100) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Not 0 ile 100 arasında olmalıdır.');
  END IF;

  UPDATE public.assignment_submissions
  SET score = p_score,
      teacher_feedback = trim(coalesce(p_feedback, '')),
      graded_at = now()
  WHERE id = p_submission_id
  RETURNING * INTO v_sub;

  IF v_sub.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Teslim kaydı bulunamadı.');
  END IF;

  RETURN jsonb_build_object('ok', true, 'graded_at', v_sub.graded_at);
END;
$$;

-- TÜM RPC FONKSİYONLARINA ÇALIŞTIRMA YETKİSİ VER
GRANT EXECUTE ON FUNCTION public.register_student(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.login_user(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_session_user(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.logout_user(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_heartbeat(text, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_portal_state(text, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_students(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_message(text, text, text, text, text, bigint, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_messages(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_all_messages_admin(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_thread_read(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_assignment(text, text, text, text, text, integer, timestamptz, text, text, bigint, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_assignment_active(text, uuid, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_assignment(text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_assignment(text, uuid, text, text, text, bigint, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_submissions(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grade_submission(text, uuid, integer, text) TO anon, authenticated;

-- STORAGE BUCKET
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('portal-files', 'portal-files', true, 10485760)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "portal_files_public_read" ON storage.objects;
CREATE POLICY "portal_files_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'portal-files');

DROP POLICY IF EXISTS "portal_files_public_insert" ON storage.objects;
CREATE POLICY "portal_files_public_insert" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'portal-files');

-- POSTGREST ŞEMA ÖNBELLEĞİNİ YENİLE
NOTIFY pgrst, 'reload schema';
