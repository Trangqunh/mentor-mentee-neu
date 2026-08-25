/**
 * Kiểm thử thông báo in-app (M-16, UC-32, BR-75 · BR-77).
 *
 * Chạy:  node scripts/smoke-notification.js
 * Yêu cầu: backend đang chạy, đã seed (cần danh mục lĩnh vực và kỹ năng).
 *
 * Script tự dựng một Mentor và hai Mentee thử nghiệm rồi diễn lại đúng các sự
 * việc sinh thông báo, thay vì chèn thẳng bản ghi vào bảng `notifications`. Chèn
 * tay thì chỉ kiểm được phần đọc, không kiểm được điều quan trọng hơn: sáu mốc
 * của BR-75 có thật sự được ghi ở đúng chỗ trong luồng nghiệp vụ hay không.
 *
 * Riêng phần phân trang thì chèn bằng SQL, vì để có 21 thông báo thật phải đặt và
 * hủy hơn hai mươi buổi hẹn — tốn thời gian mà không kiểm thêm được gì.
 */
require('dotenv/config');
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const STAMP = Date.now();
const PASSWORD = 'MatKhau123';
const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';
const MEET_URL = 'https://meet.google.com/smoke-notification';

/** BR-80 · 20 bản ghi mỗi trang */
const PAGE_SIZE = 20;

let pass = 0;
let fail = 0;
const check = (label, ok, detail = '') => {
  if (ok) {
    pass += 1;
    console.log(`  DUNG   ${label}`);
  } else {
    fail += 1;
    console.log(`  SAI    ${label}${detail ? ` -> ${detail}` : ''}`);
  }
};
const section = (t) => console.log(`\n${t}`);

async function call(method, p, body, token) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(BASE + p, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* rỗng */
  }
  return { status: res.status, body: json };
}

const NEEDS = {
  topicText: 'Kiem thu thong bao in-app',
  goal: 'Minh muon kiem tra day du bay moc thong bao cua BR-75 trong luong that.',
  supportContent: 'Day la du lieu thu nghiem tu dong, khong phai yeu cau that.',
};

const BIO =
  'Minh la tai khoan thu nghiem cho phan thong bao. Phan gioi thieu nay chi dai ' +
  'cho du dieu kien BR-14 de ho so co the chuyen sang trang thai hoat dong.';

let db;

// --- Tài khoản -------------------------------------------------------------

