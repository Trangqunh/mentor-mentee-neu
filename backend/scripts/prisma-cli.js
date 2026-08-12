#!/usr/bin/env node
/**
 * Bọc Prisma CLI để buộc kết nối qua IPv4.
 *
 * VÌ SAO CẦN FILE NÀY
 * Neon công bố cả bản ghi DNS AAAA (IPv6) lẫn A (IPv4). Trên mạng không có
 * đường IPv6 thật ra Internet, `getaddrinfo` của Windows vẫn trả về địa chỉ
 * IPv6 trước. Thư viện `pg` của Node xử lý được vì nó thử song song cả hai họ
 * địa chỉ (Happy Eyeballs), nhưng schema engine của Prisma — một binary Rust —
 * chỉ lấy địa chỉ đầu tiên, gặp IPv6 là treo rồi báo lỗi P1001.
 *
 * CÁCH CHỮA
 * Trước khi gọi Prisma CLI, script này:
 *   1. Phân giải tên máy chủ Neon ra địa chỉ IPv4 (phân giải mới mỗi lần chạy,
 *      không ghim IP cố định nên Neon đổi IP vẫn hoạt động)
 *   2. Thay tên máy chủ trong DIRECT_URL bằng địa chỉ IPv4 đó
 *   3. Thêm `options=endpoint=<id>` — cách Neon định tuyến cho client không
 *      gửi được SNI
 *
 * Chỉ Prisma CLI cần cách này. Lúc ứng dụng chạy, PrismaClient dùng driver
 * adapter `@prisma/adapter-pg`, tức là thư viện `pg`, nên dùng DATABASE_URL
 * bình thường.
 *
 * CÁCH DÙNG
 *   node scripts/prisma-cli.js migrate dev --name ten_migration
 *   node scripts/prisma-cli.js migrate status
 *   node scripts/prisma-cli.js studio
 * Hoặc qua npm script, xem package.json.
 */
require('dotenv/config');
const dns = require('node:dns');
const { spawnSync } = require('node:child_process');

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Thieu tham so. Vi du: node scripts/prisma-cli.js migrate status');
  process.exit(1);
}

function fail(msg) {
  console.error(`[prisma-cli] ${msg}`);
  process.exit(1);
}

const direct = process.env.DIRECT_URL;
if (!direct) fail('Khong tim thay DIRECT_URL trong .env');

let parsed;
try {
  parsed = new URL(direct);
} catch {
  fail('DIRECT_URL khong phai URL hop le');
}

// Nếu người dùng đã tự điền địa chỉ IP thì không cần xử lý gì thêm
const isIpLiteral = /^\d+\.\d+\.\d+\.\d+$/.test(parsed.hostname);

function run(url) {
  const r = spawnSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['prisma', ...args],
    { stdio: 'inherit', shell: true, env: { ...process.env, DIRECT_URL: url } },
  );
  process.exit(r.status ?? 1);
}

if (isIpLiteral) {
  run(direct);
} else {
  const endpointId = parsed.hostname.split('.')[0];
  dns.lookup(parsed.hostname, { family: 4 }, (err, ipv4) => {
    if (err) fail(`Khong phan giai duoc IPv4 cho ${parsed.hostname}: ${err.message}`);

    const patched = new URL(direct);
    patched.hostname = ipv4;
    patched.searchParams.set('sslmode', 'require');
    patched.searchParams.set('options', `endpoint=${endpointId}`);

    console.log(`[prisma-cli] ${endpointId} -> ${ipv4} (buoc dung IPv4)`);
    run(patched.toString());
  });
}
