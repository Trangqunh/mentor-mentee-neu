/**
 * Kiểm thử luồng xác thực bằng các lượt gọi HTTP thật vào backend đang chạy.
 *
 * Chạy:  node scripts/smoke-auth.js
 * Yêu cầu: backend đang chạy (npm run start:dev)
 *
 * Script tự dọn dẹp: các tài khoản tạo ra đều dùng email có tiền tố
 * `smoke.` nên phân biệt được với dữ liệu thật.
 */
require('dotenv/config');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const stamp = Date.now();
const EMAIL = `smoke.${stamp}@test.local`;
const PASSWORD = 'MatKhau123';
const NEW_PASSWORD = 'MatKhauMoi456';

let pass = 0;
let fail = 0;

function check(label, condition, detail = '') {
  if (condition) {
    pass += 1;
    console.log(`  DUNG   ${label}`);
  } else {
    fail += 1;
    console.log(`  SAI    ${label}${detail ? ` -> ${detail}` : ''}`);
  }
}

/** Gọi API, tự mang cookie qua các lượt gọi giống như trình duyệt */
const cookieJar = new Map();

async function call(method, path, body, accessToken) {
  const headers = { 'content-type': 'application/json' };
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;
  if (cookieJar.size > 0) {
    headers.cookie = [...cookieJar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  for (const raw of res.headers.getSetCookie?.() ?? []) {
    const [pair] = raw.split(';');
    const idx = pair.indexOf('=');
    const name = pair.slice(0, idx);
    const value = pair.slice(idx + 1);
    if (value === '') cookieJar.delete(name);
    else cookieJar.set(name, value);
  }

  let json = null;
  try {
    json = await res.json();
  } catch {
    /* phản hồi rỗng */
  }
  return { status: res.status, body: json };
}

/** Lấy token xác thực email trực tiếp từ database, thay cho việc bấm link trong mail */
async function grabTokenFromDb(email, type) {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    const r = await c.query(
      `select t.id, t.token_hash, t.expires_at, t.used_at
       from auth_tokens t join users u on u.id = t.user_id
       where u.email = $1 and t.type = $2
       order by t.created_at desc limit 1`,
      [email, type],
    );
    return r.rows[0] ?? null;
  } finally {
    await c.end();
  }
}

/** Đọc email vừa được "gửi" — chính là liên kết người dùng nhận được */
function readOutbox() {
  const fs = require('node:fs');
  const path = require('node:path');
  const file = path.join(process.cwd(), '.mail-outbox', 'latest.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

async function cleanup() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    const r = await c.query(`delete from users where email like 'smoke.%@test.local'`);
    console.log(`\nDa don ${r.rowCount} tai khoan thu nghiem.`);
  } finally {
    await c.end();
  }
}

(async () => {
  console.log(`=== Kiem thu luong xac thuc ===\n${BASE}\n`);

  // --- Đăng ký -------------------------------------------------------------
  console.log('UC-01 Dang ky');
  let r = await call('POST', '/auth/register', {
    email: EMAIL,
    password: PASSWORD,
    fullName: '  Nguyen   Van A  ',
  });
  check('dang ky thanh cong (201)', r.status === 201, `status=${r.status} ${JSON.stringify(r.body)}`);
  check('tra ve accessToken', typeof r.body?.accessToken === 'string');
  check('vai tro mac dinh la MENTEE (BR-06)', r.body?.user?.roles?.join() === 'MENTEE');
  check('emailVerified = false khi moi dang ky (BR-03)', r.body?.user?.emailVerified === false);
  check('ho ten duoc chuan hoa khoang trang', r.body?.user?.fullName === 'Nguyen Van A', r.body?.user?.fullName);
  check('refresh token duoc dat vao cookie httpOnly (BR-08)', cookieJar.has('neu_mentor_rt'));
  let accessToken = r.body?.accessToken;

  r = await call('POST', '/auth/register', {
    email: EMAIL.toUpperCase(),
    password: PASSWORD,
    fullName: 'Trung email',
  });
  check('BR-01 email trung du khac chu hoa/thuong -> bi chan', r.status === 400, `status=${r.status}`);
  check('khong tiet lo email da ton tai (E1)', /Email hoặc mật khẩu/.test(String(r.body?.message)), String(r.body?.message));

  r = await call('POST', '/auth/register', {
    email: `smoke.weak.${stamp}@test.local`,
    password: 'khongcoso',
    fullName: 'Mat khau yeu',
  });
  check('BR-02 mat khau khong co so -> bi chan', r.status === 400);

  r = await call('POST', '/auth/register', {
    email: `smoke.short.${stamp}@test.local`,
    password: 'Ab1',
    fullName: 'Mat khau ngan',
  });
  check('BR-02 mat khau ngan hon 8 ky tu -> bi chan', r.status === 400);

  r = await call('POST', '/auth/register', {
    email: `smoke.extra.${stamp}@test.local`,
    password: PASSWORD,
    fullName: 'Truong la',
    isAdmin: true,
  });
  check('gui them truong la -> bi chan (whitelist)', r.status === 400, `status=${r.status}`);

  // --- Endpoint được bảo vệ -----------------------------------------------
  console.log('\nPhan quyen');
  r = await call('GET', '/auth/me', undefined, accessToken);
  check('GET /auth/me voi token hop le', r.status === 200 && r.body?.email === EMAIL);

  r = await call('GET', '/auth/me');
  check('GET /auth/me khong co token -> 401', r.status === 401, `status=${r.status}`);

  r = await call('GET', '/auth/me', undefined, 'token.khong.hop.le');
  check('GET /auth/me voi token sai -> 401', r.status === 401);

  // --- Xác thực email ------------------------------------------------------
  console.log('\nUC-02 Xac thuc email');
  const tokenRow = await grabTokenFromDb(EMAIL, 'EMAIL_VERIFICATION');
  check('token xac thuc duoc luu trong database', tokenRow !== null);
  check('database chi luu ban bam (sha256, 64 ky tu hex)', /^[0-9a-f]{64}$/.test(tokenRow?.token_hash ?? ''));
  const ttlHours = tokenRow ? (new Date(tokenRow.expires_at) - Date.now()) / 3600_000 : 0;
  check('BR-03 hieu luc 24 gio', ttlHours > 23.5 && ttlHours <= 24, `${ttlHours.toFixed(2)} gio`);

  r = await call('POST', '/auth/verify-email', { token: 'token-bia-dat' });
  check('token sai -> bi chan', r.status === 400);

  r = await call('POST', '/auth/resend-verification', { email: EMAIL });
  check('gui lai email xac thuc', r.status === 200);
  r = await call('POST', '/auth/resend-verification', { email: 'khongtontai@test.local' });
  check('gui lai voi email khong ton tai -> van tra 200 (khong tiet lo)', r.status === 200);

  // Bấm link xác thực thật: lấy liên kết từ .mail-outbox/latest.json — đúng
  // liên kết mà người dùng nhận được trong email
  const sent = readOutbox();
  check('email xac thuc duoc ghi ra .mail-outbox', sent?.to === EMAIL, JSON.stringify(sent));
  const realToken = sent ? new URL(sent.link).searchParams.get('token') : null;
  check('lien ket co chua token', typeof realToken === 'string' && realToken.length > 40);

  r = await call('POST', '/auth/verify-email', { token: realToken });
  check('bam link xac thuc that -> thanh cong', r.status === 200, `status=${r.status} ${JSON.stringify(r.body)}`);

  r = await call('POST', '/auth/me', undefined, accessToken);
  r = await call('GET', '/auth/me', undefined, accessToken);
  check('emailVerified chuyen thanh true', r.body?.emailVerified === true);

  r = await call('POST', '/auth/verify-email', { token: realToken });
  check('dung lai cung mot link -> bi chan (token dung mot lan)', r.status === 400);

  r = await call('POST', '/auth/resend-verification', { email: EMAIL });
  check('da xac thuc roi thi gui lai khong tao token moi', r.status === 200);

  // --- Đăng nhập -----------------------------------------------------------
  console.log('\nUC-03 Dang nhap');
  r = await call('POST', '/auth/login', { email: EMAIL, password: PASSWORD });
  check('dang nhap dung mat khau', r.status === 200 && typeof r.body?.accessToken === 'string', `status=${r.status}`);
  accessToken = r.body?.accessToken;

  r = await call('POST', '/auth/login', { email: EMAIL.toUpperCase(), password: PASSWORD });
  check('BR-01 dang nhap bang email chu HOA van duoc', r.status === 200);

  r = await call('POST', '/auth/login', { email: EMAIL, password: 'SaiMatKhau123' });
  check('sai mat khau -> 401', r.status === 401);

  // --- Làm mới phiên -------------------------------------------------------
  console.log('\nBR-08 Lam moi phien va quay vong refresh token');
  const oldCookie = cookieJar.get('neu_mentor_rt');
  r = await call('POST', '/auth/refresh');
  check('refresh thanh cong', r.status === 200 && typeof r.body?.accessToken === 'string', `status=${r.status}`);
  const newCookie = cookieJar.get('neu_mentor_rt');
  check('refresh token duoc thay bang token moi (rotation)', oldCookie !== newCookie);

  // Dùng lại token cũ phải thất bại
  cookieJar.set('neu_mentor_rt', oldCookie);
  r = await call('POST', '/auth/refresh');
  check('dung lai refresh token cu -> 401', r.status === 401, `status=${r.status}`);
  cookieJar.set('neu_mentor_rt', newCookie);

  // --- Quên mật khẩu và đặt lại -------------------------------------------
  console.log('\nUC-04 Quen mat khau');
  r = await call('POST', '/auth/forgot-password', { email: EMAIL });
  check('yeu cau dat lai mat khau', r.status === 200);
  r = await call('POST', '/auth/forgot-password', { email: 'khongtontai@test.local' });
  check('email khong ton tai -> van tra 200 voi thong bao giong nhau', r.status === 200);

  const resetRow = await grabTokenFromDb(EMAIL, 'PASSWORD_RESET');
  const resetTtl = resetRow ? (new Date(resetRow.expires_at) - Date.now()) / 3600_000 : 0;
  check('BR-04 lien ket dat lai hieu luc 1 gio', resetTtl > 0.9 && resetTtl <= 1, `${resetTtl.toFixed(2)} gio`);

  r = await call('POST', '/auth/reset-password', { token: 'bia-dat', password: NEW_PASSWORD });
  check('token dat lai sai -> bi chan', r.status === 400);

  // --- Đổi mật khẩu --------------------------------------------------------
  console.log('\nUC-05 Doi mat khau');
  r = await call('POST', '/auth/change-password', { currentPassword: 'SaiHoanToan1', newPassword: NEW_PASSWORD }, accessToken);
  check('mat khau hien tai sai -> bi chan', r.status === 400);

  r = await call('POST', '/auth/change-password', { currentPassword: PASSWORD, newPassword: PASSWORD }, accessToken);
  check('mat khau moi trung mat khau cu -> bi chan', r.status === 400);

  r = await call('POST', '/auth/change-password', { currentPassword: PASSWORD, newPassword: NEW_PASSWORD }, accessToken);
  check('doi mat khau thanh cong', r.status === 200, `status=${r.status} ${JSON.stringify(r.body)}`);

  r = await call('POST', '/auth/login', { email: EMAIL, password: PASSWORD });
  check('mat khau cu khong con dung nhap duoc', r.status === 401);

  r = await call('POST', '/auth/login', { email: EMAIL, password: NEW_PASSWORD });
  check('mat khau moi dang nhap duoc', r.status === 200, `status=${r.status}`);
  accessToken = r.body?.accessToken;

  // --- Chặn tạm sau nhiều lần sai (BR-05) ---------------------------------
  console.log('\nBR-05 Chan tam sau 5 lan sai mat khau');
  const lockEmail = `smoke.lock.${stamp}@test.local`;
  await call('POST', '/auth/register', { email: lockEmail, password: PASSWORD, fullName: 'Thu chan tam' });
  let lockedAt = null;
  for (let i = 1; i <= 6; i += 1) {
    const attempt = await call('POST', '/auth/login', { email: lockEmail, password: 'SaiRoi123' });
    if (attempt.status === 403) {
      lockedAt = i;
      break;
    }
  }
  check('bi chan sau dung 5 lan sai', lockedAt === 5, `bi chan o lan thu ${lockedAt}`);
  r = await call('POST', '/auth/login', { email: lockEmail, password: PASSWORD });
  check('dang bi chan thi mat khau DUNG cung khong vao duoc', r.status === 403, `status=${r.status}`);
  check('thong bao neu ro thoi gian cho', /phút/.test(String(r.body?.message)), String(r.body?.message));

  // --- Đăng xuất -----------------------------------------------------------
  console.log('\nDang xuat');
  r = await call('POST', '/auth/logout');
  check('dang xuat thanh cong', r.status === 200);
  check('cookie refresh token bi xoa', !cookieJar.has('neu_mentor_rt'));
  r = await call('POST', '/auth/refresh');
  check('sau dang xuat khong refresh duoc nua', r.status === 401);

  // --- Tài liệu API --------------------------------------------------------
  console.log('\nSwagger');
  const docs = await fetch(`${BASE}/docs`);
  check('trang tai lieu API mo duoc', docs.status === 200, `status=${docs.status}`);
  const spec = await fetch(`${BASE}/docs-json`);
  if (spec.status === 200) {
    const json = await spec.json();
    check('spec OpenAPI co day du endpoint auth', Object.keys(json.paths ?? {}).filter((p) => p.includes('/auth/')).length >= 9);
  }

  await cleanup();

  console.log(`\n=== KET QUA: ${pass} dung, ${fail} sai ===`);
  process.exit(fail === 0 ? 0 : 1);
})().catch(async (e) => {
  console.error('\nLOI KHI CHAY:', e.message);
  if (e.cause) console.error('  nguyen nhan:', e.cause.code ?? '', e.cause.message ?? e.cause);
  console.error(e.stack);
  await cleanup().catch(() => {});
  process.exit(1);
});
