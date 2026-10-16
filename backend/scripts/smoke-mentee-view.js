/**
 * Kiểm thử quyền xem hồ sơ Mentee (UC-06b, BR-13b) qua HTTP thật.
 *
 * Chạy:  node scripts/smoke-mentee-view.js
 * Yêu cầu: backend đang chạy, và đã nạp dữ liệu mẫu (prisma/seed-demo.ts).
 *
 * Script này CHỈ ĐỌC — không tạo, không sửa, không xóa dữ liệu nào. Nó lấy sẵn
 * một cặp Mentor–Mentee đã có buổi hẹn trong dữ liệu mẫu, và một Mentor chưa
 * từng gặp Mentee đó, rồi kiểm bốn nhóm người xem khác nhau.
 */
require('dotenv/config');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const DEMO_PASSWORD = 'MatKhau123';
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? 'admin@neu-mentor.local';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@12345';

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

async function call(method, path, body, token) {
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

async function login(email, password) {
  const r = await call('POST', '/auth/login', { email, password });
  if (r.status !== 200) {
    throw new Error(`Khong dang nhap duoc ${email}: ${r.status}`);
  }
  return r.body.accessToken;
}

(async () => {
  console.log(`=== Kiem thu quyen xem ho so Mentee (UC-06b) ===\n${BASE}\n`);

  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  try {
    // --- Chuẩn bị: lấy sẵn các mã từ dữ liệu mẫu ---------------------------

    const pair = await db.query(`
      select mu.email as mentor_email, mu.id as mentor_id,
             eu.email as mentee_email, eu.id as mentee_id,
             count(*)::int as so_buoi
        from mentoring_sessions s
        join users mu on mu.id = s.mentor_id
        join users eu on eu.id = s.mentee_id
       where mu.email like '%@demo.neu-mentor.local'
         and eu.email like '%@demo.neu-mentor.local'
       group by mu.email, mu.id, eu.email, eu.id
       order by so_buoi desc
       limit 1
    `);

    if (pair.rows.length === 0) {
      console.log(
        'Khong co cap Mentor-Mentee nao co buoi hen trong du lieu mau.\n' +
          'Chay truoc: npx tsx prisma/seed-demo.ts',
      );
      process.exit(1);
    }

    const { mentor_email, mentee_email, mentee_id, so_buoi } = pair.rows[0];

    // Một Mentor khác, CHƯA từng có buổi nào với Mentee này
    const stranger = await db.query(
      `
      select u.email
        from users u
        join mentor_profiles mp on mp.user_id = u.id
       where u.email like '%@demo.neu-mentor.local'
         and not exists (
           select 1 from mentoring_sessions s
            where s.mentor_id = u.id and s.mentee_id = $1
         )
       limit 1
    `,
      [mentee_id],
    );

    if (stranger.rows.length === 0) {
      console.log('Khong tim duoc Mentor chua tung gap Mentee nay. Bo qua ca 403.');
    }

    console.log(`Mentee duoc xem   : ${mentee_email}`);
    console.log(`Mentor co ${so_buoi} buoi : ${mentor_email}`);
    if (stranger.rows.length > 0) {
      console.log(`Mentor chua tung gap: ${stranger.rows[0].email}`);
    }

    // --- Chưa đăng nhập ----------------------------------------------------

    section('Chua dang nhap');
    let r = await call('GET', `/mentees/${mentee_id}`);
    check('khong co token -> 401', r.status === 401, `status=${r.status}`);

    // --- Mentor đã có buổi hẹn --------------------------------------------

    section('Mentor DA co buoi hen voi Mentee nay');
    const mentorToken = await login(mentor_email, DEMO_PASSWORD);
    r = await call('GET', `/mentees/${mentee_id}`, undefined, mentorToken);

    check('xem duoc ho so -> 200', r.status === 200, `status=${r.status}`);
    check('viewerRelation = MENTOR', r.body?.viewerRelation === 'MENTOR');
    check(
      'dem dung so buoi giua hai nguoi',
      r.body?.sessionCountWithViewer === so_buoi,
      `tra ve ${r.body?.sessionCountWithViewer}, mong doi ${so_buoi}`,
    );

    // BR-13b · Email được trả về để hai bên liên lac truc tiep
    check(
      'CO email cua Mentee',
      r.body?.email === mentee_email,
      `email=${r.body?.email}`,
    );

    // Những trường chỉ có nghĩa với chính chủ thì KHONG duoc ro ri
    check(
      'KHONG tra ve muc hoan thien ho so',
      r.body?.completeness === undefined,
      `completeness=${r.body?.completeness}`,
    );
    check(
      'KHONG tra ve trang thai xac thuc email',
      r.body?.emailVerified === undefined,
    );

    // Nội dung hồ sơ Mentee đã khai — đây chính là thứ truoc day khong ai xem duoc
    check('co truong gioi thieu (bio)', 'bio' in (r.body ?? {}));
    check('co truong muc tieu (goals)', 'goals' in (r.body ?? {}));
    check('co danh sach linh vuc quan tam', Array.isArray(r.body?.interests));
    check('co danh sach ky nang', Array.isArray(r.body?.skills));
    check('co khoa va chuyen nganh', 'cohortYear' in (r.body ?? {}) && 'major' in (r.body ?? {}));
    check('co ngay tham gia', typeof r.body?.joinedAt === 'string');

    // --- Mentor chưa từng gặp Mentee này -----------------------------------

    if (stranger.rows.length > 0) {
      section('Mentor CHUA tung co buoi hen voi Mentee nay');
      const strangerToken = await login(stranger.rows[0].email, DEMO_PASSWORD);
      r = await call('GET', `/mentees/${mentee_id}`, undefined, strangerToken);
      check('bi tu choi -> 403', r.status === 403, `status=${r.status}`);
      check(
        'thong bao noi ro ly do',
        /da dat lich voi ban|đã đặt lịch với bạn/i.test(r.body?.message ?? ''),
        r.body?.message,
      );
    }

    // --- Mentee khac (khong phai Mentor, khong phai Admin) -----------------

    section('Mentee khac');
    const otherMentee = await db.query(
      `
      select u.email from users u
       where u.email like '%@demo.neu-mentor.local'
         and u.id <> $1
         and not exists (select 1 from mentor_profiles mp where mp.user_id = u.id)
       limit 1
    `,
      [mentee_id],
    );

    if (otherMentee.rows.length > 0) {
      const otherToken = await login(otherMentee.rows[0].email, DEMO_PASSWORD);
      r = await call('GET', `/mentees/${mentee_id}`, undefined, otherToken);
      check('Mentee khong xem duoc ho so Mentee khac -> 403', r.status === 403,
        `status=${r.status}`);
    }

    // --- Admin -------------------------------------------------------------

    section('Quan tri vien');
    const adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
    r = await call('GET', `/mentees/${mentee_id}`, undefined, adminToken);

    check('xem duoc bat ky ai -> 200', r.status === 200, `status=${r.status}`);
    check('viewerRelation = ADMIN', r.body?.viewerRelation === 'ADMIN');
    check(
      'sessionCountWithViewer = 0 (khong co nghia voi Admin)',
      r.body?.sessionCountWithViewer === 0,
      `${r.body?.sessionCountWithViewer}`,
    );
    check('Admin cung thay email', r.body?.email === mentee_email);

    // --- Dữ liệu vào không hợp lệ -----------------------------------------

    section('Du lieu vao khong hop le');
    r = await call('GET', '/mentees/khong-phai-uuid', undefined, adminToken);
    check('ma khong phai UUID -> 400', r.status === 400, `status=${r.status}`);

    r = await call(
      'GET',
      '/mentees/00000000-0000-4000-8000-000000000000',
      undefined,
      adminToken,
    );
    check('nguoi dung khong ton tai -> 404', r.status === 404, `status=${r.status}`);
  } finally {
    await db.end();
  }

  console.log(`\n=== Ket qua: ${pass} dung, ${fail} sai ===`);
  console.log('Script chi doc, khong thay doi du lieu nao.');
  if (fail > 0) process.exit(1);
})();
