/**
 * Kiểm thử bảng điều khiển quản trị (A-01) và việc lý do tạm ngưng có đến được
 * chính Mentor hay không (BR-71, BR-74, QĐ-12).
 *
 * Chạy:  node scripts/smoke-dashboard.js
 * Yêu cầu: backend đang chạy, và đã nạp dữ liệu mẫu (prisma/seed-demo.ts).
 *
 * Phần A-01 CHỈ ĐỌC. Mọi con số của API đều được đối chiếu với một câu SQL viết
 * độc lập — khẳng định "có trả về một số" thì vô nghĩa, vì một hàm đếm sai vẫn
 * trả về số.
 *
 * Phần lý do tạm ngưng CÓ GHI: nó tạm ngưng một Mentor rồi kích hoạt lại ngay.
 * Việc này an toàn và đảo lại được — theo BR-71, tạm ngưng không đụng tới buổi
 * hẹn nào. Khối `finally` luôn kích hoạt lại dù script có lỗi giữa đường.
 */
require('dotenv/config');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const DEMO_PASSWORD = 'MatKhau123';
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? 'admin@neu-mentor.local';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@12345';

/** BR-51 · Phải trùng với session-rules.ts, nếu lệch thì phép đối chiếu vô nghĩa */
const CANCEL_WINDOW_DAYS = 30;
const CANCEL_WARNING_THRESHOLD = 3;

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

const num = async (db, sql, params = []) =>
  Number((await db.query(sql, params)).rows[0].n);

