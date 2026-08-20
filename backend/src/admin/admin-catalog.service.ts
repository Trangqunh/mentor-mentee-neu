import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CatalogKind,
  type AdminCatalogItemDto,
  type UpsertCatalogItemDto,
} from './dto/admin.dto';

/**
 * Chuyển tên tiếng Việt thành slug không dấu: "Kế toán" -> "ke-toan".
 *
 * Cùng phép biến đổi với `slugify` trong `prisma/seed.ts`. Hai bản sao là có chủ
 * đích: seed chạy bằng ts-node ngoài ứng dụng Nest, kéo nó vào import từ `src/`
 * sẽ buộc seed nạp theo cả cây phụ thuộc của Nest chỉ để dùng bốn dòng chuỗi.
 */
function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Ba bảng danh mục có đúng cùng một bộ cột, chỉ khác tên bảng và khác các quan hệ
 * dùng để đếm mức độ sử dụng. Nên khai bảng tra cứu này rồi dùng chung một nhánh
 * code, thay vì viết ba service giống nhau (QĐ-15).
 *
 * `satisfies` phía dưới ghim tên quan hệ theo đúng kiểu Prisma sinh ra: gõ sai
 * một tên quan hệ là `tsc` báo lỗi ngay, không phải chờ chạy mới biết.
 */
const TABLES = {
  [CatalogKind.FIELDS]: {
    model: 'field',
    label: 'lĩnh vực',
    relations: ['mentorFields', 'menteeInterests', 'mentorTopics'],
  },
  [CatalogKind.SKILLS]: {
    model: 'skill',
    label: 'kỹ năng',
    relations: ['mentorSkills', 'menteeSkills'],
  },
  [CatalogKind.MAJORS]: {
    model: 'major',
    label: 'chuyên ngành',
    relations: ['menteeProfiles', 'mentorProfiles'],
  },
} satisfies {
  [CatalogKind.FIELDS]: {
    model: 'field';
    label: string;
    relations: readonly (keyof Prisma.FieldCountOutputTypeSelect)[];
  };
  [CatalogKind.SKILLS]: {
    model: 'skill';
    label: string;
    relations: readonly (keyof Prisma.SkillCountOutputTypeSelect)[];
  };
  [CatalogKind.MAJORS]: {
    model: 'major';
    label: string;
    relations: readonly (keyof Prisma.MajorCountOutputTypeSelect)[];
  };
};

type CatalogRow = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  sortOrder: number;
  _count: Record<string, number>;
};

type CatalogArgs = {
  where?: Record<string, unknown>;
  data?: Record<string, unknown>;
  select?: Record<string, unknown>;
  orderBy?: unknown;
};

/** Phần giao diện của delegate Prisma mà service này thực sự dùng */
interface CatalogDelegate {
  findMany(args: CatalogArgs): Promise<CatalogRow[]>;
  findUnique(args: CatalogArgs): Promise<CatalogRow | null>;
  findFirst(args: CatalogArgs): Promise<CatalogRow | null>;
  create(args: CatalogArgs): Promise<CatalogRow>;
  update(args: CatalogArgs): Promise<CatalogRow>;
  delete(args: CatalogArgs): Promise<CatalogRow>;
}

/**
 * A-07 · Quản lý danh mục lĩnh vực, kỹ năng, chuyên ngành (M-15).
 *
 * Điểm cốt lõi của màn hình này là BR-18 và BR-19: **ngưng sử dụng chứ không
 * xóa**. Một lĩnh vực đã có 40 hồ sơ Mentor chọn thì xóa đi sẽ làm 40 hồ sơ mất
 * dữ liệu, nên `isActive = false` là cách duy nhất đúng — mục đó không còn hiện
 * để chọn mới và không hiện trong bộ lọc tìm kiếm, nhưng hồ sơ đã chọn vẫn giữ.
 *
 * Xóa cứng chỉ mở khi `usageCount = 0`, để Admin sửa được mục vừa tạo sai chính
 * tả mà không phải để lại rác trong danh sách.
 *
 * Slug sinh một lần lúc tạo và KHÔNG đổi khi sửa tên. Slug là mã tra cứu ổn định
 * dùng trong seed và trong liên kết; đổi tên hiển thị từ "Phân tích dữ liệu"
 * thành "Phân tích số liệu" không nên làm mọi thứ trỏ theo slug cũ hỏng theo.
 */
