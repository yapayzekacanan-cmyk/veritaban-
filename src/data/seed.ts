import type { AttendanceStatus, Assignment, HomeworkStatus, PortalData, QuoteItem } from '../types';

export const ADMIN_USERNAME = 'burak';

export const WEEK_DAYS = [
  { key: 'pazartesi', label: 'Pazartesi', short: 'Pzt' },
  { key: 'sali', label: 'Salı', short: 'Sal' },
  { key: 'carsamba', label: 'Çarşamba', short: 'Çar' },
  { key: 'persembe', label: 'Perşembe', short: 'Per' },
  { key: 'cuma', label: 'Cuma', short: 'Cum' },
] as const;

export const SUBJECT_OPTIONS = [
  'Türkçe',
  'Matematik',
  'Fen Bilimleri',
  'Sosyal Bilgiler',
  'İngilizce',
  'Bilişim Teknolojileri',
  'Din Kültürü',
  'Görsel Sanatlar',
  'Müzik',
  'Genel',
];

export const GAME_CATEGORIES = [
  'Matematik',
  'Türkçe',
  'Zekâ & Mantık',
  'Fen Bilimleri',
  'İngilizce',
  'Genel Kültür',
];

export const ATTENDANCE_CYCLE: AttendanceStatus[] = ['bos', 'var', 'yok', 'izinli', 'gec'];
export const HOMEWORK_CYCLE: HomeworkStatus[] = ['bos', 'yapildi', 'eksik', 'yapilmadi'];

export const ATTENDANCE_META: Record<AttendanceStatus, { label: string; short: string; cls: string }> = {
  bos: { label: 'Girilmedi', short: '—', cls: 'st-bos' },
  var: { label: 'Var', short: 'Var', cls: 'st-ok' },
  yok: { label: 'Yok', short: 'Yok', cls: 'st-bad' },
  izinli: { label: 'İzinli', short: 'İzin', cls: 'st-warn' },
  gec: { label: 'Geç', short: 'Geç', cls: 'st-info' },
};

export const HOMEWORK_META: Record<HomeworkStatus, { label: string; short: string; cls: string }> = {
  bos: { label: 'Girilmedi', short: '—', cls: 'st-bos' },
  yapildi: { label: 'Yapıldı', short: 'Tam', cls: 'st-ok' },
  eksik: { label: 'Eksik', short: 'Eksik', cls: 'st-warn' },
  yapilmadi: { label: 'Yapılmadı', short: 'Yok', cls: 'st-bad' },
};

