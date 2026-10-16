/**
 * Kiểm thử tìm kiếm và chi tiết Mentor (M-06, M-07) qua HTTP thật.
 *
 * Chạy:  node scripts/smoke-mentors.js
 * Yêu cầu: backend đang chạy và đã seed dữ liệu mẫu (npm run db:seed).
 *
 * Script chỉ ĐỌC, không tạo hay xóa dữ liệu nào.
 */
require('dotenv/config');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;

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

const get = async (path) => {
  const r = await fetch(BASE + path);
  let body = null;
  try {
    body = await r.json();
  } catch {
    /* rỗng */
  }
  return { status: r.status, body };
};

(async () => {
  console.log(`=== Kiem thu tim kiem Mentor (M-06, M-07) ===\n${BASE}\n`);

  const catalog = (await get('/catalog')).body;
  const field = (name) => catalog.fields.find((f) => f.name === name);
  const skill = (name) => catalog.skills.find((s) => s.name === name);
  const major = (name) => catalog.majors.find((m) => m.name === name);

  // --- Danh sách cơ bản ----------------------------------------------------
  console.log('M-06 Danh sach co ban');
  let r = await get('/mentors');
  check('doc duoc khi CHUA dang nhap (cong khai)', r.status === 200);
  check('co 12 mentor', r.body?.total === 12, `total=${r.body?.total}`);
  check('20 mentor moi trang (BR-22)', r.body?.pageSize === 20);
  check('the mentor co day du truong', Boolean(r.body?.items?.[0]?.headline && r.body?.items?.[0]?.mentorType));
  check('the mentor co so chu de dang nhan', typeof r.body?.items?.[0]?.topicCount === 'number');

  const all = r.body.items;

  // BR-23 · mentor dưới 3 đánh giá thì ratingAvg = null
  const few = all.filter((m) => m.ratingCount > 0 && m.ratingCount < 3);
  check(
    `BR-23 mentor duoi 3 danh gia khong cong bo diem (${few.length} mentor)`,
    few.length > 0 && few.every((m) => m.ratingAvg === null),
    few.map((m) => `${m.ratingCount} danh gia -> ${m.ratingAvg}`).join('; '),
  );
  const enough = all.filter((m) => m.ratingCount >= 3);
  check(
    `mentor du 3 danh gia thi co diem (${enough.length} mentor)`,
    enough.length > 0 && enough.every((m) => typeof m.ratingAvg === 'number'),
  );

  // --- Sắp xếp -------------------------------------------------------------
  console.log('\nSap xep (BR-21)');
  const ratings = all.map((m) => m.ratingAvg);
  const withRating = ratings.filter((x) => x !== null);
  check(
    'mac dinh: diem giam dan',
    withRating.every((v, i) => i === 0 || withRating[i - 1] >= v),
    withRating.join(' '),
  );
  check(
    'mentor chua co diem nam CUOI danh sach',
    ratings.indexOf(null) === -1 || ratings.indexOf(null) >= withRating.length,
    `vi tri null dau tien = ${ratings.indexOf(null)}, so mentor co diem = ${withRating.length}`,
  );

  r = await get('/mentors?sort=sessions');
  const sessions = r.body.items.map((m) => m.completedSessionCount);
  check(
    'sort=sessions: so buoi giam dan',
    sessions.every((v, i) => i === 0 || sessions[i - 1] >= v),
    sessions.join(' '),
  );

  r = await get('/mentors?sort=newest');
  check('sort=newest chay duoc', r.status === 200 && r.body.items.length === 12);

  // --- Lọc -----------------------------------------------------------------
  console.log('\nLoc');
  r = await get(`/mentors?fieldIds=${field('Marketing').id}`);
  check(
    'loc theo linh vuc Marketing',
    r.body.total >= 1 && r.body.total < 12,
    `total=${r.body.total}`,
  );

  const twoFields = `${field('Marketing').id},${field('Nhân sự').id}`;
  const two = await get(`/mentors?fieldIds=${twoFields}`);
  const one = await get(`/mentors?fieldIds=${field('Marketing').id}`);
  check(
    'hai linh vuc = "co it nhat mot trong hai", nen ket qua nhieu hon',
    two.body.total > one.body.total,
    `${two.body.total} vs ${one.body.total}`,
  );

  r = await get(`/mentors?skillIds=${skill('SQL').id}`);
  check('loc theo ky nang SQL', r.body.total >= 2, `total=${r.body.total}`);

  r = await get(`/mentors?majorId=${major('Marketing').id}`);
  check('loc theo chuyen nganh', r.body.total >= 1, `total=${r.body.total}`);

  r = await get('/mentors?mentorTypes=LECTURER');
  check(
    'loc theo loai mentor LECTURER',
    r.body.total === 2 && r.body.items.every((m) => m.mentorType === 'LECTURER'),
    `total=${r.body.total}`,
  );

  r = await get('/mentors?mentorTypes=STUDENT,LECTURER');
  check('loc nhieu loai mentor', r.body.total === 4, `total=${r.body.total}`);

  r = await get('/mentors?minYears=5');
  check(
    'loc theo so nam kinh nghiem >= 5',
    r.body.items.every((m) => m.yearsExperience >= 5),
    r.body.items.map((m) => m.yearsExperience).join(' '),
  );

  r = await get('/mentors?minRating=5');
  check(
    'loc theo diem >= 5: chi mentor du 3 danh gia va diem 5',
    r.body.items.every((m) => m.ratingAvg >= 5 && m.ratingCount >= 3),
    `total=${r.body.total}`,
  );

  r = await get('/mentors?mode=OFFLINE');
  check(
    'loc hinh thuc OFFLINE: chi mentor nhan OFFLINE hoac BOTH',
    r.body.items.every((m) => ['OFFLINE', 'BOTH'].includes(m.acceptedMode)),
    r.body.items.map((m) => m.acceptedMode).join(' '),
  );

  r = await get('/mentors?q=VPBank');
  check('tim theo tu khoa cong ty', r.body.total >= 1, `total=${r.body.total}`);
  r = await get('/mentors?q=business analyst');
  check(
    'tim khong phan biet chu hoa thuong trong tieu de',
    r.body.total >= 1,
    `total=${r.body.total}`,
  );
  r = await get('/mentors?q=Minh Anh');
  check('tim theo ho ten', r.body.total >= 1, `total=${r.body.total}`);
  r = await get('/mentors?q=khongtontaigi');
  check('tu khoa khong khop -> 0 ket qua', r.body.total === 0);

  const combined = await get(
    `/mentors?fieldIds=${field('Định hướng nghề nghiệp').id}&minYears=3&mode=ONLINE&sort=rating`,
  );
  check(
    'ket hop nhieu bo loc',
    combined.status === 200 &&
      combined.body.items.every(
        (m) => m.yearsExperience >= 3 && ['ONLINE', 'BOTH'].includes(m.acceptedMode),
      ),
    `total=${combined.body.total}`,
  );

  // --- Phân trang ----------------------------------------------------------
  console.log('\nPhan trang');
  r = await get('/mentors?page=1');
  check('trang 1 tra ve 12 mentor', r.body.items.length === 12);
  check('totalPages = 1 khi chi co 12 mentor', r.body.totalPages === 1);
  r = await get('/mentors?page=2');
  check('trang 2 rong', r.body.items.length === 0 && r.body.page === 2);

  // --- Kiểm tra dữ liệu vào ------------------------------------------------
  console.log('\nKiem tra du lieu vao');
  r = await get('/mentors?mentorTypes=KHONG_TON_TAI');
  check('loai mentor khong hop le -> bi chan', r.status === 400);
  r = await get('/mentors?minRating=9');
  check('diem ngoai khoang 1-5 -> bi chan', r.status === 400);
  r = await get('/mentors?fieldIds=khong-phai-uuid');
  check('ma linh vuc khong phai UUID -> bi chan', r.status === 400);
  r = await get('/mentors?page=0');
  check('page = 0 -> bi chan', r.status === 400);
  r = await get('/mentors?thamSoLa=abc');
  check('tham so la -> bi chan (whitelist)', r.status === 400);

  // --- Chi tiết Mentor -----------------------------------------------------
  console.log('\nM-07 Chi tiet Mentor');
  const target = all.find((m) => m.ratingCount >= 3);
  r = await get(`/mentors/${target.id}`);
  check('doc duoc chi tiet khi chua dang nhap', r.status === 200);
  const d = r.body;
  check('co gioi thieu ban than', typeof d.bio === 'string' && d.bio.length > 50);
  check('co danh sach kinh nghiem', d.experiences?.length >= 1);
  check('kinh nghiem sap xep moi nhat truoc', d.experiences.every((e, i) => i === 0 || d.experiences[i - 1].startDate >= e.startDate));
  check('co chu de ho tro', d.topics?.length >= 1);
  check('co linh vuc va ky nang', d.fields?.length >= 1 && d.skills?.length >= 1);
  // BR-25 · Kiem theo QUY TAC (boi so 15, trong 30-120) chu khong theo mot danh
  // sach ghi cung — Mentor duoc phep chon 7 muc, liet ke tay la se lac hau
  check(
    'co dieu kien dat lich: thoi luong',
    d.sessionDurationMinutes >= 30 &&
      d.sessionDurationMinutes <= 120 &&
      d.sessionDurationMinutes % 15 === 0,
    `${d.sessionDurationMinutes} phut`,
  );
  check('co dieu kien dat lich: hinh thuc', ['ONLINE', 'OFFLINE', 'BOTH'].includes(d.acceptedMode));
  check('cho biet mentor da khai lich ranh chua', typeof d.hasAvailability === 'boolean');
  check('co phan bo so sao', typeof d.ratingBreakdown?.star5 === 'number');
  check(
    'tong phan bo = tong so danh gia',
    Object.values(d.ratingBreakdown).reduce((a, b) => a + b, 0) === d.ratingCount,
    `${JSON.stringify(d.ratingBreakdown)} vs ${d.ratingCount}`,
  );
  check('co toi da 5 danh gia moi nhat', d.recentReviews.length > 0 && d.recentReviews.length <= 5);
  check('danh gia co ten nguoi danh gia va chu de', Boolean(d.recentReviews[0]?.menteeName && d.recentReviews[0]?.topicText));

  r = await get('/mentors/00000000-0000-4000-8000-000000000000');
  check('mentor khong ton tai -> 404', r.status === 404);
  r = await get('/mentors/khong-phai-uuid');
  check('ma khong phai UUID -> bi chan', r.status === 400);

  // Mentor chưa được duyệt không xuất hiện: tài khoản admin có hồ sơ mentor
  // chưa khai nên không nằm trong danh sách
  check(
    'chi mentor ACTIVE xuat hien (BR-20)',
    all.length === 12,
    `co ${all.length} mentor trong danh sach`,
  );

  // --- Danh sách đánh giá --------------------------------------------------
  console.log('\nUC-13 Danh sach danh gia');
  r = await get(`/mentors/${target.id}/reviews`);
  check('doc duoc danh sach danh gia', r.status === 200);
  // BR-80 · 20 ban ghi moi trang, giong moi danh sach khac trong he thong
  check('20 danh gia moi trang (BR-80)', r.body.pageSize === 20);
  check('tong so khop voi ratingCount', r.body.total === target.ratingCount, `${r.body.total} vs ${target.ratingCount}`);
  check(
    'sap xep moi nhat truoc',
    r.body.items.every((x, i) => i === 0 || r.body.items[i - 1].createdAt >= x.createdAt),
  );
  check('so sao trong khoang 1-5', r.body.items.every((x) => x.rating >= 1 && x.rating <= 5));

  console.log(`\n=== KET QUA: ${pass} dung, ${fail} sai ===`);
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => {
  console.error('\nLOI KHI CHAY:', e.message);
  process.exit(1);
});
