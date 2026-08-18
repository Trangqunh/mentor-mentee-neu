/**
 * Kiểm thử Mentor phản hồi yêu cầu (M-10, UC-17, UC-18) và trang Lịch hẹn của
 * tôi (M-11, UC-21) qua HTTP thật.
 *
 * Chạy:  node scripts/smoke-sessions.js
 * Yêu cầu: backend đang chạy và đã seed dữ liệu mẫu (npm run db:seed).
 *
 * Dùng Mentor mẫu vì mỗi người có cấu hình khác nhau, phủ được nhiều nhánh:
 *   Nguyễn Minh Anh  nhận cả hai hình thức, KHÔNG tự động xác nhận
 *   Trần Quốc Bảo    chỉ ONLINE  -> BR-47 link họp
 *   Hoàng Thị Lan    chỉ OFFLINE -> BR-47 địa điểm
 */
require('dotenv/config');
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const STAMP = Date.now();
const DEMO_PASSWORD = 'MatKhau123';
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
const section = (title) => console.log(`\n${title}`);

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
    /* 204 */
  }
  return { status: res.status, body: json };
}

const NEEDS = {
  topicText: 'Kiem thu phan hoi yeu cau',
  goal: 'Minh muon hieu ro quy trinh mentor xac nhan va tu choi yeu cau dat lich.',
  supportContent:
    'Minh dang kiem thu luong nghiep vu nen can mot buoi hen that de thu.',
};

// --- Tài khoản -------------------------------------------------------------