function readOutbox() {
  const file = path.join(process.cwd(), '.mail-outbox', 'latest.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

async function makeAccount(suffix, fullName) {
  const email = `smoke.notif.${suffix}.${STAMP}@test.local`;
  const r = await call('POST', '/auth/register', {
    email,
    password: PASSWORD,
    fullName,
  });
  if (!r.body?.accessToken) throw new Error(`Khong tao duoc ${email}`);

  const sent = readOutbox();
  if (sent?.to !== email) throw new Error(`Khong thay email xac thuc ${email}`);
  const t = new URL(sent.link).searchParams.get('token');
  const v = await call('POST', '/auth/verify-email', { token: t });
  if (v.status !== 200) throw new Error(`Xac thuc that bai ${email}`);

  return { email, fullName, id: r.body.user.id, token: r.body.accessToken };
}

const login = async (email) =>
  (await call('POST', '/auth/login', { email, password: PASSWORD })).body
    ?.accessToken ?? null;

/** Mentor đang hoạt động, rảnh cả tuần, KHÔNG tự động xác nhận */
async function makeMentor(suffix, fullName, catalog) {
  const account = await makeAccount(suffix, fullName);

  await call(
    'PATCH',
    '/me/mentor-profile',
    {
      mentorType: 'ALUMNI',
      headline: 'Tai khoan Mentor thu nghiem cho phan thong bao',
      bio: BIO,
      yearsExperience: 3,
      fieldIds: [catalog.fields[0].id],
      skillIds: [catalog.skills[0].id],
    },
    account.token,
  );

  await db.query(
    `insert into user_roles (user_id, role) values ($1, 'MENTOR')
       on conflict do nothing`,
    [account.id],
  );
  await db.query(
    `update mentor_profiles set status = 'ACTIVE', approved_at = now()
      where user_id = $1`,
    [account.id],
  );

  account.token = await login(account.email);

  await call(
    'PATCH',
    '/me/availability/config',
    {
      sessionDurationMinutes: 60,
      acceptedMode: 'ONLINE',
      defaultMeetingUrl: MEET_URL,
      autoConfirm: false,
    },
    account.token,
  );

  for (let weekday = 0; weekday < 7; weekday += 1) {
    await call(
      'POST',
      '/me/availability/rules',
      { weekday, startMinute: 480, endMinute: 1320 },
      account.token,
    );
  }

  return account;
}

// --- Tiện ích --------------------------------------------------------------

/**
 * Đặt một buổi hẹn thật, cố ý chọn slot **xa nhất** còn trống.
 *
 * Slot gần nhất có thể chỉ cách hiện tại 12 giờ (BR-28), mà BR-48 lại đòi còn ít
 * nhất 24 giờ mới hủy được. Lấy slot gần nhất thì phần kiểm N-05 sẽ hỏng hay
 * không tùy vào lúc chạy script là mấy giờ.
 */
async function book(menteeToken, mentorId) {
  const cal = await call(
    'GET',
    `/bookings/calendar?mentorId=${mentorId}`,
    undefined,
    menteeToken,
  );
  const free = (cal.body?.days ?? [])
    .flatMap((d) => d.slots)
    .filter((s) => s.available);
  const slot = free[free.length - 1];
  if (!slot) throw new Error('Mentor khong con slot trong');

  await call(
    'POST',
    '/bookings/holds',
    { mentorId, startAt: slot.startAt },
    menteeToken,
  );
  const created = await call(
    'POST',
    '/bookings',
    { mentorId, startAt: slot.startAt, mode: 'ONLINE', ...NEEDS },
    menteeToken,
  );
  if (created.status !== 201) {
    throw new Error(`Dat lich loi: ${JSON.stringify(created.body)}`);
  }
  return created.body;
}

/** Lùi buổi hẹn về quá khứ để Mentor bấm hoàn thành được */
const movePast = (id) =>
  db.query(
    `update mentoring_sessions
        set end_at = now() - interval '180 minutes',
            start_at = now() - interval '240 minutes'
      where id = $1`,
    [id],
  );

const inbox = (token, query = '') =>
  call('GET', `/me/notifications${query}`, undefined, token);

const unread = (token) =>
  call('GET', '/me/notifications/unread-count', undefined, token);

/** Thông báo mới nhất thuộc một loại */
const latestOfType = async (token, type) => {
  const r = await inbox(token);
  return (r.body?.items ?? []).find((n) => n.type === type) ?? null;
};

async function cleanup() {
  const c = db ?? new Client({ connectionString: process.env.DATABASE_URL });
  if (!db) await c.connect();
  const u = await c.query(
    "delete from users where email like 'smoke.notif.%@test.local'",
  );
  console.log(`\nDa don ${u.rowCount} tai khoan thu nghiem.`);
  await c.end();
}

(async () => {
  console.log(`=== Kiem thu thong bao in-app (M-16) ===\n${BASE}\n`);

  db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  const catalog = (await call('GET', '/catalog')).body;
  const A = await makeAccount('a', 'Nguyen Thi Mentee A');
  const B = await makeAccount('b', 'Tran Van Mentee B');
  const M = await makeMentor('m', 'Pham Mentor Thong Bao', catalog);
  check(
    'dung 2 Mentee va 1 Mentor thu nghiem',
    Boolean(A.id && B.id && M.token),
  );

  // =========================================================================
  section('Xac thuc va hop thu rong');
  // =========================================================================

  let r = await inbox();
  check('chua dang nhap -> 401', r.status === 401, `status=${r.status}`);

  r = await call('POST', '/me/notifications/read-all', {});
  check('danh dau tat ca khi chua dang nhap -> 401', r.status === 401);

  r = await inbox(A.token);
  check('doc duoc hop thu', r.status === 200, `status=${r.status}`);
  check('nguoi moi dang ky chua co thong bao nao', r.body?.total === 0);
  check('chua doc = 0', r.body?.unreadCount === 0);
  check('BR-80 kich thuoc trang = 20', r.body?.pageSize === PAGE_SIZE);
  check('so trang toi thieu = 1', r.body?.totalPages === 1);

  r = await unread(A.token);
  check('endpoint dem rieng tra ve 0', r.body?.unreadCount === 0);

  r = await call('POST', '/me/notifications/read-all', {}, A.token);
  check(
    'danh dau tat ca khi khong co gi -> 0, khong bao loi',
    r.status === 201 && r.body?.markedCount === 0,
    `status=${r.status} marked=${r.body?.markedCount}`,
  );

  // =========================================================================
  section('N-01 · Mentor nhan thong bao co yeu cau moi');
  // =========================================================================

  const s1 = await book(A.token, M.id);
  check('A gui duoc yeu cau', s1.status === 'PENDING', `status=${s1.status}`);

  r = await inbox(M.token);
  check(
    'Mentor co dung 1 thong bao',
    r.body?.total === 1,
    `total=${r.body?.total}`,
  );
  check('chua doc = 1', r.body?.unreadCount === 1);

  let n = r.body.items[0];
  check('N-01 dung loai NEW_REQUEST', n.type === 'NEW_REQUEST', n.type);
  check('co tieu de', typeof n.title === 'string' && n.title.length > 0);
  check(
    'noi dung nhac ten Mentee',
    n.body?.includes('Nguyen Thi Mentee A') === true,
    n.body,
  );
  check(
    'noi dung nhac chu de',
    n.body?.includes(NEEDS.topicText) === true,
    n.body,
  );
  check(
    'dan thang tới dung buoi hen, khong chi tới danh sach',
    n.linkUrl === `/me/sessions/${s1.id}`,
    n.linkUrl,
  );
  check('chua doc', n.isRead === false && n.readAt === null);
  check('co thoi diem tao', typeof n.createdAt === 'string');
  const firstNotification = n.id;

  r = await inbox(A.token);
  check(
    'Mentee KHONG nhan thong bao cho viec minh vua gui',
    r.body?.total === 0,
  );

  // =========================================================================
  section('BR-77 · Danh dau mot thong bao la da doc');
  // =========================================================================

  r = await call(
    'POST',
    `/me/notifications/${NON_EXISTENT_ID}/read`,
    {},
    M.token,
  );
  check(
    'thong bao khong ton tai -> 404',
    r.status === 404,
    `status=${r.status}`,
  );

  r = await call('POST', '/me/notifications/khong-phai-uuid/read', {}, M.token);
  check(
    'ma thong bao khong hop le -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  // Quyền riêng tư: không đánh dấu hộ thông báo của người khác
  r = await call(
    'POST',
    `/me/notifications/${firstNotification}/read`,
    {},
    A.token,
  );
  check(
    'danh dau thong bao cua nguoi khac -> 404',
    r.status === 404,
    `status=${r.status}`,
  );

  r = await call(
    'POST',
    `/me/notifications/${firstNotification}/read`,
    {},
    M.token,
  );
  check('danh dau da doc thanh cong', r.status === 201, `status=${r.status}`);
  check('tra ve thong bao da doc', r.body?.notification?.isRead === true);
  check('co moc da doc', typeof r.body?.notification?.readAt === 'string');
  check(
    'tra ve so chua doc con lai de cap nhat chuong',
    r.body?.unreadCount === 0,
    `unreadCount=${r.body?.unreadCount}`,
  );
  const firstReadAt = r.body.notification.readAt;

  r = await call(
    'POST',
    `/me/notifications/${firstNotification}/read`,
    {},
    M.token,
  );
  check(
    'doc lai thong bao da doc -> khong bao loi',
    r.status === 201,
    `status=${r.status}`,
  );
  check(
    'moc da doc GIU NGUYEN lan dau, khong bi doi',
    r.body?.notification?.readAt === firstReadAt,
    `truoc=${firstReadAt} sau=${r.body?.notification?.readAt}`,
  );

  r = await unread(M.token);
  check('chuong ve 0', r.body?.unreadCount === 0);

  r = await inbox(M.token, '?unreadOnly=true');
  check('loc chua doc -> rong', r.body?.total === 0, `total=${r.body?.total}`);
  check(
    'nhung so chua doc van la con so toan hop thu',
    r.body?.unreadCount === 0,
  );

  r = await inbox(M.token, '?unreadOnly=false');
  check(
    'loc unreadOnly=false -> van thay ca thong bao da doc',
    r.body?.total === 1,
  );

  r = await inbox(M.token, '?unreadOnly=co-le');
  check(
    'gia tri unreadOnly khong hop le -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  r = await inbox(M.token, '?page=0');
  check('trang 0 -> 400', r.status === 400, `status=${r.status}`);

  // =========================================================================
  section('N-02 · Mentee duoc thong bao yeu cau da xac nhan');
  // =========================================================================

  r = await call(
    'POST',
    `/me/sessions/${s1.id}/confirm`,
    { meetingUrl: MEET_URL },
    M.token,
  );
  check(
    'Mentor xac nhan duoc',
    r.status === 201,
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await inbox(A.token);
  check('Mentee co 1 thong bao', r.body?.total === 1, `total=${r.body?.total}`);
  n = r.body.items[0];
  check(
    'N-02 dung loai REQUEST_CONFIRMED',
    n.type === 'REQUEST_CONFIRMED',
    n.type,
  );
  check(
    'noi dung nhac ten Mentor',
    n.body?.includes('Pham Mentor Thong Bao') === true,
    n.body,
  );
  check(
    'dan tới chi tiet buoi hen',
    n.linkUrl === `/me/sessions/${s1.id}`,
    n.linkUrl,
  );

  // =========================================================================
  section('N-05 · Ben con lai duoc thong bao khi buoi bi huy');
  // =========================================================================

  const CANCEL_REASON =
    'Minh co viec dot xuat khong the tham gia, minh xin phep huy buoi nay.';
  r = await call(
    'POST',
    `/me/sessions/${s1.id}/cancel`,
    { reason: CANCEL_REASON },
    A.token,
  );
  check(
    'Mentee huy duoc buoi',
    r.status === 201,
    `status=${r.status} msg=${r.body?.message}`,
  );

  n = await latestOfType(M.token, 'SESSION_CANCELLED');
  check('N-05 Mentor nhan duoc thong bao huy', Boolean(n));
  check(
    'BR-49 noi ro ai huy',
    n?.body?.startsWith(A.fullName) === true,
    n?.body,
  );
  check('kem ly do huy', n?.body?.includes(CANCEL_REASON) === true, n?.body);
  check(
    'dan tới buoi da bi huy',
    n?.linkUrl === `/me/sessions/${s1.id}`,
    n?.linkUrl,
  );
  check('chua doc', n?.isRead === false);

  r = await inbox(A.token);
  check(
    'nguoi tu huy KHONG nhan thong bao ve viec minh vua lam',
    r.body?.items?.some((x) => x.type === 'SESSION_CANCELLED') !== true,
  );

  // =========================================================================
  section('N-03 · Mentee duoc thong bao khi bi tu choi');
  // =========================================================================

  const s2 = await book(A.token, M.id);
  const REJECT_REASON =
    'Chu de nay khong thuoc chuyen mon cua minh, ban tim Mentor khac se hieu qua hon nhe.';
  r = await call(
    'POST',
    `/me/sessions/${s2.id}/reject`,
    { reason: REJECT_REASON },
    M.token,
  );
  check(
    'Mentor tu choi duoc',
    r.status === 201,
    `status=${r.status} msg=${r.body?.message}`,
  );

  n = await latestOfType(A.token, 'REQUEST_REJECTED');
  check('N-03 Mentee nhan duoc thong bao tu choi', Boolean(n));
  check(
    'kem ly do tu choi',
    n?.body?.includes(REJECT_REASON) === true,
    n?.body,
  );
  check('dan ve trang tim Mentor khac', n?.linkUrl === '/mentors', n?.linkUrl);

  // =========================================================================
  section('N-06 · Ca hai ben duoc thong bao khi buoi hoan thanh');
  // =========================================================================

  const s3 = await book(A.token, M.id);
  await call(
    'POST',
    `/me/sessions/${s3.id}/confirm`,
    { meetingUrl: MEET_URL },
    M.token,
  );
  await movePast(s3.id);

  r = await call('POST', `/me/sessions/${s3.id}/complete`, {}, M.token);
  check(
    'Mentor chot hoan thanh duoc',
    r.status === 201,
    `status=${r.status} msg=${r.body?.message}`,
  );

  const menteeDone = await latestOfType(A.token, 'SESSION_COMPLETED');
  const mentorDone = await latestOfType(M.token, 'SESSION_COMPLETED');
  check('N-06 Mentee nhan duoc thong bao', Boolean(menteeDone));
  check('N-06 Mentor cung nhan duoc thong bao', Boolean(mentorDone));
  check(
    'thong bao cho Mentee co nhac viec danh gia',
    /danh gia|đánh giá/i.test(menteeDone?.body ?? ''),
    menteeDone?.body,
  );
  check(
    'dan tới dung buoi de danh gia',
    menteeDone?.linkUrl === `/me/sessions/${s3.id}`,
    menteeDone?.linkUrl,
  );

  // Mục 8 · gửi đánh giá KHÔNG sinh thông báo riêng, gộp vào N-06
  const beforeReview = (await inbox(M.token)).body.total;
  r = await call(
    'POST',
    `/me/sessions/${s3.id}/review`,
    { rating: 5, comment: 'Buoi rat huu ich, cam on Mentor.' },
    A.token,
  );
  check('Mentee gui duoc danh gia', r.status === 201, `status=${r.status}`);
  check(
    'muc 8 · gui danh gia KHONG sinh thong bao rieng cho Mentor',
    (await inbox(M.token)).body.total === beforeReview,
  );

  // =========================================================================
  section('Sap xep, dem, va quyen rieng tu');
  // =========================================================================

  r = await inbox(A.token);
  const dates = r.body.items.map((x) => new Date(x.createdAt).getTime());
  check(
    'moi nhat len truoc',
    dates.every((d, i) => i === 0 || dates[i - 1] >= d),
    JSON.stringify(dates),
  );
  check(
    'Mentee co dung 4 thong bao: 2 lan duoc xac nhan, 1 lan bi tu choi, 1 lan hoan thanh',
    r.body.total === 4,
    `total=${r.body.total} types=${r.body.items.map((x) => x.type).join(',')}`,
  );

  const countInDb = await db.query(
    'select count(*)::int as n from notifications where user_id = $1',
    [A.id],
  );
  check(
    'so thong bao khop voi database',
    countInDb.rows[0].n === r.body.total,
    `api=${r.body.total} db=${countInDb.rows[0].n}`,
  );

  r = await inbox(B.token);
  check('nguoi thu ba khong thay thong bao cua ai', r.body?.total === 0);
  check('va chuong cua ho la 0', r.body?.unreadCount === 0);

  // =========================================================================
  section('BR-80 · Phan trang 20 thong bao mot trang');
  // =========================================================================

  // Chèn thêm cho đủ 25 thông báo. Thời điểm tạo lùi dần để kiểm luôn thứ tự.
  // Cột id không có giá trị mặc định ở database: Prisma sinh uuid ở phía client,
  // nên chèn bằng SQL thô phải tự gọi gen_random_uuid()
  await db.query(
    `insert into notifications (id, user_id, type, title, body, link_url, created_at)
       select gen_random_uuid(), $1, 'SESSION_COMPLETED',
              'Thong bao chen them ' || i, 'Noi dung', '/me/sessions',
              now() - make_interval(mins => i)
         from generate_series(1, $2) as i`,
    [A.id, 25 - 4],
  );

  r = await inbox(A.token);
  check('tong so = 25', r.body?.total === 25, `total=${r.body?.total}`);
  check('trang 1 tra ve dung 20', r.body?.items?.length === PAGE_SIZE);
  check(
    'co 2 trang',
    r.body?.totalPages === 2,
    `totalPages=${r.body?.totalPages}`,
  );
  check('dang o trang 1', r.body?.page === 1);

  const page1 = r.body.items.map((x) => x.id);

  r = await inbox(A.token, '?page=2');
  check(
    'trang 2 tra ve 5 con lai',
    r.body?.items?.length === 5,
    `n=${r.body?.items?.length}`,
  );
  check('dang o trang 2', r.body?.page === 2);
  check(
    'khong co thong bao nao lap lai giua hai trang',
    r.body.items.every((x) => !page1.includes(x.id)),
  );

  r = await inbox(A.token, '?page=99');
  check(
    'trang vuot qua cuoi -> danh sach rong, khong bao loi',
    r.status === 200 && r.body.items.length === 0,
  );
  check('van tra ve dung tong so', r.body?.total === 25);

  // =========================================================================
  section('BR-77 · Danh dau tat ca da doc');
  // =========================================================================

  r = await unread(A.token);
  const before = r.body.unreadCount;
  check(
    'dang co nhieu thong bao chua doc',
    before === 25,
    `unreadCount=${before}`,
  );

  // Đọc một cái trước, để kiểm rằng đánh dấu tất cả chỉ tính cái chưa đọc
  const one = (await inbox(A.token)).body.items[0];
  await call('POST', `/me/notifications/${one.id}/read`, {}, A.token);

  r = await unread(A.token);
  check(
    'doc mot cai thi con 24',
    r.body?.unreadCount === 24,
    `unreadCount=${r.body?.unreadCount}`,
  );

  r = await call('POST', '/me/notifications/read-all', {}, A.token);
  check('danh dau tat ca thanh cong', r.status === 201, `status=${r.status}`);
  check(
    'chi tinh nhung cai CHUA doc',
    r.body?.markedCount === 24,
    `markedCount=${r.body?.markedCount}`,
  );
  check('chuong ve 0', r.body?.unreadCount === 0);

  r = await inbox(A.token);
  check(
    'moi thong bao deu da doc',
    r.body.items.every((x) => x.isRead === true),
  );
  check('so chua doc = 0', r.body?.unreadCount === 0);

  r = await inbox(A.token, '?unreadOnly=true');
  check('loc chua doc -> rong', r.body?.total === 0);

  r = await call('POST', '/me/notifications/read-all', {}, A.token);
  check(
    'danh dau tat ca lan hai -> 0, khong bao loi',
    r.status === 201 && r.body?.markedCount === 0,
    `marked=${r.body?.markedCount}`,
  );

  const stillUnread = await db.query(
    'select count(*)::int as n from notifications where user_id = $1 and read_at is null',
    [A.id],
  );
  check(
    'database khong con thong bao chua doc nao',
    stillUnread.rows[0].n === 0,
  );

  r = await unread(M.token);
  check(
    'danh dau tat ca cua nguoi nay KHONG anh huong nguoi khac',
    r.body?.unreadCount > 0,
    `Mentor unreadCount=${r.body?.unreadCount}`,
  );

  console.log(`\n=== Ket qua: ${pass} dung, ${fail} sai ===`);
  await cleanup();
  process.exit(fail === 0 ? 0 : 1);
})().catch(async (err) => {
  console.error('\nLoi:', err);
  await cleanup().catch(() => {});
  process.exit(1);
});
