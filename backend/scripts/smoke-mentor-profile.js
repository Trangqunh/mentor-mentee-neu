/**
 * Kiểm thử hồ sơ Mentor (M-04) qua HTTP thật.
 *
 * Chạy:  node scripts/smoke-mentor-profile.js
 * Yêu cầu: backend đang chạy.
 */
require('dotenv/config');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const EMAIL = `smoke.mentor.${Date.now()}@test.local`;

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
    "delete from users where email like 'smoke.mentor.%@test.local'",
  );
  console.log(`\nDa don ${r.rowCount} tai khoan thu nghiem.`);
  await c.end();
}

(async () => {
  console.log(`=== Kiem thu ho so Mentor (M-04) ===\n${BASE}\n`);

  const catalog = (await call('GET', '/catalog')).body;
  const majorId = catalog.majors.find((m) => m.name === 'Kế toán')?.id;
  const fieldIds = catalog.fields.slice(0, 2).map((f) => f.id);
  const skillIds = catalog.skills.slice(0, 3).map((s) => s.id);

  // --- Chưa đăng nhập -----------------------------------------------------
  let r = await call('GET', '/me/mentor-profile');
  check('chua dang nhap -> 401', r.status === 401, `status=${r.status}`);

  r = await call('POST', '/auth/register', {
    email: EMAIL,
    password: 'MatKhau123',
    fullName: 'Tran Van Mentor',
  });
  token = r.body?.accessToken;
  check('tao tai khoan (chi co vai tro MENTEE)', r.body?.user?.roles?.join() === 'MENTEE');

  // --- Hồ sơ chưa tồn tại --------------------------------------------------
  console.log('\nHo so chua khai');
  r = await call('GET', '/me/mentor-profile');
  check('MENTEE van doc duoc ho so Mentor (can cho BR-14)', r.status === 200, `status=${r.status}`);
  check('exists = false khi chua khai', r.body?.exists === false);
  check('trang thai mac dinh DRAFT', r.body?.status === 'DRAFT');
  check('chua du dieu kien gui don', r.body?.eligibility?.isComplete === false);
  check('checklist co 7 dieu kien', Object.keys(r.body?.eligibility ?? {}).length === 8);

  // --- Cập nhật thông tin chung -------------------------------------------
  console.log('\nCap nhat thong tin chung');
  r = await call('PATCH', '/me/mentor-profile', {
    mentorType: 'ALUMNI',
    headline: 'Business Analyst tại VPBank',
    bio: 'Toi la cuu sinh vien khoa 62 nganh He thong thong tin quan ly, hien lam Business Analyst tai VPBank. Toi muon ho tro cac ban sinh vien hieu ro nghe BA va lo trinh vao nghe.',
    yearsExperience: 3,
    currentPosition: 'Business Analyst',
    company: 'VPBank',
    majorId,
    cohortYear: 62,
    fieldIds,
    skillIds,
  });
  check('cap nhat thanh cong', r.status === 200, `status=${r.status} ${JSON.stringify(r.body?.message)}`);
  check('exists = true sau khi luu lan dau', r.body?.exists === true);
  check('van o trang thai DRAFT (chua duyet)', r.body?.status === 'DRAFT');
  check('luu dung loai mentor', r.body?.mentorType === 'ALUMNI');
  check('luu dung 2 linh vuc', r.body?.fields?.length === 2);
  check('luu dung 3 ky nang', r.body?.skills?.length === 3);
  check('BR-23 chua co danh gia -> ratingAvg = null', r.body?.ratingAvg === null);
  check('checklist: da co loai mentor', r.body?.eligibility?.hasMentorType === true);
  check('checklist: da co tieu de', r.body?.eligibility?.hasHeadline === true);
  check('checklist: gioi thieu du 100 ky tu', r.body?.eligibility?.hasBio === true);
  check('checklist: chua co kinh nghiem', r.body?.eligibility?.hasExperience === false);
  check('chua du dieu kien vi thieu kinh nghiem va chu de', r.body?.eligibility?.isComplete === false);

  // --- Kinh nghiệm ---------------------------------------------------------
  console.log('\nKinh nghiem');
  r = await call('POST', '/me/mentor-profile/experiences', {
    type: 'WORK',
    organization: 'VPBank',
    title: 'Business Analyst',
    startDate: '2023-06-01',
    description: 'Phan tich nghiep vu cho khoi ngan hang so.',
  });
  check('them kinh nghiem lam viec', r.status === 201, `status=${r.status}`);
  check('de trong ngay ket thuc = dang lam (BR-15)', r.body?.experiences?.[0]?.endDate === null);
  const expId = r.body?.experiences?.[0]?.id;

  r = await call('POST', '/me/mentor-profile/experiences', {
    type: 'EDUCATION',
    organization: 'Dai hoc Kinh te Quoc dan',
    title: 'He thong thong tin quan ly',
    startDate: '2020-09-01',
    endDate: '2024-06-30',
  });
  check('them kinh nghiem hoc tap', r.status === 201);
  check('co 2 kinh nghiem, sap xep moi nhat truoc', r.body?.experiences?.length === 2 && r.body?.experiences?.[0]?.startDate === '2023-06-01');

  r = await call('POST', '/me/mentor-profile/experiences', {
    type: 'WORK',
    organization: 'X',
    title: 'Y',
    startDate: '2024-01-01',
    endDate: '2023-01-01',
  });
  check('BR-15 ngay bat dau sau ngay ket thuc -> bi chan', r.status === 400, `status=${r.status}`);

  r = await call('PATCH', `/me/mentor-profile/experiences/${expId}`, {
    type: 'WORK',
    organization: 'VPBank',
    title: 'Senior Business Analyst',
    startDate: '2023-06-01',
  });
  check('sua kinh nghiem', r.status === 200 && r.body?.experiences?.some((e) => e.title === 'Senior Business Analyst'));

  r = await call('PATCH', '/me/mentor-profile/experiences/00000000-0000-4000-8000-000000000000', {
    type: 'WORK',
    organization: 'X',
    title: 'Y',
    startDate: '2023-01-01',
  });
  check('sua kinh nghiem khong thuoc ve minh -> 404', r.status === 404, `status=${r.status}`);

  // --- Chủ đề --------------------------------------------------------------
  console.log('\nChu de co the ho tro');
  r = await call('POST', '/me/mentor-profile/topics', {
    title: 'Dinh huong nghe nghiep Business Analyst',
    fieldId: fieldIds[0],
    description: 'Ky nang can hoc, cong cu can biet, kinh nghiem tim internship.',
  });
  check('them chu de', r.status === 201, `status=${r.status}`);
  check('chu de mac dinh dang hoat dong', r.body?.topics?.[0]?.isActive === true);
  check('chu de gan dung linh vuc', r.body?.topics?.[0]?.field?.id === fieldIds[0]);
  const topicId = r.body?.topics?.[0]?.id;

  check('DU DIEU KIEN gui don sau khi co du 7 muc', r.body?.eligibility?.isComplete === true, JSON.stringify(r.body?.eligibility));

  // BR-16 · tối đa 10 chủ đề
  for (let i = 2; i <= 10; i += 1) {
    await call('POST', '/me/mentor-profile/topics', { title: `Chu de ${i}` });
  }
  r = await call('GET', '/me/mentor-profile');
  check('da co 10 chu de', r.body?.topics?.length === 10, `${r.body?.topics?.length}`);

  r = await call('POST', '/me/mentor-profile/topics', { title: 'Chu de thu 11' });
  check('BR-16 them chu de thu 11 -> bi chan', r.status === 400, `status=${r.status}`);

  r = await call('PATCH', `/me/mentor-profile/topics/${topicId}`, {
    title: 'Dinh huong nghe BA',
    isActive: false,
  });
  check('an chu de ma khong xoa', r.body?.topics?.find((t) => t.id === topicId)?.isActive === false);

  r = await call('DELETE', `/me/mentor-profile/topics/${topicId}`);
  check('xoa chu de chua dung o buoi hen nao -> xoa han', r.body?.topics?.some((t) => t.id === topicId) === false);

  r = await call('DELETE', `/me/mentor-profile/experiences/${expId}`);
  check('xoa kinh nghiem', r.body?.experiences?.length === 1);

  // --- Kiểm tra dữ liệu vào ------------------------------------------------
  console.log('\nKiem tra du lieu vao');
  r = await call('PATCH', '/me/mentor-profile', { mentorType: 'KHONG_TON_TAI' });
  check('loai mentor khong hop le -> bi chan', r.status === 400);

  r = await call('PATCH', '/me/mentor-profile', { bio: 'x'.repeat(2001) });
  check('BR-12 gioi thieu qua 2000 ky tu -> bi chan', r.status === 400);

  r = await call('PATCH', '/me/mentor-profile', { yearsExperience: -1 });
  check('so nam kinh nghiem am -> bi chan', r.status === 400);

  r = await call('PATCH', '/me/mentor-profile', { fieldIds: catalog.fields.map((f) => f.id) });
  check('chon qua 8 linh vuc mentoring -> bi chan', r.status === 400);

  r = await call('POST', '/me/mentor-profile/topics', { title: '' });
  check('ten chu de rong -> bi chan', r.status === 400);

  r = await call('PATCH', '/me/mentor-profile', { status: 'ACTIVE' });
  check('KHONG the tu dat trang thai ACTIVE (chi Admin duyet moi doi duoc)', r.status === 400, `status=${r.status}`);

  await cleanup();
  console.log(`\n=== KET QUA: ${pass} dung, ${fail} sai ===`);
  process.exit(fail === 0 ? 0 : 1);
})().catch(async (e) => {
  console.error('\nLOI KHI CHAY:', e.message);
  await cleanup().catch(() => {});
  process.exit(1);
});
