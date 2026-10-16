/**
 * Kiểm thử vòng đời buổi hẹn (M-12): hủy buổi (UC-22), đánh dấu hoàn thành và
 * vắng mặt (UC-23), cùng các công việc định kỳ.
 *
 * Chạy:  node scripts/smoke-lifecycle.js
 * Yêu cầu: backend đang chạy và đã seed dữ liệu mẫu (npm run db:seed).
 *
 * Một số ca cần buổi hẹn đã trôi qua giờ, mà không thể chờ thật. Script lùi giờ
 * của buổi hẹn bằng SQL trực tiếp — đây là cách duy nhất để kiểm các quy tắc
 * phụ thuộc thời gian như BR-52, BR-53, BR-54 mà không phải chờ hàng chục giờ.
 */
require('dotenv/config');
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const STAMP = Date.now();
const DEMO_PASSWORD = 'MatKhau123';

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
  topicText: 'Kiem thu vong doi buoi hen',
  goal: 'Minh muon kiem tra day du cac buoc huy va chot ket qua buoi mentoring.',
  supportContent:
    'Day la du lieu thu nghiem tu dong, khong phai yeu cau that tu nguoi dung.',
};

const REASON = 'Minh co viec gia dinh dot xuat, xin loi ban that nhieu.';

/**
 * Ly do dai 10..29 ky tu: du cho huy som (BR-49 can 10) nhung KHONG du cho huy
 * muon (BR-48b can 30). Dung de kiem dung nguong cao hon co hieu luc that.
 */
const SHORT_REASON = 'Minh co viec gap nhe.';

// --- Tài khoản -------------------------------------------------------------

