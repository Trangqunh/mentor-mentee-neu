/**
 * Kiểm thử đặt lịch mentoring (M-09, UC-16) qua HTTP thật.
 *
 * Chạy:  node scripts/smoke-booking.js
 * Yêu cầu: backend đang chạy và đã seed dữ liệu mẫu (npm run db:seed).
 *
 * Script tự tạo ba tài khoản thử nghiệm rồi tự xóa ở cuối. Các Mentor dùng để
 * thử là Mentor mẫu, chọn theo cấu hình khác nhau để phủ hết nhánh nghiệp vụ:
 *
 *   Nguyễn Minh Anh  BOTH, 45 phút, KHÔNG tự động xác nhận  -> nhánh PENDING
 *   Lê Thu Hà        BOTH, 45 phút, CÓ tự động xác nhận      -> nhánh CONFIRMED
 *   Trần Quốc Bảo    chỉ ONLINE, 60 phút                     -> BR-41
 */
require('dotenv/config');
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const STAMP = Date.now();
const DEMO_PASSWORD = 'MatKhau123';
const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';

const MENTOR_PENDING = 'Nguyễn Minh Anh';
const MENTOR_AUTO = 'Lê Thu Hà';
const MENTOR_ONLINE_ONLY = 'Trần Quốc Bảo';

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
const section = (title) => console.log(`\n${title}`);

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
    /* 204 không có nội dung */
  }
  return { status: res.status, body: json };
}

/** Nội dung hợp lệ dùng lại nhiều lần (BR-39: mỗi phần tối thiểu 20 ký tự) */
const validNeeds = () => ({
  topicText: 'Chuan bi phong van thuc tap',
  goal: 'Minh muon biet cach tra loi cau hoi ve diem yeu ban than mot cach that thuyet phuc.',
  supportContent:
    'Minh da qua vong CV o hai ngan hang nhung chua tung di phong van truc tiep bao gio.',
});

// ---------------------------------------------------------------------------
// Tài khoản thử nghiệm
// ---------------------------------------------------------------------------

