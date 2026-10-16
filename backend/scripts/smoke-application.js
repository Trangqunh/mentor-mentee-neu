/**
 * Kiểm thử đăng ký làm Mentor và Admin duyệt (M-14, UC-26 + UC-27).
 *
 * Chạy:  node scripts/smoke-application.js
 * Yêu cầu: backend đang chạy, đã seed (cần tài khoản Admin).
 */
require('dotenv/config');
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const STAMP = Date.now();
const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL ?? '').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? '';
const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';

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

const MOTIVATION =
  'Minh tung loay hoay rat lau khi moi tim thuc tap, va muon giup cac ban khoa sau di nhanh hon minh ngay xua.';

const BIO =
  'Minh la cuu sinh vien NEU, hien lam Business Analyst. ' +
  'Minh co kinh nghiem phong van o nhieu cong ty va muon chia se lai nhung gi minh hoc duoc cho cac ban sinh vien.';

// --- Tài khoản -------------------------------------------------------------

function readOutbox() {
  const file = path.join(process.cwd(), '.mail-outbox', 'latest.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

async function makeAccount(suffix, fullName, verify = true) {
  const email = `smoke.app.${suffix}.${STAMP}@test.local`;
  const r = await call('POST', '/auth/register', {
    email,
    password: 'MatKhau123',
    fullName,
  });
  if (!r.body?.accessToken) throw new Error(`Khong tao duoc ${email}`);

  if (verify) {
    const sent = readOutbox();
    if (sent?.to !== email) throw new Error(`Khong thay email xac thuc ${email}`);
    const t = new URL(sent.link).searchParams.get('token');
    const v = await call('POST', '/auth/verify-email', { token: t });
    if (v.status !== 200) throw new Error(`Xac thuc that bai ${email}`);
  }

  return { email, token: r.body.accessToken, id: r.body.user.id, fullName };
}

/** Khai hồ sơ Mentor đủ 7 điều kiện của BR-14 */
async function fillMentorProfile(token, catalog) {
  await call(
    'PATCH',
    '/me/mentor-profile',
    {
      mentorType: 'ALUMNI',
      headline: 'Business Analyst tai mot ngan hang',
      bio: BIO,
      yearsExperience: 3,
      fieldIds: [catalog.fields[0].id],
      skillIds: [catalog.skills[0].id],
    },
    token,
  );
  await call(
    'POST',
    '/me/mentor-profile/experiences',
    {
      type: 'WORK',
      organization: 'Ngan hang thu nghiem',
      title: 'Business Analyst',
      startDate: '2022-06-01',
    },
    token,
  );
  await call(
    'POST',
    '/me/mentor-profile/topics',
    { title: 'Dinh huong nghe Business Analyst', fieldId: catalog.fields[0].id },
    token,
  );
}

let db;

async function cleanup() {
  const c = db ?? new Client({ connectionString: process.env.DATABASE_URL });
  if (!db) await c.connect();
  const u = await c.query(
    "delete from users where email like 'smoke.app.%@test.local'",
  );
  console.log(`\nDa don ${u.rowCount} tai khoan thu nghiem.`);
  await c.end();
}

(async () => {
  console.log(`=== Kiem thu dang ky lam Mentor (M-14) ===\n${BASE}\n`);

  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.log('Thieu SEED_ADMIN_EMAIL hoac SEED_ADMIN_PASSWORD trong .env');
    process.exit(1);
  }

  db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  const adminToken = (
    await call('POST', '/auth/login', {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    })
  ).body?.accessToken;
  check('dang nhap duoc bang tai khoan Admin', Boolean(adminToken));
  if (!adminToken) process.exit(1);

  const catalog = (await call('GET', '/catalog')).body;
  const A = await makeAccount('a', 'Nguyen Van Ung Vien');
  const B = await makeAccount('b', 'Tran Thi Bi Tu Choi');
  const U = await makeAccount('u', 'Chua Xac Thuc', false);
  check('tao 3 tai khoan thu nghiem', Boolean(A.id && B.id && U.id));

  // =========================================================================
  section('UC-26 buoc 2 · Checklist BR-14 khi ho so con rong');
  // =========================================================================

  let r = await call('GET', '/me/mentor-application');
  check('chua dang nhap -> 401', r.status === 401, `status=${r.status}`);

  r = await call('GET', '/me/mentor-application', undefined, A.token);
  check('doc duoc trang thai dang ky', r.status === 200, `status=${r.status}`);
  check('chua la Mentor', r.body?.isMentor === false);
  check('chua du dieu kien', r.body?.eligibility?.isComplete === false);
  check('chua gui don duoc', r.body?.canApply === false);
  check('chua co don nao', r.body?.latest === null);
  check(
    'ly do noi ro con thieu gi',
    /thieu|thiếu/i.test(r.body?.blockedReason ?? ''),
    `blockedReason=${r.body?.blockedReason}`,
  );

  const e = r.body.eligibility;
  check(
    'ca 7 dieu kien deu chua dat',
    [
      e.hasMentorType,
      e.hasHeadline,
      e.hasBio,
      e.hasExperience,
      e.hasField,
      e.hasSkill,
      e.hasTopic,
    ].every((x) => x === false),
    JSON.stringify(e),
  );

  r = await call(
    'POST',
    '/me/mentor-application',
    { motivation: MOTIVATION },
    A.token,
  );
  check(
    'BR-65 gui don khi ho so chua du -> 400',
    r.status === 400,
    `status=${r.status} msg=${r.body?.message}`,
  );

  // =========================================================================
  section('BR-03 · Phai xac thuc email');
  // =========================================================================

  r = await call('GET', '/me/mentor-application', undefined, U.token);
  check(
    'chua xac thuc email van doc duoc trang thai de biet phai lam gi',
    r.status === 200,
    `status=${r.status}`,
  );
  check(
    'ly do neu ro can xac thuc email',
    /xac thuc email|xác thực email/i.test(r.body?.blockedReason ?? ''),
    `blockedReason=${r.body?.blockedReason}`,
  );

  r = await call(
    'POST',
    '/me/mentor-application',
    { motivation: MOTIVATION },
    U.token,
  );
  check('chua xac thuc email -> khong gui duoc', r.status === 403, `status=${r.status}`);

  // =========================================================================
  section('BR-14 · Khai du ho so thi mo duoc nut Gui don');
  // =========================================================================

  await fillMentorProfile(A.token, catalog);

  r = await call('GET', '/me/mentor-application', undefined, A.token);
  check('du 7 dieu kien', r.body?.eligibility?.isComplete === true, JSON.stringify(r.body?.eligibility));
  check('gui don duoc', r.body?.canApply === true, `blockedReason=${r.body?.blockedReason}`);
  check('khong con ly do chan', r.body?.blockedReason === null);

  // Kiểm tra checklist chung với trang hồ sơ Mentor
  const profile = await call('GET', '/me/mentor-profile', undefined, A.token);
  check(
    'checklist o trang ho so va o trang dang ky khop nhau',
    JSON.stringify(profile.body?.eligibility) === JSON.stringify(r.body?.eligibility),
    `ho so=${JSON.stringify(profile.body?.eligibility)}`,
  );

  // =========================================================================
  section('UC-26 · Gui don');
  // =========================================================================

  for (const bad of ['', 'Ngan qua', 'a'.repeat(2001)]) {
    r = await call('POST', '/me/mentor-application', { motivation: bad }, A.token);
    check(`ly do dai ${bad.length} ky tu -> 400`, r.status === 400, `status=${r.status}`);
  }

  r = await call(
    'POST',
    '/me/mentor-application',
    { motivation: MOTIVATION },
    A.token,
  );
  check('gui don thanh cong', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  check('don o trang thai PENDING', r.body?.status === 'PENDING');
  check('luu dung ly do dang ky', r.body?.motivation === MOTIVATION);
  const applicationId = r.body?.id;

  // BR-66 · Bản chụp hồ sơ
  const snapshot = await db.query(
    'select profile_snapshot from mentor_applications where id = $1',
    [applicationId],
  );
  const snap = snapshot.rows[0].profile_snapshot;
  check('BR-66 don luu ban chup ho so', Boolean(snap));
  check('ban chup co tieu de nghe nghiep', typeof snap?.headline === 'string');
  check('ban chup luu TEN linh vuc chu khong luu ma', Array.isArray(snap?.fields) && typeof snap.fields[0] === 'string');
  check('ban chup co kinh nghiem va chu de', snap?.experiences?.length === 1 && snap?.topics?.length === 1);

  // BR-64 · Tối đa một đơn chờ
  r = await call(
    'POST',
    '/me/mentor-application',
    { motivation: MOTIVATION },
    A.token,
  );
  check(
    'BR-64 gui don thu hai khi dang co don cho -> 409',
    r.status === 409,
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call('GET', '/me/mentor-application', undefined, A.token);
  check('trang thai hien don dang cho', r.body?.latest?.status === 'PENDING');
  check('khong gui duoc nua', r.body?.canApply === false);

  // =========================================================================
  section('UC-27 · Phan quyen Admin');
  // =========================================================================

  r = await call('GET', '/admin/mentor-applications', undefined, A.token);
  check('nguoi dung thuong xem danh sach don -> 403', r.status === 403, `status=${r.status}`);

  r = await call('POST', `/admin/mentor-applications/${applicationId}/approve`, {}, A.token);
  check('nguoi dung thuong tu duyet don -> 403', r.status === 403);

  r = await call('GET', '/admin/mentor-applications', undefined, adminToken);
  check('Admin xem duoc danh sach don cho', r.status === 200);
  const mine = r.body?.items?.find((x) => x.id === applicationId);
  check('don cua A nam trong danh sach cho', Boolean(mine));
  check('kem ten va email nguoi gui', mine?.fullName === A.fullName && mine?.email === A.email);
  check('kem ngay tham gia', typeof mine?.joinedAt === 'string');
  check('kem so buoi da tham gia voi vai Mentee', mine?.menteeSessionCount === 0);
  check('kem ban chup ho so de xet (BR-66)', Boolean(mine?.profileSnapshot));
  check('ho so chua doi sau khi gui don', mine?.profileChangedSinceSubmit === false);
  check('tra ve so don dang cho', typeof r.body?.pendingCount === 'number');

  // Ngoại lệ E5 · người dùng sửa hồ sơ sau khi gửi đơn
  await call(
    'PATCH',
    '/me/mentor-profile',
    { headline: 'Tieu de da doi sau khi gui don' },
    A.token,
  );
  r = await call('GET', '/admin/mentor-applications', undefined, adminToken);
  const afterEdit = r.body?.items?.find((x) => x.id === applicationId);
  check(
    'E5 co co bao ho so da doi sau khi gui don',
    afterEdit?.profileChangedSinceSubmit === true,
  );
  check(
    'BR-66 ban chup KHONG doi theo ho so hien tai',
    afterEdit?.profileSnapshot?.headline === 'Business Analyst tai mot ngan hang',
    `snapshot headline=${afterEdit?.profileSnapshot?.headline}`,
  );

  // =========================================================================
  section('UC-27 · Tu choi don (BR-67)');
  // =========================================================================

  await fillMentorProfile(B.token, catalog);
  const bApplication = (
    await call('POST', '/me/mentor-application', { motivation: MOTIVATION }, B.token)
  ).body;
  check('B gui duoc don', bApplication?.status === 'PENDING');

  r = await call(
    'POST',
    `/admin/mentor-applications/${bApplication.id}/reject`,
    { reason: 'Ngan' },
    adminToken,
  );
  check('BR-67 ly do tu choi qua ngan -> 400', r.status === 400, `status=${r.status}`);

  r = await call(
    'POST',
    `/admin/mentor-applications/${bApplication.id}/reject`,
    {},
    adminToken,
  );
  check('thieu ly do tu choi -> 400', r.status === 400);

  const REJECT_REASON =
    'Phan gioi thieu con chung chung, ban bo sung them kinh nghiem cu the roi nop lai nhe.';
  r = await call(
    'POST',
    `/admin/mentor-applications/${bApplication.id}/reject`,
    { reason: REJECT_REASON },
    adminToken,
  );
  check('tu choi thanh cong', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  check('don chuyen REJECTED', r.body?.status === 'REJECTED');
  check('luu lai ly do tu choi', r.body?.rejectReason === REJECT_REASON);
  check('ghi nguoi da xet', typeof r.body?.reviewedByName === 'string');
  check('BR-67 co moc duoc nop lai', typeof r.body?.canReapplyAt === 'string');

  // BR-67 · Tu ban 1.17 moc cho la 24 GIO, khong phai 7 ngay nua
  const hours =
    (new Date(r.body.canReapplyAt) - new Date(r.body.reviewedAt)) / 3_600_000;
  check(
    'BR-67 moc nop lai dung 24 gio sau khi xet',
    Math.abs(hours - 24) < 0.01,
    `${hours} gio`,
  );

  // Hồ sơ quay về DRAFT (mục 5.3)
  const bProfile = await db.query(
    `select p.status from mentor_profiles p where p.user_id = $1`,
    [B.id],
  );
  check(
    'ho so quay ve DRAFT de nguoi dung bo sung',
    bProfile.rows[0].status === 'DRAFT',
    `status=${bProfile.rows[0].status}`,
  );

  // BR-67 · Chưa hết 24 giờ thì không nộp lại được
  r = await call('POST', '/me/mentor-application', { motivation: MOTIVATION }, B.token);
  check(
    'E4 nop lai ngay -> 409 kem moc duoc nop lai',
    r.status === 409 && /24 gio|24 giờ/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call('GET', '/me/mentor-application', undefined, B.token);
  check('B van chua gui don duoc', r.body?.canApply === false);
  check('B doc duoc ly do bi tu choi', r.body?.latest?.rejectReason === REJECT_REASON);

  // N-07 · Thông báo kèm lý do và mốc nộp lại
  let rows = await db.query(
    `select body, link_url from notifications
      where user_id = $1 and type = 'APPLICATION_REVIEWED'`,
    [B.id],
  );
  check('N-07 nguoi gui don duoc thong bao', rows.rows.length === 1);
  check('thong bao kem ly do', rows.rows[0]?.body.includes(REJECT_REASON));
  // Moc nop lai phai co CA GIO, khong chi ngay: quy dinh 24 gio nen sai so mot
  // ngay la dung mot nua quy dinh
  check(
    'thong bao neu moc nop lai kem gio',
    /\d{2}:\d{2} ngày \d{2}\/\d{2}\/\d{4}/.test(rows.rows[0]?.body ?? ''),
    rows.rows[0]?.body,
  );

  // Hết 24 giờ thì nộp lại được
  await db.query(
    `update mentor_applications set can_reapply_at = now() - interval '1 hour' where id = $1`,
    [bApplication.id],
  );
  await fillMentorProfile(B.token, catalog);
  r = await call('GET', '/me/mentor-application', undefined, B.token);
  check('qua 24 gio thi gui lai duoc', r.body?.canApply === true, `blockedReason=${r.body?.blockedReason}`);

  r = await call('POST', '/me/mentor-application', { motivation: MOTIVATION }, B.token);
  check('nop lai thanh cong', r.status === 201, `status=${r.status} msg=${r.body?.message}`);

  // =========================================================================
  section('UC-27 · Duyet don (BR-68)');
  // =========================================================================

  r = await call('POST', `/admin/mentor-applications/${NON_EXISTENT_ID}/approve`, {}, adminToken);
  check('don khong ton tai -> 404', r.status === 404);

  r = await call(
    'POST',
    `/admin/mentor-applications/${applicationId}/approve`,
    {},
    adminToken,
  );
  check('duyet don thanh cong', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  check('don chuyen APPROVED', r.body?.status === 'APPROVED');
  check('ghi thoi diem xet', typeof r.body?.reviewedAt === 'string');
  check('ghi nguoi duyet', typeof r.body?.reviewedByName === 'string');

  // BR-68 · Cấp vai trò MENTOR và hồ sơ ACTIVE
  const roles = await db.query(
    'select role from user_roles where user_id = $1 order by role',
    [A.id],
  );
  check(
    'BR-68 duoc cap vai tro MENTOR',
    roles.rows.some((x) => x.role === 'MENTOR'),
    roles.rows.map((x) => x.role).join(','),
  );
  check(
    'BR-68 van giu vai tro MENTEE',
    roles.rows.some((x) => x.role === 'MENTEE'),
  );

  const aProfile = await db.query(
    'select status, approved_at from mentor_profiles where user_id = $1',
    [A.id],
  );
  check('BR-68 ho so chuyen ACTIVE', aProfile.rows[0].status === 'ACTIVE');
  check('BR-68 ghi thoi diem duyet', aProfile.rows[0].approved_at !== null);

  rows = await db.query(
    `select body, link_url from notifications
      where user_id = $1 and type = 'APPLICATION_REVIEWED'`,
    [A.id],
  );
  check('N-07 duoc thong bao da duoc duyet', rows.rows.length === 1);
  check(
    'thong bao dan tới trang khai lich nhan hen',
    rows.rows[0]?.link_url === '/mentor/availability',
    rows.rows[0]?.link_url,
  );

  // BR-69 · Đã là Mentor thì không gửi đơn nữa
  r = await call('GET', '/me/mentor-application', undefined, A.token);
  check('BR-69 da la Mentor', r.body?.isMentor === true);
  check('BR-69 khong gui don duoc nua', r.body?.canApply === false);
  check(
    'ly do noi ro da la Mentor',
    /da la Mentor|đã là Mentor/i.test(r.body?.blockedReason ?? ''),
    `blockedReason=${r.body?.blockedReason}`,
  );

  r = await call('POST', '/me/mentor-application', { motivation: MOTIVATION }, A.token);
  check('BR-69 gui don khi da la Mentor -> bi chan', r.status === 409 || r.status === 400);

  // Xét lại đơn đã xét
  r = await call(
    'POST',
    `/admin/mentor-applications/${applicationId}/approve`,
    {},
    adminToken,
  );
  check('duyet lai don da duyet -> 409', r.status === 409, `status=${r.status}`);

  r = await call(
    'POST',
    `/admin/mentor-applications/${applicationId}/reject`,
    { reason: 'Doi y sau khi da duyet don nay roi.' },
    adminToken,
  );
  check('tu choi don da duyet -> 409', r.status === 409);

  // Mentor mới xuất hiện trong tìm kiếm sau khi khai lịch
  r = await call('GET', `/mentors/${A.id}`);
  check(
    'BR-20 Mentor moi duoc duyet da cong khai ho so',
    r.status === 200,
    `status=${r.status}`,
  );

  console.log(`\n=== Ket qua: ${pass} dung, ${fail} sai ===`);
  await cleanup();
  process.exit(fail === 0 ? 0 : 1);
})().catch(async (err) => {
  console.error('\nLoi:', err);
  await cleanup().catch(() => {});
  process.exit(1);
});
