/**
 * Kiểm thử đánh giá Mentor (M-13, UC-24) qua HTTP thật.
 *
 * Chạy:  node scripts/smoke-review.js
 * Yêu cầu: backend đang chạy và đã seed dữ liệu mẫu (npm run db:seed).
 *
 * Đánh giá chỉ gắn được vào buổi đã hoàn thành, mà buổi hẹn phải cách hiện tại
 * tối thiểu 12 giờ mới đặt được. Script lùi giờ buổi hẹn bằng SQL rồi cho Mentor
 * bấm hoàn thành — không có cách nào khác để kiểm mà không phải chờ hàng chục giờ.
 */
require('dotenv/config');
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const STAMP = Date.now();
const DEMO_PASSWORD = 'MatKhau123';
const MENTOR_EMAIL = 'thuha@demo.neu-mentor.local';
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

const NEEDS = {
  topicText: 'Kiem thu danh gia Mentor',
  goal: 'Minh muon kiem tra day du luong danh gia sau khi buoi hoan thanh.',
  supportContent: 'Day la du lieu thu nghiem tu dong, khong phai yeu cau that.',
};

// --- Tài khoản -------------------------------------------------------------

function readOutbox() {
  const file = path.join(process.cwd(), '.mail-outbox', 'latest.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

async function makeAccount(suffix, fullName, verify = true) {
  const email = `smoke.review.${suffix}.${STAMP}@test.local`;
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

const login = async (email) =>
  (await call('POST', '/auth/login', { email, password: DEMO_PASSWORD })).body
    ?.accessToken ?? null;

let db;
let mentorId;
let mentorToken;

/** Đặt lịch rồi lùi giờ về quá khứ và cho Mentor bấm hoàn thành */
async function completedSession(menteeToken, hoursAgo = 3) {
  const cal = await call(
    'GET',
    `/bookings/calendar?mentorId=${mentorId}`,
    undefined,
    menteeToken,
  );
  const slot = (cal.body?.days ?? [])
    .flatMap((d) => d.slots)
    .find((s) => s.available);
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

  const id = created.body.id;
  await db.query(
    `update mentoring_sessions
        set end_at   = now() - make_interval(mins => $2),
            start_at = now() - make_interval(mins => $2 + 45)
      where id = $1`,
    [id, Math.round(hoursAgo * 60)],
  );

  const done = await call('POST', `/me/sessions/${id}/complete`, {}, mentorToken);
  if (done.status !== 201) {
    throw new Error(`Danh dau hoan thanh loi: ${JSON.stringify(done.body)}`);
  }
  return id;
}

/** Điểm đang lưu trong hồ sơ Mentor */
const storedRating = async () => {
  const r = await db.query(
    'select rating_avg, rating_count from mentor_profiles where user_id = $1',
    [mentorId],
  );
  return {
    avg: r.rows[0].rating_avg === null ? null : Number(r.rows[0].rating_avg),
    count: r.rows[0].rating_count,
  };
};

/** Điểm tính lại từ bảng reviews, dùng để đối chiếu */
const computedRating = async () => {
  const r = await db.query(
    `select count(*)::int as n, avg(rating)::numeric as avg
       from reviews where mentor_id = $1 and is_hidden = false`,
    [mentorId],
  );
  const n = r.rows[0].n;
  return {
    count: n,
    avg: n >= 3 ? Math.round(Number(r.rows[0].avg) * 100) / 100 : null,
  };
};

async function cleanup() {
  const c = db ?? new Client({ connectionString: process.env.DATABASE_URL });
  if (!db) await c.connect();

  const u = await c.query(
    "delete from users where email like 'smoke.review.%@test.local'",
  );
  await c.query(
    `delete from notifications where user_id in (
       select id from users where email like '%@demo.neu-mentor.local'
     ) and created_at >= to_timestamp($1 / 1000.0)`,
    [STAMP],
  );

  // Đưa các cột tính sẵn của Mentor mẫu về đúng dữ liệu thật sau khi xóa đánh
  // giá và buổi hẹn thử nghiệm
  await c.query(
    `update mentor_profiles p
        set rating_count = (
              select count(*) from reviews r
               where r.mentor_id = p.user_id and r.is_hidden = false),
            rating_avg = (
              select case when count(*) >= 3
                          then round(avg(rating)::numeric, 2) else null end
                from reviews r
               where r.mentor_id = p.user_id and r.is_hidden = false),
            completed_session_count = (
              select count(*) from mentoring_sessions s
               where s.mentor_id = p.user_id and s.status = 'COMPLETED')
      where p.user_id in (
        select id from users where email like '%@demo.neu-mentor.local')`,
  );

  console.log(
    `\nDa don ${u.rowCount} tai khoan thu nghiem va dat lai diem cua Mentor mau.`,
  );
  await c.end();
}

(async () => {
  console.log(`=== Kiem thu danh gia Mentor (M-13, UC-24) ===\n${BASE}\n`);

  db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  const m = await call('GET', `/mentors?q=${encodeURIComponent('Lê Thu Hà')}`);
  mentorId = m.body?.items?.find((x) => x.fullName === 'Lê Thu Hà')?.id;
  mentorToken = await login(MENTOR_EMAIL);
  check('tim thay Mentor mau va dang nhap duoc', Boolean(mentorId && mentorToken));
  if (!mentorId || !mentorToken) {
    console.log('\nThieu du lieu mau. Chay: npm run db:seed');
    process.exit(1);
  }

  const A = await makeAccount('a', 'Nguyen Thi Danh Gia');
  const B = await makeAccount('b', 'Nguoi Ngoai Cuoc');
  const U = await makeAccount('u', 'Chua Xac Thuc', false);
  check('tao 3 tai khoan thu nghiem', Boolean(A.id && B.id && U.id));

  // =========================================================================
  section('Xac thuc');
  // =========================================================================

  let r = await call('POST', `/me/sessions/${NON_EXISTENT_ID}/review`, {
    rating: 5,
  });
  check('chua dang nhap -> 401', r.status === 401, `status=${r.status}`);

  r = await call(
    'POST',
    `/me/sessions/${NON_EXISTENT_ID}/review`,
    { rating: 5 },
    U.token,
  );
  check('BR-33 chua xac thuc email -> 403', r.status === 403, `status=${r.status}`);

  r = await call(
    'POST',
    `/me/sessions/${NON_EXISTENT_ID}/review`,
    { rating: 5 },
    A.token,
  );
  check('buoi khong ton tai -> 404', r.status === 404, `status=${r.status}`);

  // =========================================================================
  section('BR-57 Chi danh gia buoi da hoan thanh');
  // =========================================================================

  const calPending = await call(
    'GET',
    `/bookings/calendar?mentorId=${mentorId}`,
    undefined,
    A.token,
  );
  const slotPending = (calPending.body?.days ?? [])
    .flatMap((d) => d.slots)
    .find((s) => s.available);
  await call(
    'POST',
    '/bookings/holds',
    { mentorId, startAt: slotPending.startAt },
    A.token,
  );
  const upcoming = (
    await call(
      'POST',
      '/bookings',
      { mentorId, startAt: slotPending.startAt, mode: 'ONLINE', ...NEEDS },
      A.token,
    )
  ).body;

  r = await call('POST', `/me/sessions/${upcoming.id}/review`, { rating: 5 }, A.token);
  check(
    'buoi chua dien ra -> 400',
    r.status === 400 && /hoan thanh|hoàn thành/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  const sessionId = await completedSession(A.token, 3);
  check('tao duoc mot buoi da hoan thanh de danh gia', Boolean(sessionId));

  r = await call('POST', `/me/sessions/${sessionId}/review`, { rating: 5 }, B.token);
  check(
    'nguoi khac danh gia ho -> 404',
    r.status === 404,
    `status=${r.status}`,
  );

  r = await call(
    'POST',
    `/me/sessions/${sessionId}/review`,
    { rating: 5 },
    mentorToken,
  );
  check(
    'BR-63 Mentor khong danh gia Mentee -> 404',
    r.status === 404,
    `status=${r.status}`,
  );

  // =========================================================================
  section('BR-59 So sao va nhan xet');
  // =========================================================================

  for (const bad of [0, 6, -1, 10]) {
    r = await call('POST', `/me/sessions/${sessionId}/review`, { rating: bad }, A.token);
    check(`so sao ${bad} -> 400`, r.status === 400, `status=${r.status}`);
  }

  r = await call('POST', `/me/sessions/${sessionId}/review`, { rating: 4.5 }, A.token);
  check('so sao khong phai so nguyen -> 400', r.status === 400, `status=${r.status}`);

  r = await call('POST', `/me/sessions/${sessionId}/review`, {}, A.token);
  check('thieu so sao -> 400', r.status === 400);

  r = await call(
    'POST',
    `/me/sessions/${sessionId}/review`,
    { rating: 5, comment: 'a'.repeat(1001) },
    A.token,
  );
  check('nhan xet qua 1000 ky tu -> 400', r.status === 400);

  // =========================================================================
  section('UC-24 Luong chinh');
  // =========================================================================

  const beforeRating = await storedRating();
  const COMMENT = 'Chi Ha tu van rat ro rang, minh biet chinh xac phai lam gi tiep.';

  r = await call(
    'POST',
    `/me/sessions/${sessionId}/review`,
    { rating: 5, comment: COMMENT },
    A.token,
  );
  check('gui danh gia -> 201', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  const review = r.body?.review;
  check('luu dung so sao', review?.rating === 5);
  check('luu dung nhan xet', review?.comment === COMMENT);
  check('danh gia moi chua bi an', review?.isHidden === false);
  check('BR-60 con sua duoc ngay sau khi gui', review?.canEdit === true);

  const editWindow =
    (new Date(review.editableUntil) - new Date(review.createdAt)) / 3_600_000;
  check(
    'BR-60 cua so sua dung 24 gio ke tu luc gui',
    Math.abs(editWindow - 24) < 0.01,
    `${editWindow} gio`,
  );

  // BR-62 · Điểm được tính lại ngay trong cùng giao dịch
  check(
    'BR-62 tra ve diem Mentor sau khi tinh lai',
    typeof r.body?.mentorRating?.ratingCount === 'number',
    JSON.stringify(r.body?.mentorRating),
  );

  const afterRating = await storedRating();
  check(
    'BR-62 so danh gia tang dung 1',
    afterRating.count === beforeRating.count + 1,
    `truoc=${beforeRating.count} sau=${afterRating.count}`,
  );

  let expected = await computedRating();
  check(
    'BR-62 diem luu trong ho so khop voi tinh lai tu bang reviews',
    afterRating.avg === expected.avg && afterRating.count === expected.count,
    `luu=${JSON.stringify(afterRating)} tinh lai=${JSON.stringify(expected)}`,
  );

  // BR-58 · Mỗi buổi tối đa một đánh giá
  r = await call(
    'POST',
    `/me/sessions/${sessionId}/review`,
    { rating: 3 },
    A.token,
  );
  check(
    'BR-58 danh gia lan hai cho cung buoi -> 409',
    r.status === 409,
    `status=${r.status} msg=${r.body?.message}`,
  );

  // =========================================================================
  section('Buoi hen sau khi danh gia');
  // =========================================================================

  r = await call('GET', `/me/sessions/${sessionId}`, undefined, A.token);
  check('buoi hen tra ve kem danh gia', r.body?.review?.rating === 5);
  check('khong danh gia duoc nua', r.body?.canReview === false);
  check('hasReview = true', r.body?.hasReview === true);
  check('Mentee con sua duoc', r.body?.review?.canEdit === true);

  r = await call('GET', `/me/sessions/${sessionId}`, undefined, mentorToken);
  check('Mentor doc duoc noi dung danh gia', r.body?.review?.rating === 5);
  check(
    'Mentor KHONG sua duoc danh gia cua Mentee',
    r.body?.review?.canEdit === false,
  );

  r = await call('GET', '/me/sessions?role=MENTEE&tab=TO_REVIEW', undefined, A.token);
  check(
    'buoi da danh gia roi khoi tab Cho danh gia',
    !r.body.items.some((x) => x.id === sessionId),
  );

  r = await call('GET', '/me/sessions?role=MENTEE&tab=PAST', undefined, A.token);
  check(
    'chuyen sang tab Da qua',
    r.body.items.some((x) => x.id === sessionId),
  );

  // Trang chi tiết Mentor công khai phản ánh đánh giá mới
  r = await call('GET', `/mentors/${mentorId}`);
  check(
    'trang Mentor cong khai cap nhat so danh gia',
    r.body?.ratingCount === afterRating.count,
    `trang=${r.body?.ratingCount} luu=${afterRating.count}`,
  );
  check(
    'danh gia moi xuat hien trong danh sach cong khai',
    (r.body?.recentReviews ?? []).some((x) => x.comment === COMMENT),
  );

  // =========================================================================
  section('BR-60 Sua danh gia trong 24 gio');
  // =========================================================================

  const NEW_COMMENT = 'Minh sua lai nhan xet cho ro y hon mot chut.';
  r = await call(
    'PATCH',
    `/me/reviews/${review.id}`,
    { rating: 4, comment: NEW_COMMENT },
    A.token,
  );
  check('sua duoc danh gia', r.status === 200, `status=${r.status} msg=${r.body?.message}`);
  check('so sao da doi', r.body?.review?.rating === 4);
  check('nhan xet da doi', r.body?.review?.comment === NEW_COMMENT);
  check(
    'BR-60 cua so sua KHONG duoc gia han khi sua',
    r.body?.review?.editableUntil === review.editableUntil,
    `truoc=${review.editableUntil} sau=${r.body?.review?.editableUntil}`,
  );

  const afterEdit = await storedRating();
  expected = await computedRating();
  check(
    'BR-62 diem duoc tinh lai sau khi sua',
    afterEdit.avg === expected.avg,
    `luu=${afterEdit.avg} tinh lai=${expected.avg}`,
  );

  r = await call('PATCH', `/me/reviews/${review.id}`, { rating: 2 }, B.token);
  check('nguoi khac sua ho -> 403', r.status === 403, `status=${r.status}`);

  r = await call('PATCH', `/me/reviews/${NON_EXISTENT_ID}`, { rating: 2 }, A.token);
  check('danh gia khong ton tai -> 404', r.status === 404);

  // Ngoại lệ E3 · quá 24 giờ
  await db.query(
    `update reviews set editable_until = now() - interval '1 hour' where id = $1`,
    [review.id],
  );
  r = await call('PATCH', `/me/reviews/${review.id}`, { rating: 1 }, A.token);
  check(
    'E3 qua 24 gio -> 409 kem giai thich',
    r.status === 409 && /24/.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call('GET', `/me/sessions/${sessionId}`, undefined, A.token);
  check('canEdit chuyen thanh false', r.body?.review?.canEdit === false);
  check('so sao giu nguyen 4, khong bi ghi de', r.body?.review?.rating === 4);

  // =========================================================================
  section('BR-61 Danh gia bi an khong tinh vao diem');
  // =========================================================================

  await db.query('update reviews set is_hidden = true where id = $1', [review.id]);

  // Tạo thêm một buổi và đánh giá để kích hoạt việc tính lại điểm
  const secondSession = await completedSession(A.token, 4);
  r = await call(
    'POST',
    `/me/sessions/${secondSession}/review`,
    { rating: 3, comment: 'Buoi thu hai de kiem tra viec tinh lai diem.' },
    A.token,
  );
  check('danh gia buoi thu hai', r.status === 201, `status=${r.status} msg=${r.body?.message}`);

  const afterHide = await storedRating();
  expected = await computedRating();
  check(
    'BR-61 danh gia bi an khong duoc tinh vao diem',
    afterHide.count === expected.count && afterHide.avg === expected.avg,
    `luu=${JSON.stringify(afterHide)} tinh lai=${JSON.stringify(expected)}`,
  );

  r = await call('GET', `/me/sessions/${sessionId}`, undefined, A.token);
  check(
    'BR-61 chu danh gia van thay danh gia cua minh kem nhan da bi an',
    r.body?.review?.isHidden === true,
    `isHidden=${r.body?.review?.isHidden}`,
  );

  r = await call('GET', `/mentors/${mentorId}`);
  check(
    'BR-61 danh gia bi an khong hien cong khai',
    !(r.body?.recentReviews ?? []).some((x) => x.comment === NEW_COMMENT),
  );

  // =========================================================================
  section('BR-54 Buoi vang mat khong duoc danh gia');
  // =========================================================================

  const noShowSession = await (async () => {
    const cal = await call(
      'GET',
      `/bookings/calendar?mentorId=${mentorId}`,
      undefined,
      A.token,
    );
    const slot = (cal.body?.days ?? [])
      .flatMap((d) => d.slots)
      .find((s) => s.available);
    await call('POST', '/bookings/holds', { mentorId, startAt: slot.startAt }, A.token);
    const created = await call(
      'POST',
      '/bookings',
      { mentorId, startAt: slot.startAt, mode: 'ONLINE', ...NEEDS },
      A.token,
    );
    await db.query(
      `update mentoring_sessions
          set end_at = now() - interval '120 minutes',
              start_at = now() - interval '165 minutes'
        where id = $1`,
      [created.body.id],
    );
    await call(
      'POST',
      `/me/sessions/${created.body.id}/no-show`,
      { reason: 'Mentee khong vao phong hop du da cho 20 phut.' },
      mentorToken,
    );
    return created.body.id;
  })();

  r = await call('POST', `/me/sessions/${noShowSession}/review`, { rating: 5 }, A.token);
  check(
    'buoi vang mat -> 400 kem giai thich',
    r.status === 400 && /vang mat|vắng mặt/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call('GET', `/me/sessions/${noShowSession}`, undefined, A.token);
  check('buoi vang mat co canReview = false', r.body?.canReview === false);

  console.log(`\n=== Ket qua: ${pass} dung, ${fail} sai ===`);
  await cleanup();
  process.exit(fail === 0 ? 0 : 1);
})().catch(async (err) => {
  console.error('\nLoi:', err);
  await cleanup().catch(() => {});
  process.exit(1);
});
