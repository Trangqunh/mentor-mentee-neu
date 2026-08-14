import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Danh mục hệ thống: lĩnh vực mentoring, kỹ năng, chuyên ngành (M-05).
 *
 * Chỉ có một endpoint đọc, dùng để dựng các ô chọn ở trang hồ sơ và bộ lọc tìm
 * kiếm. Phần Admin thêm/sửa/ngưng dùng danh mục nằm ở A-07, làm sau.
 *
 * Truy vấn nằm trực tiếp trong controller vì đây là phép đọc thuần, không có
 * quy tắc nghiệp vụ nào — tách thêm một service chỉ làm nhiều file hơn (QĐ-15).
 */
@ApiTags('Danh mục')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Lấy toàn bộ danh mục đang sử dụng',
    description:
      'Chỉ trả về mục đang sử dụng (is_active = true). Mục đã ngưng dùng vẫn ' +
      'hiện ở hồ sơ đã chọn trước đó nhưng không xuất hiện để chọn mới (BR-19).',
  })
  @ApiOkResponse({
    schema: {
      example: {
        fields: [
          {
            id: 'uuid',
            name: 'Định hướng nghề nghiệp',
            slug: 'dinh-huong-nghe-nghiep',
          },
        ],
        skills: [{ id: 'uuid', name: 'Excel', slug: 'excel' }],
        majors: [{ id: 'uuid', name: 'Kế toán', slug: 'ke-toan' }],
      },
    },
  })
  async findAll() {
    const select = { id: true, name: true, slug: true } as const;
    const where = { isActive: true } as const;
    const orderBy = [{ sortOrder: 'asc' }, { name: 'asc' }] as const;

    const [fields, skills, majors] = await Promise.all([
      this.prisma.field.findMany({ where, select, orderBy: [...orderBy] }),
      this.prisma.skill.findMany({ where, select, orderBy: [...orderBy] }),
      this.prisma.major.findMany({ where, select, orderBy: [...orderBy] }),
    ]);

    return { fields, skills, majors };
  }
}
