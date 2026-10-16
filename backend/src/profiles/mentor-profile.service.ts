import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { checkEligibility } from '../applications/application-rules';
import { PrismaService } from '../prisma/prisma.service';
import { MIN_REVIEWS_TO_PUBLISH_RATING } from '../reviews/review-rules';
import {
  MAX_TOPICS,
  type MentorProfileDto,
  type UpdateMentorProfileDto,
  type UpsertExperienceDto,
  type UpsertTopicDto,
} from './dto/mentor-profile.dto';

/** Chỉ lấy phần ngày, bỏ phần giờ — kinh nghiệm chỉ quan tâm tới ngày */
const toDateOnly = (value: string): Date =>
  new Date(`${value.slice(0, 10)}T00:00:00Z`);
const formatDate = (value: Date): string => value.toISOString().slice(0, 10);

@Injectable()
export class MentorProfileService {
  constructor(private readonly prisma: PrismaService) {}

  // =========================================================================
  // Hồ sơ chung
  // =========================================================================

  async get(userId: string): Promise<MentorProfileDto> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        fullName: true,
        avatarUrl: true,
        mentorProfile: {
          select: {
            status: true,
            // Vết đổi trạng thái (BR-74). Cần ở đây vì Mentor phải biết VÌ SAO
            // hồ sơ của mình bị tạm ngưng hay bị thu hồi — xem ghi chú ở phần
            // dựng kết quả bên dưới.
            statusChangedAt: true,
            statusReason: true,
            mentorType: true,
            headline: true,
            bio: true,
            yearsExperience: true,
            currentPosition: true,
            company: true,
            cohortYear: true,
            ratingAvg: true,
            ratingCount: true,
            completedSessionCount: true,
            major: { select: { id: true, name: true } },
            fields: { select: { field: { select: { id: true, name: true } } } },
            skills: { select: { skill: { select: { id: true, name: true } } } },
            experiences: {
              orderBy: [{ startDate: 'desc' }],
              select: {
                id: true,
                type: true,
                organization: true,
                title: true,
                startDate: true,
                endDate: true,
                description: true,
              },
            },
            topics: {
              orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
              select: {
                id: true,
                title: true,
                description: true,
                isActive: true,
                field: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    });

    const p = user.mentorProfile;

    // Chưa khai hồ sơ thì trả về khung rỗng, KHÔNG tạo bản ghi. Bản ghi chỉ
    // được tạo ở trạng thái DRAFT khi người dùng lưu lần đầu (mục 5.3).
    const fields = (p?.fields ?? []).map((f) => f.field);
    const skills = (p?.skills ?? []).map((s) => s.skill);
    const experiences = (p?.experiences ?? []).map((e) => ({
      ...e,
      startDate: formatDate(e.startDate),
      endDate: e.endDate ? formatDate(e.endDate) : null,
    }));
    const topics = p?.topics ?? [];

    // BR-14 · Dùng đúng hàm mà module đơn đăng ký dùng để chặn ở tầng server.
    // Khai lại ở đây thì có ngày checklist tick đủ mà server vẫn từ chối đơn.
    const eligibility = checkEligibility({
      mentorType: p?.mentorType,
      headline: p?.headline,
      bio: p?.bio,
      experienceCount: experiences.length,
      fieldCount: fields.length,
      skillCount: skills.length,
      activeTopicCount: topics.filter((t) => t.isActive).length,
    });

    // QĐ-12 nói Admin kiểm duyệt bằng cách đổi TRẠNG THÁI, không bằng cách sửa
    // nội dung của người khác. Lập luận đó chỉ đứng được nếu người bị áp dụng
    // biết mình bị gì và vì sao: tạm ngưng kèm lý do thì Mentor tự sửa được,
    // còn tạm ngưng không nói gì thì họ chỉ thấy hồ sơ biến khỏi tìm kiếm mà
    // không biết phải làm gì tiếp.
    //
    // Chỉ trả lý do ở SUSPENDED và REVOKED. Hai trạng thái khác cũng có thể còn
    // `statusReason` trong database nhưng không nên hiện:
    //   - ACTIVE sau khi được kích hoạt lại: lý do là câu cố định do hệ thống
    //     sinh ("Được Quản trị viên kích hoạt lại."), hiện lên thành nhiễu.
    //   - DRAFT, PENDING: chưa từng có hành động quản trị nào.
    //
    // KHÔNG trả tên Quản trị viên đã thao tác, dù dữ liệu có sẵn. Với người bị
    // áp dụng thì bên ra quyết định là "Quản trị viên" của hệ thống, không phải
    // một cá nhân — chỉ tên ra chỉ mời gọi va chạm cá nhân mà không giúp họ sửa
    // được gì. Tên vẫn lưu đầy đủ và vẫn hiện ở A-03 để truy vết nội bộ.
    const showStatusReason =
      p?.status === 'SUSPENDED' || p?.status === 'REVOKED';

    return {
      exists: p !== null,
      status: p?.status ?? 'DRAFT',
      statusReason: showStatusReason ? p.statusReason : null,
      statusChangedAt: showStatusReason
        ? (p.statusChangedAt?.toISOString() ?? null)
        : null,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      mentorType: p?.mentorType ?? null,
      headline: p?.headline ?? null,
      bio: p?.bio ?? null,
      yearsExperience: p?.yearsExperience ?? 0,
      currentPosition: p?.currentPosition ?? null,
      company: p?.company ?? null,
      major: p?.major ?? null,
      cohortYear: p?.cohortYear ?? null,
      fields,
      skills,
      experiences,
      topics,
      // BR-23 · Chưa đủ số đánh giá tối thiểu thì không công bố điểm. Dùng hằng
      // số chung với module đánh giá để đổi ngưỡng ở một chỗ là đủ.
      ratingAvg:
        p &&
        p.ratingCount >= MIN_REVIEWS_TO_PUBLISH_RATING &&
        p.ratingAvg !== null
          ? Number(p.ratingAvg)
          : null,
      ratingCount: p?.ratingCount ?? 0,
      completedSessionCount: p?.completedSessionCount ?? 0,
      eligibility,
    };
  }

  async update(
    userId: string,
    dto: UpdateMentorProfileDto,
  ): Promise<MentorProfileDto> {
    await this.assertCatalogExists(dto);

    await this.prisma.$transaction(async (tx) => {
      await tx.mentorProfile.upsert({
        where: { userId },
        create: {
          userId,
          // Bản ghi mới luôn bắt đầu ở DRAFT. Chỉ Admin duyệt đơn mới đổi được
          // sang ACTIVE (BR-68), nên trạng thái không nằm trong DTO.
          mentorType: dto.mentorType ?? 'STUDENT',
          headline: dto.headline ?? null,
          bio: dto.bio ?? null,
          yearsExperience: dto.yearsExperience ?? 0,
          currentPosition: dto.currentPosition ?? null,
          company: dto.company ?? null,
          majorId: dto.majorId ?? null,
          cohortYear: dto.cohortYear ?? null,
        },
        update: {
          ...(dto.mentorType !== undefined && { mentorType: dto.mentorType }),
          ...(dto.headline !== undefined && { headline: dto.headline }),
          ...(dto.bio !== undefined && { bio: dto.bio }),
          ...(dto.yearsExperience !== undefined && {
            yearsExperience: dto.yearsExperience,
          }),
          ...(dto.currentPosition !== undefined && {
            currentPosition: dto.currentPosition,
          }),
          ...(dto.company !== undefined && { company: dto.company }),
          ...(dto.majorId !== undefined && { majorId: dto.majorId }),
          ...(dto.cohortYear !== undefined && { cohortYear: dto.cohortYear }),
        },
      });

      if (dto.fieldIds) {
        await tx.mentorField.deleteMany({ where: { mentorId: userId } });
        if (dto.fieldIds.length > 0) {
          await tx.mentorField.createMany({
            data: dto.fieldIds.map((fieldId) => ({
              mentorId: userId,
              fieldId,
            })),
          });
        }
      }

      if (dto.skillIds) {
        await tx.mentorSkill.deleteMany({ where: { mentorId: userId } });
        if (dto.skillIds.length > 0) {
          await tx.mentorSkill.createMany({
            data: dto.skillIds.map((skillId) => ({
              mentorId: userId,
              skillId,
            })),
          });
        }
      }
    });

    return this.get(userId);
  }

  // =========================================================================
  // Kinh nghiệm
  // =========================================================================

  async addExperience(
    userId: string,
    dto: UpsertExperienceDto,
  ): Promise<MentorProfileDto> {
    this.assertDateRange(dto);
    await this.ensureProfileExists(userId);

    await this.prisma.mentorExperience.create({
      data: {
        mentorId: userId,
        type: dto.type,
        organization: dto.organization,
        title: dto.title,
        startDate: toDateOnly(dto.startDate),
        endDate: dto.endDate ? toDateOnly(dto.endDate) : null,
        description: dto.description ?? null,
      },
    });

    return this.get(userId);
  }

  async updateExperience(
    userId: string,
    id: string,
    dto: UpsertExperienceDto,
  ): Promise<MentorProfileDto> {
    this.assertDateRange(dto);
    await this.assertOwnExperience(userId, id);

    await this.prisma.mentorExperience.update({
      where: { id },
      data: {
        type: dto.type,
        organization: dto.organization,
        title: dto.title,
        startDate: toDateOnly(dto.startDate),
        endDate: dto.endDate ? toDateOnly(dto.endDate) : null,
        description: dto.description ?? null,
      },
    });

    return this.get(userId);
  }

  async removeExperience(
    userId: string,
    id: string,
  ): Promise<MentorProfileDto> {
    await this.assertOwnExperience(userId, id);
    await this.prisma.mentorExperience.delete({ where: { id } });
    return this.get(userId);
  }

  // =========================================================================
  // Chủ đề có thể hỗ trợ
  // =========================================================================

  async addTopic(
    userId: string,
    dto: UpsertTopicDto,
  ): Promise<MentorProfileDto> {
    await this.ensureProfileExists(userId);
    await this.assertFieldExists(dto.fieldId);

    // BR-16 · Tối đa 10 chủ đề mỗi mentor
    const count = await this.prisma.mentorTopic.count({
      where: { mentorId: userId },
    });
    if (count >= MAX_TOPICS) {
      throw new BadRequestException(
        `Mỗi Mentor khai tối đa ${MAX_TOPICS} chủ đề. Hãy xóa bớt trước khi thêm mới.`,
      );
    }

    await this.prisma.mentorTopic.create({
      data: {
        mentorId: userId,
        title: dto.title,
        fieldId: dto.fieldId ?? null,
        description: dto.description ?? null,
        isActive: dto.isActive ?? true,
        sortOrder: count,
      },
    });

    return this.get(userId);
  }

  async updateTopic(
    userId: string,
    id: string,
    dto: UpsertTopicDto,
  ): Promise<MentorProfileDto> {
    await this.assertOwnTopic(userId, id);
    await this.assertFieldExists(dto.fieldId);

    await this.prisma.mentorTopic.update({
      where: { id },
      data: {
        title: dto.title,
        fieldId: dto.fieldId ?? null,
        description: dto.description ?? null,
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });

    return this.get(userId);
  }

  async removeTopic(userId: string, id: string): Promise<MentorProfileDto> {
    await this.assertOwnTopic(userId, id);

    // Chủ đề đã được dùng trong buổi hẹn thì không xóa cứng, chỉ ẩn đi. Buổi hẹn
    // vẫn giữ bản sao tên chủ đề trong `topic_text` nên lịch sử không bị hỏng,
    // nhưng giữ lại bản ghi giúp truy vết đúng chủ đề gốc.
    const used = await this.prisma.mentoringSession.count({
      where: { topicId: id },
    });

    if (used > 0) {
      await this.prisma.mentorTopic.update({
        where: { id },
        data: { isActive: false },
      });
    } else {
      await this.prisma.mentorTopic.delete({ where: { id } });
    }

    return this.get(userId);
  }

  // =========================================================================
  // Dùng chung
  // =========================================================================

  /** Tạo bản ghi hồ sơ ở trạng thái DRAFT nếu chưa có */
  private async ensureProfileExists(userId: string): Promise<void> {
    await this.prisma.mentorProfile.upsert({
      where: { userId },
      create: { userId, mentorType: 'STUDENT' },
      update: {},
    });
  }

  /** BR-15 · Ngày bắt đầu không được sau ngày kết thúc */
  private assertDateRange(dto: UpsertExperienceDto): void {
    if (dto.endDate && toDateOnly(dto.startDate) > toDateOnly(dto.endDate)) {
      throw new BadRequestException(
        'Ngày bắt đầu không được sau ngày kết thúc. Để trống ngày kết thúc nếu bạn đang làm hoặc đang học.',
      );
    }
  }

  private async assertOwnExperience(userId: string, id: string): Promise<void> {
    const found = await this.prisma.mentorExperience.findFirst({
      where: { id, mentorId: userId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Không tìm thấy kinh nghiệm này');
  }

  private async assertOwnTopic(userId: string, id: string): Promise<void> {
    const found = await this.prisma.mentorTopic.findFirst({
      where: { id, mentorId: userId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Không tìm thấy chủ đề này');
  }

  private async assertFieldExists(fieldId?: string | null): Promise<void> {
    if (!fieldId) return;
    const found = await this.prisma.field.findFirst({
      where: { id: fieldId, isActive: true },
      select: { id: true },
    });
    if (!found) throw new BadRequestException('Lĩnh vực không tồn tại');
  }

  private async assertCatalogExists(
    dto: UpdateMentorProfileDto,
  ): Promise<void> {
    if (dto.majorId) {
      const major = await this.prisma.major.findFirst({
        where: { id: dto.majorId, isActive: true },
        select: { id: true },
      });
      if (!major) throw new BadRequestException('Chuyên ngành không tồn tại');
    }

    if (dto.fieldIds?.length) {
      const found = await this.prisma.field.count({
        where: { id: { in: dto.fieldIds }, isActive: true },
      });
      if (found !== new Set(dto.fieldIds).size) {
        throw new BadRequestException('Có lĩnh vực không tồn tại');
      }
    }

    if (dto.skillIds?.length) {
      const found = await this.prisma.skill.count({
        where: { id: { in: dto.skillIds }, isActive: true },
      });
      if (found !== new Set(dto.skillIds).size) {
        throw new BadRequestException('Có kỹ năng không tồn tại');
      }
    }
  }
}
