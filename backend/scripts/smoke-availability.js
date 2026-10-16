/**
 * Kiểm thử lịch rảnh Mentor và thuật toán chia slot (M-08, UC-14) qua HTTP thật.
 *
 * Chạy:  node scripts/smoke-availability.js
 * Yêu cầu: backend đang chạy và đã seed dữ liệu mẫu (npm run db:seed).
 *
 * Script tự tạo một tài khoản thử nghiệm rồi tự xóa ở cuối.
 */
require('dotenv/config');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const EMAIL = `smoke.avail.${Date.now()}@test.local`;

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

// --- Tiện ích ngày tháng theo giờ Việt Nam ---------------------------------

const todayVn = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
    new Date(),
  );

const addDays = (date, n) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

const weekdayOf = (date) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

/** POST trong NestJS trả 201, PATCH và DELETE trả 200 */
const created = (status) => status === 201;

const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';
const MEET_URL = 'https://meet.google.com/smoke-test-neu';
const PLACE = 'Sảnh nhà A2, Đại học Kinh tế Quốc dân';

async function cleanup() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query(
    "delete from users where email like 'smoke.avail.%@test.local'",
  );
  console.log(`\nDa don ${r.rowCount} tai khoan thu nghiem.`);
  await c.end();
}

(async () => {
  console.log(`=== Kiem thu lich ranh Mentor (M-08, UC-14) ===\n${BASE}\n`);

  // --- Chưa đăng nhập ------------------------------------------------------
  let r = await call('GET', '/me/availability');
  check('chua dang nhap -> 401', r.status === 401, `status=${r.status}`);

  r = await call('POST', '/auth/register', {
    email: EMAIL,
    password: 'MatKhau123',
    fullName: 'Le Thi Lich',
  });
  token = r.body?.accessToken;
  const myId = r.body?.user?.id;
  check('tao tai khoan thu nghiem', Boolean(token) && Boolean(myId));

  // --- Chưa khai hồ sơ Mentor ---------------------------------------------
  console.log('\nChua khai ho so Mentor');
  r = await call('GET', '/me/availability');
  check('doc duoc, khong bao loi', r.status === 200, `status=${r.status}`);
  check('hasMentorProfile = false', r.body?.hasMentorProfile === false);
  check('khong co khung gio nao', r.body?.rules?.length === 0);
  check('ban xem truoc rong', r.body?.preview?.length === 0);

  r = await call('PATCH', '/me/availability/config', {
    sessionDurationMinutes: 45,
  });
  check(
    'chua co ho so -> 404 kem huong dan',
    r.status === 404 && /ho so Mentor|hồ sơ Mentor/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call('POST', '/me/availability/rules', {
    weekday: 2,
    startMinute: 1140,
    endMinute: 1290,
  });
  check('chua co ho so -> khong them duoc khung gio', r.status === 404);

  // --- Tạo hồ sơ Mentor ở trạng thái DRAFT --------------------------------
  r = await call('PATCH', '/me/mentor-profile', {
    mentorType: 'ALUMNI',
    headline: 'Kiem thu lich ranh',
  });
  check('\ntao ho so Mentor (DRAFT)', r.status === 200 && r.body?.exists === true);

  r = await call('GET', '/me/availability');
  check('hasMentorProfile = true', r.body?.hasMentorProfile === true);
  check('mac dinh 60 phut', r.body?.sessionDurationMinutes === 60);
  check('mac dinh nhan ONLINE', r.body?.acceptedMode === 'ONLINE');
  check('mac dinh KHONG tu dong xac nhan', r.body?.autoConfirm === false);
  check(
    'ho so DRAFT van vao duoc trang khai lich (chuan bi truoc khi duyet)',
    r.body?.status === 'DRAFT',
  );

  // =========================================================================
  // BR-32 · Nhận hình thức nào thì phải có thông tin của hình thức đó
  // =========================================================================
  console.log('\nBR-32 Hinh thuc nhan va thong tin kem theo');

  r = await call('PATCH', '/me/availability/config', {
    sessionDurationMinutes: 45,
  });
  check(
    'nhan ONLINE ma chua co link hop -> 400 (ngoai le E4)',
    r.status === 400 && /link hop|link họp/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call('PATCH', '/me/availability/config', {
    sessionDurationMinutes: 45,
    defaultMeetingUrl: 'meet.google.com/thieu-http',
  });
  check(
    'link hop khong phai dia chi web -> 400',
    r.status === 400 && /http/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call('PATCH', '/me/availability/config', {
    sessionDurationMinutes: 45,
    defaultMeetingUrl: MEET_URL,
  });
  check('co link hop -> luu duoc', r.status === 200, `msg=${r.body?.message}`);
  check('thoi luong da doi thanh 45', r.body?.sessionDurationMinutes === 45);

  r = await call('PATCH', '/me/availability/config', {
    acceptedMode: 'OFFLINE',
  });
  check(
    'nhan OFFLINE ma chua co dia diem -> 400',
    r.status === 400 && /dia diem|địa điểm/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call('PATCH', '/me/availability/config', {
    acceptedMode: 'OFFLINE',
    defaultLocation: PLACE,
  });
  check('OFFLINE kem dia diem -> luu duoc', r.status === 200);
  check(
    'khong nhan ONLINE nua thi link hop duoc xoa',
    r.body?.defaultMeetingUrl === null,
    `defaultMeetingUrl=${r.body?.defaultMeetingUrl}`,
  );

  r = await call('PATCH', '/me/availability/config', {
    acceptedMode: 'BOTH',
    defaultMeetingUrl: MEET_URL,
  });
  check('BOTH can ca hai -> co san dia diem cu nen luu duoc', r.status === 200);
  check(
    'BOTH giu ca link hop va dia diem',
    r.body?.defaultMeetingUrl === MEET_URL && r.body?.defaultLocation === PLACE,
  );

  // =========================================================================
  // BR-25 · Thoi luong la boi so cua 15 phut, trong khoang 30-120
  //
  // Tu ban 1.13 danh sach ba muc 30/45/60 duoc thay bang mot quy tac, nen 90 va
  // 120 nay HOP LE. Truoc day 90 nam trong nhom bi tu choi.
  // =========================================================================
  console.log('\nBR-25 Thoi luong buoi');
  for (const value of [30, 45, 60, 75, 90, 105, 120]) {
    r = await call('PATCH', '/me/availability/config', {
      sessionDurationMinutes: value,
    });
    check(`nhan ${value} phut`, r.status === 200 && r.body?.sessionDurationMinutes === value);
  }

  // 50 va 100: khong phai boi so cua 15. 15: duoi san. 150: vuot tran. 0: vo nghia
  for (const value of [50, 100, 15, 150, 0]) {
    r = await call('PATCH', '/me/availability/config', {
      sessionDurationMinutes: value,
    });
    check(`tu choi ${value} phut`, r.status === 400, `status=${r.status}`);
  }

  // =========================================================================
  // BR-26 · Thoi gian nghi giua hai buoi
  //
  // Mac dinh 0 (cac buoi ke sat nhau). Boi so cua 5, trong khoang 0-30.
  // =========================================================================
  console.log('\nBR-26 Nghi giua hai buoi');

  for (const value of [0, 5, 10, 15, 30]) {
    r = await call('PATCH', '/me/availability/config', {
      bufferMinutes: value,
    });
    check(
      `nhan nghi ${value} phut`,
      r.status === 200 && r.body?.bufferMinutes === value,
      `status=${r.status} tra ve ${r.body?.bufferMinutes}`,
    );
  }

  // 7 va 13: khong phai boi so cua 5. 35 va 60: vuot tran 30. -5: am
  for (const value of [7, 13, 35, 60, -5]) {
    r = await call('PATCH', '/me/availability/config', {
      bufferMinutes: value,
    });
    check(`tu choi nghi ${value} phut`, r.status === 400, `status=${r.status}`);
  }

  // Dat ve 0 de cac phan sau tinh toan nhu truoc
  await call('PATCH', '/me/availability/config', { bufferMinutes: 0 });

  // Đặt lại về 45 phút để tính toán ở các phần sau
  await call('PATCH', '/me/availability/config', {
    sessionDurationMinutes: 45,
  });

  // =========================================================================
  // BR-24 · Khung giờ đủ dài và không chồng lấn
  // =========================================================================
  console.log('\nBR-24 Khung gio ranh');

  // Thứ 3, 19:00–21:30 = 150 phút, thời lượng 45 -> 3 buổi (150 = 45*3 + 15 du)
  r = await call('POST', '/me/availability/rules', {
    weekday: 2,
    startMinute: 1140,
    endMinute: 1290,
  });
  check(
    'them khung Thu 3 19:00-21:30',
    created(r.status),
    `status=${r.status} msg=${r.body?.message}`,
  );
  check('mot khung -> 1 ban ghi', r.body?.rules?.length === 1);
  check(
    'BR-27 chia o lien tiep, bo phan du: 150 phut / 45 = 3 buoi',
    r.body?.rules?.[0]?.slotCount === 3,
    `slotCount=${r.body?.rules?.[0]?.slotCount}`,
  );
  check('slotsPerWeek = 3', r.body?.slotsPerWeek === 3);
  const ruleId = r.body.rules[0].id;

  // --- BR-26 · Khoang nghi lam giam so buoi, dung nhu tinh toan -------------
  //
  // Cung khung 19:00-21:30 (1140-1290, dai 150 phut), buoi 45 phut:
  //
  //   nghi 0 phut  -> 19:00, 19:45, 20:30 = 3 buoi (con du 15 phut)
  //   nghi 15 phut -> buoc nhay 60 phut:
  //                   t=1140 (19:00): 1140+45=1185 <= 1290  -> nhan
  //                   t=1200 (20:00): 1200+45=1245 <= 1290  -> nhan
  //                   t=1260 (21:00): 1260+45=1305 >  1290  -> dung
  //                   = 2 buoi
  //
  // DIEM QUAN TRONG: buoi CUOI khong can khoang nghi theo sau. Buoi 20:00 ket
  // thuc 20:45 va chi con 45 phut toi 21:30 — khong du cho 15 phut nghi cong
  // mot buoi 45 phut nua, nhung ban than no van vua. Neu dieu kien dung cung
  // cong khoang nghi thi no se bi loai oan va ket qua chi con 1 buoi.
  r = await call('PATCH', '/me/availability/config', { bufferMinutes: 15 });
  check(
    'BR-26 nghi 15 phut: khung 150 phut / buoi 45 -> 2 buoi',
    r.body?.rules?.[0]?.slotCount === 2,
    `slotCount=${r.body?.rules?.[0]?.slotCount}`,
  );
  check('slotsPerWeek giam theo', r.body?.slotsPerWeek === 2);

  // Kiem tren lich that, khong chi tren con so slotCount: cac moc gio phai
  // cach nhau dung 60 phut (45 buoi + 15 nghi)
  r = await call('GET', '/me/availability');
  const bufDay = (r.body?.preview ?? []).find((d) => d.weekday === 2);
  if (bufDay && bufDay.slots.length >= 2) {
    const gap =
      (new Date(bufDay.slots[1].startAt) - new Date(bufDay.slots[0].startAt)) /
      60_000;
    check(
      'hai buoi lien nhau cach dung 60 phut (45 + 15 nghi)',
      gap === 60,
      `cach ${gap} phut`,
    );
    const len =
      (new Date(bufDay.slots[0].endAt) - new Date(bufDay.slots[0].startAt)) /
      60_000;
    check('do dai buoi KHONG bi khoang nghi lam doi', len === 45, `${len} phut`);
  } else {
    check('co du lieu xem truoc de kiem khoang nghi', false, 'khong co slot');
  }

  // Tra ve 0 de cac phep kiem sau giu nguyen ky vong cu
  r = await call('PATCH', '/me/availability/config', { bufferMinutes: 0 });
  check('bo khoang nghi -> quay lai 3 buoi', r.body?.rules?.[0]?.slotCount === 3);

  r = await call('POST', '/me/availability/rules', {
    weekday: 2,
    startMinute: 1200,
    endMinute: 1300,
  });
  check(
    'khung chong lan cung ngay -> 400 (ngoai le E1)',
    r.status === 400 && /chong lan|chồng lấn/i.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call('POST', '/me/availability/rules', {
    weekday: 4,
    startMinute: 1200,
    endMinute: 1230,
  });
  check(
    'khung 30 phut ngan hon thoi luong 45 -> 400 (ngoai le E2)',
    r.status === 400 && /45/.test(r.body?.message ?? ''),
    `status=${r.status} msg=${r.body?.message}`,
  );

  r = await call('POST', '/me/availability/rules', {
    weekday: 4,
    startMinute: 1200,
    endMinute: 1140,
  });
  check('gio ket thuc truoc gio bat dau -> 400', r.status === 400);

  r = await call('POST', '/me/availability/rules', {
    weekday: 4,
    startMinute: 1380,
    endMinute: 1500,
  });
  check('khung vuot qua nua dem -> 400', r.status === 400);

  r = await call('POST', '/me/availability/rules', {
    weekday: 7,
    startMinute: 600,
    endMinute: 700,
  });
  check('thu trong tuan ngoai 0..6 -> 400', r.status === 400);

  // Khung liền kề (kết thúc = bắt đầu) KHÔNG tính là chồng lấn
  r = await call('POST', '/me/availability/rules', {
    weekday: 2,
    startMinute: 1290,
    endMinute: 1380,
  });
  check(
    'khung lien ke 21:30-23:00 khong bi coi la chong lan',
    created(r.status),
    `status=${r.status} msg=${r.body?.message}`,
  );
  check(
    'slotsPerWeek = 3 + 2 = 5',
    r.body?.slotsPerWeek === 5,
    `slotsPerWeek=${r.body?.slotsPerWeek}`,
  );
  const adjacentId = r.body.rules.find((x) => x.startMinute === 1290).id;

  // --- Ngoại lệ E3c: đổi thời lượng làm khung hóa ra quá ngắn -------------
  console.log('\nNgoai le E3c Doi thoi luong khien khung qua ngan');
  r = await call('PATCH', '/me/availability/config', {
    sessionDurationMinutes: 60,
  });
  check('doi sang 60 phut -> van luu duoc', r.status === 200);
  check(
    'KHONG xoa khung nao (van con 2 khung)',
    r.body?.rules?.length === 2,
    `rules=${r.body?.rules?.length}`,
  );
  check(
    'khung 150 phut -> 2 buoi 60 phut',
    r.body?.rules?.find((x) => x.startMinute === 1140)?.slotCount === 2,
  );
  check(
    'khung 90 phut -> 1 buoi 60 phut',
    r.body?.rules?.find((x) => x.startMinute === 1290)?.slotCount === 1,
  );

  await call('PATCH', '/me/availability/config', {
    sessionDurationMinutes: 45,
  });

  // --- Xóa khung giờ ------------------------------------------------------
  console.log('\nXoa khung gio (BR-31)');
  r = await call('DELETE', `/me/availability/rules/${adjacentId}`);
  check('xoa duoc khung', r.status === 200 && r.body?.rules?.length === 1);
  r = await call('DELETE', `/me/availability/rules/${NON_EXISTENT_ID}`);
  check('xoa khung khong ton tai -> 404', r.status === 404);

  // =========================================================================
  // Thuật toán chia slot — bản xem trước 2 tuần (UC-14 bước 5)
  // =========================================================================
  console.log('\nBan xem truoc lich trong 2 tuan');
  r = await call('GET', '/me/availability');
  const preview = r.body.preview;
  check('co ban xem truoc', Array.isArray(preview) && preview.length > 0);
  check(
    'chi hien ngay dung thu 3 (2 lan trong 14 ngay)',
    preview.length === 2 && preview.every((d) => d.weekday === 2),
    `so ngay=${preview.length}, cac thu=${preview.map((d) => d.weekday).join(',')}`,
  );
  check(
    'moi ngay co 3 buoi',
    preview.every((d) => d.slots.length === 3),
    preview.map((d) => `${d.date}:${d.slots.length}`).join(' '),
  );

  const day = preview[0];
  const lengths = day.slots.map(
    (s) => (new Date(s.endAt) - new Date(s.startAt)) / 60000,
  );
  check(
    'moi buoi dai dung 45 phut',
    lengths.every((x) => x === 45),
    lengths.join(','),
  );
  check(
    'cac buoi lien tiep, khong chong lan',
    day.slots.every((s, i) => i === 0 || s.startAt === day.slots[i - 1].endAt),
    day.slots.map((s) => s.startAt).join(' '),
  );
  check(
    'buoi dau bat dau 19:00 gio Viet Nam',
    new Date(day.slots[0].startAt).toISOString().slice(11, 16) === '12:00',
    new Date(day.slots[0].startAt).toISOString(),
  );
  check(
    'ngay trong ban xem truoc khong o qua khu',
    preview.every((d) => d.date >= todayVn()),
  );

  // --- BR-28 · Đặt trước tối thiểu 12 giờ ---------------------------------
  console.log('\nBR-28 Chi dat duoc buoi cach hien tai tren 12 gio');
  const todayWeekday = weekdayOf(todayVn());

  // Khung 00:00–19:00 chứ không phải cả ngày: khung Thứ 3 19:00–21:30 ở trên vẫn
  // đang tồn tại, nên nếu hôm nay đúng là Thứ 3 thì khung cả ngày sẽ bị từ chối
  // vì chồng lấn (BR-24). Dừng ở 19:00 thì phép kiểm tra chạy đúng mọi ngày
  // trong tuần — trước đây nó chỉ hỏng vào Thứ 3.
  r = await call('POST', '/me/availability/rules', {
    weekday: todayWeekday,
    startMinute: 0,
    endMinute: 1140,
  });
  check(
    'them khung 00:00-19:00 cho hom nay',
    created(r.status),
    `status=${r.status} msg=${r.body?.message}`,
  );
  const wholeDayId = r.body.rules.find(
    (x) => x.weekday === todayWeekday && x.startMinute === 0,
  ).id;

  r = await call('GET', '/me/availability');
  const todayEntry = r.body.preview.find((d) => d.date === todayVn());
  check('hom nay xuat hien trong ban xem truoc', Boolean(todayEntry));

  const limit = Date.now() + 12 * 3600 * 1000;
  const allSlots = r.body.preview.flatMap((d) => d.slots);
  const soon = allSlots.filter((s) => new Date(s.startAt).getTime() < limit);
  check(
    `buoi cach hien tai duoi 12 gio deu bi khoa (${soon.length} buoi)`,
    soon.length > 0 && soon.every((s) => s.available === false),
  );
  check(
    'ly do khoa ghi ro TOO_SOON hoac BOOKED',
    soon.every((s) => s.reason === 'TOO_SOON' || s.reason === 'BOOKED'),
    [...new Set(soon.map((s) => s.reason))].join(','),
  );
  check(
    'buoi cach hien tai tren 12 gio thi dat duoc',
    allSlots
      .filter((s) => new Date(s.startAt).getTime() >= limit)
      .every((s) => s.available === true),
  );
  check(
    'buoi bi khoa VAN duoc tra ve de hien dang gach mo',
    todayEntry.slots.length > todayEntry.availableCount,
    `${todayEntry.slots.length} buoi, ${todayEntry.availableCount} dat duoc`,
  );

  // --- BR-30 · Ngoại lệ nghỉ ----------------------------------------------
  console.log('\nBR-30 Ngoai le nghi');
  r = await call('POST', '/me/availability/exceptions', {
    startDate: todayVn(),
    endDate: todayVn(),
    reason: 'Kiem thu ngay nghi',
  });
  check(
    'them ngay nghi hom nay',
    created(r.status),
    `status=${r.status} msg=${r.body?.message}`,
  );
  check('co 1 khoang nghi', r.body?.exceptions?.length === 1);
  check(
    'hom nay bien mat khoi ban xem truoc',
    !r.body.preview.some((d) => d.date === todayVn()),
    r.body.preview.map((d) => d.date).join(' '),
  );
  const exceptionId = r.body.exceptions[0].id;

  r = await call('POST', '/me/availability/exceptions', {
    startDate: addDays(todayVn(), 5),
    endDate: addDays(todayVn(), 1),
  });
  check('ngay ket thuc truoc ngay bat dau -> 400', r.status === 400);

  r = await call('POST', '/me/availability/exceptions', {
    startDate: addDays(todayVn(), 1),
    endDate: addDays(todayVn(), 200),
  });
  check('khoang nghi dai qua 90 ngay -> 400', r.status === 400);

  r = await call('POST', '/me/availability/exceptions', {
    startDate: addDays(todayVn(), -30),
    endDate: addDays(todayVn(), -10),
  });
  check('khoang nghi hoan toan o qua khu -> 400', r.status === 400);

  r = await call('POST', '/me/availability/exceptions', {
    startDate: addDays(todayVn(), 3),
    endDate: addDays(todayVn(), 6),
  });
  check('khoang nhieu ngay -> luu duoc', created(r.status), `status=${r.status}`);
  check(
    'khong ngay nao trong khoang nghi con trong ban xem truoc',
    !r.body.preview.some(
      (d) => d.date >= addDays(todayVn(), 3) && d.date <= addDays(todayVn(), 6),
    ),
  );
  const rangeId = r.body.exceptions.find(
    (e) => e.startDate === addDays(todayVn(), 3),
  ).id;

  r = await call('DELETE', `/me/availability/exceptions/${rangeId}`);
  check('bo khoang nghi', r.status === 200 && r.body?.exceptions?.length === 1);
  r = await call('DELETE', `/me/availability/exceptions/${NON_EXISTENT_ID}`);
  check('bo khoang nghi khong ton tai -> 404', r.status === 404);

  await call('DELETE', `/me/availability/exceptions/${exceptionId}`);
  await call('DELETE', `/me/availability/rules/${wholeDayId}`);

  // --- Xóa hết khung giờ (ngoại lệ E6) ------------------------------------
  console.log('\nNgoai le E6 Xoa het khung gio');
  r = await call('DELETE', `/me/availability/rules/${ruleId}`);
  check('xoa duoc khung cuoi cung', r.status === 200);
  check('khong con khung nao', r.body?.rules?.length === 0);
  check('slotsPerWeek = 0', r.body?.slotsPerWeek === 0);
  check('ban xem truoc rong', r.body?.preview?.length === 0);

  // =========================================================================
  // Lịch trống công khai của Mentor (chuẩn bị cho UC-16)
  // =========================================================================
  console.log('\nLich trong cong khai');
  const mentors = (await call('GET', '/mentors')).body.items;
  const target = mentors.find((m) => m.fullName === 'Nguyễn Minh Anh');
  check('tim thay mentor mau Nguyen Minh Anh', Boolean(target));

  token = null; // đọc công khai, không gửi token
  r = await call('GET', `/mentors/${target.id}/slots`);
  check('doc duoc khi CHUA dang nhap', r.status === 200, `status=${r.status}`);
  check('tra ve danh sach ngay', Array.isArray(r.body) && r.body.length > 0);

  const publicDays = r.body;

  // Kiểm TÍNH CHẤT của lịch, không viết cứng thứ trong tuần hay số phút. Lịch
  // của Mentor mẫu có thể được sửa qua giao diện, mà điều đáng kiểm là thuật
  // toán chia slot chạy đúng, không phải mentor đang khai những thứ nào.
  const detail = (await call('GET', `/mentors/${target.id}`)).body;
  const duration = detail.sessionDurationMinutes;

  check(
    `moi buoi dai dung thoi luong Mentor dang chon (${duration} phut)`,
    publicDays
      .flatMap((d) => d.slots)
      .every((s) => (new Date(s.endAt) - new Date(s.startAt)) / 60000 === duration),
    [
      ...new Set(
        publicDays
          .flatMap((d) => d.slots)
          .map((s) => (new Date(s.endAt) - new Date(s.startAt)) / 60000),
      ),
    ].join(','),
  );

  // BR-24 · Khung giờ lặp theo tuần.
  //
  // CA TEST NAY TRUOC DAY SO TRUC TIEP tap thu cua tuan nay voi tuan sau, va do
  // ngay khi Mentor mau khai mot NGAY NGHI. Ma ngay nghi (BR-30) chinh la thu
  // co y pha vo su lap lai hang tuan — nen assertion cu sai ve ban chat, giong
  // kieu dem chinh xac so muc danh muc ma Admin duoc phep sua.
  //
  // Bat buoc dung: voi moi ngay KHONG phai ngay nghi, ngay do co lich khi va
  // chi khi Mentor co khung gio cho thu do VA khung do du dai cho it nhat mot
  // buoi. Doc khung gio va ngay nghi that tu database de khong phu thuoc vao
  // viec Mentor mau dang khai gi.
  const cfg = new Client({ connectionString: process.env.DATABASE_URL });
  await cfg.connect();
  let expectedWeekdays = new Set();
  let dayOffDates = new Set();
  try {
    const prof = await cfg.query(
      `select session_duration_minutes as dur, buffer_minutes as buf
         from mentor_profiles where user_id = $1`,
      [target.id],
    );
    const { dur, buf } = prof.rows[0];

    const rules = await cfg.query(
      `select weekday, start_minute, end_minute
         from availability_rules where mentor_id = $1`,
      [target.id],
    );
    // Cung phep chia o nhu backend: buoi cuoi khong can khoang nghi theo sau
    for (const rule of rules.rows) {
      const len = rule.end_minute - rule.start_minute;
      const n = len < dur ? 0 : Math.floor((len + buf) / (dur + buf));
      if (n > 0) expectedWeekdays.add(rule.weekday);
    }

    const ex = await cfg.query(
      `select start_date, end_date
         from availability_exceptions where mentor_id = $1`,
      [target.id],
    );
    for (const row of ex.rows) {
      let day = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
      }).format(row.start_date);
      const last = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
      }).format(row.end_date);
      for (let i = 0; day <= last && i <= 400; i += 1) {
        dayOffDates.add(day);
        day = addDays(day, 1);
      }
    }
  } finally {
    await cfg.end();
  }

  const datesWithSlots = new Set(publicDays.map((d) => d.date));
  const mismatches = [];
  for (let i = 0; i <= 13; i += 1) {
    const date = addDays(todayVn(), i);
    if (dayOffDates.has(date)) {
      if (datesWithSlots.has(date)) mismatches.push(`${date} la ngay nghi ma van co lich`);
      continue;
    }
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const expected = expectedWeekdays.has(weekday);
    const actual = datesWithSlots.has(date);
    if (expected !== actual) {
      mismatches.push(`${date} thu=${weekday} mong doi=${expected} thuc te=${actual}`);
    }
  }

  check(
    'BR-24 lich lap dung theo thu trong 14 ngay, tru ngay nghi (BR-30)',
    mismatches.length === 0,
    mismatches.join(' | '),
  );
  check(
    'co it nhat mot thu co lich de phep kiem tren co nghia',
    expectedWeekdays.size > 0,
    `cac thu co khung: [${[...expectedWeekdays].sort().join(',')}]`,
  );
  check(
    'moi ngay chi xuat hien mot lan trong ban xem truoc',
    publicDays.length === datesWithSlots.size,
  );
  check(
    'mac dinh xem 14 ngay',
    publicDays.every((d) => d.date <= addDays(todayVn(), 13)),
    publicDays.map((d) => d.date).join(' '),
  );

  // BR-29 · xin xem 60 ngày thì hệ thống chỉ trả tối đa 28 ngày
  r = await call(
    'GET',
    `/mentors/${target.id}/slots?from=${todayVn()}&to=${addDays(todayVn(), 60)}`,
  );
  check(
    'BR-29 xin 60 ngay -> chi tra toi da 4 tuan',
    r.body.every((d) => d.date <= addDays(todayVn(), 28)),
    `ngay xa nhat=${r.body.at(-1)?.date}, gioi han=${addDays(todayVn(), 28)}`,
  );

  r = await call('GET', `/mentors/${target.id}/slots?from=${addDays(todayVn(), -20)}`);
  check(
    'xin ngay o qua khu -> tinh tu hom nay',
    r.body.every((d) => d.date >= todayVn()),
  );

  r = await call('GET', `/mentors/${NON_EXISTENT_ID}/slots`);
  check('mentor khong ton tai -> 404', r.status === 404);

  r = await call('GET', '/mentors/khong-phai-uuid/slots');
  check('ma mentor sai dinh dang -> 400', r.status === 400);

  // BR-20 · Hồ sơ chưa được duyệt thì không công khai lịch
  r = await call('GET', `/mentors/${myId}/slots`);
  check(
    'BR-20 ho so DRAFT khong cong khai lich -> 404',
    r.status === 404,
    `status=${r.status}`,
  );

  console.log(`\n=== Ket qua: ${pass} dung, ${fail} sai ===`);
  await cleanup();
  process.exit(fail === 0 ? 0 : 1);
})().catch(async (err) => {
  console.error('\nLoi:', err);
  await cleanup().catch(() => {});
  process.exit(1);
});