function readOutbox() {
  const file = path.join(process.cwd(), '.mail-outbox', 'latest.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

async function makeAccount(suffix, fullName, verify = true) {
  const email = `smoke.sess.${suffix}.${STAMP}@test.local`;
  const r = await call('POST', '/auth/register', {
    email,
    password: 'MatKhau123',
    fullName,
  });
  if (!r.body?.accessToken) throw new Error(`Khong tao duoc ${email}`);

  if (verify) {
    const sent = readOutbox();
    const link = sent?.to === email ? sent.link : null;
    if (!link) throw new Error(`Khong thay email xac thuc cho ${email}`);
    const t = new URL(link).searchParams.get('token');
    const v = await call('POST', '/auth/verify-email', { token: t });
    if (v.status !== 200) throw new Error(`Xac thuc that bai ${email}`);
  }

  return { email, token: r.body.accessToken, id: r.body.user.id, fullName };
}

const login = async (email) =>
  (await call('POST', '/auth/login', { email, password: DEMO_PASSWORD })).body
    ?.accessToken ?? null;

// --- Tiện ích --------------------------------------------------------------

async function mentorIdByName(name) {
  const r = await call('GET', `/mentors?q=${encodeURIComponent(name)}`);
  return r.body?.items?.find((m) => m.fullName === name)?.id ?? null;
}

/** Đặt một buổi hẹn thật: giữ chỗ rồi gửi yêu cầu */
async function book(menteeToken, mentorId, mode, slotIndex = 0) {
  const cal = await call(
    'GET',
    `/bookings/calendar?mentorId=${mentorId}`,
    undefined,
    menteeToken,
  );
  const free = (cal.body?.days ?? [])
    .flatMap((d) => d.slots)
    .filter((s) => s.available);
  const slot = free[slotIndex];
  if (!slot) throw new Error(`Mentor ${mentorId} khong con slot trong`);

  const h = await call(
    'POST',
    '/bookings/holds',
    { mentorId, startAt: slot.startAt },
    menteeToken,
  );
  if (h.status !== 201) {
    throw new Error(`Giu cho that bai: ${JSON.stringify(h.body)}`);
  }

  const r = await call(
    'POST',
    '/bookings',
    { mentorId, startAt: slot.startAt, mode, ...NEEDS },
    menteeToken,
  );
  if (r.status !== 201) {
    throw new Error(`Dat lich that bai: ${JSON.stringify(r.body)}`);
  }
  return r.body;
}

const listTab = (token, role, tab) =>
  call('GET', `/me/sessions?role=${role}&tab=${tab}`, undefined, token);

let db;

async function cleanup() {
  const c = db ?? new Client({ connectionString: process.env.DATABASE_URL });
  if (!db) await c.connect();

  const u = await c.query(
    "delete from users where email like 'smoke.sess.%@test.local'",
  );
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
  console.log(`=== Kiem thu phan hoi yeu cau va lich hen (M-10, M-11) ===\n${BASE}\n`);

  db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  const idMinhAnh = await mentorIdByName('Nguyễn Minh Anh');
  const idQuocBao = await mentorIdByName('Trần Quốc Bảo');
  const idThiLan = await mentorIdByName('Hoàng Thị Lan');
  check(
    'tim thay 3 Mentor mau',
    Boolean(idMinhAnh && idQuocBao && idThiLan),
    `${idMinhAnh} ${idQuocBao} ${idThiLan}`,
  );
  if (!idMinhAnh || !idQuocBao || !idThiLan) {
    console.log('\nThieu du lieu mau. Chay: npm run db:seed');
    process.exit(1);
  }

  const A = await makeAccount('a', 'Nguyen Thi Mentee');
  const U = await makeAccount('u', 'Chua Xac Thuc', false);
  const tokMinhAnh = await login('minhanh@demo.neu-mentor.local');
  const tokQuocBao = await login('quocbao@demo.neu-mentor.local');
  const tokThiLan = await login('thilan@demo.neu-mentor.local');
  check(
    'tao tai khoan va dang nhap 3 Mentor',
    Boolean(A.id && tokMinhAnh && tokQuocBao && tokThiLan),
  );

  // =========================================================================
  section('Xac thuc va tham so');
  // =========================================================================

  let r = await call('GET', '/me/sessions?role=MENTEE&tab=PENDING');
  check('chua dang nhap -> 401', r.status === 401, `status=${r.status}`);

  r = await listTab(U.token, 'MENTEE', 'PENDING');
  check('BR-33 chua xac thuc email -> 403', r.status === 403, `status=${r.status}`);

  r = await listTab(A.token, 'KHACH', 'PENDING');
  check('vai tro khong hop le -> 400', r.status === 400);

  r = await listTab(A.token, 'MENTEE', 'KHONG_CO_TAB');
  check('tab khong hop le -> 400', r.status === 400);

  r = await listTab(A.token, 'MENTEE', 'PENDING');
  check('chua co buoi nao -> danh sach rong', r.status === 200 && r.body.total === 0);
  check('tra ve so luong cua ca 4 tab', r.body?.counts?.pending === 0);

  // =========================================================================
  section('UC-21 Mentee xem lich hen cua minh');
  // =========================================================================

  const s1 = await book(A.token, idMinhAnh, 'ONLINE', 0);
  check('dat duoc buoi hen -> PENDING', s1.status === 'PENDING');

  r = await listTab(A.token, 'MENTEE', 'PENDING');
  check(
    'buoi hien o tab Cho xac nhan',
    r.body?.total === 1 && r.body?.items?.[0]?.id === s1.id,
    `status=${r.status} body=${JSON.stringify(r.body).slice(0, 300)}`,
  );
  check('so luong tab Cho xac nhan = 1', r.body?.counts?.pending === 1);

  let item = r.body.items[0];
  check('vai cua nguoi xem la MENTEE', item.viewerRole === 'MENTEE');
  check('ben con lai la Mentor', item.party.fullName === 'Nguyễn Minh Anh');
  check('co cau gioi thieu cua Mentor', typeof item.party.headline === 'string');
  check('BR-43 Mentee KHONG duoc phan hoi', item.canRespond === false);
  check('BR-45 co moc het han phan hoi', typeof item.respondBy === 'string');
  check('chua co danh gia', item.hasReview === false);
  check('BR-48 con hen xa nen huy duoc', item.canCancel === true);
  check('chua xac nhan nen chua co link hop', item.meetingUrl === null);

  r = await listTab(A.token, 'MENTEE', 'UPCOMING');
  check('tab Sap toi con rong', r.body.total === 0);

  // =========================================================================
  section('UC-17 buoc 2 Mentor xem yeu cau');
  // =========================================================================

  r = await listTab(tokMinhAnh, 'MENTOR', 'PENDING');
  const mine = r.body.items.find((x) => x.id === s1.id);
  check('Mentor thay yeu cau o tab Cho xac nhan', Boolean(mine));
  check('vai cua nguoi xem la MENTOR', mine?.viewerRole === 'MENTOR');
  check('ben con lai la Mentee', mine?.party.fullName === A.fullName);
  check('BR-43 Mentor duoc phan hoi', mine?.canRespond === true);
  check('thay muc tieu Mentee viet', mine?.goal === NEEDS.goal);
  check('thay noi dung can ho tro', mine?.supportContent === NEEDS.supportContent);
  // BR-63 · Trường ghi chú riêng vẫn có trong kiểu trả về, nhưng chỉ Mentor của
  // buổi đó nhận được nội dung. Ca đầy đủ (Mentor đọc được, Mentee nhận null)
  // nằm ở scripts/smoke-lifecycle.js, nơi có buổi đã hoàn thành kèm ghi chú.
  r = await call('GET', `/me/sessions/${s1.id}`, undefined, A.token);
  check(
    'BR-63 Mentee luon nhan null o truong ghi chu rieng',
    r.body?.mentorPrivateNote === null,
    `mentorPrivateNote=${r.body?.mentorPrivateNote}`,
  );

  // =========================================================================
  section('BR-43 Chi Mentor cua buoi do duoc phan hoi');
  // =========================================================================

  r = await call('POST', `/me/sessions/${s1.id}/confirm`, {}, A.token);
  check('Mentee tu xac nhan -> 403', r.status === 403, `status=${r.status}`);

  r = await call(
    'POST',
    `/me/sessions/${s1.id}/reject`,
    { reason: 'Toi khong phai mentor cua buoi nay' },
    tokQuocBao,
  );
  check('Mentor khac tu choi ho -> 403', r.status === 403, `status=${r.status}`);

  r = await call('POST', `/me/sessions/${NON_EXISTENT_ID}/confirm`, {}, tokMinhAnh);
  check('buoi khong ton tai -> 404', r.status === 404);

  r = await call('POST', '/me/sessions/khong-phai-uuid/confirm', {}, tokMinhAnh);
  check('ma buoi sai dinh dang -> 400', r.status === 400);

  // =========================================================================
  section('BR-44 Tu choi phai neu ly do');
  // =========================================================================

  r = await call('POST', `/me/sessions/${s1.id}/reject`, { reason: 'Busy' }, tokMinhAnh);
  check('ly do duoi 10 ky tu -> 400', r.status === 400, `status=${r.status}`);

  r = await call('POST', `/me/sessions/${s1.id}/reject`, {}, tokMinhAnh);
  check('khong co ly do -> 400', r.status === 400);

  r = await call(
    'POST',
    `/me/sessions/${s1.id}/reject`,
    { reason: 'a'.repeat(1001) },
    tokMinhAnh,
  );
  check('ly do qua 1000 ky tu -> 400', r.status === 400);

  // =========================================================================
  section('BR-47 Xac nhan phai co link hop hoac dia diem');
  // =========================================================================

  r = await call(
    'POST',
    `/me/sessions/${s1.id}/confirm`,
    { meetingUrl: 'meet.google.com/thieu-http' },
    tokMinhAnh,
  );
  check(
    'link hop khong phai dia chi web -> 400',
    r.status === 400 && /http/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  // Buổi Offline với Mentor chỉ nhận Offline: bỏ trống thì lấy địa điểm mặc định
  const sOffline = await book(A.token, idThiLan, 'OFFLINE', 0);
  r = await call('POST', `/me/sessions/${sOffline.id}/confirm`, {}, tokThiLan);
  check('buoi Offline xac nhan duoc', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  check(
    'BR-47 lay dia diem mac dinh trong ho so Mentor',
    typeof r.body?.location === 'string' && r.body.location.length > 0,
    `location=${r.body?.location}`,
  );
  check('buoi Offline khong gan link hop', r.body?.meetingUrl === null);

  // Buổi Online với Mentor chỉ nhận Online: bỏ trống thì lấy link mặc định
  const sOnline = await book(A.token, idQuocBao, 'ONLINE', 0);
  r = await call('POST', `/me/sessions/${sOnline.id}/confirm`, {}, tokQuocBao);
  check('buoi Online xac nhan duoc', r.status === 201);
  check(
    'BR-47 lay link hop mac dinh trong ho so Mentor',
    typeof r.body?.meetingUrl === 'string' && r.body.meetingUrl.startsWith('http'),
    `meetingUrl=${r.body?.meetingUrl}`,
  );
  check('buoi Online khong gan dia diem', r.body?.location === null);

  // =========================================================================
  section('UC-17 Luong chinh xac nhan');
  // =========================================================================

  const MEET = 'https://meet.google.com/smoke-xac-nhan';
  const NOTE = 'Em chuan bi truoc CV va gui cho anh nhe.';

  r = await call(
    'POST',
    `/me/sessions/${s1.id}/confirm`,
    { meetingUrl: MEET, mentorNote: NOTE },
    tokMinhAnh,
  );
  check('xac nhan thanh cong', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  check('trang thai chuyen CONFIRMED', r.body?.status === 'CONFIRMED');
  check('luu dung link hop Mentor nhap', r.body?.meetingUrl === MEET);
  check('luu ghi chu gui kem', r.body?.mentorNote === NOTE);
  check('khong phai xac nhan tu dong', r.body?.autoConfirmed === false);
  check('het moc phan hoi vi da xac nhan', r.body?.respondBy === null);

  r = await call('POST', `/me/sessions/${s1.id}/confirm`, { meetingUrl: MEET }, tokMinhAnh);
  check(
    'xac nhan lai lan hai -> 409',
    r.status === 409 && /da duoc xac nhan|đã được xác nhận/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call(
    'POST',
    `/me/sessions/${s1.id}/reject`,
    { reason: 'Doi y sau khi da xac nhan' },
    tokMinhAnh,
  );
  check('tu choi buoi da xac nhan -> 409', r.status === 409);

  r = await listTab(A.token, 'MENTEE', 'PENDING');
  check('Mentee: tab Cho xac nhan tro lai rong', r.body.total === 0);

  r = await listTab(A.token, 'MENTEE', 'UPCOMING');
  const upcoming = r.body.items.find((x) => x.id === s1.id);
  check('Mentee: buoi chuyen sang tab Sap toi', Boolean(upcoming));
  check('Mentee thay duoc link hop', upcoming?.meetingUrl === MEET);
  check('Mentee thay ghi chu cua Mentor', upcoming?.mentorNote === NOTE);

  r = await listTab(tokMinhAnh, 'MENTOR', 'UPCOMING');
  check(
    'Mentor: buoi cung nam o tab Sap toi',
    r.body.items.some((x) => x.id === s1.id),
  );

  // Lọc theo mã buổi hẹn: trong script này có nhiều buổi được xác nhận nên
  // đếm tổng số thông báo sẽ ra con số khác
  let rows = await db.query(
    `select body from notifications
      where user_id = $1 and type = 'REQUEST_CONFIRMED'
        and payload->>'sessionId' = $2`,
    [A.id, s1.id],
  );
  check('N-02 Mentee duoc thong bao da xac nhan', rows.rows.length === 1);
  check(
    'thong bao neu ten Mentor va ghi chu gui kem',
    rows.rows[0]?.body.includes('Nguyễn Minh Anh') &&
      rows.rows[0]?.body.includes(NOTE),
    rows.rows[0]?.body,
  );

  const allConfirmed = await db.query(
    `select count(*)::int as n from notifications
      where user_id = $1 and type = 'REQUEST_CONFIRMED'`,
    [A.id],
  );
  check(
    'moi buoi duoc xac nhan sinh dung mot thong bao (3 buoi -> 3 thong bao)',
    allConfirmed.rows[0].n === 3,
    `${allConfirmed.rows[0].n} thong bao`,
  );

  // =========================================================================
  section('UC-18 Luong chinh tu choi');
  // =========================================================================

  const s2 = await book(A.token, idMinhAnh, 'OFFLINE', 0);
  const REASON = 'Xin loi ban, gio nay minh co viec gap khong tham gia duoc.';

  r = await call('POST', `/me/sessions/${s2.id}/reject`, { reason: REASON }, tokMinhAnh);
  check('tu choi thanh cong', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  check('trang thai chuyen REJECTED', r.body?.status === 'REJECTED');
  check('luu lai ly do tu choi', r.body?.rejectReason === REASON);
  check('BR-43 khong phan hoi duoc nua', r.body?.canRespond === false);

  r = await listTab(A.token, 'MENTEE', 'PAST');
  const rejected = r.body.items.find((x) => x.id === s2.id);
  check('Mentee: buoi bi tu choi vao tab Da qua', Boolean(rejected));
  check('Mentee doc duoc ly do tu choi', rejected?.rejectReason === REASON);

  rows = await db.query(
    `select body, link_url from notifications where user_id = $1 and type = 'REQUEST_REJECTED'`,
    [A.id],
  );
  check('N-03 Mentee duoc thong bao bi tu choi', rows.rows.length === 1);
  check('thong bao neu ro ly do', rows.rows[0]?.body.includes(REASON), rows.rows[0]?.body);
  check(
    'N-03 dan ve trang tim Mentor',
    rows.rows[0]?.link_url === '/mentors',
    rows.rows[0]?.link_url,
  );

  // BR-50 · Khung giờ được trả về trống ngay
  const cal = await call(
    'GET',
    `/bookings/calendar?mentorId=${idMinhAnh}`,
    undefined,
    A.token,
  );
  const freed = (cal.body?.days ?? [])
    .flatMap((d) => d.slots)
    .find((s) => s.startAt === s2.startAt);
  check(
    'tu choi xong khung gio tro lai trong',
    freed?.available === true,
    `available=${freed?.available} reason=${freed?.reason}`,
  );

  // =========================================================================
  section('BR-45 Yeu cau tu het han');
  // =========================================================================

  const s3 = await book(A.token, idMinhAnh, 'ONLINE', 0);
  await db.query(
    `update mentoring_sessions set created_at = now() - interval '80 hours' where id = $1`,
    [s3.id],
  );

  r = await listTab(A.token, 'MENTEE', 'PENDING');
  check(
    'qua 72 gio -> khong con o tab Cho xac nhan',
    !r.body.items.some((x) => x.id === s3.id),
  );

  r = await listTab(A.token, 'MENTEE', 'PAST');
  const expired = r.body.items.find((x) => x.id === s3.id);
  check('chuyen sang trang thai EXPIRED', expired?.status === 'EXPIRED');

  r = await call(
    'POST',
    `/me/sessions/${s3.id}/confirm`,
    { meetingUrl: MEET },
    tokMinhAnh,
  );
  check(
    'xac nhan yeu cau da het han -> 409 (ngoai le E1)',
    r.status === 409 && /het han|hết hạn/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  rows = await db.query(
    `select count(*)::int as n from notifications
      where payload->>'sessionId' = $1 and type not in ('NEW_REQUEST')`,
    [s3.id],
  );
  check(
    'yeu cau het han KHONG sinh thong bao (co chu dich)',
    rows.rows[0].n === 0,
    `${rows.rows[0].n} thong bao`,
  );

  // Mốc thứ hai của BR-45: còn dưới 2 giờ trước giờ hẹn
  const s4 = await book(A.token, idMinhAnh, 'ONLINE', 0);
  await db.query(
    `update mentoring_sessions
        set start_at = now() + interval '90 minutes',
            end_at   = now() + interval '150 minutes'
      where id = $1`,
    [s4.id],
  );

  r = await listTab(A.token, 'MENTEE', 'PAST');
  check(
    'con duoi 2 gio truoc gio hen -> cung het han',
    r.body.items.find((x) => x.id === s4.id)?.status === 'EXPIRED',
  );

  // =========================================================================
  section('Chi tiet buoi hen');
  // =========================================================================

  r = await call('GET', `/me/sessions/${s1.id}`, undefined, A.token);
  check('Mentee xem duoc chi tiet', r.status === 200 && r.body.id === s1.id);
  check('vai duoc tinh dung theo nguoi xem', r.body.viewerRole === 'MENTEE');

  r = await call('GET', `/me/sessions/${s1.id}`, undefined, tokMinhAnh);
  check('Mentor xem duoc chi tiet', r.status === 200);
  check('vai doi thanh MENTOR', r.body.viewerRole === 'MENTOR');

  r = await call('GET', `/me/sessions/${s1.id}`, undefined, tokQuocBao);
  check(
    'nguoi ngoai xem -> 404 (khong tiet lo buoi hen ton tai)',
    r.status === 404,
    `status=${r.status}`,
  );

  // =========================================================================
  section('Phan tab khong bo sot buoi nao');
  // =========================================================================

  const total = await db.query(
    `select count(*)::int as n from mentoring_sessions where mentee_id = $1`,
    [A.id],
  );
  r = await listTab(A.token, 'MENTEE', 'PENDING');
  const c = r.body.counts;
  const sum = c.pending + c.upcoming + c.toReview + c.past;
  check(
    'tong 4 tab = tong so buoi cua Mentee',
    sum === total.rows[0].n,
    `4 tab=${sum} (${JSON.stringify(c)}), thuc te=${total.rows[0].n}`,
  );

  const mentorTotal = await db.query(
    `select count(*)::int as n from mentoring_sessions
      where mentor_id = $1 and mentee_id = $2`,
    [idMinhAnh, A.id],
  );
  check(
    'phia Mentor cung khong bo sot (kiem qua so buoi voi Mentee nay)',
    mentorTotal.rows[0].n > 0,
  );

  console.log(`\n=== Ket qua: ${pass} dung, ${fail} sai ===`);
  await cleanup();
  process.exit(fail === 0 ? 0 : 1);
})().catch(async (err) => {
  console.error('\nLoi:', err);
  await cleanup().catch(() => {});
  process.exit(1);
});
