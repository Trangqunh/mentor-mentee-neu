/**
 * Seed dữ liệu nền cho hệ thống.
 *
 * Chạy:  npm run db:seed
 *
 * Script này AN TOÀN KHI CHẠY LẠI (idempotent): dùng upsert theo `slug` và theo
 * `email`, nên chạy bao nhiêu lần cũng không sinh dữ liệu trùng.
 *
 * Nội dung:
 *   - 20 chuyên ngành của Đại học Kinh tế Quốc dân
 *   - 20 lĩnh vực mentoring
 *   - 25 kỹ năng
 *   - 01 tài khoản Admin (BR-09: không có giao diện đăng ký Admin)
 */
import 'dotenv/config';
import { hash } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { seedDemoData } from './seed-demo';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('Thiếu biến môi trường DATABASE_URL');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

/** Chuyển tên tiếng Việt thành slug không dấu, ví dụ "Kế toán" -> "ke-toan" */
function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // bỏ dấu thanh và dấu phụ
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ---------------------------------------------------------------------------
// Dữ liệu danh mục
// ---------------------------------------------------------------------------

/** Chuyên ngành đào tạo của NEU */
const MAJORS = [
  'Kinh tế quốc tế',
  'Tài chính - Ngân hàng',
  'Kế toán',
  'Kiểm toán',
  'Quản trị kinh doanh',
  'Marketing',
  'Thương mại điện tử',
  'Hệ thống thông tin quản lý',
  'Khoa học dữ liệu trong Kinh tế và Kinh doanh',
  'Kinh tế đầu tư',
  'Bất động sản',
  'Quản trị nhân lực',
  'Luật kinh tế',
  'Bảo hiểm',
  'Logistics và Quản lý chuỗi cung ứng',
  'Ngôn ngữ Anh',
  'Kinh tế phát triển',
  'Toán kinh tế',
  'Thống kê kinh tế',
  'Quản lý công',
];

/** Lĩnh vực mentoring — dùng cho bộ lọc tìm kiếm ở M-06 */
const FIELDS = [
  'Định hướng nghề nghiệp',
  'Tài chính - Ngân hàng',
  'Kế toán - Kiểm toán',
  'Marketing',
  'Nhân sự',
  'Phân tích dữ liệu',
  'Business Analyst',
  'Logistics - Chuỗi cung ứng',
  'Khởi nghiệp',
  'Tư vấn - Consulting',
  'Bất động sản',
  'Bảo hiểm',
  'Thương mại điện tử',
  'Học bổng và du học',
  'Kỹ năng học tập',
  'Nghiên cứu khoa học',
  'CV và phỏng vấn',
  'Tìm kiếm thực tập',
  'Công nghệ thông tin',
  'Luật kinh tế',
];

const SKILLS = [
  'Excel',
  'SQL',
  'Power BI',
  'Tableau',
  'Python',
  'Phân tích dữ liệu',
  'Mô hình tài chính',
  'Định giá doanh nghiệp',
  'Kế toán tài chính',
  'Nghiên cứu thị trường',
  'Lập kế hoạch kinh doanh',
  'Quản trị dự án',
  'Digital Marketing',
  'SEO',
  'Content Marketing',
  'Thuyết trình',
  'Viết CV',
  'Trả lời phỏng vấn',
  'Tiếng Anh',
  'Làm việc nhóm',
  'Quản lý thời gian',
  'Tư duy phản biện',
  'Giao tiếp',
  'Word',
  'PowerPoint',
];

// ---------------------------------------------------------------------------
// Thực thi
// ---------------------------------------------------------------------------

async function seedCatalog(): Promise<void> {
  console.log('Danh muc he thong');

  for (const [i, name] of MAJORS.entries()) {
    await prisma.major.upsert({
      where: { slug: slugify(name) },
      update: { name, sortOrder: i, isActive: true },
      create: { name, slug: slugify(name), sortOrder: i },
    });
  }
  console.log(`  chuyen nganh : ${MAJORS.length}`);

  for (const [i, name] of FIELDS.entries()) {
    await prisma.field.upsert({
      where: { slug: slugify(name) },
      update: { name, sortOrder: i, isActive: true },
      create: { name, slug: slugify(name), sortOrder: i },
    });
  }
  console.log(`  linh vuc     : ${FIELDS.length}`);

  for (const [i, name] of SKILLS.entries()) {
    await prisma.skill.upsert({
      where: { slug: slugify(name) },
      update: { name, sortOrder: i, isActive: true },
      create: { name, slug: slugify(name), sortOrder: i },
    });
  }
  console.log(`  ky nang      : ${SKILLS.length}`);
}

async function seedAdmin(): Promise<void> {
  const email = (process.env.SEED_ADMIN_EMAIL ?? '').trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? '';
  const fullName = process.env.SEED_ADMIN_NAME ?? 'Quản trị viên';

  if (!email || !password) {
    console.log(
      '\nBo qua tao Admin: thieu SEED_ADMIN_EMAIL hoac SEED_ADMIN_PASSWORD',
    );
    return;
  }

  // Chốt chặn lỗi mã hóa: nếu .env bị công cụ nào đó ghi lại sai bảng mã thì
  // chữ tiếng Việt biến thành dạng "QuĂ¡ÂºÂ£n trĂ¡Â»â€¹". Dừng ngay còn hơn
  // để tên hỏng lọt vào database rồi hiện lên giao diện.
  if (/[ÃÂ]/.test(fullName)) {
    throw new Error(
      `SEED_ADMIN_NAME trong .env bị lỗi mã hóa: "${fullName}".\n` +
        'File .env phải ở UTF-8 không BOM. Mở file và sửa lại dòng SEED_ADMIN_NAME.',
    );
  }

  // BR-02: băm bằng Argon2id
  const passwordHash = await hash(password);

  const admin = await prisma.user.upsert({
    where: { email },
    update: { fullName },
    create: {
      email,
      fullName,
      passwordHash,
      // Admin không cần đi qua luồng xác thực email
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.userRole.upsert({
    where: { userId_role: { userId: admin.id, role: 'ADMIN' } },
    update: {},
    create: { userId: admin.id, role: 'ADMIN' },
  });

  console.log(`\nTai khoan Admin`);
  console.log(`  email : ${email}`);
  console.log(`  vai tro: ADMIN`);
  console.log(`  LUU Y : doi mat khau ngay sau lan dang nhap dau tien`);
}

async function summary(): Promise<void> {
  const [majors, fields, skills, users, mentors, sessions, reviews] =
    await Promise.all([
      prisma.major.count(),
      prisma.field.count(),
      prisma.skill.count(),
      prisma.user.count(),
      prisma.mentorProfile.count({ where: { status: 'ACTIVE' } }),
      prisma.mentoringSession.count(),
      prisma.review.count(),
    ]);
  console.log('\nTong ket trong database');
  console.log(`  danh muc: majors=${majors} fields=${fields} skills=${skills}`);
  console.log(
    `  du lieu : users=${users} mentor_active=${mentors} sessions=${sessions} reviews=${reviews}`,
  );
}

async function main(): Promise<void> {
  console.log('=== Seed du lieu nen ===\n');
  await seedCatalog();
  await seedAdmin();

  // Dữ liệu mẫu để phát triển và demo. Đặt SEED_DEMO="false" để bỏ qua.
  if (process.env.SEED_DEMO !== 'false') {
    await seedDemoData(prisma);
  }

  await summary();
  console.log('\nXong.');
}

main()
  .catch((e) => {
    console.error('Seed that bai:', e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
