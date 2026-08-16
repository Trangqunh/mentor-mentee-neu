/**
 * Kiểm thử tải ảnh đại diện (BR-11) qua HTTP thật.
 *
 * Chạy:  node scripts/smoke-avatar.js
 * Yêu cầu: backend đang chạy.
 *
 * Ảnh dùng để thử được dựng ngay trong script bằng chuỗi base64, không cần tệp
 * đính kèm trong repo. Đây là ảnh PNG và JPEG hợp lệ nhỏ nhất có thể.
 */
require('dotenv/config');
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const BASE = `http://localhost:${process.env.PORT ?? 3001}/api`;
const ORIGIN = `http://localhost:${process.env.PORT ?? 3001}`;
const STAMP = Date.now();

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

// --- Ảnh thử nghiệm --------------------------------------------------------

/** PNG 1x1 pixel trong suốt */
const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

/** JPEG nhỏ nhất hợp lệ */
const JPEG_TINY = Buffer.from(
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwcJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPDs0NDP/wgALCAABAAEBAREA/8QAFBABAQAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
);

/** WEBP tối thiểu: chỉ cần RIFF....WEBP là qua được phép nhận dạng */
const WEBP_HEAD = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x1a, 0x00, 0x00, 0x00]),
  Buffer.from('WEBPVP8 ', 'ascii'),
  Buffer.alloc(14, 0),
]);

/** Tệp giả dạng ảnh: nội dung là mã script nhưng khai là image/jpeg */
const FAKE_IMAGE = Buffer.from('<?php system($_GET["c"]); ?>', 'utf8');

// --- Tiện ích --------------------------------------------------------------

async function call(method, p, body, token) {
  const headers = {};
  if (body !== undefined && !(body instanceof FormData)) {
    headers['content-type'] = 'application/json';
  }
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(BASE + p, {
    method,
    headers,
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* rỗng */
  }
  return { status: res.status, body: json };
}

/** Gửi tệp lên như trình duyệt gửi từ thẻ input type=file */
function fileForm(buffer, fileName, mimeType) {
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimeType }), fileName);
  return form;
}

const upload = (token, buffer, name, mime) =>
  call('POST', '/me/avatar', fileForm(buffer, name, mime), token);

async function cleanup() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query(
    "delete from users where email like 'smoke.avatar.%@test.local'",
  );
  console.log(`\nDa don ${r.rowCount} tai khoan thu nghiem.`);
  await c.end();
}

const AVATAR_DIR = path.join(process.cwd(), 'uploads', 'avatars');
const fileOnDisk = (url) => path.join(AVATAR_DIR, url.split('/').pop());

