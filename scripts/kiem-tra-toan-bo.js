/**
 * Kiem tra toan bo du an mot luot: chuc nang, chat luong ma nguon, va nhung cho
 * con sot van ban tam tren giao dien.
 *
 * Chay:
 *   node scripts/kiem-tra-toan-bo.js            (day du, khoang 8-12 phut)
 *   node scripts/kiem-tra-toan-bo.js --nhanh    (bo qua tsc/eslint/jest/smoke, ~30 giay)
 *
 * Yeu cau: backend dang chay o cong 3001 va frontend o cong 3000.
 *   Cua so 1:  cd backend  && npm run start:dev
 *   Cua so 2:  cd frontend && npm run dev
 *
 * Script nay CHI DOC, khong sua gi va khong ghi vao database. Rieng cac bo smoke
 * cua backend thi tu tao roi tu xoa tai khoan thu nghiem cua chinh no.
 *
 * Viet khong dau, giong cac script khac trong du an: console tren Windows hay
 * hien sai chu co dau, ma bao loi doc khong ra thi con te hon la thieu dau.
 */
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const FRONTEND = path.join(ROOT, 'frontend');
const BACKEND = path.join(ROOT, 'backend');
const WEB = 'http://localhost:3000';
const API = 'http://localhost:3001/api';

const NHANH = process.argv.includes('--nhanh');

// ---------------------------------------------------------------------------
// Ghi ket qua
// ---------------------------------------------------------------------------

const ketQua = [];
let soLoi = 0;
let soCanhBao = 0;

const muc = (t) => console.log(`\n===== ${t} ${'='.repeat(Math.max(0, 62 - t.length))}`);

function ghi(nhom, nhan, trangThai, chiTiet = '') {
  const bieuTuong = { dat: 'DAT ', loi: 'LOI ', canhBao: 'XEM ', bo: 'BO  ' }[trangThai];
  if (trangThai === 'loi') soLoi += 1;
  if (trangThai === 'canhBao') soCanhBao += 1;
  ketQua.push({ nhom, nhan, trangThai });
  console.log(`  ${bieuTuong} ${nhan}${chiTiet ? ` -> ${chiTiet}` : ''}`);
}

// ---------------------------------------------------------------------------
// Tien ich
// ---------------------------------------------------------------------------

async function trangThaiHttp(url) {
  try {
    const res = await fetch(url, { redirect: 'manual' });
    return res.status;
  } catch {
    return 0;
  }
}