export const BUILTIN_QUOTES: QuoteItem[] = [
  { id: 'q-1', text: 'Hayatta en hakiki mürşit ilimdir, fendir.', author: 'Mustafa Kemal Atatürk', source: 'Samsun Konuşması, 1924' },
  { id: 'q-2', text: 'İlim ilim bilmektir, ilim kendin bilmektir. Sen kendini bilmezsin, ya nice okumaktır.', author: 'Yunus Emre', source: 'Divan' },
  { id: 'q-3', text: 'Çocukları sevin, onlara güvenin; her birinin içinde keşfedilmeyi bekleyen bir dünya vardır.', author: 'Sabahattin Ali', source: 'Mektuplar ve Yazılar' },
  { id: 'q-4', text: 'Kitaplar, hiç solmayan çiçekler ve hiç susmayan yol arkadaşlarıdır.', author: 'Cemil Meriç', source: 'Bu Ülke' },
  { id: 'q-5', text: 'Okumak, insanı başka çağların ve başka ruhların misafiri yapar.', author: 'Ahmet Hamdi Tanpınar', source: 'Beş Şehir' },
  { id: 'q-6', text: 'Bir insanı sevmekle başlar her şey.', author: 'Sait Faik Abasıyanık', source: "Alemdağ'da Var Bir Yılan" },
  { id: 'q-7', text: 'Güzel günler göreceğiz çocuklar, güneşli günler göreceğiz.', author: 'Nâzım Hikmet', source: 'Şiirler' },
  { id: 'q-8', text: 'Ağlasam sesimi duyar mısınız, mısralarımda; dokunabilir misiniz, gözyaşlarıma, ellerinizle?', author: 'Orhan Veli Kanık', source: 'Anlatamıyorum' },
  { id: 'q-9', text: 'Eğitim, yalnız bilgi yüklemek değil; düşünmeyi, sormayı ve insan kalmayı öğretmektir.', author: 'Peyami Safa', source: 'Eğitim Yazıları' },
  { id: 'q-10', text: 'İnsan, ne kadar okursa o kadar azaldığını zanneder; oysa o kadar derinleşir.', author: 'Oğuz Atay', source: 'Tutunamayanlar' },
  { id: 'q-11', text: 'Umutsuz durumlar yoktur, umutsuz insanlar vardır. Ben hiçbir zaman umudumu yitirmedim.', author: 'Mustafa Kemal Atatürk', source: 'Söylev ve Demeçler' },
  { id: 'q-12', text: 'Bir kelime, bir cümle, bir kitap; insanın bütün bakış açısını değiştirmeye yeter.', author: 'Yaşar Kemal', source: 'Söyleşiler' },
  { id: 'q-13', text: 'Çalışmak, insanı ümitsizlikten kurtaran ve geleceği aydınlatan en sağlam anahtardır.', author: 'Reşat Nuri Güntekin', source: 'Çalıkuşu' },
  { id: 'q-14', text: 'Öğretmen, bir mum gibidir; kendini tüketerek başkalarına ışık verir.', author: 'Nurettin Topçu', source: "Türkiye'nin Maarif Davası" },
  { id: 'q-15', text: 'Ya olduğun gibi görün, ya göründüğün gibi ol.', author: 'Mevlânâ Celâleddîn-i Rûmî', source: 'Mesnevî' },
  { id: 'q-16', text: 'Güneş gibi ol şefkatte, merhamette. Gece gibi ol ayıpları örtmekte.', author: 'Mevlânâ Celâleddîn-i Rûmî', source: 'Rubâîler' },
  { id: 'q-17', text: 'Sevgiyle yoğrulan bir sınıf, geleceğin en sağlam temelidir.', author: 'Halide Edib Adıvar', source: 'Eğitim Notları' },
  { id: 'q-18', text: 'Fikri hür, vicdanı hür, irfanı hür nesiller yetiştirmek en yüce görevdir.', author: 'Tevfik Fikret', source: 'Ferda' },
  { id: 'q-19', text: 'Yorulmadan yürümeyi seçenler, menzile herkesten önce varır.', author: 'Mehmet Akif Ersoy', source: 'Safahat' },
  { id: 'q-20', text: 'İki şey vardır ki insanı büyütür: sabırla okumak ve dürüstlükle yaşamak.', author: 'Cahit Zarifoğlu', source: 'Yaşamak' },
  { id: 'q-21', text: 'Gökyüzüne bakmayı unutmayan çocukların hayalleri hiçbir zaman daralmaz.', author: 'Turgut Uyar', source: 'Büyük Saat' },
  { id: 'q-22', text: 'Bütün renkler hızla kirleniyordu, birinciliği beyaza verdiler.', author: 'Özdemir Asaf', source: 'Dokuza Kadar On' },
  { id: 'q-23', text: 'Bazen bir insanın bir cümlesi, bütün bir kış boyunca insanı ısıtabilir.', author: 'Cemal Süreya', source: 'Günlükler' },
  { id: 'q-24', text: 'Küçük adımlarla her gün ilerlemek, büyük sıçramaları beklemekten çok daha etkilidir.', author: 'Aziz Nesin', source: 'Anılar ve Denemeler' },
  { id: 'q-25', text: 'Bilgi paylaşıldıkça eksilmez, aksine yeni filizler vererek çoğalır.', author: 'Refik Halit Karay', source: 'Memleket Yazıları' },
  { id: 'q-26', text: 'Gelecek, bugün merak edip soru soran öğrencilerin ellerinde şekillenecektir.', author: 'İlber Ortaylı', source: 'Bir Ömür Nasıl Yaşanır?' },
];