function readOutbox() {
  const file = path.join(process.cwd(), '.mail-outbox', 'latest.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

async function makeAccount(suffix, fullName) {
  const email = `smoke.life.${suffix}.${STAMP}@test.local`;
  const r = await call('POST', '/auth/register', {
    email,
    password: 'MatKhau123',
    fullName,
  });
  if (!r.body?.accessToken) throw new Error(`Khong tao duoc ${email}`);

  const sent = readOutbox();
  if (sent?.to !== email) throw new Error(`Khong thay email xac thuc ${email}`);
  const t = new URL(sent.link).searchParams.get('token');
  const v = await call('POST', '/auth/verify-email', { token: t });
  if (v.status !== 200) throw new Error(`Xac thuc that bai ${email}`);

  return { email, token: r.body.accessToken, id: r.body.user.id, fullName };
}

const login = async (email) =>
  (await call('POST', '/auth/login', { email, password: DEMO_PASSWORD })).body
    ?.accessToken ?? null;

async function mentorIdByName(name) {
  const r = await call('GET', `/mentors?q=${encodeURIComponent(name)}`);
  return r.body?.items?.find((m) => m.fullName === name)?.id ?? null;
}

/**
 * Đặt một buổi hẹn thật. Mentor bật tự động xác nhận thì buổi vào CONFIRMED luôn.
 *
 * `minHoursAhead` quan trọng với các ca thử hủy buổi: slot trống gần nhất chỉ
 * cần cách hiện tại 12 giờ (BR-28), còn mốc phân biệt hủy sớm với hủy muộn là
 * 24 giờ (BR-48). Lấy slot đầu tiên là rơi đúng vào khoảng giữa hai mốc đó, tức
 * là hủy sẽ bị tính là hủy muộn — nên các ca cần hủy sớm phải truyền 30 giờ.
 */
async function book(
  menteeToken,
  mentorId,
  mode = 'ONLINE',
  { minHoursAhead = 0 } = {},
) {
  const cal = await call(
    'GET',
    `/bookings/calendar?mentorId=${mentorId}`,
    undefined,
    menteeToken,
  );
  const limit = Date.now() + minHoursAhead * 3_600_000;
  const free = (cal.body?.days ?? [])
    .flatMap((d) => d.slots)
    .filter((s) => s.available && new Date(s.startAt).getTime() >= limit);
  const slot = free[0];
  if (!slot) {
    throw new Error(
      `Mentor ${mentorId} khong con slot trong cach hien tai ${minHoursAhead} gio`,
    );
  }

  const h = await call(
    'POST',
    '/bookings/holds',
    { mentorId, startAt: slot.startAt },
    menteeToken,
  );
  if (h.status !== 201) throw new Error(`Giu cho loi: ${JSON.stringify(h.body)}`);

  const r = await call(
    'POST',
    '/bookings',
    { mentorId, startAt: slot.startAt, mode, ...NEEDS },
    menteeToken,
  );
  if (r.status !== 201) throw new Error(`Dat lich loi: ${JSON.stringify(r.body)}`);
  return r.body;
}

const listTab = (token, role, tab) =>
  call('GET', `/me/sessions?role=${role}&tab=${tab}`, undefined, token);

let db;

/** Lùi giờ buổi hẹn về quá khứ để kiểm các quy tắc phụ thuộc thời gian */
async function shiftSession(id, hoursAgoEnd, durationMinutes = 45) {
  await db.query(
    `update mentoring_sessions
        set end_at   = now() - make_interval(mins => $2),
            start_at = now() - make_interval(mins => $2 + $3)
      where id = $1`,
    [id, Math.round(hoursAgoEnd * 60), durationMinutes],
  );
}

const statusOf = async (id) =>
  (await db.query('select status from mentoring_sessions where id = $1', [id]))
    .rows[0]?.status;

const counters = async (userId) => {
  const mentee = await db.query(
    'select completed_session_count n from mentee_profiles where user_id = $1',
    [userId],
  );
  const mentor = await db.query(
    'select completed_session_count n from mentor_profiles where user_id = $1',
    [userId],
  );
  return { mentee: mentee.rows[0]?.n ?? null, mentor: mentor.rows[0]?.n ?? null };
};

async function cleanup() {
  const c = db ?? new Client({ connectionString: process.env.DATABASE_URL });
  if (!db) await c.connect();

  const u = await c.query(
    "delete from users where email like 'smoke.life.%@test.local'",
  );
  const n = await c.query(
    `delete from notifications where user_id in (
       select id from users where email like '%@demo.neu-mentor.local'
     ) and created_at >= to_timestamp($1 / 1000.0)`,
    [STAMP],
  );
  // Trả lại bộ đếm buổi hoàn thành của Mentor mẫu về đúng số buổi COMPLETED thật
  await c.query(
    `update mentor_profiles p
        set completed_session_count = (
          select count(*) from mentoring_sessions s
           where s.mentor_id = p.user_id and s.status = 'COMPLETED'
        )
      where p.user_id in (
        select id from users where email like '%@demo.neu-mentor.local'
      )`,
  );

  console.log(
    `\nDa don ${u.rowCount} tai khoan, ${n.rowCount} thong bao, va dat lai bo dem cua Mentor mau.`,
  );
  await c.end();
}

(async () => {
  console.log(`=== Kiem thu vong doi buoi hen (M-12) ===\n${BASE}\n`);

  db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  const idPending = await mentorIdByName('Nguyễn Minh Anh'); // không tự xác nhận
  const idAuto = await mentorIdByName('Lê Thu Hà'); // tự động xác nhận
  check('tim thay 2 Mentor mau', Boolean(idPending && idAuto));
  if (!idPending || !idAuto) {
    console.log('\nThieu du lieu mau. Chay: npm run db:seed');
    process.exit(1);
  }

  const A = await makeAccount('a', 'Tran Thi Mentee');
  const B = await makeAccount('b', 'Nguoi Ngoai Cuoc');
  const tokPending = await login('minhanh@demo.neu-mentor.local');
  const tokAuto = await login('thuha@demo.neu-mentor.local');
  check('tao tai khoan va dang nhap Mentor', Boolean(A.id && tokPending && tokAuto));

  // =========================================================================
  section('UC-22 Huy buoi hen — kiem tra du lieu vao (BR-49)');
  // =========================================================================

  // Cách hiện tại hơn 30 giờ để còn hủy được (BR-48 cần tối thiểu 24 giờ)
  const s1 = await book(A.token, idPending, 'ONLINE', { minHoursAhead: 30 });
  check('dat duoc buoi cho xac nhan', s1.status === 'PENDING');

  let r = await call('POST', `/me/sessions/${s1.id}/cancel`, { reason: 'Busy' }, A.token);
  check('ly do duoi 10 ky tu -> 400', r.status === 400, `status=${r.status}`);

  r = await call('POST', `/me/sessions/${s1.id}/cancel`, {}, A.token);
  check('khong co ly do -> 400', r.status === 400);

  r = await call(
    'POST',
    `/me/sessions/${s1.id}/cancel`,
    { reason: REASON },
    B.token,
  );
  check(
    'nguoi ngoai huy ho -> 404 (khong tiet lo buoi hen ton tai)',
    r.status === 404,
    `status=${r.status}`,
  );

  // =========================================================================
  section('BR-44 Mentor KHONG huy duoc yeu cau chua xac nhan');
  // =========================================================================
  //
  // Mentor tu choi bang "Khong nhan" (reject), khong phai bang "Huy" (cancel).
  // Neu cho huy thi: Mentee nhan thong bao sai (N-05 thay vi N-03), buoi roi
  // vao CANCELLED thay vi REJECTED, va neu con duoi 24 gio thi Mentor bi ghi
  // mot vet huy muon theo BR-51 cho viec tu choi mot buoi ho chua tung nhan.

  r = await call(
    'POST',
    `/me/sessions/${s1.id}/cancel`,
    { reason: REASON },
    tokPending,
  );
  check(
    'Mentor huy buoi PENDING -> 400',
    r.status === 400,
    `status=${r.status} msg=${r.body?.message}`,
  );
  check(
    'thong bao chi duong sang "Khong nhan"',
    /Không nhận/.test(r.body?.message ?? ''),
    r.body?.message,
  );

  r = await call('GET', `/me/sessions/${s1.id}`, undefined, tokPending);
  check(
    'Mentor: canCancel = false nen giao dien an nut Huy',
    r.body?.canCancel === false,
    `canCancel=${r.body?.canCancel}`,
  );
  check('Mentor: cancelKind = null', r.body?.cancelKind === null);
  check(
    'Mentor: canRespond = true, van tu choi duoc',
    r.body?.canRespond === true,
  );

  // Doi chieu: Mentee VAN huy duoc yeu cau cua chinh minh
  r = await call('GET', `/me/sessions/${s1.id}`, undefined, A.token);
  check('Mentee: canCancel = true', r.body?.canCancel === true);
  check('Mentee: cancelKind = EARLY', r.body?.cancelKind === 'EARLY');

  // =========================================================================
  section('UC-22 Mentee huy buoi dang cho');
  // =========================================================================

  r = await call('POST', `/me/sessions/${s1.id}/cancel`, { reason: REASON }, A.token);
  check('huy thanh cong', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  check('trang thai chuyen CANCELLED', r.body?.status === 'CANCELLED');
  check('ghi dung ben da huy la MENTEE', r.body?.cancelledByRole === 'MENTEE');
  check('luu lai ly do huy', r.body?.cancelReason === REASON);
  check('khong con huy duoc nua', r.body?.canCancel === false);

  r = await call('POST', `/me/sessions/${s1.id}/cancel`, { reason: REASON }, A.token);
  check('huy lan hai -> 409', r.status === 409, `status=${r.status}`);

  // BR-50 · Khung giờ trở lại trống ngay
  const cal = await call(
    'GET',
    `/bookings/calendar?mentorId=${idPending}`,
    undefined,
    A.token,
  );
  const freed = (cal.body?.days ?? [])
    .flatMap((d) => d.slots)
    .find((s) => s.startAt === s1.startAt);
  check(
    'BR-50 khung gio tro lai trong ngay',
    freed?.available === true,
    `available=${freed?.available} reason=${freed?.reason}`,
  );

  // N-05 · Mentor được thông báo
  let rows = await db.query(
    `select body from notifications
      where user_id = $1 and type = 'SESSION_CANCELLED'
        and payload->>'sessionId' = $2`,
    [idPending, s1.id],
  );
  check('N-05 Mentor duoc thong bao buoi bi huy', rows.rows.length === 1);
  check(
    'thong bao neu ro ai huy va ly do',
    rows.rows[0]?.body.includes(A.fullName) && rows.rows[0]?.body.includes(REASON),
    rows.rows[0]?.body,
  );

  r = await listTab(A.token, 'MENTEE', 'PAST');
  check(
    'buoi da huy nam o tab Da qua',
    r.body.items.some((x) => x.id === s1.id),
  );

  // =========================================================================
  section('UC-22 Mentor huy buoi da xac nhan');
  // =========================================================================

  const s2 = await book(A.token, idAuto, 'ONLINE', { minHoursAhead: 30 });
  check('Mentor tu dong xac nhan -> buoi vao CONFIRMED', s2.status === 'CONFIRMED');

  r = await call(
    'POST',
    `/me/sessions/${s2.id}/cancel`,
    { reason: 'Minh bi trung lich hop cong ty, xin loi ban nhe.' },
    tokAuto,
  );
  check('Mentor huy duoc buoi da xac nhan', r.status === 201, `status=${r.status}`);
  check('ghi dung ben da huy la MENTOR', r.body?.cancelledByRole === 'MENTOR');

  rows = await db.query(
    `select body from notifications
      where user_id = $1 and type = 'SESSION_CANCELLED'
        and payload->>'sessionId' = $2`,
    [A.id, s2.id],
  );
  check('N-05 Mentee duoc thong bao', rows.rows.length === 1);

  // =========================================================================
  section('BR-48b Huy muon trong vong 24 gio');
  // =========================================================================

  // Tu ban 1.11, con duoi 24 gio KHONG con bi chan. Van huy duoc, nhung la "huy
  // muon": ly do toi thieu 30 ky tu, co co isLateCancel, thong bao noi ro.
  const s3 = await book(A.token, idAuto, 'ONLINE', { minHoursAhead: 30 });
  await db.query(
    `update mentoring_sessions
        set start_at = now() + interval '600 minutes',
            end_at   = now() + interval '645 minutes'
      where id = $1`,
    [s3.id],
  );

  r = await call('GET', `/me/sessions/${s3.id}`, undefined, A.token);
  check('con 10 gio -> van canCancel = true', r.body?.canCancel === true);
  check(
    'con 10 gio -> cancelKind = LATE',
    r.body?.cancelKind === 'LATE',
    `cancelKind=${r.body?.cancelKind}`,
  );

  r = await call(
    'POST',
    `/me/sessions/${s3.id}/cancel`,
    { reason: SHORT_REASON },
    A.token,
  );
  check(
    'huy muon voi ly do ngan -> 400',
    r.status === 400 && /30/.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  const LATE_REASON =
    'Minh vua co viec gia dinh dot xuat phai ve que ngay toi nay, that long xin loi ban.';
  r = await call(
    'POST',
    `/me/sessions/${s3.id}/cancel`,
    { reason: LATE_REASON },
    A.token,
  );
  check('huy muon thanh cong', r.status === 201, `status=${r.status}`);
  check('trang thai chuyen CANCELLED', r.body?.status === 'CANCELLED');
  check('ghi nhan isLateCancel = true', r.body?.isLateCancel === true);
  check('het huy duoc nua', r.body?.cancelKind === null);

  rows = await db.query(
    `select title, body from notifications
      where user_id = $1 and type = 'SESSION_CANCELLED'
        and payload->>'sessionId' = $2`,
    [idAuto, s3.id],
  );
  check(
    'thong bao noi ro la huy sat gio',
    /sát giờ/.test(rows.rows[0]?.title ?? '') &&
      /24 giờ/.test(rows.rows[0]?.body ?? ''),
    `title=${rows.rows[0]?.title}`,
  );

  // Doi chieu: huy som thi khong bi gan co
  const s3b = await book(A.token, idAuto, 'ONLINE', { minHoursAhead: 30 });
  r = await call('GET', `/me/sessions/${s3b.id}`, undefined, A.token);
  check('con hon 24 gio -> cancelKind = EARLY', r.body?.cancelKind === 'EARLY');

  r = await call('POST', `/me/sessions/${s3b.id}/cancel`, { reason: REASON }, A.token);
  check('huy som chi can 10 ky tu', r.status === 201, `status=${r.status}`);
  check('huy som khong phai huy muon', r.body?.isLateCancel === false);

  // =========================================================================
  section('E2 Gio hen da troi qua thi khong huy duoc');
  // =========================================================================

  const s3c = await book(A.token, idAuto, 'ONLINE', { minHoursAhead: 30 });
  await db.query(
    `update mentoring_sessions
        set start_at = now() - interval '30 minutes',
            end_at   = now() + interval '15 minutes'
      where id = $1`,
    [s3c.id],
  );

  r = await call('POST', `/me/sessions/${s3c.id}/cancel`, { reason: REASON }, A.token);
  check(
    'gio hen da troi qua -> 400',
    r.status === 400 && /trôi qua/.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call('GET', `/me/sessions/${s3c.id}`, undefined, A.token);
  check('canCancel = false', r.body?.canCancel === false);
  check('cancelKind = null', r.body?.cancelKind === null);

  // =========================================================================
  section('Ngoai le E3 Hai ben cung bam huy cung luc');
  // =========================================================================

  const s4 = await book(A.token, idAuto, 'ONLINE', { minHoursAhead: 30 });
  const [ra, rb] = await Promise.all([
    call('POST', `/me/sessions/${s4.id}/cancel`, { reason: REASON }, A.token),
    call(
      'POST',
      `/me/sessions/${s4.id}/cancel`,
      { reason: 'Minh cung khong tham gia duoc buoi nay dau ban a.' },
      tokAuto,
    ),
  ]);
  const codes = [ra.status, rb.status].sort();
  check(
    'dung mot ben huy thanh cong, ben kia nhan 409',
    codes[0] === 201 && codes[1] === 409,
    `ma tra ve=${codes.join(',')}`,
  );

  // =========================================================================
  section('BR-52 Mentor danh dau buoi hoan thanh');
  // =========================================================================

  const s5 = await book(A.token, idAuto, 'ONLINE');

  r = await call('POST', `/me/sessions/${s5.id}/complete`, {}, tokAuto);
  check(
    'buoi chua ket thuc -> 400',
    r.status === 400 && /chua ket thuc|chưa kết thúc/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  // Lùi buổi về 3 giờ trước, vẫn trong cửa sổ 48 giờ
  await shiftSession(s5.id, 3);

  r = await call('POST', `/me/sessions/${s5.id}/complete`, {}, A.token);
  check('BR-52 Mentee tu danh dau hoan thanh -> 403', r.status === 403, `status=${r.status}`);

  const before = await counters(A.id);
  const beforeMentor = await counters(
    (await db.query("select id from users where email = 'thuha@demo.neu-mentor.local'"))
      .rows[0].id,
  );

  const NOTE = 'Mentee chuan bi kha tot, can luyen them phan tra loi tinh huong.';
  r = await call(
    'POST',
    `/me/sessions/${s5.id}/complete`,
    { privateNote: NOTE },
    tokAuto,
  );
  check('Mentor danh dau hoan thanh', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  check('trang thai chuyen COMPLETED', r.body?.status === 'COMPLETED');
  check('co moc thoi diem hoan thanh', typeof r.body?.completedAt === 'string');
  check('BR-63 Mentor doc duoc ghi chu rieng cua minh', r.body?.mentorPrivateNote === NOTE);

  r = await call('GET', `/me/sessions/${s5.id}`, undefined, A.token);
  check(
    'BR-63 Mentee KHONG doc duoc ghi chu rieng cua Mentor',
    r.body?.mentorPrivateNote === null,
    `mentorPrivateNote=${r.body?.mentorPrivateNote}`,
  );

  const after = await counters(A.id);
  const afterMentor = await counters(
    (await db.query("select id from users where email = 'thuha@demo.neu-mentor.local'"))
      .rows[0].id,
  );
  check(
    'BR-55 tang so buoi hoan thanh cua Mentee',
    after.mentee === before.mentee + 1,
    `truoc=${before.mentee} sau=${after.mentee}`,
  );
  check(
    'BR-55 tang so buoi hoan thanh cua Mentor',
    afterMentor.mentor === beforeMentor.mentor + 1,
    `truoc=${beforeMentor.mentor} sau=${afterMentor.mentor}`,
  );

  rows = await db.query(
    `select user_id, body from notifications
      where type = 'SESSION_COMPLETED' and payload->>'sessionId' = $1`,
    [s5.id],
  );
  check('N-06 sinh thong bao cho ca hai ben', rows.rows.length === 2, `${rows.rows.length} thong bao`);
  check(
    'thong bao cho Mentee kem loi nhac danh gia',
    rows.rows.find((x) => x.user_id === A.id)?.body.includes('đánh giá'),
    rows.rows.find((x) => x.user_id === A.id)?.body,
  );

  r = await call('POST', `/me/sessions/${s5.id}/complete`, {}, tokAuto);
  check('danh dau hoan thanh lan hai -> 409', r.status === 409, `status=${r.status}`);

  r = await call(
    'POST',
    `/me/sessions/${s5.id}/no-show`,
    { reason: 'Doi y sau khi da hoan thanh buoi nay roi.' },
    tokAuto,
  );
  check('danh dau vang mat sau khi da hoan thanh -> 409', r.status === 409);

  // Mentee thấy buổi ở tab Chờ đánh giá
  r = await listTab(A.token, 'MENTEE', 'TO_REVIEW');
  check(
    'buoi hoan thanh vao tab Cho danh gia cua Mentee',
    r.body.items.some((x) => x.id === s5.id),
  );

  // Cửa sổ 14 ngày: quá hạn thì chuyển sang tab Đã qua
  await db.query(
    `update mentoring_sessions set completed_at = now() - interval '20 days' where id = $1`,
    [s5.id],
  );
  r = await listTab(A.token, 'MENTEE', 'TO_REVIEW');
  check(
    'qua 14 ngay -> roi khoi tab Cho danh gia',
    !r.body.items.some((x) => x.id === s5.id),
  );
  r = await listTab(A.token, 'MENTEE', 'PAST');
  check(
    'chuyen sang tab Da qua, khong bien mat',
    r.body.items.some((x) => x.id === s5.id),
  );

  // =========================================================================
  section('BR-54 Mentor danh dau vang mat');
  // =========================================================================

  const s6 = await book(A.token, idAuto, 'ONLINE');
  await shiftSession(s6.id, 5);

  r = await call('POST', `/me/sessions/${s6.id}/no-show`, { reason: 'Ngan' }, tokAuto);
  check('ly do duoi 10 ky tu -> 400', r.status === 400, `status=${r.status}`);

  r = await call(
    'POST',
    `/me/sessions/${s6.id}/no-show`,
    { reason: 'Minh da cho 20 phut trong phong hop nhung ban khong vao.' },
    A.token,
  );
  check('Mentee tu danh dau vang mat -> 403', r.status === 403);

  const beforeNoShow = await counters(A.id);
  r = await call(
    'POST',
    `/me/sessions/${s6.id}/no-show`,
    { reason: 'Minh da cho 20 phut trong phong hop nhung ban khong vao.' },
    tokAuto,
  );
  check('Mentor danh dau vang mat', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  check('trang thai chuyen NO_SHOW', r.body?.status === 'NO_SHOW');
  check('luu lai ly do vang mat', typeof r.body?.noShowReason === 'string');

  const afterNoShow = await counters(A.id);
  check(
    'BR-54 KHONG tang so buoi hoan thanh',
    afterNoShow.mentee === beforeNoShow.mentee,
    `truoc=${beforeNoShow.mentee} sau=${afterNoShow.mentee}`,
  );

  // Buổi này do Mentor tự động xác nhận nên lúc ĐẶT đã sinh N-01 và N-02. Điều
  // cần kiểm là việc đánh dấu vắng mặt không sinh thêm thông báo nào.
  rows = await db.query(
    `select type from notifications
      where payload->>'sessionId' = $1
        and type in ('SESSION_COMPLETED', 'SESSION_CANCELLED')`,
    [s6.id],
  );
  check(
    'buoi vang mat khong sinh thong bao (ma tran muc 8 khong co moc nay)',
    rows.rows.length === 0,
    `co ${rows.rows.map((x) => x.type).join(',')}`,
  );

  // =========================================================================
  section('BR-53 Qua 48 gio thi khong chot tay duoc nua');
  // =========================================================================

  const s7 = await book(A.token, idAuto, 'ONLINE');
  await shiftSession(s7.id, 60); // kết thúc 60 giờ trước

  r = await call(
    'POST',
    `/me/sessions/${s7.id}/no-show`,
    { reason: 'Thu danh dau vang mat khi da qua 48 gio.' },
    tokAuto,
  );
  check(
    'qua 48 gio -> khong danh dau vang mat duoc',
    r.status === 409 && /48/.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call('GET', `/me/sessions/${s7.id}`, undefined, tokAuto);
  check('canMarkNoShow = false', r.body?.canMarkNoShow === false);
  check('canComplete van true de Mentor con chot duoc', r.body?.canComplete === true);
  check(
    'co moc he thong se tu hoan thanh',
    typeof r.body?.autoCompleteAt === 'string',
    `autoCompleteAt=${r.body?.autoCompleteAt}`,
  );

  // =========================================================================
  section('Tab cua Mentor: buoi da qua gio cho chot ket qua');
  // =========================================================================

  r = await listTab(tokAuto, 'MENTOR', 'TO_REVIEW');
  const waiting = r.body.items.find((x) => x.id === s7.id);
  check('buoi da qua gio nam o tab cho chot ket qua', Boolean(waiting));
  check('Mentor duoc phep danh dau hoan thanh', waiting?.canComplete === true);

  // =========================================================================
  section('Cong viec dinh ky dang chay that (J-01)');
  // =========================================================================

  // J-01 chạy mỗi phút. Tạo một lượt giữ chỗ rồi cho nó hết hạn bằng SQL, sau đó
  // chờ tới lượt chạy kế tiếp. Việc bản ghi biến mất chứng minh ScheduleModule
  // đã hoạt động — cùng cơ chế lịch mà J-02, J-04, J-05 dùng.
  const calHold = await call(
    'GET',
    `/bookings/calendar?mentorId=${idPending}`,
    undefined,
    A.token,
  );
  const slotForHold = (calHold.body?.days ?? [])
    .flatMap((d) => d.slots)
    .find((s) => s.available);

  await call(
    'POST',
    '/bookings/holds',
    { mentorId: idPending, startAt: slotForHold.startAt },
    A.token,
  );
  await db.query(
    `update slot_holds set expires_at = now() - interval '1 minute' where mentee_id = $1`,
    [A.id],
  );

  const holdsBefore = await db.query(
    'select count(*)::int n from slot_holds where mentee_id = $1',
    [A.id],
  );
  check('co mot luot giu cho da het han dang cho don', holdsBefore.rows[0].n === 1);

  console.log('  ...cho toi 70 giay de J-01 chay');
  await new Promise((resolve) => setTimeout(resolve, 70_000));

  const holdsAfter = await db.query(
    'select count(*)::int n from slot_holds where mentee_id = $1',
    [A.id],
  );
  check(
    'J-01 da don luot giu cho het han',
    holdsAfter.rows[0].n === 0,
    `con ${holdsAfter.rows[0].n} luot`,
  );

  console.log(`\n=== Ket qua: ${pass} dung, ${fail} sai ===`);
  await cleanup();
  process.exit(fail === 0 ? 0 : 1);
})().catch(async (err) => {
  console.error('\nLoi:', err);
  await cleanup().catch(() => {});
  process.exit(1);
});