(async () => {
  console.log(`=== Kiem thu anh dai dien (BR-11) ===\n${BASE}\n`);

  const email = `smoke.avatar.${STAMP}@test.local`;
  let r = await call('POST', '/auth/register', {
    email,
    password: 'MatKhau123',
    fullName: 'Nguyen Van Anh',
  });
  const token = r.body?.accessToken;
  check('tao tai khoan thu nghiem', Boolean(token));
  if (!token) process.exit(1);

  // =========================================================================
  section('Xac thuc');
  // =========================================================================

  r = await upload(null, PNG_1PX, 'a.png', 'image/png');
  check('chua dang nhap -> 401', r.status === 401, `status=${r.status}`);

  r = await call('DELETE', '/me/avatar');
  check('xoa anh khi chua dang nhap -> 401', r.status === 401);

  // =========================================================================
  section('Trang thai ban dau');
  // =========================================================================

  r = await call('GET', '/me/profile', undefined, token);
  check('tai khoan moi chua co anh', r.body?.avatarUrl === null, `avatarUrl=${r.body?.avatarUrl}`);

  // =========================================================================
  section('BR-11 Kiem dinh dang bang chu ky nhi phan');
  // =========================================================================

  r = await upload(token, FAKE_IMAGE, 'anh.jpg', 'image/jpeg');
  check(
    'tep gia dang anh (ten .jpg, mime image/jpeg) -> 400',
    r.status === 400,
    `status=${r.status} msg=${r.body?.message}`,
  );
  check(
    'thong bao noi ro khong phai anh',
    /JPG|PNG|WEBP|khong phai anh|không phải ảnh/i.test(r.body?.message ?? ''),
    `msg=${r.body?.message}`,
  );

  r = await upload(token, Buffer.from('GIF89a' + 'x'.repeat(20)), 'a.gif', 'image/gif');
  check('anh GIF khong nam trong 3 dinh dang cho phep -> 400', r.status === 400);

  r = await call('POST', '/me/avatar', new FormData(), token);
  check('khong chon tep nao -> 400', r.status === 400, `status=${r.status}`);

  // =========================================================================
  section('BR-11 Gioi han 2 MB');
  // =========================================================================

  // PNG hợp lệ ở đầu tệp nhưng nhồi thêm cho vượt 2 MB
  const tooBig = Buffer.concat([PNG_1PX, Buffer.alloc(2 * 1024 * 1024, 0)]);
  r = await upload(token, tooBig, 'to.png', 'image/png');
  check(
    'anh nang hon 2 MB bi chan',
    r.status === 400 || r.status === 413,
    `status=${r.status} msg=${r.body?.message}`,
  );

  // =========================================================================
  section('Tai anh len va doi anh');
  // =========================================================================

  r = await upload(token, PNG_1PX, 'toi.png', 'image/png');
  check('tai anh PNG -> 201', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  const firstUrl = r.body?.avatarUrl;
  check(
    'duong dan tra ve la tuong doi, khong kem ten mien',
    typeof firstUrl === 'string' && firstUrl.startsWith('/uploads/avatars/'),
    `avatarUrl=${firstUrl}`,
  );
  check('duong dan giu dung phan mo rong', firstUrl?.endsWith('.png'));
  check('tep da nam tren dia', fs.existsSync(fileOnDisk(firstUrl)));

  r = await call('GET', '/me/profile', undefined, token);
  check('ho so tra ve dung anh vua tai', r.body?.avatarUrl === firstUrl);

  // Tải được qua HTTP như trình duyệt
  const img = await fetch(ORIGIN + firstUrl);
  check('anh tai duoc qua HTTP', img.status === 200, `status=${img.status}`);
  check(
    'tra ve dung kieu noi dung anh',
    (img.headers.get('content-type') ?? '').startsWith('image/'),
    img.headers.get('content-type'),
  );
  const bytes = Buffer.from(await img.arrayBuffer());
  check('noi dung tep dung nguyen ban', bytes.equals(PNG_1PX));

  // --- Đổi ảnh: tệp cũ phải bị xóa ---------------------------------------
  r = await upload(token, JPEG_TINY, 'moi.jpg', 'image/jpeg');
  check('doi sang anh JPEG -> 201', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  const secondUrl = r.body?.avatarUrl;
  check('duong dan doi sang .jpg', secondUrl?.endsWith('.jpg'), `avatarUrl=${secondUrl}`);
  check('duong dan khac lan truoc (chong bo dem trinh duyet)', secondUrl !== firstUrl);
  check(
    'tep cu da bi xoa khoi dia, khong tich rac',
    !fs.existsSync(fileOnDisk(firstUrl)),
    fileOnDisk(firstUrl),
  );
  check('tep moi nam tren dia', fs.existsSync(fileOnDisk(secondUrl)));

  r = await upload(token, WEBP_HEAD, 'moi.webp', 'image/webp');
  check('tai duoc anh WEBP', r.status === 201, `status=${r.status} msg=${r.body?.message}`);
  const thirdUrl = r.body?.avatarUrl;
  check('duong dan doi sang .webp', thirdUrl?.endsWith('.webp'));
  check('tep JPEG truoc do da bi xoa', !fs.existsSync(fileOnDisk(secondUrl)));

  // --- Phần mở rộng do client khai không quyết định định dạng lưu --------
  r = await upload(token, PNG_1PX, 'that-la-png.webp', 'image/webp');
  check(
    'ten tep khai .webp nhung noi dung la PNG -> luu thanh .png',
    r.body?.avatarUrl?.endsWith('.png'),
    `avatarUrl=${r.body?.avatarUrl}`,
  );
  const fourthUrl = r.body?.avatarUrl;

  // =========================================================================
  section('Xoa anh, quay ve chu cai dau ten');
  // =========================================================================

  r = await call('DELETE', '/me/avatar', undefined, token);
  check('xoa anh -> 200', r.status === 200, `status=${r.status}`);
  check('tra ve avatarUrl = null', r.body?.avatarUrl === null);
  check('tep da bi xoa khoi dia', !fs.existsSync(fileOnDisk(fourthUrl)));

  r = await call('GET', '/me/profile', undefined, token);
  check('ho so khong con anh', r.body?.avatarUrl === null);

  r = await call('DELETE', '/me/avatar', undefined, token);
  check('xoa lan nua khi da khong co anh -> van 200, khong loi', r.status === 200);

  // =========================================================================
  section('Khong doc duoc tep ngoai thu muc anh');
  // =========================================================================

  const escape = await fetch(`${ORIGIN}/uploads/../.env`);
  check(
    'khong lay duoc .env qua duong dan vuot thu muc',
    escape.status === 403 || escape.status === 404,
    `status=${escape.status}`,
  );

  console.log(`\n=== Ket qua: ${pass} dung, ${fail} sai ===`);
  await cleanup();
  process.exit(fail === 0 ? 0 : 1);
})().catch(async (err) => {
  console.error('\nLoi:', err);
  await cleanup().catch(() => {});
  process.exit(1);
});