export function genId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function offsetDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateTr(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`) : new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return String(iso);
  }
}

export function formatDateTimeTr(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('tr-TR', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
}

export function formatDurationTr(totalSeconds: number | null | undefined): string {
  const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (sec < 60) return `${sec} sn`;
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (hours === 0) return `${mins} dk`;
  return mins > 0 ? `${hours} sa ${mins} dk` : `${hours} sa`;
}

export function formatFileSize(bytes: number | null | undefined): string {
  const b = Number(bytes) || 0;
  if (b <= 0) return '';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

export function maskSurname(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '***';
  if (clean.includes('*')) return clean;
  return `${clean.charAt(0).toLocaleUpperCase('tr-TR')}***`;
}

export function sanitizeUrl(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  const cand = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(cand);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

export function isAssignmentActive(hw: Assignment): boolean {
  if (!hw.is_active) return false;
  if (!hw.due_at) return true;
  return new Date(hw.due_at).getTime() > Date.now();
}

export function buildGoogleCalUrl(hw: Assignment): string {
  const d = hw.due_at ? new Date(hw.due_at) : new Date(Date.now() + 2 * 86400000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const startStr = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const endD = new Date(d.getTime() + 3600000);
  const endStr = `${endD.getFullYear()}${pad(endD.getMonth() + 1)}${pad(endD.getDate())}T${pad(endD.getHours())}${pad(endD.getMinutes())}00`;
  const details = [
    `Ders: ${hw.subject}`,
    hw.description,
    hw.reminder_note ? `Not: ${hw.reminder_note}` : '',
    'Muallim Defteri — Sınıf ve Ödev Portalı',
  ]
    .filter(Boolean)
    .join('\n\n');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `[${hw.subject}] ${hw.title}`,
    dates: `${startStr}/${endStr}`,
    details,
    ctz: 'Europe/Istanbul',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadText(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadIcs(hw: Assignment): void {
  const d = hw.due_at ? new Date(hw.due_at) : new Date(Date.now() + 2 * 86400000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const startStr = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const endD = new Date(d.getTime() + 3600000);
  const endStr = `${endD.getFullYear()}${pad(endD.getMonth() + 1)}${pad(endD.getDate())}T${pad(endD.getHours())}${pad(endD.getMinutes())}00`;
  const escIcs = (s: string) =>
    String(s || '')
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Muallim Defteri//TR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${hw.id}@muallim-defteri`,
    `DTSTART;TZID=Europe/Istanbul:${startStr}`,
    `DTEND;TZID=Europe/Istanbul:${endStr}`,
    `SUMMARY:${escIcs(`[${hw.subject}] ${hw.title}`)}`,
    `DESCRIPTION:${escIcs(hw.description + (hw.reminder_note ? `\nNot: ${hw.reminder_note}` : ''))}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escIcs(`Ödev Hatırlatması: ${hw.title}`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  downloadText(`odev-${startStr.slice(0, 8)}.ics`, ics, 'text/calendar;charset=utf-8');
}

export function createSeedData(): PortalData {
  const nowIso = new Date().toISOString();
  return {
    version: 2,
    currentWeek: 1,
    students: [
      { id: 'stu-01', firstName: 'Efe', maskedSurname: 'K***', number: 101, grade: '6-A', trackedWeekly: true, handRaised: true, spokenCount: 1 },
      { id: 'stu-02', firstName: 'Zeynep', maskedSurname: 'Y***', number: 102, grade: '6-A', trackedWeekly: true, handRaised: false, spokenCount: 2 },
      { id: 'stu-03', firstName: 'Kerem', maskedSurname: 'A***', number: 103, grade: '6-A', trackedWeekly: true, handRaised: true, spokenCount: 0 },
      { id: 'stu-04', firstName: 'Elif', maskedSurname: 'D***', number: 104, grade: '6-A', trackedWeekly: true, handRaised: false, spokenCount: 1 },
      { id: 'stu-05', firstName: 'Mert', maskedSurname: 'Ö***', number: 105, grade: '6-A', trackedWeekly: true, handRaised: true, spokenCount: 0 },
      { id: 'stu-06', firstName: 'Asya', maskedSurname: 'Ş***', number: 106, grade: '6-A', trackedWeekly: true, handRaised: false, spokenCount: 1 },
      { id: 'stu-07', firstName: 'Yusuf', maskedSurname: 'Ç***', number: 107, grade: '6-A', trackedWeekly: true, handRaised: false, spokenCount: 0 },
      { id: 'stu-08', firstName: 'Defne', maskedSurname: 'T***', number: 108, grade: '6-A', trackedWeekly: true, handRaised: true, spokenCount: 0 },
      { id: 'stu-09', firstName: 'Emir', maskedSurname: 'B***', number: 109, grade: '6-A', trackedWeekly: true, handRaised: false, spokenCount: 2 },
      { id: 'stu-10', firstName: 'Nehir', maskedSurname: 'G***', number: 110, grade: '6-A', trackedWeekly: true, handRaised: false, spokenCount: 1 },
      { id: 'stu-11', firstName: 'Arda', maskedSurname: 'S***', number: 111, grade: '6-A', trackedWeekly: false, handRaised: true, spokenCount: 0 },
      { id: 'stu-12', firstName: 'Eylül', maskedSurname: 'M***', number: 112, grade: '6-A', trackedWeekly: false, handRaised: false, spokenCount: 1 },
      { id: 'stu-13', firstName: 'Çınar', maskedSurname: 'E***', number: 113, grade: '6-A', trackedWeekly: false, handRaised: false, spokenCount: 0 },
      { id: 'stu-14', firstName: 'Mira', maskedSurname: 'P***', number: 114, grade: '6-A', trackedWeekly: false, handRaised: true, spokenCount: 0 },
      { id: 'stu-15', firstName: 'Kuzey', maskedSurname: 'H***', number: 115, grade: '6-A', trackedWeekly: false, handRaised: false, spokenCount: 1 },
      { id: 'stu-16', firstName: 'Ada', maskedSurname: 'N***', number: 116, grade: '6-A', trackedWeekly: false, handRaised: true, spokenCount: 0 },
      { id: 'stu-17', firstName: 'Doruk', maskedSurname: 'V***', number: 117, grade: '6-A', trackedWeekly: false, handRaised: false, spokenCount: 0 },
      { id: 'stu-18', firstName: 'Lina', maskedSurname: 'C***', number: 118, grade: '6-A', trackedWeekly: false, handRaised: false, spokenCount: 2 },
      { id: 'stu-19', firstName: 'Alp', maskedSurname: 'R***', number: 119, grade: '6-A', trackedWeekly: false, handRaised: true, spokenCount: 0 },
      { id: 'stu-20', firstName: 'İpek', maskedSurname: 'U***', number: 120, grade: '6-A', trackedWeekly: false, handRaised: false, spokenCount: 1 },
    ],
    weeklyTracking: {
      'week-1': {
        entries: {
          'stu-01_pazartesi': { attendance: 'var', homework: 'yapildi' },
          'stu-01_sali': { attendance: 'var', homework: 'yapildi' },
          'stu-01_carsamba': { attendance: 'var', homework: 'eksik' },
          'stu-02_pazartesi': { attendance: 'var', homework: 'yapildi' },
          'stu-02_sali': { attendance: 'var', homework: 'yapildi' },
          'stu-02_carsamba': { attendance: 'var', homework: 'yapildi' },
          'stu-03_pazartesi': { attendance: 'var', homework: 'yapildi' },
          'stu-03_sali': { attendance: 'gec', homework: 'eksik' },
          'stu-03_carsamba': { attendance: 'var', homework: 'yapildi' },
          'stu-04_pazartesi': { attendance: 'var', homework: 'yapildi' },
          'stu-04_sali': { attendance: 'var', homework: 'yapildi' },
          'stu-04_carsamba': { attendance: 'izinli', homework: 'bos' },
          'stu-05_pazartesi': { attendance: 'yok', homework: 'yapilmadi' },
          'stu-05_sali': { attendance: 'var', homework: 'eksik' },
          'stu-05_carsamba': { attendance: 'var', homework: 'yapildi' },
          'stu-06_pazartesi': { attendance: 'var', homework: 'yapildi' },
          'stu-06_sali': { attendance: 'var', homework: 'yapildi' },
          'stu-06_carsamba': { attendance: 'var', homework: 'yapildi' },
          'stu-07_pazartesi': { attendance: 'var', homework: 'eksik' },
          'stu-07_sali': { attendance: 'var', homework: 'yapildi' },
          'stu-07_carsamba': { attendance: 'var', homework: 'yapildi' },
          'stu-08_pazartesi': { attendance: 'var', homework: 'yapildi' },
          'stu-08_sali': { attendance: 'var', homework: 'yapildi' },
          'stu-08_carsamba': { attendance: 'gec', homework: 'yapildi' },
          'stu-09_pazartesi': { attendance: 'var', homework: 'yapildi' },
          'stu-09_sali': { attendance: 'var', homework: 'yapildi' },
          'stu-09_carsamba': { attendance: 'var', homework: 'yapildi' },
          'stu-10_pazartesi': { attendance: 'var', homework: 'yapildi' },
          'stu-10_sali': { attendance: 'izinli', homework: 'bos' },
          'stu-10_carsamba': { attendance: 'var', homework: 'yapildi' },
        },
        note: '1. hafta genel katılım yüksek. Çarşamba günü kesir problemleri pekiştirme çalışması yapıldı.',
      },
    },
    games: [],
    lessonPlans: [
      {
        id: 'lp-1',
        weekNumber: 1,
        day: 'pazartesi',
        lessonHour: '1. Ders',
        subject: 'Türkçe',
        topic: 'Metinde Ana Fikir ve Yardımcı Fikirler',
        objectives: 'Öğrenci, okuduğu metnin konusunu ve ana fikrini ayırt ederek örneklerle açıklar.',
        notes: 'Örnek kısa hikâye akıllı tahtadan okunacak.',
        completed: true,
        createdAt: nowIso,
      },
      {
        id: 'lp-2',
        weekNumber: 1,
        day: 'sali',
        lessonHour: '2. Ders',
        subject: 'Matematik',
        topic: 'Paydaları Eşit Olmayan Kesirlerde İşlemler',
        objectives: 'Farklı paydalı kesirleri genişletme ve sadeleştirme yoluyla toplar ve çıkarır.',
        notes: 'Grup etkinliği: kesir şeritleri ile modelleme.',
        completed: true,
        createdAt: nowIso,
      },
      {
        id: 'lp-3',
        weekNumber: 1,
        day: 'carsamba',
        lessonHour: '3. Ders',
        subject: 'Fen Bilimleri',
        topic: 'Güneş Sistemi ve Tutulmalar',
        objectives: 'Gezegenleri Güneş’e olan uzaklıklarına ve yapılarına göre sınıflandırır.',
        notes: 'Video ve şema incelemesi sonrası defter özeti.',
        completed: false,
        createdAt: nowIso,
      },
      {
        id: 'lp-4',
        weekNumber: 1,
        day: 'persembe',
        lessonHour: '4. Ders',
        subject: 'Sosyal Bilgiler',
        topic: 'Kültürümüz ve Birlikte Yaşama',
        objectives: 'Toplumsal dayanışma ve kültürel değerlerin günlük yaşamdaki yerini tartışır.',
        notes: 'Öğrencilerden kısa söz hakkı değerlendirmesi.',
        completed: false,
        createdAt: nowIso,
      },
    ],
    resources: [
      {
        id: 'res-1',
        title: 'Haftalık Kesir Çalışma Notu (Özet)',
        subject: 'Matematik',
        kind: 'not',
        description:
          'Payda eşitleme adımları:\n1. Küçük paydayı büyüğüne eşitleyecek çarpanı bulun.\n2. Hem payı hem paydayı aynı sayı ile çarpın.\n3. Paydalar eşitlenince payları toplayın veya çıkarın.\n4. Sonucu mümkünse sadeleştirin.',
        createdAt: nowIso,
      },
      {
        id: 'res-2',
        title: 'Türkçe Paragraf Çözme İpuçları',
        subject: 'Türkçe',
        kind: 'not',
        description:
          'Soru kökünü dikkatle okuyun, olumsuz ifadelere ("değildir", "ulaşılamaz") özen gösterin. Ana fikir genellikle giriş veya sonuç cümlelerinde yoğunlaşır.',
        createdAt: nowIso,
      },
    ],
    announcements: [
      {
        id: 'ann-1',
        title: 'Yeni Dönem Sınıf Portalına Hoş Geldiniz',
        content:
          'Haftalık ödevlerimizi, ders planlarımızı ve kaynaklarımızı bu portal üzerinden güncel olarak takip edebilirsiniz. Öğrenci hesabınızla giriş yaparak ödevlerinize dosya veya metin cevabı yükleyebilir, öğretmeninizle mesajlaşabilirsiniz.',
        author: 'Canan Yakut',
        pinned: true,
        createdAt: nowIso,
      },
    ],
    customQuotes: [],
  };
}