/** Chay mot lenh, tra ve toan bo dau ra. Dung shell vi npx tren Windows can no. */
function chayLenh(lenh, cwd) {
  const r = spawnSync(lenh, {
    cwd,
    shell: true,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  return `${r.stdout ?? ''}${r.stderr ?? ''}`;
}

/** Liet ke moi tep trong mot thu muc, de quy */
function moiTep(thuMuc, duoi) {
  const ra = [];
  const di = (d) => {
    for (const item of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, item.name);
      if (item.isDirectory()) {
        if (item.name === 'node_modules' || item.name === '.next') continue;
        di(p);
      } else if (duoi.some((x) => item.name.endsWith(x))) {
        ra.push(p);
      }
    }
  };
  di(thuMuc);
  return ra;
}

const tuongDoi = (p) => path.relative(ROOT, p).replace(/\\/g, '/');

// ---------------------------------------------------------------------------
// 1. Hai may chu con song khong
// ---------------------------------------------------------------------------

async function kiemTraMayChu() {
  muc('1. May chu');

  const web = await trangThaiHttp(WEB);
  if (web === 200) {
    ghi('mayChu', 'frontend cong 3000', 'dat');
  } else {
    ghi('mayChu', 'frontend cong 3000', 'loi', 'chay: cd frontend && npm run dev');
  }

  try {
    const res = await fetch(`${API}/health`);
    const body = await res.json();
    if (body.status === 'ok' && body.database === 'ok') {
      ghi('mayChu', `backend cong 3001, database ok, ${body.tableCount} bang`, 'dat');
    } else {
      ghi('mayChu', 'backend cong 3001', 'loi', JSON.stringify(body));
    }
  } catch {
    ghi('mayChu', 'backend cong 3001', 'loi', 'chay: cd backend && npm run start:dev');
  }

  return web === 200;
}

// ---------------------------------------------------------------------------
// 2. Van ban tam con sot tren giao dien
// ---------------------------------------------------------------------------

/**
 * Nhung cum tu chi xuat hien khi mot phan con dang lam do. Chung deu la van ban
 * NGUOI DUNG DOC DUOC, khong phai ghi chu trong ma nguon — nen tim thay la phai
 * xoa, khong phai xem xet.
 *
 * `trongChuoi` = chi bao khi cum tu nam trong chuoi hien ra man hinh, de khong
 * bao dong vi mot dong chu thich giai thich nghiep vu.
 */
const CUM_TU_TAM = [
  { re: /Dự kiến/i, y: 'moc thoi gian du kien con hien tren web' },
  { re: /coming soon/i, y: 'chu "coming soon"' },
  { re: /đang xây dựng|đang phát triển/i, y: 'thong bao dang xay dung' },
  { re: /chưa lập trình|chưa làm xong/i, y: 'thu nhan chua lam xong' },
  { re: /Tuần \d/, y: 'nhac tuan trong ke hoach 4 tuan' },
  { re: /\bLorem ipsum\b/i, y: 'van ban gia' },
  { re: /\bTODO\b|\bFIXME\b|\bXXX\b/, y: 'ghi chu viec con no' },
  { re: /console\.log\(/, y: 'lenh in ra console con sot' },
];

function quetVanBanTam() {
  muc('2. Van ban tam con sot tren giao dien');

  const tep = moiTep(path.join(FRONTEND, 'src'), ['.tsx', '.ts']);
  let soCho = 0;

  for (const p of tep) {
    const dong = fs.readFileSync(p, 'utf8').split('\n');
    dong.forEach((noiDung, i) => {
      // Bo qua dong chu thich: day la ghi chu cho nguoi doc ma nguon, nguoi dung
      // web khong bao gio thay
      const cat = noiDung.trim();
      if (cat.startsWith('*') || cat.startsWith('//') || cat.startsWith('/*')) return;

      for (const { re, y } of CUM_TU_TAM) {
        if (re.test(noiDung)) {
          soCho += 1;
          ghi('vanBan', `${tuongDoi(p)}:${i + 1} — ${y}`, 'canhBao', cat.slice(0, 70));
        }
      }
    });
  }

  if (soCho === 0) ghi('vanBan', 'khong con van ban tam nao', 'dat');
}

// ---------------------------------------------------------------------------
// 3. Lien ket noi bo co trang tuong ung khong
// ---------------------------------------------------------------------------

/**
 * Rut moi duong dan noi bo dang chuoi tinh trong ma nguon roi goi thu tung dia chi.
 *
 * Bat CA HAI cach viet, vi thieu mot cach la bo sot dung cho hay chet nhat:
 *   href="/mentors"                trong JSX
 *   { href: '/terms', label: … }   trong mang cau hinh, nhu header va footer
 *
 * Bo qua href dung template literal (`/mentors/${id}`) vi khong biet dien gia tri
 * nao vao cho hop le.
 */
async function kiemTraLienKet(webSong) {
  muc('3. Lien ket noi bo');

  if (!webSong) {
    ghi('lienKet', 'bo qua vi frontend khong chay', 'bo');
    return;
  }

  const tep = moiTep(path.join(FRONTEND, 'src'), ['.tsx']);
  /** duong dan -> danh sach "tep:dong" tro tới no */
  const nguon = new Map();

  for (const p of tep) {
    const dong = fs.readFileSync(p, 'utf8').split('\n');
    dong.forEach((noiDung, i) => {
      const khopHet = [
        ...noiDung.matchAll(/href="(\/[^"${}]*)"/g),
        ...noiDung.matchAll(/href:\s*['"](\/[^'"${}]*)['"]/g),
      ];

      for (const khop of khopHet) {
        const duongDan = khop[1].split('?')[0].replace(/\/$/, '') || '/';
        if (!nguon.has(duongDan)) nguon.set(duongDan, []);
        nguon.get(duongDan).push(`${tuongDoi(p)}:${i + 1}`);
      }
    });
  }

  const danhSach = [...nguon.keys()].sort();
  let soChet = 0;

  for (const duongDan of danhSach) {
    const ma = await trangThaiHttp(WEB + duongDan);
    if (ma === 404) {
      soChet += 1;
      ghi('lienKet', `${duongDan} khong co trang`, 'loi', nguon.get(duongDan).join(', '));
    } else if (ma === 0 || ma >= 500) {
      soChet += 1;
      ghi('lienKet', `${duongDan} bao loi ${ma}`, 'loi', nguon.get(duongDan).join(', '));
    }
  }

  if (soChet === 0) {
    ghi('lienKet', `${danhSach.length} lien ket tinh, khong co lien ket chet`, 'dat');
  }
}

// ---------------------------------------------------------------------------
// 4. Moi trang trong app router co mo duoc khong
// ---------------------------------------------------------------------------

/** Doi thu muc cua app router thanh duong dan: "(auth)/login" -> "/login" */
function duongDanTuThuMuc(tepPage) {
  const tuongUng = path
    .relative(path.join(FRONTEND, 'src', 'app'), path.dirname(tepPage))
    .replace(/\\/g, '/');

  const doan = tuongUng
    .split('/')
    .filter((x) => x.length > 0 && !x.startsWith('(')); // bo nhom dinh tuyen

  return `/${doan.join('/')}`.replace(/\/$/, '') || '/';
}

async function kiemTraTrang(webSong) {
  muc('4. Moi trang trong app router');

  if (!webSong) {
    ghi('trang', 'bo qua vi frontend khong chay', 'bo');
    return;
  }

  const trangDong = [];
  const trangTinh = [];

  for (const p of moiTep(path.join(FRONTEND, 'src', 'app'), ['page.tsx'])) {
    const duongDan = duongDanTuThuMuc(p);
    if (duongDan.includes('[')) trangDong.push(duongDan);
    else trangTinh.push(duongDan);
  }

  for (const duongDan of trangTinh.sort()) {
    const ma = await trangThaiHttp(WEB + duongDan);
    if (ma === 200) ghi('trang', duongDan, 'dat');
    else ghi('trang', duongDan, 'loi', `HTTP ${ma}`);
  }

  for (const duongDan of trangDong.sort()) {
    ghi('trang', `${duongDan} — can mo bang tay, co tham so dong`, 'bo');
  }
}

// ---------------------------------------------------------------------------
// 5. Bien dich va lint
// ---------------------------------------------------------------------------

function kiemTraBienDich() {
  muc('5. Bien dich va lint');

  for (const [ten, cwd] of [
    ['backend', BACKEND],
    ['frontend', FRONTEND],
  ]) {
    const tsc = chayLenh('npx tsc --noEmit --pretty false', cwd);
    const soLoiTsc = (tsc.match(/error TS/g) ?? []).length;
    if (soLoiTsc === 0) ghi('bienDich', `${ten} tsc sach`, 'dat');
    else ghi('bienDich', `${ten} tsc co ${soLoiTsc} loi`, 'loi', tsc.slice(0, 400));

    const lint = chayLenh('npx eslint src', cwd);
    const coLoi = /error|warning/i.test(lint);
    if (!coLoi) ghi('bienDich', `${ten} eslint sach`, 'dat');
    else ghi('bienDich', `${ten} eslint co canh bao`, 'loi', lint.slice(0, 400));
  }
}

// ---------------------------------------------------------------------------
// 6. Kiem thu tu dong cua backend
// ---------------------------------------------------------------------------

function kiemThuBackend() {
  muc('6. Kiem thu tu dong (jest va cac bo smoke)');

  const jest = chayLenh('npx jest --silent', BACKEND);
  const khopJest = jest.match(/Tests:\s+(\d+) passed, (\d+) total/);
  if (khopJest && khopJest[1] === khopJest[2]) {
    ghi('kiemThu', `jest ${khopJest[1]}/${khopJest[2]}`, 'dat');
  } else {
    ghi('kiemThu', 'jest', 'loi', jest.slice(-500));
  }

  const boSmoke = fs
    .readdirSync(path.join(BACKEND, 'scripts'))
    .filter((x) => x.startsWith('smoke-') && x.endsWith('.js'))
    .sort();

  for (const tep of boSmoke) {
    const ra = chayLenh(`node scripts/${tep}`, BACKEND);
    const khop = ra.match(/Ket qua: (\d+) dung, (\d+) sai/);

    if (!khop) {
      ghi('kiemThu', tep, 'loi', 'khong doc duoc ket qua, xem lai bang tay');
      continue;
    }
    const [, dung, sai] = khop;
    if (sai === '0') ghi('kiemThu', `${tep} ${dung}/${dung}`, 'dat');
    else ghi('kiemThu', `${tep} ${dung} dung, ${sai} SAI`, 'loi');
  }
}

// ---------------------------------------------------------------------------
// 7. Danh sach can soi bang mat
// ---------------------------------------------------------------------------

const SOI_BANG_MAT = [
  ['Trang chu', '/', 'Chua dang nhap: co nut Dang nhap va Dang ky o goc phai'],
  ['Tim Mentor', '/mentors', 'Bo loc chay dung, the Mentor co anh hoac chu cai dau'],
  ['Chi tiet Mentor', '/mentors/<id>', 'Diem sao, linh vuc, chu de, danh gia, lich trong'],
  ['Dat lich', '/mentors/<id>/book', 'Ba buoc, dong ho dem nguoc giu cho 10 phut'],
  ['Ho so Mentee', '/me/profile', 'Doi anh dai dien, muc hoan thien ho so'],
  ['Ho so Mentor', '/mentor/profile', 'Checklist 7 dieu kien BR-14'],
  ['Lich nhan hen', '/mentor/availability', 'Khung gio theo tuan, ban xem truoc 2 tuan'],
  ['Lich hen cua toi', '/me/sessions', 'Cong tac chuyen vai, 4 tab, cac nut hanh dong'],
  ['Thong bao', '/me/notifications', 'Chuong o dau trang hien so chua doc'],
  ['Dang ky lam Mentor', '/become-mentor', 'Checklist va nut Gui don'],
  ['Khu vuc quan tri', '/admin', '6 the deu bam vao duoc'],
];

function inDanhSachSoi() {
  muc('7. Con lai phai soi bang mat');
  console.log('  Mo tung dia chi sau, phong to nho lai bang F12 de xem tren dien thoai:\n');
  for (const [ten, duongDan, xem] of SOI_BANG_MAT) {
    console.log(`  ${duongDan.padEnd(24)} ${ten.padEnd(22)} ${xem}`);
  }
}

// ---------------------------------------------------------------------------

(async () => {
  console.log('=== KIEM TRA TOAN BO DU AN ===');
  console.log(NHANH ? 'Che do nhanh: bo qua tsc, eslint, jest va smoke.\n' : 'Che do day du. Mat khoang 8-12 phut.\n');

  const webSong = await kiemTraMayChu();

  quetVanBanTam();
  await kiemTraLienKet(webSong);
  await kiemTraTrang(webSong);

  if (!NHANH) {
    kiemTraBienDich();
    kiemThuBackend();
  } else {
    muc('5-6. Bien dich va kiem thu');
    ghi('bienDich', 'bo qua o che do --nhanh', 'bo');
  }

  inDanhSachSoi();

  muc('Tong ket');
  const theoNhom = {};
  for (const r of ketQua) {
    theoNhom[r.nhom] ??= { dat: 0, loi: 0, canhBao: 0, bo: 0 };
    theoNhom[r.nhom][r.trangThai] += 1;
  }
  for (const [nhom, so] of Object.entries(theoNhom)) {
    console.log(
      `  ${nhom.padEnd(12)} dat ${so.dat}, loi ${so.loi}, can xem ${so.canhBao}, bo qua ${so.bo}`,
    );
  }

  console.log(`\n  ${soLoi} loi, ${soCanhBao} cho can xem lai.`);
  if (soLoi === 0 && soCanhBao === 0) {
    console.log('  Khong con gi phai sua theo may kiem duoc.');
  }

  process.exit(soLoi === 0 ? 0 : 1);
})().catch((err) => {
  console.error('\nScript gap loi:', err);
  process.exit(1);
});
