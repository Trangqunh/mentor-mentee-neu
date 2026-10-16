/**
 * Kiểm thử năm màn hình quản trị của M-15: A-02, A-03, A-05, A-06, A-07.
 *
 * Chạy:  node scripts/smoke-admin.js
 * Yêu cầu: backend đang chạy, đã seed (cần tài khoản Admin trong .env).
 *
 * Script này KHÔNG đụng tới Mentor mẫu: nó tự dựng hai Mentor thử nghiệm rồi
 * khóa, tạm ngưng và thu hồi trên chính hai người đó. Tạm ngưng hay thu hồi một
 * Mentor mẫu sẽ làm hỏng dữ liệu demo mà không có cách hoàn lại gọn gàng.
 *
 * Vài mốc thời gian phải lùi bằng SQL: buổi hẹn chỉ đặt được khi còn cách hiện
 * tại tối thiểu 12 giờ, nên không có cách nào kiểm việc hoàn thành buổi hoặc kiểm
 * BR-72 (Admin hủy sát giờ) mà không phải chờ hàng chục giờ thật.
 */
require('dotenv/config');
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const STAMP = Date.now();
const PASSWORD = 'MatKhau123';
const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL ?? '').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? '';
const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';
const MEET_URL = 'https://meet.google.com/smoke-admin-test';

/** BR-74 · Lý do phải từ 10 ký tự trở lên */
const REASON =
  'Kiem thu tu dong cho man hinh quan tri, khong phai vi pham that.';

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

async function call(method, p, body, token, cookie) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  if (cookie) headers.cookie = cookie;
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
  return {
    status: res.status,
    body: json,
    setCookie: res.headers.getSetCookie(),
  };
}

const NEEDS = {
  topicText: 'Kiem thu man hinh quan tri',
  goal: 'Minh muon kiem tra day du cac hanh dong cua Quan tri vien tren buoi hen.',
  supportContent: 'Day la du lieu thu nghiem tu dong, khong phai yeu cau that.',
};

const BIO =
  'Minh la tai khoan thu nghiem cho man hinh quan tri. Phan gioi thieu nay chi ' +
  'dai cho du dieu kien BR-14 de ho so co the chuyen sang trang thai hoat dong.';

let db;

// --- Tài khoản -------------------------------------------------------------

