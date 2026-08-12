// Kiểm tra trạng thái database sau migration: số bảng, số enum, và quan trọng
// nhất là extension btree_gist có bật được không (quyết định phương án chống
// đặt trùng giờ — xem docs/03-thiet-ke-du-lieu.md mục 6 và 9).
require('dotenv/config');
const { Client } = require('pg');

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  const q = async (sql) => (await client.query(sql)).rows;

  console.log('--- Phien ban PostgreSQL ---');
  console.log((await q('select version() v'))[0].v.split(' on ')[0]);

  const tables = await q(`
    select table_name from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
    order by table_name`);
  console.log(`\n--- Bang trong schema public: ${tables.length} ---`);
  console.log(tables.map((t) => t.table_name).join(', '));

  const enums = await q(`
    select t.typname from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typtype = 'e' and n.nspname = 'public'
    order by t.typname`);
  console.log(`\n--- Enum: ${enums.length} ---`);
  console.log(enums.map((e) => e.typname).join(', '));

  console.log('\n--- btree_gist ---');
  const avail = await q(
    `select name, default_version, installed_version
     from pg_available_extensions where name = 'btree_gist'`,
  );
  if (avail.length === 0) {
    console.log('KHONG CO trong danh sach extension kha dung -> phai dung phuong an du phong');
  } else {
    console.log(`co san, phien ban ${avail[0].default_version}, da cai: ${avail[0].installed_version ?? 'chua'}`);
    try {
      await client.query('create extension if not exists btree_gist');
      const after = await q(
        `select installed_version from pg_extension e
         join pg_available_extensions a on a.name = e.extname
         where e.extname = 'btree_gist'`,
      );
      console.log(`BAT THANH CONG -> phien ban da cai: ${after[0]?.installed_version ?? '(?)'}`);

      // Thử tạo thật một ràng buộc EXCLUDE để chắc chắn dùng được
      await client.query('begin');
      await client.query(`
        create table _probe_exclude (
          id serial primary key,
          owner_id uuid not null,
          start_at timestamptz not null,
          end_at timestamptz not null,
          exclude using gist (owner_id with =, tstzrange(start_at, end_at) with &&)
        )`);
      const owner = '11111111-1111-1111-1111-111111111111';
      await client.query(
        `insert into _probe_exclude (owner_id, start_at, end_at)
         values ($1, '2026-09-01T12:00:00Z', '2026-09-01T13:00:00Z')`,
        [owner],
      );
      let blocked = false;
      let code = null;
      try {
        await client.query(
          `insert into _probe_exclude (owner_id, start_at, end_at)
           values ($1, '2026-09-01T12:30:00Z', '2026-09-01T13:30:00Z')`,
          [owner],
        );
      } catch (e) {
        blocked = true;
        code = e.code;
      }
      await client.query('rollback');
      console.log(
        blocked
          ? `THU NGHIEM CHONG CHOP LAN: bi chan dung nhu mong doi, ma loi = ${code}`
          : 'THU NGHIEM CHONG CHOP LAN: KHONG bi chan -> co van de, phai kiem tra lai',
      );
    } catch (e) {
      console.log(`BAT THAT BAI: ${e.code ?? ''} ${e.message}`);
    }
  }

  await client.end();
})().catch((e) => {
  console.error('LOI:', e.message);
  process.exit(1);
});
