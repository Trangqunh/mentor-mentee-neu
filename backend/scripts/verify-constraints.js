// Kiểm chứng các ràng buộc nghiệp vụ trên bảng thật.
// Toàn bộ chạy trong một giao dịch rồi ROLLBACK, không để lại dữ liệu nào.
require('dotenv/config');
const { Client } = require('pg');

const ok = (m) => console.log(`  DUNG   ${m}`);
const bad = (m) => {
  console.log(`  SAI    ${m}`);
  process.exitCode = 1;
};

(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  // --- Liệt kê ràng buộc đã tạo ---
  const cons = (
    await c.query(`
    select conname, contype from pg_constraint
    where connamespace = 'public'::regnamespace
      and contype in ('x','c')
      and conname not like '%_not_null'
    order by contype, conname`)
  ).rows;
  console.log(`--- Rang buoc EXCLUDE va CHECK: ${cons.length} ---`);
  for (const r of cons) console.log(`  ${r.contype === 'x' ? 'EXCLUDE' : 'CHECK  '}  ${r.conname}`);

  const idx = (
    await c.query(`
    select indexname from pg_indexes
    where schemaname='public' and indexdef like '%WHERE%'
    order by indexname`)
  ).rows;
  console.log(`\n--- Index co dieu kien: ${idx.length} ---`);
  for (const r of idx) console.log(`  ${r.indexname}`);

  // --- Thử nghiệm hành vi ---
  console.log('\n--- Thu nghiem hanh vi (chay trong giao dich roi rollback) ---');
  await c.query('begin');
  try {
    const mk = async (email, name) =>
      (
        await c.query(
          `insert into users (id, email, password_hash, full_name, updated_at)
           values (gen_random_uuid(), $1, 'x', $2, now()) returning id`,
          [email, name],
        )
      ).rows[0].id;

    const mentor = await mk('probe.mentor@test.local', 'Probe Mentor');
    const mentee = await mk('probe.mentee@test.local', 'Probe Mentee');
    const mentee2 = await mk('probe.mentee2@test.local', 'Probe Mentee 2');
    const mentor2 = await mk('probe.mentor2@test.local', 'Probe Mentor 2');

    await c.query(
      `insert into mentor_profiles (user_id, mentor_type, updated_at)
       values ($1,'ALUMNI',now()), ($2,'LECTURER',now())`,
      [mentor, mentor2],
    );

    const mkSession = (mt, me, start, end, status = 'CONFIRMED') =>
      c.query(
        `insert into mentoring_sessions
           (id, mentor_id, mentee_id, topic_text, goal, support_content,
            start_at, end_at, duration_minutes, mode, status, updated_at)
         values (gen_random_uuid(), $1, $2, 'Chu de thu', 'Muc tieu thu',
                 'Noi dung thu', $3, $4, 60, 'ONLINE', $5, now())`,
        [mt, me, start, end, status],
      );

    const expectFail = async (label, fn, wantCode) => {
      await c.query('savepoint sp');
      try {
        await fn();
        await c.query('rollback to savepoint sp');
        bad(`${label} — le ra phai bi chan ma lai cho qua`);
      } catch (e) {
        await c.query('rollback to savepoint sp');
        if (e.code === wantCode) ok(`${label} — bi chan, ma loi ${e.code}`);
        else bad(`${label} — bi chan nhung ma loi la ${e.code}, mong doi ${wantCode}`);
      }
    };

    /**
     * Doi ngau cua expectFail: khang dinh mot phep ghi HOP LE di qua duoc.
     *
     * Can thiet khi noi mot rang buoc: khong co ca nay thi mot rang buoc viet
     * qua chat (chan ca gia tri dung) van xanh het bang kiem, vi moi ca con lai
     * deu chi kiem huong "bi chan".
     */
    const expectOk = async (label, fn) => {
      await c.query('savepoint sp');
      try {
        await fn();
        await c.query('rollback to savepoint sp');
        ok(`${label} — duoc phep`);
      } catch (e) {
        await c.query('rollback to savepoint sp');
        bad(`${label} — le ra phai duoc phep ma lai bi chan, ma loi ${e.code}`);
      }
    };

    // Buổi gốc: 01/09/2026 12:00–13:00 UTC
    await mkSession(mentor, mentee, '2026-09-01T12:00:00Z', '2026-09-01T13:00:00Z');
    ok('tao buoi hen dau tien');

    await expectFail(
      'BR-37 mentor trung gio (12:30-13:30 voi mentee khac)',
      () => mkSession(mentor, mentee2, '2026-09-01T12:30:00Z', '2026-09-01T13:30:00Z'),
      '23P01',
    );

    await expectFail(
      'BR-37 mentee trung gio (mentor khac, cung gio)',
      () => mkSession(mentor2, mentee, '2026-09-01T12:30:00Z', '2026-09-01T13:30:00Z'),
      '23P01',
    );

    // Buổi kề sát nhau, không chồng lấn -> phải được phép.
    //
    // Khoang nghi cua BR-26 chi anh huong viec SINH slot, khong phai mot rang
    // buoc o tang database: hai buoi ke sat van la du lieu hop le. Ca nay bao
    // dam dieu kien `&&` cua rang buoc EXCLUDE khong bi viet qua tay thanh ca
    // chan hai khoang chi tiep giap nhau.
    await c.query('savepoint sp2');
    try {
      await mkSession(mentor, mentee2, '2026-09-01T13:00:00Z', '2026-09-01T14:00:00Z');
      ok('BR-26 buoi ke sat 13:00-14:00 duoc phep (DB khong chan tiep giap)');
      await c.query('rollback to savepoint sp2');
    } catch (e) {
      await c.query('rollback to savepoint sp2');
      bad(`BR-26 buoi ke sat le ra phai duoc phep, nhung bi chan: ${e.code}`);
    }

    // Buổi đã hủy không chặn buổi mới cùng giờ
    await c.query('savepoint sp3');
    try {
      await mkSession(mentor, mentee2, '2026-09-02T12:00:00Z', '2026-09-02T13:00:00Z', 'CANCELLED');
      await mkSession(mentor, mentee2, '2026-09-02T12:00:00Z', '2026-09-02T13:00:00Z', 'PENDING');
      ok('BR-50 buoi da huy khong chan buoi moi cung khung gio');
      await c.query('rollback to savepoint sp3');
    } catch (e) {
      await c.query('rollback to savepoint sp3');
      bad(`BR-50 le ra phai duoc phep, nhung bi chan: ${e.code}`);
    }

    await expectFail(
      'BR-59 so sao = 6',
      () =>
        c.query(
          `insert into reviews (id, session_id, mentor_id, mentee_id, rating, editable_until, updated_at)
           values (gen_random_uuid(), gen_random_uuid(), $1, $2, 6, now(), now())`,
          [mentor, mentee],
        ),
      '23514',
    );

    // BR-25 · Thoi luong phai la boi so cua 15 phut, trong khoang 30-120.
    // Tu ban 1.13, 90 phut la HOP LE — truoc day ca nay dung 90 va mong doi bi
    // chan. Nay kiem hai huong sai thuc su: khong phai boi so, va vuot tran.
    await expectFail(
      'BR-25 thoi luong 50 phut (khong phai boi so cua 15)',
      () =>
        c.query(`update mentor_profiles set session_duration_minutes = 50 where user_id = $1`, [
          mentor,
        ]),
      '23514',
    );

    await expectFail(
      'BR-25 thoi luong 150 phut (vuot tran 120)',
      () =>
        c.query(`update mentor_profiles set session_duration_minutes = 150 where user_id = $1`, [
          mentor,
        ]),
      '23514',
    );

    // Doi chieu: 90 phut phai duoc chap nhan
    await expectOk(
      'BR-25 thoi luong 90 phut duoc phep',
      () =>
        c.query(`update mentor_profiles set session_duration_minutes = 90 where user_id = $1`, [
          mentor,
        ]),
    );

    // BR-26 · Khoang nghi: boi so cua 5 phut, trong khoang 0-30
    await expectFail(
      'BR-26 khoang nghi 7 phut (khong phai boi so cua 5)',
      () =>
        c.query(`update mentor_profiles set buffer_minutes = 7 where user_id = $1`, [
          mentor,
        ]),
      '23514',
    );

    await expectFail(
      'BR-26 khoang nghi 35 phut (vuot tran 30)',
      () =>
        c.query(`update mentor_profiles set buffer_minutes = 35 where user_id = $1`, [
          mentor,
        ]),
      '23514',
    );

    await expectOk('BR-26 khoang nghi 15 phut duoc phep', () =>
      c.query(`update mentor_profiles set buffer_minutes = 15 where user_id = $1`, [
        mentor,
      ]),
    );

    await expectOk('BR-26 khoang nghi 0 phut (mac dinh) duoc phep', () =>
      c.query(`update mentor_profiles set buffer_minutes = 0 where user_id = $1`, [
        mentor,
      ]),
    );

    await expectFail(
      'BR-24 khung gio 21:00 -> 19:00 (nguoc thu tu)',
      () =>
        c.query(
          `insert into availability_rules (id, mentor_id, weekday, start_minute, end_minute)
           values (gen_random_uuid(), $1, 2, 1260, 1140)`,
          [mentor],
        ),
      '23514',
    );

    await expectFail(
      'BR-24 thu trong tuan = 9',
      () =>
        c.query(
          `insert into availability_rules (id, mentor_id, weekday, start_minute, end_minute)
           values (gen_random_uuid(), $1, 9, 1140, 1260)`,
          [mentor],
        ),
      '23514',
    );

    await expectFail(
      'BR-01 email khac chu hoa/thuong nhung trung',
      () => mk('PROBE.MENTOR@test.local', 'Trung email'),
      '23505',
    );

    await expectFail(
      'BR-36b mot mentee giu 2 slot',
      async () => {
        await c.query(
          `insert into slot_holds (id, mentor_id, mentee_id, start_at, end_at, expires_at)
           values (gen_random_uuid(), $1, $2, '2026-09-05T12:00:00Z', '2026-09-05T13:00:00Z', now() + interval '10 min')`,
          [mentor, mentee],
        );
        await c.query(
          `insert into slot_holds (id, mentor_id, mentee_id, start_at, end_at, expires_at)
           values (gen_random_uuid(), $1, $2, '2026-09-06T12:00:00Z', '2026-09-06T13:00:00Z', now() + interval '10 min')`,
          [mentor, mentee],
        );
      },
      '23505',
    );

    await expectFail(
      'BR-36 hai mentee giu cung khung gio',
      async () => {
        await c.query(
          `insert into slot_holds (id, mentor_id, mentee_id, start_at, end_at, expires_at)
           values (gen_random_uuid(), $1, $2, '2026-09-07T12:00:00Z', '2026-09-07T13:00:00Z', now() + interval '10 min')`,
          [mentor, mentee],
        );
        await c.query(
          `insert into slot_holds (id, mentor_id, mentee_id, start_at, end_at, expires_at)
           values (gen_random_uuid(), $1, $2, '2026-09-07T12:30:00Z', '2026-09-07T13:30:00Z', now() + interval '10 min')`,
          [mentor, mentee2],
        );
      },
      '23P01',
    );

    await expectFail(
      'BR-64 hai don Mentor dang cho xet',
      async () => {
        for (let i = 0; i < 2; i++) {
          await c.query(
            `insert into mentor_applications (id, user_id, motivation, profile_snapshot)
             values (gen_random_uuid(), $1, 'Ly do thu', '{}'::jsonb)`,
            [mentee],
          );
        }
      },
      '23505',
    );
  } finally {
    await c.query('rollback');
    await c.end();
  }

  console.log(
    process.exitCode === 1
      ? '\nCO THU NGHIEM THAT BAI — xem cac dong SAI o tren'
      : '\nTAT CA THU NGHIEM DEU DUNG NHU THIET KE',
  );
})().catch((e) => {
  console.error('LOI:', e.code ?? '', e.message);
  process.exit(1);
});
