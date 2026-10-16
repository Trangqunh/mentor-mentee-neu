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

const CATALOG_LABELS = {
  fields: 'Linh vuc',
  skills: 'Ky nang',
  majors: 'Chuyen nganh',
};

/**
 * Danh mục đang sử dụng, đọc trực tiếp từ database.
 *
 * Dùng ĐÚNG điều kiện và ĐÚNG thứ tự mà `GET /catalog` dùng
 * (`is_active = true`, sắp theo `sort_order` rồi `name`) — xem
 * `src/catalog/catalog.controller.ts`. Hai bên cùng truy vấn một database nên
 * cùng quy tắc so sánh chuỗi, không lo lệch do collation.
 */
async function expectedCatalog() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    // Chạy tuần tự, KHÔNG Promise.all: một `Client` của pg chỉ xử lý được một
    // câu lệnh tại một thời điểm. Gửi song song trên cùng client sẽ bị cảnh báo
    // và sẽ thành lỗi thật ở pg 9.
    const names = async (table) => {
      const r = await c.query(
        `select name from ${table}
          where is_active = true
          order by sort_order asc, name asc`,
      );
      return r.rows.map((x) => x.name);
    };

    return {
      fields: await names('fields'),
      skills: await names('skills'),
      majors: await names('majors'),
    };
  } finally {
    await c.end();
  }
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
  //
  // KHONG khang dinh cung so luong muc (truoc day la 20/25/20).
  //
  // Danh muc la du lieu Admin duoc phep them, sua va ngung su dung (A-07,
  // BR-18, BR-19) — do la chu dich cua thiet ke, khong phai le. Mot assertion
  // ghi cung con so se do ngay khi Admin lam dung quyen cua minh, roi nguoi doc
  // ket qua lai tuong he thong hong. Dem chinh xac mot con so tren du lieu co
  // the sua duoc la assertion sai ve ban chat.
  //
  // Thay vao do doi chieu voi chinh database, dung dieu kien va dung thu tu ma
  // endpoint su dung. Cach nay dung voi moi so luong, va con kiem duoc nhieu
  // hon mot phep dem: no bat duoc ca truong hop endpoint tra ve thieu muc, tra
  // ve lan muc da ngung dung (vi pham BR-19), hoac sap xep sai.
  console.log('M-05 Danh muc');
  let r = await call('GET', '/catalog');
  check('doc duoc danh muc khi CHUA dang nhap (cong khai)', r.status === 200);

  const expected = await expectedCatalog();
  for (const kind of ['fields', 'skills', 'majors']) {
    const got = (r.body?.[kind] ?? []).map((x) => x.name);

    // Kiem khong rong de mot database trong khong lang le di qua bai kiem
    check(`${CATALOG_LABELS[kind]}: khong rong`, got.length > 0, `${got.length} muc`);

    check(
      `${CATALOG_LABELS[kind]}: dung cac muc dang su dung va dung thu tu (BR-19)`,
      got.length === expected[kind].length &&
        got.every((name, i) => name === expected[kind][i]),
      `endpoint tra ve ${got.length} muc, database co ${expected[kind].length} muc dang dung`,
    );
  }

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