@Injectable()
export class AdminCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Danh sách đầy đủ, gồm cả mục đã ngưng sử dụng.
   *
   * Khác endpoint công khai `GET /catalog` (chỉ trả mục đang dùng): Admin cần
   * thấy mục đã ngưng để bật lại được.
   */
  async list(kind: CatalogKind): Promise<AdminCatalogItemDto[]> {
    const rows = await this.delegate(kind).findMany({
      select: this.select(kind),
      orderBy: [{ isActive: 'desc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    });

    return rows.map((row) => this.toDto(row));
  }

  async create(
    kind: CatalogKind,
    dto: UpsertCatalogItemDto,
  ): Promise<AdminCatalogItemDto> {
    const slug = slugify(dto.name);

    if (slug.length === 0) {
      throw new ConflictException(
        'Tên cần có ít nhất một chữ hoặc số để sinh mã tra cứu.',
      );
    }

    await this.assertNameFree(kind, dto.name, slug);

    const created = await this.delegate(kind).create({
      data: {
        name: dto.name,
        slug,
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? true,
      },
      select: this.select(kind),
    });

    return this.toDto(created);
  }

  /**
   * Sửa tên, thứ tự hiển thị, hoặc bật/ngưng sử dụng.
   *
   * Ngưng sử dụng KHÔNG bị chặn dù mục đang được dùng: đó chính là tình huống
   * BR-18 nhắm tới. Giao diện đã có `usageCount` để hỏi lại Admin trước khi ngưng.
   */
  async update(
    kind: CatalogKind,
    id: string,
    dto: UpsertCatalogItemDto,
  ): Promise<AdminCatalogItemDto> {
    const existing = await this.require(kind, id);

    if (dto.name !== existing.name) {
      await this.assertNameFree(kind, dto.name, null, id);
    }

    const updated = await this.delegate(kind).update({
      where: { id },
      data: {
        name: dto.name,
        sortOrder: dto.sortOrder ?? existing.sortOrder,
        isActive: dto.isActive ?? existing.isActive,
      },
      select: this.select(kind),
    });

    return this.toDto(updated);
  }

  /** Xóa cứng, chỉ khi chưa ai dùng. Đang được dùng thì phải ngưng, không xóa. */
  async remove(kind: CatalogKind, id: string): Promise<{ message: string }> {
    const existing = await this.require(kind, id);
    const usage = this.usageOf(existing);

    if (usage > 0) {
      throw new ConflictException(
        `Không xóa được vì đang có ${usage} hồ sơ chọn mục này. Hãy chuyển sang ` +
          `Ngưng sử dụng: hồ sơ cũ giữ nguyên lựa chọn, còn người dùng mới không ` +
          `chọn được nữa.`,
      );
    }

    await this.delegate(kind).delete({
      where: { id },
      select: this.select(kind),
    });

    return { message: `Đã xóa ${TABLES[kind].label} "${existing.name}".` };
  }

  /**
   * Chặn trùng tên trước khi ghi.
   *
   * Cột `name` và `slug` đều có ràng buộc unique ở cơ sở dữ liệu, nên đây là lớp
   * kiểm tra để trả lời rõ ràng chứ không phải lớp bảo vệ duy nhất — chạy đua hai
   * lượt tạo cùng lúc thì ràng buộc bắt, và `PrismaExceptionFilter` đổi thành 409.
   */
  private async assertNameFree(
    kind: CatalogKind,
    name: string,
    slug: string | null,
    exceptId?: string,
  ): Promise<void> {
    const or: Record<string, unknown>[] = [
      { name: { equals: name, mode: 'insensitive' } },
    ];
    if (slug) or.push({ slug });

    const clash = await this.delegate(kind).findFirst({
      where: exceptId ? { OR: or, NOT: { id: exceptId } } : { OR: or },
      select: this.select(kind),
    });

    if (!clash) return;

    throw new ConflictException(
      clash.isActive
        ? `Đã có ${TABLES[kind].label} tên "${clash.name}".`
        : `Đã có ${TABLES[kind].label} tên "${clash.name}" nhưng đang ngưng sử ` +
            `dụng. Hãy bật lại mục đó thay vì tạo mới, để hồ sơ đã chọn trước đây ` +
            `hiện lại đúng.`,
    );
  }

  private async require(kind: CatalogKind, id: string): Promise<CatalogRow> {
    const row = await this.delegate(kind).findUnique({
      where: { id },
      select: this.select(kind),
    });

    if (!row) {
      throw new NotFoundException(`Không tìm thấy ${TABLES[kind].label} này.`);
    }
    return row;
  }

  /**
   * Prisma sinh ba delegate riêng cho ba bảng. Ba bảng có cùng đúng bộ cột nên
   * phần thân code chỉ cần một bản; chỗ ép kiểu này là điểm duy nhất mất kiểu, và
   * nó được ghim bởi `satisfies` ở {@link TABLES} cùng smoke test của A-07.
   */
  private delegate(kind: CatalogKind): CatalogDelegate {
    return this.prisma[TABLES[kind].model] as unknown as CatalogDelegate;
  }

  private select(kind: CatalogKind): Record<string, unknown> {
    return {
      id: true,
      name: true,
      slug: true,
      isActive: true,
      sortOrder: true,
      _count: {
        select: Object.fromEntries(
          TABLES[kind].relations.map((relation) => [relation, true]),
        ),
      },
    };
  }

  /** Tổng số hồ sơ đang chọn mục này, cộng qua mọi quan hệ của bảng */
  private usageOf(row: CatalogRow): number {
    return Object.values(row._count).reduce((sum, n) => sum + n, 0);
  }

  private toDto(row: CatalogRow): AdminCatalogItemDto {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      isActive: row.isActive,
      sortOrder: row.sortOrder,
      usageCount: this.usageOf(row),
    };
  }
}