(async () => {
  console.log(`=== Kiem thu bang dieu khien quan tri (A-01) ===\n${BASE}\n`);

  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  // Mentor bị tạm ngưng trong phần sau, giữ ở đây để `finally` khôi phục được
  let suspendedMentorId = null;
  let adminToken = null;

  try {
    adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);

    // --- Phân quyền --------------------------------------------------------

    section('Phan quyen');
    let r = await call('GET', '/admin/dashboard');
    check('khong co token -> 401', r.status === 401, `status=${r.status}`);

    const anyMentee = await db.query(`
      select u.email from users u
       where u.email like '%@demo.neu-mentor.local'
         and not exists (select 1 from user_roles ur
                          where ur.user_id = u.id and ur.role = 'ADMIN')
       limit 1
    `);
    const menteeToken = await login(anyMentee.rows[0].email, DEMO_PASSWORD);
    r = await call('GET', '/admin/dashboard', undefined, menteeToken);
    check('nguoi dung thuong -> 403', r.status === 403, `status=${r.status}`);

    r = await call('GET', '/admin/dashboard', undefined, adminToken);
    check('Quan tri vien -> 200', r.status === 200, `status=${r.status}`);

    const d = r.body;

    // --- Hình dạng dữ liệu trả về -----------------------------------------

    section('Hinh dang du lieu');
    check('co moc thoi diem tinh so lieu', typeof d?.generatedAt === 'string');
    check('todo la mang', Array.isArray(d?.todo));
    check('todo co dung 5 nhom viec', d?.todo?.length === 5, `${d?.todo?.length}`);

    const keys = (d?.todo ?? []).map((t) => t.key).sort();
    check(
      'dung 5 ma viec da dinh',
      JSON.stringify(keys) ===
        JSON.stringify(
          [
            'hiddenReviews',
            'lockedUsers',
            'pendingApplications',
            'pendingSessions',
            'suspendedMentors',
          ].sort(),
        ),
      keys.join(','),
    );
    check(
      'moi nhom viec co nhan, so luong va duong dan',
      (d?.todo ?? []).every(
        (t) =>
          typeof t.label === 'string' &&
          t.label.length > 0 &&
          Number.isInteger(t.count) &&
          typeof t.href === 'string' &&
          t.href.startsWith('/admin/'),
      ),
    );
    check(
      'nhom con viec thi co moc cu nhat, nhom trong thi null',
      (d?.todo ?? []).every((t) =>
        t.count === 0 ? t.oldestAt === null : typeof t.oldestAt === 'string',
      ),
      JSON.stringify((d?.todo ?? []).map((t) => [t.key, t.count, t.oldestAt])),
    );

    // Tham số của mỗi đường dẫn phải trùng tên bộ lọc mà màn hình đích đọc.
    // Lệch tên thì bấm vào vẫn mở đúng trang nhưng bộ lọc không được áp, và lỗi
    // đó rất khó thấy bằng mắt vì trang nào cũng hiện ra bình thường.
    const hrefOf = (key) => d.todo.find((t) => t.key === key)?.href;
    check(
      'duong dan tai khoan bi khoa co ?status=LOCKED',
      hrefOf('lockedUsers') === '/admin/users?status=LOCKED',
      hrefOf('lockedUsers'),
    );
    check(
      'duong dan Mentor tam ngung co ?status=SUSPENDED',
      hrefOf('suspendedMentors') === '/admin/mentors?status=SUSPENDED',
      hrefOf('suspendedMentors'),
    );
    check(
      'duong dan buoi cho xac nhan co ?status=PENDING',
      hrefOf('pendingSessions') === '/admin/sessions?status=PENDING',
      hrefOf('pendingSessions'),
    );
    check(
      'duong dan danh gia bi an dung ten bo loc cua A-05 (?hidden=hidden)',
      hrefOf('hiddenReviews') === '/admin/reviews?hidden=hidden',
      hrefOf('hiddenReviews'),
    );
    check(
      'duong dan don dang ky khong kem bo loc (A-04 mac dinh tab Cho xet)',
      hrefOf('pendingApplications') === '/admin/applications',
      hrefOf('pendingApplications'),
    );

    // --- Đối chiếu từng con số với SQL viết độc lập ------------------------

    section('Doi chieu so nguoi dung voi database');
    check(
      'tong so tai khoan',
      d.users.total === (await num(db, 'select count(*)::int as n from users')),
      `api=${d.users.total}`,
    );
    check(
      'so tai khoan bi khoa',
      d.users.locked ===
        (await num(
          db,
          "select count(*)::int as n from users where status = 'LOCKED'",
        )),
      `api=${d.users.locked}`,
    );
    check(
      'dang hoat dong = tong - bi khoa',
      d.users.active === d.users.total - d.users.locked,
    );
    check(
      'so tai khoan moi trong 7 ngay',
      d.users.newLast7Days ===
        (await num(
          db,
          "select count(*)::int as n from users where created_at >= now() - interval '7 days'",
        )),
      `api=${d.users.newLast7Days}`,
    );
    check(
      'so nguoi co vai tro MENTOR',
      (d.users.byRole.MENTOR ?? 0) ===
        (await num(
          db,
          "select count(*)::int as n from user_roles where role = 'MENTOR'",
        )),
      `api=${d.users.byRole.MENTOR}`,
    );

    section('Doi chieu ho so Mentor');
    const mentorRows = await db.query(
      'select status, count(*)::int as n from mentor_profiles group by status',
    );
    for (const row of mentorRows.rows) {
      check(
        `so ho so Mentor trang thai ${row.status}`,
        (d.mentors.byStatus[row.status] ?? 0) === row.n,
        `api=${d.mentors.byStatus[row.status]}, db=${row.n}`,
      );
    }
    check(
      'khong bao nhieu hon so trang thai co that trong database',
      Object.keys(d.mentors.byStatus).length === mentorRows.rows.length,
      `api=${Object.keys(d.mentors.byStatus).join(',')}`,
    );

    section('Doi chieu buoi mentoring');
    const sessionRows = await db.query(
      'select status, count(*)::int as n from mentoring_sessions group by status',
    );
    for (const row of sessionRows.rows) {
      check(
        `so buoi trang thai ${row.status}`,
        (d.sessions.byStatus[row.status] ?? 0) === row.n,
        `api=${d.sessions.byStatus[row.status]}, db=${row.n}`,
      );
    }
    check(
      'so buoi sap dien ra trong 7 ngay toi',
      d.sessions.upcomingNext7Days ===
        (await num(
          db,
          `select count(*)::int as n from mentoring_sessions
            where status in ('PENDING','CONFIRMED')
              and start_at >= now() and start_at <= now() + interval '7 days'`,
        )),
      `api=${d.sessions.upcomingNext7Days}`,
    );
    check(
      'so buoi hoan thanh trong 30 ngay qua',
      d.sessions.completedLast30Days ===
        (await num(
          db,
          `select count(*)::int as n from mentoring_sessions
            where status = 'COMPLETED' and end_at >= now() - interval '30 days'`,
        )),
      `api=${d.sessions.completedLast30Days}`,
    );

    section('Doi chieu danh gia');
    check(
      'tong so danh gia',
      d.reviews.total ===
        (await num(db, 'select count(*)::int as n from reviews')),
      `api=${d.reviews.total}`,
    );
    check(
      'so danh gia dang bi an',
      d.reviews.hidden ===
        (await num(
          db,
          'select count(*)::int as n from reviews where is_hidden',
        )),
      `api=${d.reviews.hidden}`,
    );
    check(
      'dang hien = tong - bi an',
      d.reviews.visible === d.reviews.total - d.reviews.hidden,
    );

    section('Doi chieu viec dang cho xu ly');
    check(
      'so don dang ky cho xet',
      hrefCount(d, 'pendingApplications') ===
        (await num(
          db,
          "select count(*)::int as n from mentor_applications where status = 'PENDING'",
        )),
      `api=${hrefCount(d, 'pendingApplications')}`,
    );
    check(
      'so buoi cho Mentor xac nhan, chi tinh buoi chua qua gio hen',
      hrefCount(d, 'pendingSessions') ===
        (await num(
          db,
          `select count(*)::int as n from mentoring_sessions
            where status = 'PENDING' and start_at > now()`,
        )),
      `api=${hrefCount(d, 'pendingSessions')}`,
    );
    // Buổi PENDING đã quá giờ hẹn KHÔNG được tính là việc cần làm: không ai làm
    // gì với nó được nữa, J-04 sẽ chuyển nó sang EXPIRED theo BR-45
    const stalePending = await num(
      db,
      `select count(*)::int as n from mentoring_sessions
        where status = 'PENDING' and start_at <= now()`,
    );
    check(
      'buoi PENDING da qua gio hen khong bi tinh vao viec can lam',
      hrefCount(d, 'pendingSessions') ===
        (d.sessions.byStatus.PENDING ?? 0) - stalePending,
      `cho xu ly=${hrefCount(d, 'pendingSessions')}, tong PENDING=${
        d.sessions.byStatus.PENDING
      }, da qua gio=${stalePending}`,
    );

    // --- BR-51 · Cảnh báo hủy muộn ----------------------------------------

    section('BR-51 · Canh bao huy muon');
    check(
      'nguong va cua so do backend giu',
      d.lateCancelThreshold === CANCEL_WARNING_THRESHOLD &&
        d.lateCancelWindowDays === CANCEL_WINDOW_DAYS,
      `nguong=${d.lateCancelThreshold}, cua so=${d.lateCancelWindowDays}`,
    );

    const expectedWarnings = await db.query(
      `
      select cancelled_by_user_id as id, count(*)::int as n
        from mentoring_sessions
       where is_late_cancel
         and cancelled_by_user_id is not null
         and cancelled_at >= now() - ($1 || ' days')::interval
       group by cancelled_by_user_id
      having count(*) >= $2
       order by count(*) desc
    `,
      [CANCEL_WINDOW_DAYS, CANCEL_WARNING_THRESHOLD],
    );

    check(
      'so nguoi dat nguong canh bao khop database',
      d.lateCancelWarnings.length === expectedWarnings.rows.length,
      `api=${d.lateCancelWarnings.length}, db=${expectedWarnings.rows.length}`,
    );
    check(
      'moi canh bao deu dat tu nguong tro len',
      d.lateCancelWarnings.every(
        (w) => w.lateCancelCount >= CANCEL_WARNING_THRESHOLD,
      ),
    );
    check(
      'xep theo so luot giam dan, nhieu nhat len truoc',
      d.lateCancelWarnings.every(
        (w, i, arr) => i === 0 || arr[i - 1].lateCancelCount >= w.lateCancelCount,
      ),
    );
    check(
      'moi canh bao co ten nguoi dung, khong phai ma rong',
      d.lateCancelWarnings.every(
        (w) => typeof w.fullName === 'string' && w.fullName.length > 0,
      ),
    );

    // Hủy SỚM không được tính vào bộ đếm này. Khẳng định bằng cách đếm người
    // chỉ hủy sớm và kiểm họ không có mặt trong danh sách cảnh báo.
    const earlyOnly = await db.query(
      `
      select cancelled_by_user_id as id
        from mentoring_sessions
       where cancelled_by_user_id is not null
         and not is_late_cancel
         and cancelled_at >= now() - ($1 || ' days')::interval
       group by cancelled_by_user_id
      having count(*) >= $2
         and not exists (
           select 1 from mentoring_sessions s2
            where s2.cancelled_by_user_id = mentoring_sessions.cancelled_by_user_id
              and s2.is_late_cancel
              and s2.cancelled_at >= now() - ($1 || ' days')::interval
         )
    `,
      [CANCEL_WINDOW_DAYS, CANCEL_WARNING_THRESHOLD],
    );
    const warned = new Set(d.lateCancelWarnings.map((w) => w.userId));
    check(
      `huy SOM khong tinh vao canh bao (${earlyOnly.rows.length} nguoi chi huy som)`,
      earlyOnly.rows.every((row) => !warned.has(row.id)),
    );

    // --- Lý do tạm ngưng có đến được Mentor hay không ----------------------
    //
    // Đây là phần vá lỗ hổng: trước đây backend lưu `status_reason` đầy đủ nhưng
    // chỉ trả nó về cho API quản trị, nên Mentor bị tạm ngưng chỉ thấy hồ sơ
    // biến khỏi tìm kiếm mà không biết vì sao.

    section('Ly do tam ngung co den duoc chinh Mentor (BR-71, BR-74)');

    const victim = await db.query(`
      select u.id, u.email from users u
        join mentor_profiles mp on mp.user_id = u.id
       where u.email like '%@demo.neu-mentor.local'
         and mp.status = 'ACTIVE'
       limit 1
    `);

    if (victim.rows.length === 0) {
      console.log('  BO QUA  khong co Mentor ACTIVE nao trong du lieu mau');
    } else {
      const { id: mentorId, email: mentorEmail } = victim.rows[0];
      const mentorToken = await login(mentorEmail, DEMO_PASSWORD);

      // Trước khi tạm ngưng: không có lý do nào được hiện
      let own = await call(
        'GET',
        '/me/mentor-profile',
        undefined,
        mentorToken,
      );
      check(
        'Mentor dang hoat dong: statusReason = null',
        own.body?.statusReason === null,
        `statusReason=${JSON.stringify(own.body?.statusReason)}`,
      );
      check(
        'Mentor dang hoat dong: statusChangedAt = null',
        own.body?.statusChangedAt === null,
        `statusChangedAt=${JSON.stringify(own.body?.statusChangedAt)}`,
      );

      const reason =
        'Kiem thu tu dong smoke-dashboard: tam ngung roi kich hoat lai ngay.';
      const sus = await call(
        'POST',
        `/admin/mentors/${mentorId}/suspend`,
        { reason },
        adminToken,
      );
      check('Admin tam ngung duoc -> 201', sus.status === 201, `status=${sus.status}`);
      suspendedMentorId = mentorId;

      own = await call('GET', '/me/mentor-profile', undefined, mentorToken);
      check(
        'sau khi bi tam ngung: trang thai la SUSPENDED',
        own.body?.status === 'SUSPENDED',
        `status=${own.body?.status}`,
      );
      check(
        'sau khi bi tam ngung: Mentor DOC DUOC dung ly do Admin da ghi',
        own.body?.statusReason === reason,
        `statusReason=${JSON.stringify(own.body?.statusReason)}`,
      );
      check(
        'sau khi bi tam ngung: co moc thoi diem bi tam ngung',
        typeof own.body?.statusChangedAt === 'string',
        `statusChangedAt=${JSON.stringify(own.body?.statusChangedAt)}`,
      );
      // QĐ-12 · Với người bị áp dụng thì bên ra quyết định là "Quản trị viên"
      // của hệ thống, không phải một cá nhân cụ thể
      check(
        'KHONG ro ri ten Quan tri vien da thao tac',
        own.body?.statusChangedByName === undefined,
        `statusChangedByName=${own.body?.statusChangedByName}`,
      );

      // Bảng điều khiển phải thấy ngay thay đổi này — khẳng định số liệu được
      // tính tại thời điểm gọi chứ không lấy từ đâu đó đã cũ
      const d2 = (await call('GET', '/admin/dashboard', undefined, adminToken))
        .body;
      check(
        'A-01 dem them 1 Mentor dang bi tam ngung',
        (d2.mentors.byStatus.SUSPENDED ?? 0) ===
          (d.mentors.byStatus.SUSPENDED ?? 0) + 1,
        `truoc=${d.mentors.byStatus.SUSPENDED}, sau=${d2.mentors.byStatus.SUSPENDED}`,
      );
      check(
        'A-01 dua viec nay vao danh sach cho xu ly',
        hrefCount(d2, 'suspendedMentors') ===
          hrefCount(d, 'suspendedMentors') + 1,
        `truoc=${hrefCount(d, 'suspendedMentors')}, sau=${hrefCount(
          d2,
          'suspendedMentors',
        )}`,
      );

      // Khôi phục, rồi khẳng định lý do thôi hiện ở trạng thái ACTIVE
      const act = await call(
        'POST',
        `/admin/mentors/${mentorId}/activate`,
        undefined,
        adminToken,
      );
      check('Admin kich hoat lai duoc -> 201', act.status === 201, `status=${act.status}`);
      suspendedMentorId = null;

      own = await call('GET', '/me/mentor-profile', undefined, mentorToken);
      check(
        'sau khi kich hoat lai: trang thai ve ACTIVE',
        own.body?.status === 'ACTIVE',
        `status=${own.body?.status}`,
      );
      // Database vẫn còn `status_reason` (câu "Được Quản trị viên kích hoạt
      // lại." do hệ thống sinh), nhưng API không hiện nó: ở trạng thái đang
      // hoạt động thì câu đó chỉ là nhiễu
      check(
        'sau khi kich hoat lai: statusReason an lai, khong hien cau he thong sinh',
        own.body?.statusReason === null,
        `statusReason=${JSON.stringify(own.body?.statusReason)}`,
      );
    }
  } finally {
    // Dù script lỗi ở đâu thì Mentor bị tạm ngưng cũng phải được trả lại
    if (suspendedMentorId && adminToken) {
      const back = await call(
        'POST',
        `/admin/mentors/${suspendedMentorId}/activate`,
        undefined,
        adminToken,
      );
      console.log(
        `\n[khoi phuc] kich hoat lai Mentor ${suspendedMentorId}: status=${back.status}`,
      );
    }
    await db.end();
  }

  console.log(`\n=== Ket qua: ${pass} dung, ${fail} sai ===`);
  console.log(
    'Script co ghi: tam ngung 1 Mentor roi kich hoat lai ngay (BR-71 khong anh huong buoi hen).',
  );
  if (fail > 0) process.exit(1);
})();

/** Số lượng của một nhóm việc trong danh sách `todo` */
function hrefCount(dashboard, key) {
  return dashboard.todo.find((t) => t.key === key)?.count;
}
