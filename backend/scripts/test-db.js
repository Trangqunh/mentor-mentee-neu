// Kiểm tra kết nối tới Neon và in ra lỗi chi tiết nếu có.
// Chạy: node scripts/test-db.js
require('dotenv/config');
const { Client } = require('pg');

async function tryUrl(label, url) {
  if (!url) {
    console.log(`\n[${label}] KHONG CO trong .env`);
    return;
  }
  // In host, che mat khau
  let host = '(khong doc duoc)';
  try {
    host = new URL(url).host;
  } catch {}
  console.log(`\n[${label}] host = ${host}`);

  const client = new Client({ connectionString: url, connectionTimeoutMillis: 20000 });
  const t0 = Date.now();
  try {
    await client.connect();
    const r = await client.query('select version() as v, current_database() as db, now() as t');
    console.log(`  KET NOI OK sau ${Date.now() - t0} ms`);
    console.log(`  database = ${r.rows[0].db}`);
    console.log(`  postgres = ${r.rows[0].v.split(',')[0]}`);
  } catch (e) {
    console.log(`  THAT BAI sau ${Date.now() - t0} ms`);
    console.log(`  code    = ${e.code ?? '(khong co)'}`);
    console.log(`  message = ${e.message}`);
    if (e.errors) {
      for (const sub of e.errors) console.log(`  - ${sub.code ?? ''} ${sub.message}`);
    }
  } finally {
    try {
      await client.end();
    } catch {}
  }
}

(async () => {
  console.log('node', process.version);
  await tryUrl('DIRECT_URL', process.env.DIRECT_URL);
  await tryUrl('DATABASE_URL', process.env.DATABASE_URL);
})();
