/**
 * Kiểm thử danh mục và hồ sơ Mentee (M-03, M-05) qua HTTP thật.
 *
 * Chạy:  node scripts/smoke-profile.js
 * Yêu cầu: backend đang chạy.
 */
require('dotenv/config');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const EMAIL = `smoke.profile.${Date.now()}@test.local`;
const PASSWORD = 'MatKhau123';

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

let token = null;

async function call(method, path, body) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, {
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

async function cleanup() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query(
    "delete from users where email like 'smoke.profile.%@test.local'",
  );
  console.log(`\nDa don ${r.rowCount} tai khoan thu nghiem.`);
  await c.end();
}

(async () => {
  console.log(`=== Kiem thu danh muc va ho so Mentee ===\n${BASE}\n`);

  // --- Danh mục ------------------------------------------------------------
  console.log('M-05 Danh muc');
  let r = await call('GET', '/catalog');
  check('doc duoc danh muc khi CHUA dang nhap (cong khai)', r.status === 200);
  check('co 20 linh vuc', r.body?.fields?.length === 20, `${r.body?.fields?.length}`);
  check('co 25 ky nang', r.body?.skills?.length === 25, `${r.body?.skills?.length}`);
  check('co 20 chuyen nganh', r.body?.majors?.length === 20, `${r.body?.majors?.length}`);
  check(
    'sap xep theo sortOrder, muc dau la "Dinh huong nghe nghiep"',
    r.body?.fields?.[0]?.name === 'Định hướng nghề nghiệp',
    r.body?.fields?.[0]?.name,
  );
  const catalog = r.body;

  // --- Chưa đăng nhập thì không xem được hồ sơ -----------------------------
  console.log('\nPhan quyen');
  r = await call('GET', '/me/profile');
  check('chua dang nhap -> 401', r.status === 401, `status=${r.status}`);

  // --- Tạo tài khoản -------------------------------------------------------
  r = await call('POST', '/auth/register', {
    email: EMAIL,
    password: PASSWORD,
    fullName: 'Nguyen Thi Mentee',
  });
  token = r.body?.accessToken;
  check('tao tai khoan thu nghiem', r.status === 201 && Boolean(token));

  // --- Hồ sơ ban đầu -------------------------------------------------------
  console.log('\nM-03 Ho so ban dau');
  r = await call('GET', '/me/profile');
  check('doc duoc ho so', r.status === 200, `status=${r.status}`);
  check('ho so moi co cac truong rong', r.body?.bio === null && r.body?.major === null);
  check('BR-13 khoa va chuyen nganh khong bat buoc', r.body?.cohortYear === null);
  check('so buoi hoan thanh = 0', r.body?.completedSessionCount === 0);
  check('muc hoan thien = 0%', r.body?.completeness === 0, `${r.body?.completeness}`);
  check('vai tro MENTEE', r.body?.roles?.join() === 'MENTEE');

  // --- Cập nhật ------------------------------------------------------------
  console.log('\nM-03 Cap nhat ho so');
  const majorId = catalog.majors.find((m) => m.name === 'Kế toán')?.id;
  const fieldIds = catalog.fields.slice(0, 3).map((f) => f.id);
  const skillIds = catalog.skills.slice(0, 4).map((s) => s.id);

  r = await call('PATCH', '/me/profile', {
    fullName: '  Nguyen   Thi   Mentee  ',
    cohortYear: 65,
    majorId,
    bio: 'Em la sinh vien khoa 65 chuyen nganh Ke toan, dang tim hieu ve nghe kiem toan va muon biet lo trinh phat trien.',
    goals: 'Hieu ro cong viec kiem toan vien va cach chuan bi cho ky thuc tap nam 4.',
    fieldIds,
    skillIds,
  });
  check('cap nhat thanh cong', r.status === 200, `status=${r.status} ${JSON.stringify(r.body)}`);
  check('ho ten duoc chuan hoa khoang trang', r.body?.fullName === 'Nguyen Thi Mentee', r.body?.fullName);
  check('luu dung khoa', r.body?.cohortYear === 65);
  check('luu dung chuyen nganh', r.body?.major?.name === 'Kế toán');
  check('luu dung 3 linh vuc quan tam', r.body?.interests?.length === 3);
  check('luu dung 4 ky nang', r.body?.skills?.length === 4);
  check(
    'muc hoan thien tang len 90% (thieu 10% cua anh dai dien)',
    r.body?.completeness === 90,
    `${r.body?.completeness}`,
  );

  // --- Cập nhật từng phần --------------------------------------------------
  console.log('\nCap nhat tung phan');
  r = await call('PATCH', '/me/profile', { bio: 'Doi rieng phan gioi thieu.' });
  check('chi gui bio -> cac truong khac giu nguyen', r.body?.cohortYear === 65 && r.body?.major?.name === 'Kế toán');
  check('bio da doi', r.body?.bio === 'Doi rieng phan gioi thieu.');
  check('linh vuc giu nguyen khi khong gui', r.body?.interests?.length === 3);

  r = await call('PATCH', '/me/profile', { fieldIds: [] });
  check('gui mang rong -> xoa het linh vuc', r.body?.interests?.length === 0);

  r = await call('PATCH', '/me/profile', { cohortYear: null, majorId: null });
  check('gui null -> xoa khoa va chuyen nganh', r.body?.cohortYear === null && r.body?.major === null);

  // --- Kiểm tra dữ liệu vào ------------------------------------------------
  console.log('\nKiem tra du lieu vao');
  r = await call('PATCH', '/me/profile', { cohortYear: 5 });
  check('khoa khong hop le -> bi chan', r.status === 400, `status=${r.status}`);

  r = await call('PATCH', '/me/profile', { bio: 'x'.repeat(1001) });
  check('BR-12 gioi thieu qua 1000 ky tu -> bi chan', r.status === 400);

  r = await call('PATCH', '/me/profile', {
    majorId: '00000000-0000-4000-8000-000000000000',
  });
  check('chuyen nganh khong ton tai -> bi chan', r.status === 400, `${r.body?.message}`);

  r = await call('PATCH', '/me/profile', { fullName: '' });
  check('ho ten rong -> bi chan', r.status === 400);

  r = await call('PATCH', '/me/profile', { fieldIds: catalog.fields.map((f) => f.id) });
  check('chon qua 10 linh vuc -> bi chan', r.status === 400, `status=${r.status}`);

  r = await call('PATCH', '/me/profile', { thamSoLa: 'abc' });
  check('gui truong la -> bi chan (whitelist)', r.status === 400);

  await cleanup();
  console.log(`\n=== KET QUA: ${pass} dung, ${fail} sai ===`);
  process.exit(fail === 0 ? 0 : 1);
})().catch(async (e) => {
  console.error('\nLOI KHI CHAY:', e.message);
  await cleanup().catch(() => {});
  process.exit(1);
});