function readOutbox() {
  const file = path.join(process.cwd(), '.mail-outbox', 'latest.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Lấy phần cookie refresh token trong Set-Cookie để dùng cho POST /auth/refresh */
function refreshCookie(setCookie) {
  const line = (setCookie ?? []).find((c) => c.startsWith('neu_mentor_rt='));
  return line ? line.split(';')[0] : null;
}

async function makeAccount(suffix, fullName, verify = true) {
  const email = `smoke.admin.${suffix}.${STAMP}@test.local`;
  const r = await call('POST', '/auth/register', {
    email,
    password: PASSWORD,
    fullName,
  });
  if (!r.body?.accessToken) throw new Error(`Khong tao duoc ${email}`);

  if (verify) {
    const sent = readOutbox();
    if (sent?.to !== email)
      throw new Error(`Khong thay email xac thuc ${email}`);
    const t = new URL(sent.link).searchParams.get('token');
    const v = await call('POST', '/auth/verify-email', { token: t });
    if (v.status !== 200) throw new Error(`Xac thuc that bai ${email}`);
  }

  return {
    email,
    fullName,
    id: r.body.user.id,
    token: r.body.accessToken,
    cookie: refreshCookie(r.setCookie),
  };
}

const login = async (email, password = PASSWORD) => {
  const r = await call('POST', '/auth/login', { email, password });
  return {
    token: r.body?.accessToken ?? null,
    cookie: refreshCookie(r.setCookie),
  };
};

/**
 * Dựng một Mentor đang hoạt động: khai hồ sơ qua API, cấp vai trò bằng SQL, rồi
 * đăng nhập lại để lấy token đã có vai trò MENTOR.
 *
 * Đi đường SQL cho bước cấp vai trò thay vì gửi đơn rồi nhờ Admin duyệt: luồng
 * đơn đã có smoke-application kiểm kỹ, ở đây nó chỉ là công đoạn dựng dữ liệu.
 */
async function makeMentor(suffix, fullName, catalog) {
  const account = await makeAccount(suffix, fullName);

  await call(
    'PATCH',
    '/me/mentor-profile',
    {
      mentorType: 'ALUMNI',
      headline: 'Tai khoan Mentor thu nghiem cho man hinh quan tri',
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

  const fresh = await login(account.email);
  account.token = fresh.token;
  account.cookie = fresh.cookie;

  // Tự động xác nhận để buổi vừa đặt đã là CONFIRMED — cần cho BR-71 và BR-72
  await call(
    'PATCH',
    '/me/availability/config',
    {
      sessionDurationMinutes: 60,
      acceptedMode: 'ONLINE',
      defaultMeetingUrl: MEET_URL,
      autoConfirm: true,
    },
    account.token,
  );

  // Rảnh cả tuần 08:00–22:00 để lúc nào cũng còn slot cách hiện tại hơn 12 giờ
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

// --- Buổi hẹn --------------------------------------------------------------

/** Đặt một buổi hẹn thật vào slot trống thứ `index` */
async function book(menteeToken, mentorId, index = 0) {
  const cal = await call(
    'GET',
    `/bookings/calendar?mentorId=${mentorId}`,
    undefined,
    menteeToken,
  );
  const slot = (cal.body?.days ?? [])
    .flatMap((d) => d.slots)
    .filter((s) => s.available)[index];
  if (!slot) throw new Error(`Mentor ${mentorId} khong con slot trong`);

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

/** Đặt lịch, lùi giờ về quá khứ, rồi cho Mentor bấm hoàn thành */
async function completedSession(menteeToken, mentor, index = 0) {
  const s = await book(menteeToken, mentor.id, index);
  await db.query(
    `update mentoring_sessions
        set end_at = now() - interval '180 minutes',
            start_at = now() - interval '240 minutes'
      where id = $1`,
    [s.id],
  );
  const done = await call(
    'POST',
    `/me/sessions/${s.id}/complete`,
    {},
    mentor.token,
  );
  if (done.status !== 201) {
    throw new Error(`Danh dau hoan thanh loi: ${JSON.stringify(done.body)}`);
  }
  return s.id;
}

const sessionRow = async (id) =>
  (
    await db.query(
      `select status, cancelled_by_role, cancel_reason from mentoring_sessions
        where id = $1`,
      [id],
    )
  ).rows[0];

const mentorRow = async (userId) =>
  (
    await db.query(
      `select status, rating_avg, rating_count, status_reason, status_changed_at,
              status_changed_by_id
         from mentor_profiles where user_id = $1`,
      [userId],
    )
  ).rows[0];

const countNotifications = async (userId, type) =>
  (
    await db.query(
      'select count(*)::int as n from notifications where user_id = $1 and type = $2',
      [userId, type],
    )
  ).rows[0].n;

// --- Dọn dẹp ---------------------------------------------------------------

async function cleanup() {
  const c = db ?? new Client({ connectionString: process.env.DATABASE_URL });
  if (!db) await c.connect();

  const u = await c.query(
    "delete from users where email like 'smoke.admin.%@test.local'",
  );
  const f = await c.query("delete from fields where slug like 'smoke-admin-%'");
  const s = await c.query("delete from skills where slug like 'smoke-admin-%'");
  const m = await c.query("delete from majors where slug like 'smoke-admin-%'");

  console.log(
    `\nDa don ${u.rowCount} tai khoan va ${f.rowCount + s.rowCount + m.rowCount} muc danh muc thu nghiem.`,
  );
  await c.end();
}

(async () => {
  console.log(`=== Kiem thu man hinh quan tri (M-15) ===\n${BASE}\n`);

  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.log('Thieu SEED_ADMIN_EMAIL hoac SEED_ADMIN_PASSWORD trong .env');
    process.exit(1);
  }

  db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  check('dang nhap duoc bang tai khoan Admin', Boolean(admin.token));
  if (!admin.token) process.exit(1);

  const catalog = (await call('GET', '/catalog')).body;
  const A = await makeAccount('a', 'Nguyen Thi Mentee A');
  const B = await makeAccount('b', 'Tran Van Mentee B');
  const L = await makeAccount('l', 'Le Thi Bi Khoa');
  const M1 = await makeMentor('m1', 'Pham Mentor Mot', catalog);
  const M2 = await makeMentor('m2', 'Vu Mentor Hai', catalog);
  check(
    'dung 3 Mentee va 2 Mentor thu nghiem',
    Boolean(A.id && B.id && L.id && M1.token && M2.token),
  );

  let r = await call('GET', `/mentors/${M1.id}`);
  check(
    'Mentor thu nghiem da cong khai ho so',
    r.status === 200,
    `status=${r.status}`,
  );

  // =========================================================================
  section('Phan quyen · moi endpoint quan tri deu chi danh cho ADMIN');
  // =========================================================================

  const guarded = [
    ['GET', '/admin/users'],
    ['GET', '/admin/mentors'],
    ['GET', '/admin/reviews'],
    ['GET', '/admin/sessions'],
    ['GET', '/admin/catalog/fields'],
  ];
  for (const [method, url] of guarded) {
    r = await call(method, url);
    check(
      `${url} chua dang nhap -> 401`,
      r.status === 401,
      `status=${r.status}`,
    );
    r = await call(method, url, undefined, A.token);
    check(
      `${url} nguoi dung thuong -> 403`,
      r.status === 403,
      `status=${r.status}`,
    );
  }

  r = await call(
    'POST',
    `/admin/users/${L.id}/lock`,
    { reason: REASON },
    M1.token,
  );
  check(
    'Mentor tu khoa nguoi khac -> 403',
    r.status === 403,
    `status=${r.status}`,
  );

  // =========================================================================
  section('A-02 · Danh sach nguoi dung');
  // =========================================================================

  r = await call('GET', '/admin/users', undefined, admin.token);
  check('Admin xem duoc danh sach', r.status === 200, `status=${r.status}`);
  check('co phan trang', r.body?.pageSize === 20 && r.body?.page === 1);
  check('co tong so', typeof r.body?.total === 'number' && r.body.total > 0);
  check(
    'co so trang, it nhat 1',
    r.body?.totalPages >= 1,
    `totalPages=${r.body?.totalPages}`,
  );

  r = await call(
    'GET',
    `/admin/users?q=${encodeURIComponent(L.email)}`,
    undefined,
    admin.token,
  );
  check('tim theo email', r.body?.total === 1 && r.body.items[0].id === L.id);
  let row = r.body.items[0];
  check('kem trang thai tai khoan', row.status === 'ACTIVE');
  check(
    'kem vai tro',
    Array.isArray(row.roles) && row.roles.includes('MENTEE'),
  );
  check('kem co da xac thuc email', row.emailVerified === true);
  check('kem ngay tham gia', typeof row.joinedAt === 'string');
  check('chua tung bi khoa nen vet khoa rong', row.lockedAt === null);
  check('chua khai ho so Mentor', row.mentorStatus === null);
  check('BR-10 khong phai chinh minh', row.isSelf === false);

  r = await call(
    'GET',
    `/admin/users?q=${encodeURIComponent('Mentee A')}`,
    undefined,
    admin.token,
  );
  check(
    'tim theo ten',
    r.body?.items?.some((x) => x.id === A.id),
  );

  r = await call('GET', '/admin/users?role=ADMIN', undefined, admin.token);
  check(
    'loc theo vai tro ADMIN',
    r.body?.items?.length > 0 &&
      r.body.items.every((x) => x.roles.includes('ADMIN')),
  );
  const adminId = r.body.items.find((x) => x.isSelf === true)?.id;
  check('BR-10 nhan ra dong cua chinh minh', Boolean(adminId));

  r = await call('GET', '/admin/users?role=MENTOR', undefined, admin.token);
  check(
    'loc theo vai tro MENTOR',
    r.body?.items?.every((x) => x.roles.includes('MENTOR')) === true,
  );

  r = await call('GET', '/admin/users?role=KHACH', undefined, admin.token);
  check('vai tro khong hop le -> 400', r.status === 400, `status=${r.status}`);

  r = await call(
    'GET',
    '/admin/users?status=DELETED_XX',
    undefined,
    admin.token,
  );
  check(
    'trang thai khong hop le -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  r = await call(
    'GET',
    `/admin/users?q=${encodeURIComponent(M1.email)}`,
    undefined,
    admin.token,
  );
  check(
    'Mentor hien kem trang thai ho so Mentor',
    r.body?.items?.[0]?.mentorStatus === 'ACTIVE',
    `mentorStatus=${r.body?.items?.[0]?.mentorStatus}`,
  );

  // =========================================================================
  section('BR-10 · Admin khong tu khoa chinh minh');
  // =========================================================================

  r = await call(
    'POST',
    `/admin/users/${adminId}/lock`,
    { reason: REASON },
    admin.token,
  );
  check('tu khoa chinh minh -> 403', r.status === 403, `status=${r.status}`);
  check(
    'thong bao noi ro ly do',
    /chinh minh|chính mình/i.test(r.body?.message ?? ''),
    `msg=${r.body?.message}`,
  );

  r = await call('GET', '/admin/users?role=ADMIN', undefined, admin.token);
  check(
    'tai khoan Admin van ACTIVE sau khi bi tu choi',
    r.body?.items?.find((x) => x.id === adminId)?.status === 'ACTIVE',
  );

  // =========================================================================
  section('BR-74 · Moi hanh dong doi trang thai deu phai neu ly do');
  // =========================================================================

  for (const bad of [undefined, {}, { reason: '' }, { reason: 'Ngan qua' }]) {
    r = await call('POST', `/admin/users/${L.id}/lock`, bad ?? {}, admin.token);
    check(
      `ly do "${JSON.stringify(bad?.reason ?? null)}" -> 400`,
      r.status === 400,
      `status=${r.status}`,
    );
  }

  r = await call(
    'POST',
    `/admin/users/${L.id}/lock`,
    { reason: 'a'.repeat(1001) },
    admin.token,
  );
  check(
    'ly do dai qua 1000 ky tu -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  r = await call(
    'POST',
    `/admin/users/${NON_EXISTENT_ID}/lock`,
    { reason: REASON },
    admin.token,
  );
  check(
    'nguoi dung khong ton tai -> 404',
    r.status === 404,
    `status=${r.status}`,
  );

  r = await call(
    'POST',
    '/admin/users/khong-phai-uuid/lock',
    { reason: REASON },
    admin.token,
  );
  check(
    'ma nguoi dung khong hop le -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  // =========================================================================
  section('BR-70 · Khoa tai khoan keo theo bon he qua');
  // =========================================================================

  // L đặt một buổi trong tương lai với M1, và M1 tự động xác nhận
  const lockedSession = await book(L.token, M1.id, 0);
  check(
    'L dat duoc mot buoi trong tuong lai',
    lockedSession.status === 'CONFIRMED',
    `status=${lockedSession.status}`,
  );

  const beforeLock = await countNotifications(M1.id, 'SESSION_CANCELLED');

  r = await call(
    'POST',
    `/admin/users/${L.id}/lock`,
    { reason: REASON },
    admin.token,
  );
  check(
    'khoa duoc tai khoan',
    r.status === 201,
    `status=${r.status} msg=${r.body?.message}`,
  );
  check('tra ve trang thai LOCKED', r.body?.user?.status === 'LOCKED');
  check('BR-74 ghi lai ly do', r.body?.user?.lockedReason === REASON);
  check('BR-74 ghi thoi diem khoa', typeof r.body?.user?.lockedAt === 'string');
  check(
    'BR-74 ghi nguoi thuc hien',
    typeof r.body?.user?.lockedByName === 'string',
  );
  check(
    'noi ro so buoi bi huy theo',
    r.body?.cancelledSessions === 1,
    `cancelledSessions=${r.body?.cancelledSessions}`,
  );

  // Hệ quả 1 · không dùng được hệ thống nữa
  r = await call(
    'GET',
    '/me/sessions?role=MENTEE&tab=UPCOMING',
    undefined,
    L.token,
  );
  check(
    'he qua 1 access token het hieu luc ngay -> 401',
    r.status === 401,
    `status=${r.status}`,
  );

  r = await call('POST', '/auth/login', { email: L.email, password: PASSWORD });
  check(
    'dang nhap lai khi dang bi khoa -> bi tu choi',
    r.status === 401 || r.status === 403,
    `status=${r.status}`,
  );

  // Hệ quả 2 · thu hồi refresh token
  r = await call('POST', '/auth/refresh', undefined, undefined, L.cookie);
  check(
    'he qua 2 refresh token bi thu hoi -> 401',
    r.status === 401,
    `status=${r.status}`,
  );

  const tokens = await db.query(
    'select count(*)::int as n from refresh_tokens where user_id = $1 and revoked_at is null',
    [L.id],
  );
  check(
    'khong con refresh token nao con hieu luc',
    tokens.rows[0].n === 0,
    `con ${tokens.rows[0].n} token`,
  );

  // Hệ quả 3 · buổi hẹn tương lai bị hủy, bên còn lại được thông báo
  let s = await sessionRow(lockedSession.id);
  check(
    'he qua 3 buoi hen trong tuong lai bi huy',
    s.status === 'CANCELLED',
    `status=${s.status}`,
  );
  check(
    'ghi nguoi huy la ADMIN',
    s.cancelled_by_role === 'ADMIN',
    s.cancelled_by_role,
  );
  check(
    'ly do huy nhac ten nguoi bi khoa',
    s.cancel_reason?.includes(L.fullName) === true,
    s.cancel_reason,
  );
  check(
    'N-05 Mentor duoc thong bao buoi bi huy',
    (await countNotifications(M1.id, 'SESSION_CANCELLED')) === beforeLock + 1,
  );

  // Hệ quả 4 · hồ sơ Mentor biến khỏi tìm kiếm — kiểm trên chính M2 ở phần sau

  r = await call(
    'POST',
    `/admin/users/${L.id}/lock`,
    { reason: REASON },
    admin.token,
  );
  check(
    'khoa lai tai khoan da khoa -> 409',
    r.status === 409,
    `status=${r.status}`,
  );

  r = await call('GET', '/admin/users?status=LOCKED', undefined, admin.token);
  check(
    'loc duoc danh sach tai khoan bi khoa',
    r.body?.items?.some((x) => x.id === L.id),
  );

  r = await call(
    'POST',
    `/admin/users/${L.id}/send-password-reset`,
    {},
    admin.token,
  );
  check(
    'dang bi khoa thi khong gui link dat lai mat khau -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  // =========================================================================
  section('Mo khoa tai khoan');
  // =========================================================================

  r = await call('POST', `/admin/users/${L.id}/unlock`, {}, admin.token);
  check('mo khoa duoc', r.status === 201, `status=${r.status}`);
  check('trang thai ve ACTIVE', r.body?.status === 'ACTIVE');
  check(
    'xoa vet khoa',
    r.body?.lockedAt === null && r.body?.lockedReason === null,
  );

  r = await call('POST', `/admin/users/${L.id}/unlock`, {}, admin.token);
  check(
    'mo khoa tai khoan dang hoat dong -> 409',
    r.status === 409,
    `status=${r.status}`,
  );

  const relogin = await login(L.email);
  check('dang nhap lai duoc sau khi mo khoa', Boolean(relogin.token));
  L.token = relogin.token;

  s = await sessionRow(lockedSession.id);
  check(
    'buoi da huy KHONG duoc phuc hoi khi mo khoa',
    s.status === 'CANCELLED',
    `status=${s.status}`,
  );

  // =========================================================================
  section('BR-73 · Admin gui link dat lai mat khau, khong doi mat khau ho');
  // =========================================================================

  r = await call(
    'POST',
    `/admin/users/${L.id}/send-password-reset`,
    {},
    admin.token,
  );
  check(
    'gui duoc link dat lai mat khau',
    r.status === 201,
    `status=${r.status}`,
  );
  check(
    'thong bao nhac dia chi email',
    r.body?.message?.includes(L.email) === true,
    r.body?.message,
  );

  const sent = readOutbox();
  check(
    'email dat lai mat khau da di ra ngoai',
    sent?.to === L.email,
    `to=${sent?.to}`,
  );

  const resetTokens = await db.query(
    `select count(*)::int as n from auth_tokens
      where user_id = $1 and type = 'PASSWORD_RESET' and used_at is null`,
    [L.id],
  );
  check('sinh token dat lai mat khau', resetTokens.rows[0].n >= 1);

  r = await call(
    'POST',
    `/admin/users/${NON_EXISTENT_ID}/send-password-reset`,
    {},
    admin.token,
  );
  check(
    'gui cho nguoi khong ton tai -> 404',
    r.status === 404,
    `status=${r.status}`,
  );

  // =========================================================================
  section('A-03 · Danh sach Mentor');
  // =========================================================================

  r = await call('GET', '/admin/mentors', undefined, admin.token);
  check('xem duoc danh sach Mentor', r.status === 200, `status=${r.status}`);
  check('co phan trang', r.body?.pageSize === 20);

  r = await call(
    'GET',
    `/admin/mentors?q=${encodeURIComponent(M1.email)}`,
    undefined,
    admin.token,
  );
  check(
    'tim Mentor theo email',
    r.body?.total === 1 && r.body.items[0].userId === M1.id,
  );
  row = r.body.items[0];
  check('kem trang thai ho so', row.status === 'ACTIVE');
  check('kem loai Mentor', row.mentorType === 'ALUMNI');
  check('BR-23 chua du 3 danh gia nen chua co diem', row.ratingAvg === null);
  check('so danh gia = 0', row.ratingCount === 0);
  check(
    'kem so buoi dang cho hoac da xac nhan',
    typeof row.activeSessionCount === 'number',
  );
  check('kem co bao tai khoan co bi khoa', row.accountLocked === false);

  for (const [q, expect] of [
    ['status=SUSPENDED', 'SUSPENDED'],
    ['status=REVOKED', 'REVOKED'],
  ]) {
    r = await call('GET', `/admin/mentors?${q}`, undefined, admin.token);
    check(
      `loc ${q}`,
      r.body?.items?.every((x) => x.status === expect) === true,
      `status=${r.status}`,
    );
  }

  r = await call(
    'GET',
    '/admin/mentors?status=KHONG_CO',
    undefined,
    admin.token,
  );
  check(
    'trang thai ho so khong hop le -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  r = await call('GET', '/admin/mentors?minRating=4', undefined, admin.token);
  check(
    'BR-23 loc theo diem chi lay Mentor da du 3 danh gia',
    r.body?.items?.every((x) => x.ratingCount >= 3 && x.ratingAvg >= 4) ===
      true,
  );

  r = await call('GET', '/admin/mentors?minRating=9', undefined, admin.token);
  check(
    'diem toi thieu ngoai khoang 1-5 -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  r = await call('GET', '/admin/mentors?sort=rating', undefined, admin.token);
  check('sap xep theo diem', r.status === 200, `status=${r.status}`);
  r = await call('GET', '/admin/mentors?sort=khong-co', undefined, admin.token);
  check(
    'cach sap xep khong hop le -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  r = await call('GET', `/admin/mentors/${A.id}`, undefined, admin.token);
  check(
    'nguoi chua khai ho so Mentor -> 404',
    r.status === 404,
    `status=${r.status}`,
  );

  // =========================================================================
  section('BR-71 · Tam ngung giu nguyen buoi da xac nhan');
  // =========================================================================

  const keptSession = await book(A.token, M1.id, 0);
  check('A dat duoc buoi voi M1', keptSession.status === 'CONFIRMED');

  r = await call('POST', `/admin/mentors/${M1.id}/suspend`, {}, admin.token);
  check(
    'tam ngung ma khong neu ly do -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  r = await call(
    'POST',
    `/admin/mentors/${M1.id}/suspend`,
    { reason: REASON },
    admin.token,
  );
  check(
    'tam ngung duoc',
    r.status === 201,
    `status=${r.status} msg=${r.body?.message}`,
  );
  check('trang thai chuyen SUSPENDED', r.body?.status === 'SUSPENDED');
  check('BR-74 ghi ly do', r.body?.statusReason === REASON);
  check('BR-74 ghi thoi diem', typeof r.body?.statusChangedAt === 'string');
  check(
    'BR-74 ghi nguoi thuc hien',
    typeof r.body?.statusChangedByName === 'string',
  );

  s = await sessionRow(keptSession.id);
  check(
    'BR-71 buoi da xac nhan VAN GIU NGUYEN',
    s.status === 'CONFIRMED',
    `status=${s.status}`,
  );

  r = await call('GET', `/mentors/${M1.id}`);
  check(
    'BR-71 ho so bien khoi trang cong khai',
    r.status === 404,
    `status=${r.status}`,
  );

  r = await call('GET', `/mentors?q=${encodeURIComponent('Pham Mentor Mot')}`);
  check(
    'BR-71 khong con trong ket qua tim kiem',
    r.body?.items?.some((x) => x.id === M1.id) !== true,
  );

  r = await call(
    'GET',
    `/bookings/calendar?mentorId=${M1.id}`,
    undefined,
    B.token,
  );
  check(
    'BR-71 khong nhan yeu cau moi nua',
    r.status === 404 || r.status === 400,
    `status=${r.status}`,
  );

  // Mentee vẫn thấy buổi đã hẹn của mình
  r = await call('GET', `/me/sessions/${keptSession.id}`, undefined, A.token);
  check(
    'BR-71 Mentee van xem duoc buoi da hen',
    r.status === 200,
    `status=${r.status}`,
  );

  r = await call(
    'POST',
    `/admin/mentors/${M1.id}/suspend`,
    { reason: REASON },
    admin.token,
  );
  check('tam ngung lai -> 409', r.status === 409, `status=${r.status}`);

  // --- Kích hoạt lại -------------------------------------------------------

  r = await call('POST', `/admin/mentors/${M1.id}/activate`, {}, admin.token);
  check('kich hoat lai duoc', r.status === 201, `status=${r.status}`);
  check('trang thai ve ACTIVE', r.body?.status === 'ACTIVE');

  r = await call('POST', `/admin/mentors/${M1.id}/activate`, {}, admin.token);
  check(
    'kich hoat lai Mentor dang hoat dong -> 409',
    r.status === 409,
    `status=${r.status}`,
  );

  r = await call('GET', `/mentors/${M1.id}`);
  check(
    'ho so hien lai o trang cong khai',
    r.status === 200,
    `status=${r.status}`,
  );

  // =========================================================================
  section('Thu hoi vai tro Mentor');
  // =========================================================================

  const revokedSession = await book(B.token, M2.id, 0);
  check('B dat duoc buoi voi M2', revokedSession.status === 'CONFIRMED');
  const beforeRevoke = await countNotifications(B.id, 'SESSION_CANCELLED');

  r = await call('POST', `/admin/mentors/${M2.id}/revoke`, {}, admin.token);
  check(
    'thu hoi ma khong neu ly do -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  r = await call(
    'POST',
    `/admin/mentors/${M2.id}/revoke`,
    { reason: REASON },
    admin.token,
  );
  check(
    'thu hoi duoc',
    r.status === 201,
    `status=${r.status} msg=${r.body?.message}`,
  );
  check('trang thai chuyen REVOKED', r.body?.status === 'REVOKED');
  check('BR-74 ghi ly do', r.body?.statusReason === REASON);

  const rolesAfter = await db.query(
    'select role from user_roles where user_id = $1 order by role',
    [M2.id],
  );
  const roleList = rolesAfter.rows.map((x) => x.role);
  check(
    'bo vai tro MENTOR khoi tai khoan',
    roleList.includes('MENTOR') === false,
    roleList.join(','),
  );
  check(
    'van giu vai tro MENTEE',
    roleList.includes('MENTEE'),
    roleList.join(','),
  );

  s = await sessionRow(revokedSession.id);
  check(
    'buoi trong tuong lai bi huy',
    s.status === 'CANCELLED',
    `status=${s.status}`,
  );
  check('ghi nguoi huy la ADMIN', s.cancelled_by_role === 'ADMIN');
  check(
    'Mentee duoc thong bao',
    (await countNotifications(B.id, 'SESSION_CANCELLED')) === beforeRevoke + 1,
  );

  r = await call('GET', `/mentors/${M2.id}`);
  check(
    'he qua 4 ho so bien khoi trang cong khai',
    r.status === 404,
    `status=${r.status}`,
  );

  r = await call(
    'POST',
    `/admin/mentors/${M2.id}/revoke`,
    { reason: REASON },
    admin.token,
  );
  check('thu hoi lai -> 409', r.status === 409, `status=${r.status}`);

  r = await call('POST', `/admin/mentors/${M2.id}/activate`, {}, admin.token);
  check(
    'REVOKED la trang thai cuoi, khong kich hoat lai duoc -> 409',
    r.status === 409,
    `status=${r.status}`,
  );

  r = await call(
    'POST',
    `/admin/mentors/${M2.id}/suspend`,
    { reason: REASON },
    admin.token,
  );
  check(
    'khong tam ngung duoc Mentor da bi thu hoi -> 409',
    r.status === 409,
    `status=${r.status}`,
  );

  // =========================================================================
  section('A-05 · Quan ly danh gia, BR-61 va BR-62');
  // =========================================================================

  // Ba buổi hoàn thành để có 3 đánh giá — đủ ngưỡng công bố điểm của BR-23
  const done1 = await completedSession(A.token, M1, 0);
  const done2 = await completedSession(A.token, M1, 0);
  const done3 = await completedSession(B.token, M1, 0);

  for (const [id, tok, rating] of [
    [done1, A.token, 5],
    [done2, A.token, 4],
    [done3, B.token, 3],
  ]) {
    r = await call(
      'POST',
      `/me/sessions/${id}/review`,
      { rating, comment: 'Danh gia thu nghiem cho man hinh quan tri.' },
      tok,
    );
    if (r.status !== 201)
      throw new Error(`Gui danh gia loi: ${JSON.stringify(r.body)}`);
  }

  let profile = await mentorRow(M1.id);
  check(
    'co 3 danh gia',
    profile.rating_count === 3,
    `count=${profile.rating_count}`,
  );
  check(
    'BR-23 du 3 danh gia thi cong bo diem = 4.0',
    Number(profile.rating_avg) === 4,
    `avg=${profile.rating_avg}`,
  );

  r = await call(
    'GET',
    `/admin/reviews?mentorId=${M1.id}`,
    undefined,
    admin.token,
  );
  check(
    'xem duoc danh gia cua mot Mentor',
    r.body?.total === 3,
    `total=${r.body?.total}`,
  );
  row = r.body.items[0];
  check(
    'kem ten Mentor va ten Mentee',
    Boolean(row.mentorName && row.menteeName),
  );
  check('kem chu de buoi', typeof row.topicText === 'string');
  check('kem ma buoi de doi chieu', typeof row.sessionId === 'string');
  check(
    'dang hien binh thuong',
    row.isHidden === false && row.hiddenAt === null,
  );
  check(
    'tra ve tong so danh gia dang bi an',
    typeof r.body?.hiddenCount === 'number',
  );

  r = await call(
    'GET',
    `/admin/reviews?mentorId=${M1.id}&rating=5`,
    undefined,
    admin.token,
  );
  check('loc theo so sao', r.body?.total === 1 && r.body.items[0].rating === 5);

  r = await call('GET', '/admin/reviews?rating=9', undefined, admin.token);
  check(
    'so sao ngoai khoang 1-5 -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  r = await call(
    'GET',
    '/admin/reviews?isHidden=co-le',
    undefined,
    admin.token,
  );
  check(
    'gia tri loc trang thai khong hop le -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  r = await call(
    'GET',
    '/admin/reviews?mentorId=khong-phai-uuid',
    undefined,
    admin.token,
  );
  check(
    'ma Mentor khong hop le -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  // --- Ẩn đánh giá ---------------------------------------------------------

  const target = (
    await call(
      'GET',
      `/admin/reviews?mentorId=${M1.id}&rating=5`,
      undefined,
      admin.token,
    )
  ).body.items[0];

  r = await call('POST', `/admin/reviews/${target.id}/hide`, {}, admin.token);
  check('an ma khong neu ly do -> 400', r.status === 400, `status=${r.status}`);

  r = await call(
    'POST',
    `/admin/reviews/${NON_EXISTENT_ID}/hide`,
    { reason: REASON },
    admin.token,
  );
  check(
    'danh gia khong ton tai -> 404',
    r.status === 404,
    `status=${r.status}`,
  );

  r = await call(
    'POST',
    `/admin/reviews/${target.id}/hide`,
    { reason: REASON },
    admin.token,
  );
  check(
    'an duoc danh gia',
    r.status === 201,
    `status=${r.status} msg=${r.body?.message}`,
  );
  check('BR-61 danh dau da an', r.body?.isHidden === true);
  check('BR-74 ghi ly do an', r.body?.hiddenReason === REASON);
  check('BR-74 ghi thoi diem an', typeof r.body?.hiddenAt === 'string');
  check('BR-74 ghi nguoi an', typeof r.body?.hiddenByName === 'string');
  check('BR-61 giu nguyen noi dung goc, khong xoa cung', r.body?.rating === 5);

  profile = await mentorRow(M1.id);
  check(
    'BR-62 tinh lai so danh gia con 2',
    profile.rating_count === 2,
    `count=${profile.rating_count}`,
  );
  check(
    'BR-23 tut xuong duoi 3 danh gia thi thu diem cong bo',
    profile.rating_avg === null,
    `avg=${profile.rating_avg}`,
  );

  r = await call('GET', `/mentors/${M1.id}/reviews`);
  check(
    'BR-61 danh gia bi an khong hien o trang cong khai',
    r.body?.items?.some((x) => x.id === target.id) !== true,
  );

  r = await call('GET', `/me/sessions/${done1}`, undefined, A.token);
  check(
    'BR-61 chu danh gia van thay danh gia cua minh',
    r.body?.review?.rating === 5,
    JSON.stringify(r.body?.review),
  );
  check('kem nhan da bi an', r.body?.review?.isHidden === true);

  r = await call(
    'POST',
    `/admin/reviews/${target.id}/hide`,
    { reason: REASON },
    admin.token,
  );
  check('an lai danh gia da an -> 409', r.status === 409, `status=${r.status}`);

  r = await call(
    'GET',
    `/admin/reviews?mentorId=${M1.id}&isHidden=true`,
    undefined,
    admin.token,
  );
  check(
    'loc duoc danh gia dang bi an',
    r.body?.total === 1 && r.body.items[0].id === target.id,
  );

  r = await call(
    'GET',
    `/admin/reviews?mentorId=${M1.id}&isHidden=false`,
    undefined,
    admin.token,
  );
  check('loc duoc danh gia dang hien', r.body?.total === 2);

  // --- Hiện lại ------------------------------------------------------------

  r = await call('POST', `/admin/reviews/${target.id}/unhide`, {}, admin.token);
  check('hien lai duoc', r.status === 201, `status=${r.status}`);
  check(
    'bo nhan da an',
    r.body?.isHidden === false && r.body?.hiddenAt === null,
  );

  profile = await mentorRow(M1.id);
  check(
    'BR-62 diem tinh lai ve 4.0',
    Number(profile.rating_avg) === 4,
    `avg=${profile.rating_avg}`,
  );
  check('so danh gia ve 3', profile.rating_count === 3);

  r = await call('POST', `/admin/reviews/${target.id}/unhide`, {}, admin.token);
  check(
    'hien lai danh gia dang hien -> 409',
    r.status === 409,
    `status=${r.status}`,
  );

  // =========================================================================
  section('A-06 · Theo doi buoi mentoring');
  // =========================================================================

  r = await call('GET', '/admin/sessions', undefined, admin.token);
  check('xem duoc danh sach buoi hen', r.status === 200, `status=${r.status}`);
  check('co phan trang', r.body?.pageSize === 20);
  check(
    'co so buoi theo tung trang thai',
    typeof r.body?.countByStatus === 'object' && r.body.countByStatus !== null,
  );

  r = await call(
    'GET',
    `/admin/sessions?mentorId=${M1.id}`,
    undefined,
    admin.token,
  );
  check(
    'loc theo Mentor',
    r.body?.items?.every((x) => x.mentorId === M1.id) === true,
  );
  check('M1 co it nhat 5 buoi', r.body?.total >= 5, `total=${r.body?.total}`);
  row = r.body.items[0];
  check('kem ten hai ben', Boolean(row.mentorName && row.menteeName));
  check('kem gio bat dau va ket thuc', Boolean(row.startAt && row.endAt));
  check(
    'kem thoi luong va hinh thuc',
    row.durationMinutes === 60 && row.mode === 'ONLINE',
  );
  check(
    'quyen rieng tu khong tra ve muc tieu va noi dung can ho tro',
    row.goal === undefined && row.supportContent === undefined,
    Object.keys(row).join(','),
  );

  r = await call(
    'GET',
    '/admin/sessions?status=COMPLETED',
    undefined,
    admin.token,
  );
  check(
    'loc theo trang thai',
    r.body?.items?.every((x) => x.status === 'COMPLETED') === true,
  );

  r = await call(
    'GET',
    '/admin/sessions?status=KHONG_CO',
    undefined,
    admin.token,
  );
  check(
    'trang thai khong hop le -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  r = await call('GET', '/admin/sessions?from=hom-qua', undefined, admin.token);
  check('ngay khong hop le -> 400', r.status === 400, `status=${r.status}`);

  const today = new Date().toISOString().slice(0, 10);
  r = await call(
    'GET',
    `/admin/sessions?mentorId=${M1.id}&from=1990-01-01&to=1990-12-31`,
    undefined,
    admin.token,
  );
  check('khoang ngay khong co buoi nao -> danh sach rong', r.body?.total === 0);

  r = await call(
    'GET',
    `/admin/sessions?mentorId=${M1.id}&from=1990-01-01&to=${today}`,
    undefined,
    admin.token,
  );
  check(
    'khoang ngay bao trum -> co buoi',
    r.body?.total >= 3,
    `total=${r.body?.total}`,
  );

  // --- BR-72 · Admin hủy không cần điều kiện 24 giờ ------------------------
  //
  // Tu ban 1.11, hai ben cung huy duoc khi con 2 gio — nhung do la HUY MUON
  // (cancelKind = LATE): bi ghi nhan vao lich su va tinh vao canh bao BR-51.
  // Admin thi khong: lenh huy cua Admin la thao tac quan tri, khong gan vao ai.

  const nearSession = await book(A.token, M1.id, 0);
  await db.query(
    `update mentoring_sessions
        set start_at = now() + interval '2 hours',
            end_at = now() + interval '3 hours'
      where id = $1`,
    [nearSession.id],
  );

  r = await call('GET', `/me/sessions/${nearSession.id}`, undefined, A.token);
  check(
    'BR-48b con 2 gio thi hai ben huy duoc nhung la huy muon',
    r.body?.canCancel === true && r.body?.cancelKind === 'LATE',
    `canCancel=${r.body?.canCancel} cancelKind=${r.body?.cancelKind}`,
  );

  r = await call(
    'GET',
    `/admin/sessions?mentorId=${M1.id}&status=CONFIRMED`,
    undefined,
    admin.token,
  );
  check(
    'BR-72 Admin van huy duoc',
    r.body?.items?.find((x) => x.id === nearSession.id)?.canCancel === true,
  );

  r = await call(
    'POST',
    `/admin/sessions/${nearSession.id}/cancel`,
    {},
    admin.token,
  );
  check(
    'huy ma khong neu ly do -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  r = await call(
    'POST',
    `/admin/sessions/${NON_EXISTENT_ID}/cancel`,
    { reason: REASON },
    admin.token,
  );
  check('buoi khong ton tai -> 404', r.status === 404, `status=${r.status}`);

  const beforeCancelMentor = await countNotifications(
    M1.id,
    'SESSION_CANCELLED',
  );
  const beforeCancelMentee = await countNotifications(
    A.id,
    'SESSION_CANCELLED',
  );

  r = await call(
    'POST',
    `/admin/sessions/${nearSession.id}/cancel`,
    { reason: REASON },
    admin.token,
  );
  check(
    'BR-72 huy duoc du con 2 gio',
    r.status === 201,
    `status=${r.status} msg=${r.body?.message}`,
  );
  check('trang thai chuyen CANCELLED', r.body?.status === 'CANCELLED');
  check('ghi nguoi huy la ADMIN', r.body?.cancelledByRole === 'ADMIN');
  check('luu ly do huy', r.body?.cancelReason === REASON);
  check('khong con huy duoc nua', r.body?.canCancel === false);

  // BR-51 · Lenh huy cua Admin KHONG bi tinh la huy muon cua ai, du no dien ra
  // khi chi con 2 gio. Neu tinh thi Mentee bi gan canh bao vi mot viec khong
  // phai do ho lam.
  const adminCancelRow = await db.query(
    `select is_late_cancel from mentoring_sessions where id = $1`,
    [nearSession.id],
  );
  check(
    'BR-51 Admin huy khong tinh la huy muon',
    adminCancelRow.rows[0]?.is_late_cancel === false,
    `is_late_cancel=${adminCancelRow.rows[0]?.is_late_cancel}`,
  );

  check(
    'BR-72 thong bao cho Mentor',
    (await countNotifications(M1.id, 'SESSION_CANCELLED')) ===
      beforeCancelMentor + 1,
  );
  check(
    'BR-72 thong bao cho CA Mentee, khac voi khi hai ben tu huy',
    (await countNotifications(A.id, 'SESSION_CANCELLED')) ===
      beforeCancelMentee + 1,
  );

  r = await call(
    'POST',
    `/admin/sessions/${nearSession.id}/cancel`,
    { reason: REASON },
    admin.token,
  );
  check('huy lai buoi da huy -> 409', r.status === 409, `status=${r.status}`);

  r = await call(
    'POST',
    `/admin/sessions/${done1}/cancel`,
    { reason: REASON },
    admin.token,
  );
  check(
    'huy buoi da hoan thanh -> 409',
    r.status === 409,
    `status=${r.status}`,
  );

  // =========================================================================
  section('A-07 · Quan ly danh muc');
  // =========================================================================

  r = await call('GET', '/admin/catalog/khong-co-loai', undefined, admin.token);
  check(
    'loai danh muc khong hop le -> 400',
    r.status === 400,
    `status=${r.status}`,
  );

  for (const kind of ['fields', 'skills', 'majors']) {
    r = await call('GET', `/admin/catalog/${kind}`, undefined, admin.token);
    check(
      `doc duoc danh muc ${kind}`,
      r.status === 200 && Array.isArray(r.body) && r.body.length > 0,
      `status=${r.status}`,
    );
    check(
      `${kind} kem so ho so dang dung`,
      r.body.every((x) => typeof x.usageCount === 'number'),
    );
  }

  // --- Thêm mục mới --------------------------------------------------------

  const NAME = `Smoke Admin Lĩnh vực ${STAMP}`;

  r = await call('POST', '/admin/catalog/fields', { name: 'X' }, admin.token);
  check('ten qua ngan -> 400', r.status === 400, `status=${r.status}`);

  r = await call(
    'POST',
    '/admin/catalog/fields',
    { name: 'a'.repeat(121) },
    admin.token,
  );
  check('ten qua dai -> 400', r.status === 400, `status=${r.status}`);

  r = await call(
    'POST',
    '/admin/catalog/fields',
    { name: NAME, sortOrder: 99 },
    admin.token,
  );
  check(
    'them duoc muc moi',
    r.status === 201,
    `status=${r.status} msg=${r.body?.message}`,
  );
  check('ten luu dung', r.body?.name === NAME);
  check(
    'ma tra cuu tu sinh, khong dau',
    r.body?.slug?.startsWith('smoke-admin-linh-vuc-') === true,
    `slug=${r.body?.slug}`,
  );
  check('mac dinh dang su dung', r.body?.isActive === true);
  check('luu dung thu tu hien thi', r.body?.sortOrder === 99);
  check('chua ai dung', r.body?.usageCount === 0);
  const newField = r.body;

  r = await call('POST', '/admin/catalog/fields', { name: NAME }, admin.token);
  check('trung ten -> 409', r.status === 409, `status=${r.status}`);

  r = await call(
    'POST',
    '/admin/catalog/fields',
    { name: NAME.toUpperCase() },
    admin.token,
  );
  check(
    'trung ten khac hoa thuong -> 409',
    r.status === 409,
    `status=${r.status}`,
  );

  r = await call('GET', '/catalog');
  check(
    'muc moi xuat hien o danh muc cong khai',
    r.body?.fields?.some((x) => x.id === newField.id),
  );

  // --- Sửa mục -------------------------------------------------------------

  const RENAMED = `${NAME} đã đổi tên`;
  r = await call(
    'PATCH',
    `/admin/catalog/fields/${newField.id}`,
    { name: RENAMED, sortOrder: 5 },
    admin.token,
  );
  check('sua duoc ten va thu tu', r.status === 200, `status=${r.status}`);
  check('ten da doi', r.body?.name === RENAMED);
  check('thu tu da doi', r.body?.sortOrder === 5);
  check(
    'ma tra cuu GIU NGUYEN khi doi ten',
    r.body?.slug === newField.slug,
    `slug=${r.body?.slug}`,
  );

  r = await call(
    'PATCH',
    `/admin/catalog/fields/${NON_EXISTENT_ID}`,
    { name: 'Muc khong ton tai' },
    admin.token,
  );
  check('sua muc khong ton tai -> 404', r.status === 404, `status=${r.status}`);

  r = await call(
    'PATCH',
    `/admin/catalog/fields/${newField.id}`,
    { name: catalog.fields[0].name },
    admin.token,
  );
  check('doi thanh ten da co -> 409', r.status === 409, `status=${r.status}`);

  // --- Xóa cứng khi chưa ai dùng ------------------------------------------

  const TEMP = `Smoke Admin Kỹ năng tạm ${STAMP}`;
  const temp = (
    await call('POST', '/admin/catalog/skills', { name: TEMP }, admin.token)
  ).body;
  r = await call(
    'DELETE',
    `/admin/catalog/skills/${temp.id}`,
    undefined,
    admin.token,
  );
  check('xoa duoc muc chua ai dung', r.status === 200, `status=${r.status}`);
  r = await call('GET', '/admin/catalog/skills', undefined, admin.token);
  check(
    'muc da bien khoi danh sach',
    r.body?.some((x) => x.id === temp.id) !== true,
  );

  r = await call(
    'DELETE',
    `/admin/catalog/skills/${NON_EXISTENT_ID}`,
    undefined,
    admin.token,
  );
  check('xoa muc khong ton tai -> 404', r.status === 404, `status=${r.status}`);

  // --- BR-18, BR-19 · Ngưng sử dụng thay vì xóa ---------------------------

  // M1 chọn lĩnh vực mới, để mục này thành "đang được dùng"
  await call(
    'PATCH',
    '/me/mentor-profile',
    { fieldIds: [catalog.fields[0].id, newField.id] },
    M1.token,
  );

  r = await call('GET', '/admin/catalog/fields', undefined, admin.token);
  const inUse = r.body.find((x) => x.id === newField.id);
  check(
    'dem duoc so ho so dang dung',
    inUse?.usageCount === 1,
    `usageCount=${inUse?.usageCount}`,
  );

  r = await call(
    'DELETE',
    `/admin/catalog/fields/${newField.id}`,
    undefined,
    admin.token,
  );
  check(
    'BR-18 khong xoa cung muc dang duoc dung -> 409',
    r.status === 409,
    `status=${r.status}`,
  );
  check(
    'thong bao chi duong sang Ngung su dung',
    /ngung su dung|Ngưng sử dụng/i.test(r.body?.message ?? ''),
    `msg=${r.body?.message}`,
  );

  r = await call(
    'PATCH',
    `/admin/catalog/fields/${newField.id}`,
    { name: RENAMED, isActive: false },
    admin.token,
  );
  check(
    'ngung su dung duoc',
    r.status === 200 && r.body?.isActive === false,
    `status=${r.status}`,
  );

  r = await call('GET', '/catalog');
  check(
    'BR-19 muc da ngung KHONG hien o danh muc cong khai',
    r.body?.fields?.some((x) => x.id === newField.id) !== true,
  );

  r = await call('GET', '/admin/catalog/fields', undefined, admin.token);
  check(
    'Admin VAN thay muc da ngung de bat lai duoc',
    r.body?.some((x) => x.id === newField.id && x.isActive === false),
  );

  r = await call('GET', `/mentors/${M1.id}`);
  check(
    'BR-19 ho so da chon truoc do van giu nguyen lua chon',
    r.status === 200,
    `status=${r.status}`,
  );

  r = await call(
    'POST',
    '/admin/catalog/fields',
    { name: RENAMED },
    admin.token,
  );
  check(
    'tao lai muc trung ten voi muc da ngung -> 409',
    r.status === 409,
    `status=${r.status}`,
  );
  check(
    'thong bao chi duong bat lai muc cu',
    /bat lai|bật lại/i.test(r.body?.message ?? ''),
    `msg=${r.body?.message}`,
  );

  r = await call(
    'PATCH',
    `/admin/catalog/fields/${newField.id}`,
    { name: RENAMED, isActive: true },
    admin.token,
  );
  check(
    'bat lai duoc',
    r.status === 200 && r.body?.isActive === true,
    `status=${r.status}`,
  );

  // Bỏ lựa chọn để cleanup xóa được mục thử nghiệm
  await call(
    'PATCH',
    '/me/mentor-profile',
    { fieldIds: [catalog.fields[0].id] },
    M1.token,
  );

  console.log(`\n=== Ket qua: ${pass} dung, ${fail} sai ===`);
  await cleanup();
  process.exit(fail === 0 ? 0 : 1);
})().catch(async (err) => {
  console.error('\nLoi:', err);
  await cleanup().catch(() => {});
  process.exit(1);
});