/** Đọc email vừa gửi từ .mail-outbox để bấm đúng link người dùng nhận được */
function readOutbox() {
  const file = path.join(process.cwd(), '.mail-outbox', 'latest.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Tạo tài khoản, xác thực email nếu cần, trả về { token, id } */
async function makeAccount(suffix, fullName, verify = true) {
  const email = `smoke.book.${suffix}.${STAMP}@test.local`;
  const r = await call('POST', '/auth/register', {
    email,
    password: 'MatKhau123',
    fullName,
  });
  const token = r.body?.accessToken;
  const id = r.body?.user?.id;
  if (!token) throw new Error(`Khong tao duoc tai khoan ${email}`);

  if (verify) {
    const sent = readOutbox();
    const link = sent?.to === email ? sent.link : null;
    if (!link) throw new Error(`Khong tim thay email xac thuc cho ${email}`);
    const token2 = new URL(link).searchParams.get('token');
    const v = await call('POST', '/auth/verify-email', { token: token2 });
    if (v.status !== 200) {
      throw new Error(`Xac thuc email that bai: ${JSON.stringify(v.body)}`);
    }
  }

  return { email, token, id };
}

async function login(email) {
  const r = await call('POST', '/auth/login', {
    email,
    password: DEMO_PASSWORD,
  });
  return r.body?.accessToken ?? null;
}

// ---------------------------------------------------------------------------
// Tiện ích lịch
// ---------------------------------------------------------------------------

async function mentorIdByName(name) {
  const r = await call('GET', `/mentors?q=${encodeURIComponent(name)}`);
  return r.body?.items?.find((m) => m.fullName === name)?.id ?? null;
}

async function calendar(mentorId, token) {
  const r = await call(
    'GET',
    `/bookings/calendar?mentorId=${mentorId}`,
    undefined,
    token,
  );
  const slots = (r.body?.days ?? []).flatMap((d) => d.slots);
  return {
    status: r.status,
    body: r.body,
    slots,
    free: slots.filter((s) => s.available),
    find: (startAt) => slots.find((s) => s.startAt === startAt),
  };
}

const minutesBetween = (a, b) => (new Date(b) - new Date(a)) / 60000;
const shiftDays = (iso, n) =>
  new Date(new Date(iso).getTime() + n * 86400000).toISOString();
const shiftMinutes = (iso, n) =>
  new Date(new Date(iso).getTime() + n * 60000).toISOString();

// ---------------------------------------------------------------------------

async function cleanup() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  // Buổi hẹn, lượt giữ chỗ, thông báo của tài khoản thử nghiệm đều bị xóa theo
  // nhờ ON DELETE CASCADE
  const u = await c.query(
    "delete from users where email like 'smoke.book.%@test.local'",
  );

  // Thông báo sinh cho Mentor mẫu thì phải xóa tay, vì tài khoản đó vẫn còn
  const n = await c.query(
    `delete from notifications where user_id in (
       select id from users where email like '%@demo.neu-mentor.local'
     ) and created_at >= to_timestamp($1 / 1000.0)`,
    [STAMP],
  );

  console.log(
    `\nDa don ${u.rowCount} tai khoan thu nghiem va ${n.rowCount} thong bao mau.`,
  );
  await c.end();
}

(async () => {
  console.log(`=== Kiem thu dat lich mentoring (M-09, UC-16) ===\n${BASE}\n`);

  const mentorPending = await mentorIdByName(MENTOR_PENDING);
  const mentorAuto = await mentorIdByName(MENTOR_AUTO);
  const mentorOnline = await mentorIdByName(MENTOR_ONLINE_ONLY);

  // Thời lượng đọc từ hồ sơ Mentor chứ không viết cứng trong script: điều cần
  // kiểm là "backend dùng đúng thời lượng Mentor đã cấu hình", không phải một
  // con số cụ thể. Nhờ vậy bài kiểm vẫn đúng khi dữ liệu mẫu bị sửa tay.
  const detail = async (id) => (await call('GET', `/mentors/${id}`)).body;
  const DUR_PENDING = (await detail(mentorPending))?.sessionDurationMinutes;
  const DUR_ONLINE = (await detail(mentorOnline))?.sessionDurationMinutes;
  check(
    'tim thay 3 Mentor mau can dung',
    Boolean(mentorPending && mentorAuto && mentorOnline),
    `pending=${mentorPending} auto=${mentorAuto} online=${mentorOnline}`,
  );
  if (!mentorPending || !mentorAuto || !mentorOnline) {
    console.log('\nThieu du lieu mau. Chay: npm run db:seed');
    process.exit(1);
  }

  const A = await makeAccount('a', 'Nguyen Van A');
  const B = await makeAccount('b', 'Tran Thi B');
  const C = await makeAccount('c', 'Le Van C', false); // chưa xác thực email
  check('tao 3 tai khoan thu nghiem', Boolean(A.id && B.id && C.id));

  // =========================================================================
  section('Xac thuc va phan quyen (BR-03, BR-33, BR-34)');
  // =========================================================================

  let r = await call('GET', `/bookings/calendar?mentorId=${mentorPending}`);
  check('chua dang nhap -> 401', r.status === 401, `status=${r.status}`);

  r = await call('POST', '/bookings/holds', {
    mentorId: mentorPending,
    startAt: new Date().toISOString(),
  });
  check('giu cho khi chua dang nhap -> 401', r.status === 401);

  r = await call(
    'GET',
    `/bookings/calendar?mentorId=${mentorPending}`,
    undefined,
    C.token,
  );
  check(
    'BR-33 chua xac thuc email -> 403',
    r.status === 403,
    `status=${r.status} msg=${r.body?.message}`,
  );

  const mentorToken = await login(`minhanh@demo.neu-mentor.local`);
  check('dang nhap duoc bang tai khoan Mentor mau', Boolean(mentorToken));

  r = await call(
    'GET',
    `/bookings/calendar?mentorId=${mentorPending}`,
    undefined,
    mentorToken,
  );
  check(
    'BR-34 dat lich voi chinh minh -> 403',
    r.status === 403 && /chinh minh|chính mình/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  // =========================================================================
  section('Lich trong danh cho nguoi dat (UC-16 buoc 2)');
  // =========================================================================

  let calA = await calendar(mentorPending, A.token);
  check('doc duoc lich', calA.status === 200, `status=${calA.status}`);
  check('co ngay va co slot', calA.slots.length > 0);
  check('chua giu cho nao -> hold = null', calA.body.hold === null);
  check('chua co yeu cau nao cho -> pendingCount = 0', calA.body.pendingCount === 0);
  check('BR-35 tra ve han muc = 3', calA.body.pendingLimit === 3);
  check(
    `moi slot dai dung thoi luong Mentor chon (${DUR_PENDING} phut)`,
    calA.slots.length > 0 &&
      calA.slots.every((s) => minutesBetween(s.startAt, s.endAt) === DUR_PENDING),
    [...new Set(calA.slots.map((s) => minutesBetween(s.startAt, s.endAt)))].join(','),
  );
  check('co it nhat 5 slot trong de thu nghiem', calA.free.length >= 5, `${calA.free.length} slot`);

  r = await call(
    'GET',
    `/bookings/calendar?mentorId=${NON_EXISTENT_ID}`,
    undefined,
    A.token,
  );
  check('Mentor khong ton tai -> 404', r.status === 404);

  r = await call(
    'GET',
    '/bookings/calendar?mentorId=khong-phai-uuid',
    undefined,
    A.token,
  );
  check('ma Mentor sai dinh dang -> 400', r.status === 400);

  const slot0 = calA.free[0].startAt;
  const slot1 = calA.free[1].startAt;
  const slot2 = calA.free[2].startAt;
  const slot3 = calA.free[3].startAt;
  const slot4 = calA.free[4].startAt;

  // =========================================================================
  section('Giu cho 10 phut (BR-36)');
  // =========================================================================

  r = await call('POST', '/bookings/holds', { mentorId: mentorPending, startAt: slot0 }, A.token);
  check('giu duoc slot -> 201', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  check(
    'BR-36 con lai gan 10 phut',
    r.body?.secondsLeft > 570 && r.body?.secondsLeft <= 600,
    `secondsLeft=${r.body?.secondsLeft}`,
  );
  check(
    `gio ket thuc = gio bat dau + ${DUR_PENDING} phut`,
    minutesBetween(r.body.startAt, r.body.endAt) === DUR_PENDING,
    `${minutesBetween(r.body.startAt, r.body.endAt)} phut`,
  );
  check(
    'expiresAt cach hien tai khoang 10 phut',
    Math.abs(new Date(r.body.expiresAt) - Date.now() - 600000) < 5000,
  );

  r = await call('GET', '/bookings/holds/current', undefined, A.token);
  check('doc lai duoc luot giu cho', r.status === 200 && r.body?.startAt === slot0);

  calA = await calendar(mentorPending, A.token);
  check(
    'BR-36c slot minh dang giu VAN hien la dat duoc voi chinh minh',
    calA.find(slot0)?.available === true,
    `available=${calA.find(slot0)?.available} reason=${calA.find(slot0)?.reason}`,
  );
  check('lich tra ve kem luot giu cho dang co', calA.body.hold?.startAt === slot0);

  let calB = await calendar(mentorPending, B.token);
  check(
    'nguoi khac thi thay slot do da bi chiem',
    calB.find(slot0)?.available === false,
    `available=${calB.find(slot0)?.available}`,
  );
  check(
    'ly do ghi ro la da co nguoi dat',
    calB.find(slot0)?.reason === 'BOOKED',
    `reason=${calB.find(slot0)?.reason}`,
  );

  // --- BR-36b · Mỗi mentee chỉ giữ một slot -------------------------------
  r = await call('POST', '/bookings/holds', { mentorId: mentorPending, startAt: slot1 }, A.token);
  check('BR-36b chon slot khac -> giu duoc ngay', r.status === 201);
  check('luot moi tro thanh slot vua chon', r.body?.startAt === slot1);

  calB = await calendar(mentorPending, B.token);
  check(
    'BR-36b slot cu tu dong duoc nha ra',
    calB.find(slot0)?.available === true,
    `available=${calB.find(slot0)?.available}`,
  );

  // --- Ngoại lệ E4 · người khác giữ trước --------------------------------
  r = await call('POST', '/bookings/holds', { mentorId: mentorPending, startAt: slot1 }, B.token);
  check(
    'E4 giu slot nguoi khac dang giu -> 409',
    r.status === 409,
    `status=${r.status} msg=${r.body?.message}`,
  );
  check(
    'thong bao goi y chon gio khac',
    /gio khac|giờ khác/i.test(r.body?.message ?? ''),
    `msg=${r.body?.message}`,
  );

  // --- Mốc giờ do client bịa ra ------------------------------------------
  r = await call(
    'POST',
    '/bookings/holds',
    { mentorId: mentorPending, startAt: shiftMinutes(slot1, 5) },
    A.token,
  );
  check(
    'moc gio lech o -> 400 (backend tinh lai, khong tin client)',
    r.status === 400,
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call(
    'POST',
    '/bookings/holds',
    { mentorId: mentorPending, startAt: shiftDays(slot1, 60) },
    A.token,
  );
  check('BR-29 gio ngoai tam 4 tuan -> 400', r.status === 400, `status=${r.status}`);

  r = await call(
    'POST',
    '/bookings/holds',
    { mentorId: mentorPending, startAt: 'khong-phai-ngay' },
    A.token,
  );
  check('gio bat dau sai dinh dang -> 400', r.status === 400);

  // --- Nhả chỗ ------------------------------------------------------------
  r = await call('DELETE', '/bookings/holds', undefined, A.token);
  check('nha cho -> 204', r.status === 204, `status=${r.status}`);

  r = await call('GET', '/bookings/holds/current', undefined, A.token);
  check('sau khi nha thi khong con luot nao', r.body === null || r.body === '');

  calB = await calendar(mentorPending, B.token);
  check(
    'nha cho xong nguoi khac dat duoc ngay',
    calB.find(slot1)?.available === true,
  );

  // =========================================================================
  section('Kiem tra du lieu gui len (BR-38, BR-39, BR-41)');
  // =========================================================================

  const needs = validNeeds();

  r = await call(
    'POST',
    '/bookings',
    { mentorId: mentorPending, startAt: slot0, mode: 'ONLINE', ...needs },
    A.token,
  );
  check(
    'BR-36 gui yeu cau ma khong giu cho -> 409',
    r.status === 409,
    `status=${r.status} msg=${r.body?.message}`,
  );

  await call('POST', '/bookings/holds', { mentorId: mentorPending, startAt: slot0 }, A.token);

  r = await call(
    'POST',
    '/bookings',
    { mentorId: mentorPending, startAt: slot0, mode: 'ONLINE', ...needs, goal: 'Qua ngan' },
    A.token,
  );
  check('BR-39 muc tieu duoi 20 ky tu -> 400', r.status === 400, `status=${r.status}`);

  r = await call(
    'POST',
    '/bookings',
    { mentorId: mentorPending, startAt: slot0, mode: 'ONLINE', ...needs, supportContent: 'Ngan' },
    A.token,
  );
  check('BR-39 noi dung ho tro duoi 20 ky tu -> 400', r.status === 400);

  r = await call(
    'POST',
    '/bookings',
    { mentorId: mentorPending, startAt: slot0, mode: 'ONLINE', ...needs, goal: 'a'.repeat(1001) },
    A.token,
  );
  check('BR-39 muc tieu qua 1000 ky tu -> 400', r.status === 400);

  r = await call(
    'POST',
    '/bookings',
    { mentorId: mentorPending, startAt: slot0, mode: 'ONLINE', ...needs, menteeMessage: 'a'.repeat(1001) },
    A.token,
  );
  check('BR-39 loi nhan qua 1000 ky tu -> 400', r.status === 400);

  r = await call(
    'POST',
    '/bookings',
    { mentorId: mentorPending, startAt: slot0, mode: 'ONLINE', ...needs, topicText: 'a'.repeat(201) },
    A.token,
  );
  check('BR-38 ten chu de qua 200 ky tu -> 400', r.status === 400);

  r = await call(
    'POST',
    '/bookings',
    {
      mentorId: mentorPending,
      startAt: slot0,
      mode: 'ONLINE',
      goal: needs.goal,
      supportContent: needs.supportContent,
    },
    A.token,
  );
  check(
    'BR-38 khong chon chu de va khong tu nhap -> 400',
    r.status === 400,
    `status=${r.status} msg=${r.body?.message}`,
  );

  const otherTopics = (await call('GET', `/mentors/${mentorAuto}`)).body?.topics ?? [];
  r = await call(
    'POST',
    '/bookings',
    {
      mentorId: mentorPending,
      startAt: slot0,
      mode: 'ONLINE',
      topicId: otherTopics[0]?.id,
      goal: needs.goal,
      supportContent: needs.supportContent,
    },
    A.token,
  );
  check(
    'BR-38 chu de cua Mentor khac -> 400',
    r.status === 400,
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call(
    'POST',
    '/bookings',
    { mentorId: mentorPending, startAt: slot0, mode: 'OFFLINE', ...needs },
    A.token,
  );
  check(
    'Mentor nhan BOTH thi OFFLINE cung hop le',
    r.status === 201,
    `status=${r.status} msg=${r.body?.message}`,
  );
  const firstSession = r.body;

  // =========================================================================
  section('Luong chinh · Mentor KHONG tu dong xac nhan (BR-40, BR-42, BR-45)');
  // =========================================================================

  check('buoi hen duoc tao -> trang thai PENDING', firstSession?.status === 'PENDING');
  check('khong phai tu dong xac nhan', firstSession?.autoConfirmed === false);
  check(
    `BR-42 thoi luong do backend gan theo ho so Mentor (${DUR_PENDING} phut)`,
    firstSession?.durationMinutes === DUR_PENDING,
    `durationMinutes=${firstSession?.durationMinutes}`,
  );
  check(
    'BR-42 gio ket thuc = gio bat dau + thoi luong',
    minutesBetween(firstSession.startAt, firstSession.endAt) === DUR_PENDING,
  );
  check('gio bat dau dung slot da chon', firstSession?.startAt === slot0);
  check('chua xac nhan nen chua co dia diem', firstSession?.location === null);
  check('chua xac nhan nen chua co link hop', firstSession?.meetingUrl === null);
  check('ten Mentor duoc tra kem', firstSession?.mentorName === MENTOR_PENDING);
  check('chu de tu nhap duoc luu', firstSession?.topicText === needs.topicText);

  const deadline = new Date(firstSession.respondBy).getTime();
  const expected = Math.min(
    Date.now() + 72 * 3600000,
    new Date(slot0).getTime() - 2 * 3600000,
  );
  check(
    'BR-45 moc het han phan hoi = min(72 gio, truoc gio hen 2 gio)',
    Math.abs(deadline - expected) < 10000,
    `respondBy=${firstSession.respondBy}`,
  );

  r = await call('GET', '/bookings/holds/current', undefined, A.token);
  check('luot giu cho da duoc tieu thu', r.body === null || r.body === '');

  calA = await calendar(mentorPending, A.token);
  check('so yeu cau dang cho tang len 1', calA.body.pendingCount === 1);

  r = await call('POST', '/bookings/holds', { mentorId: mentorPending, startAt: slot0 }, B.token);
  check(
    'BR-37 nguoi khac khong giu duoc slot da co buoi hen -> 409',
    r.status === 409,
    `status=${r.status}`,
  );

  calB = await calendar(mentorPending, B.token);
  check('slot da dat hien la khong con trong', calB.find(slot0)?.available === false);
  check('ly do la BOOKED', calB.find(slot0)?.reason === 'BOOKED');

  // =========================================================================
  section('BR-41 · Hinh thuc phai nam trong nhung gi Mentor nhan');
  // =========================================================================

  const calOnline = await calendar(mentorOnline, A.token);
  check('doc duoc lich Mentor chi nhan truc tuyen', calOnline.free.length > 0);
  const onlineSlot = calOnline.free[0].startAt;
  check(
    `Mentor nay dung thoi luong rieng (${DUR_ONLINE} phut)`,
    minutesBetween(onlineSlot, calOnline.free[0].endAt) === DUR_ONLINE,
  );

  await call('POST', '/bookings/holds', { mentorId: mentorOnline, startAt: onlineSlot }, A.token);
  r = await call(
    'POST',
    '/bookings',
    { mentorId: mentorOnline, startAt: onlineSlot, mode: 'OFFLINE', ...needs },
    A.token,
  );
  check(
    'chon OFFLINE voi Mentor chi nhan ONLINE -> 400',
    r.status === 400 && /truc tuyen|trực tuyến/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );
  await call('DELETE', '/bookings/holds', undefined, A.token);

  // =========================================================================
  section('BR-40 · Mentor bat tu dong xac nhan');
  // =========================================================================

  const calAuto = await calendar(mentorAuto, A.token);
  check('doc duoc lich Mentor tu dong xac nhan', calAuto.free.length > 0);
  const autoSlot = calAuto.free[0].startAt;
  const autoTopics = (await call('GET', `/mentors/${mentorAuto}`)).body?.topics ?? [];
  check('Mentor nay co san danh sach chu de', autoTopics.length > 0);

  await call('POST', '/bookings/holds', { mentorId: mentorAuto, startAt: autoSlot }, A.token);
  r = await call(
    'POST',
    '/bookings',
    {
      mentorId: mentorAuto,
      startAt: autoSlot,
      mode: 'ONLINE',
      topicId: autoTopics[0].id,
      goal: needs.goal,
      supportContent: needs.supportContent,
      menteeMessage: 'Em cam on chi nhieu.',
    },
    A.token,
  );
  check('dat lich thanh cong', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  check('BR-40 vao thang trang thai CONFIRMED', r.body?.status === 'CONFIRMED');
  check('duoc danh dau la tu dong xac nhan', r.body?.autoConfirmed === true);
  check(
    'BR-40 gan luon link hop mac dinh cua Mentor',
    typeof r.body?.meetingUrl === 'string' && r.body.meetingUrl.startsWith('http'),
    `meetingUrl=${r.body?.meetingUrl}`,
  );
  check('hinh thuc truc tuyen nen khong gan dia diem', r.body?.location === null);
  check('da xac nhan nen khong con moc het han phan hoi', r.body?.respondBy === null);
  check(
    'BR-38 chu de chon tu danh sach duoc sao ten sang buoi hen',
    r.body?.topicText === autoTopics[0].title,
    `topicText=${r.body?.topicText}`,
  );

  calA = await calendar(mentorPending, A.token);
  check(
    'buoi tu dong xac nhan KHONG tinh vao han muc cho',
    calA.body.pendingCount === 1,
    `pendingCount=${calA.body.pendingCount}`,
  );

  // =========================================================================
  section('BR-35 · Toi da 3 yeu cau dang cho');
  // =========================================================================

  for (const [i, slot] of [slot1, slot2].entries()) {
    await call('POST', '/bookings/holds', { mentorId: mentorPending, startAt: slot }, A.token);
    r = await call(
      'POST',
      '/bookings',
      { mentorId: mentorPending, startAt: slot, mode: 'ONLINE', ...needs },
      A.token,
    );
    check(`dat them yeu cau cho thu ${i + 2}`, r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  }

  calA = await calendar(mentorPending, A.token);
  check('dang co dung 3 yeu cau cho', calA.body.pendingCount === 3);

  await call('POST', '/bookings/holds', { mentorId: mentorPending, startAt: slot3 }, A.token);
  r = await call(
    'POST',
    '/bookings',
    { mentorId: mentorPending, startAt: slot3, mode: 'ONLINE', ...needs },
    A.token,
  );
  check(
    'BR-35 yeu cau thu 4 bi chan -> 400',
    r.status === 400,
    `status=${r.status} msg=${r.body?.message}`,
  );
  check(
    'thong bao neu ro so hien tai va muc toi da',
    /3/.test(r.body?.message ?? '') && /toi da|tối đa/i.test(r.body?.message ?? ''),
    `msg=${r.body?.message}`,
  );
  await call('DELETE', '/bookings/holds', undefined, A.token);

  // =========================================================================
  section('Tranh chap dong thoi (BR-36d, BR-37)');
  // =========================================================================

  const [ra, rb] = await Promise.all([
    call('POST', '/bookings/holds', { mentorId: mentorPending, startAt: slot4 }, A.token),
    call('POST', '/bookings/holds', { mentorId: mentorPending, startAt: slot4 }, B.token),
  ]);
  const codes = [ra.status, rb.status].sort();
  check(
    'hai nguoi giu cung slot cung luc -> dung mot nguoi thanh cong',
    codes[0] === 201 && codes[1] === 409,
    `ma tra ve=${codes.join(',')}`,
  );

  const winner = ra.status === 201 ? A : B;
  await call('DELETE', '/bookings/holds', undefined, winner.token);

  // =========================================================================
  section('Thong bao in-app (N-01, N-02)');
  // =========================================================================

  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  const toMentor = await db.query(
    `select type, title from notifications
      where user_id = $1 and created_at >= to_timestamp($2 / 1000.0)`,
    [mentorPending, STAMP],
  );
  check(
    'N-01 Mentor nhan thong bao co yeu cau moi',
    toMentor.rows.length === 3 && toMentor.rows.every((x) => x.type === 'NEW_REQUEST'),
    `${toMentor.rows.length} thong bao: ${toMentor.rows.map((x) => x.type).join(',')}`,
  );

  const toMentee = await db.query(
    `select type, title from notifications where user_id = $1`,
    [A.id],
  );
  check(
    'N-02 Mentee chi duoc thong bao khi buoi da duoc xac nhan',
    toMentee.rows.length === 1 && toMentee.rows[0].type === 'REQUEST_CONFIRMED',
    `${toMentee.rows.length} thong bao: ${toMentee.rows.map((x) => x.type).join(',')}`,
  );

  const autoMentorRows = await db.query(
    `select body from notifications
      where user_id = $1 and created_at >= to_timestamp($2 / 1000.0)`,
    [mentorAuto, STAMP],
  );
  check(
    'Mentor tu dong xac nhan van duoc thong bao (buoi do chiem gio cua ho)',
    autoMentorRows.rows.length === 1,
    `${autoMentorRows.rows.length} thong bao`,
  );

  const holdsLeft = await db.query(
    `select count(*)::int as n from slot_holds where mentee_id in ($1, $2)`,
    [A.id, B.id],
  );
  check(
    'khong con luot giu cho nao sot lai',
    holdsLeft.rows[0].n === 0,
    `${holdsLeft.rows[0].n} luot`,
  );

  await db.end();

  console.log(`\n=== Ket qua: ${pass} dung, ${fail} sai ===`);
  await cleanup();
  process.exit(fail === 0 ? 0 : 1);
})().catch(async (err) => {
  console.error('\nLoi:', err);
  await cleanup().catch(() => {});
  process.exit(1);
});
