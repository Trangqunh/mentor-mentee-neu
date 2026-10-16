import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { Role } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import type {
  MenteeProfileDto,
  MenteeProfileForViewerDto,
  UpdateMenteeProfileDto,
} from './dto/mentee-profile.dto';

/** Các phần được tính vào mức hoàn thiện hồ sơ, mỗi phần một trọng số */
const COMPLETENESS_WEIGHTS = {
  avatar: 10,
  cohortYear: 10,
  major: 10,
  bio: 25,
  goals: 20,
  interests: 15,
  skills: 10,
} as const;

/**
 * Các cột cần lấy cho hồ sơ Mentee. Khai một lần rồi dùng cho cả lượt chính chủ
 * xem và lượt người khác xem, để hai chỗ không bao giờ đọc lệch nhau.
 *
 * Việc giới hạn trường nào được trả ra nằm ở tầng DTO, không nằm ở đây.
 */
const MENTEE_SELECT = {
  id: true,
  email: true,
  fullName: true,
  avatarUrl: true,
  emailVerifiedAt: true,
  createdAt: true,
  roles: { select: { role: true } },
  menteeProfile: {
    select: {
      cohortYear: true,
      bio: true,
      goals: true,
      completedSessionCount: true,
      major: { select: { id: true, name: true } },
      interests: {
        select: { field: { select: { id: true, name: true } } },
      },
      skills: { select: { skill: { select: { id: true, name: true } } } },
    },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class MenteeProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string): Promise<MenteeProfileDto> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: MENTEE_SELECT,
    });

    const profile = user.menteeProfile;

    const interests = (profile?.interests ?? []).map((i) => i.field);
    const skills = (profile?.skills ?? []).map((s) => s.skill);

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      emailVerified: user.emailVerifiedAt !== null,
      roles: user.roles.map((r) => r.role),
      cohortYear: profile?.cohortYear ?? null,
      major: profile?.major ?? null,
      bio: profile?.bio ?? null,
      goals: profile?.goals ?? null,
      interests,
      skills,
      completedSessionCount: profile?.completedSessionCount ?? 0,
      completeness: this.computeCompleteness({
        avatarUrl: user.avatarUrl,
        cohortYear: profile?.cohortYear ?? null,
        majorId: profile?.major?.id ?? null,
        bio: profile?.bio ?? null,
        goals: profile?.goals ?? null,
        interestCount: interests.length,
        skillCount: skills.length,
      }),
    };
  }

  /**
   * BR-13b · Hồ sơ Mentee khi người khác xem (UC-06b).
   *
   * AI ĐƯỢC XEM, và vì sao:
   *
   *  - **Quản trị viên**: xem được bất kỳ ai, chỉ đọc. Đây là công cụ giám sát —
   *    khi xử lý một báo cáo hay một buổi hẹn có vấn đề thì cần biết hai bên là
   *    ai. Theo QĐ-12 và BR-73, Admin chỉ ĐỌC, không có đường nào sửa hồ sơ.
   *  - **Mentor đã có buổi hẹn với Mentee này**: xem được, kể cả khi buổi còn ở
   *    trạng thái Chờ xác nhận. Đó chính là lúc Mentor cần thông tin nhất: họ
   *    đang quyết định có nhận buổi hay không, nên cần biết người gửi yêu cầu
   *    đang học ngành gì, khóa nào, mục tiêu ra sao.
   *
   * Người khác đều nhận 403. Hồ sơ Mentee KHÔNG công khai như hồ sơ Mentor —
   * Mentor công khai hồ sơ là để được tìm thấy, còn Mentee thì không.
   *
   * Phép kiểm "đã đặt lịch với mình" dựa trên sự TỒN TẠI của buổi hẹn, không
   * phụ thuộc trạng thái. Buổi đã bị hủy hay từ chối vẫn tính: hai người đó đã
   * từng có liên hệ thật, và Mentor vẫn có thể cần tra lại để giải thích với
   * Quản trị viên.
   */
  async getForViewer(
    viewer: { id: string; roles: Role[] },
    menteeId: string,
  ): Promise<MenteeProfileForViewerDto> {
    const isAdmin = viewer.roles.includes('ADMIN');

    // Đếm số buổi giữa hai người. Dùng cho cả việc phân quyền và cho con số
    // hiện trên giao diện, nên chỉ một lượt truy vấn.
    const sessionCountWithViewer = isAdmin
      ? 0
      : await this.prisma.mentoringSession.count({
          where: { mentorId: viewer.id, menteeId },
        });

    if (!isAdmin && sessionCountWithViewer === 0) {
      throw new ForbiddenException(
        'Bạn chỉ xem được hồ sơ của Mentee đã đặt lịch với bạn.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: menteeId },
      select: MENTEE_SELECT,
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng này.');
    }

    const profile = user.menteeProfile;

    return {
      id: user.id,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      email: user.email,
      cohortYear: profile?.cohortYear ?? null,
      major: profile?.major ?? null,
      bio: profile?.bio ?? null,
      goals: profile?.goals ?? null,
      interests: (profile?.interests ?? []).map((i) => i.field),
      skills: (profile?.skills ?? []).map((s) => s.skill),
      completedSessionCount: profile?.completedSessionCount ?? 0,
      joinedAt: user.createdAt.toISOString(),
      viewerRelation: isAdmin ? 'ADMIN' : 'MENTOR',
      sessionCountWithViewer,
    };
  }

  async update(
    userId: string,
    dto: UpdateMenteeProfileDto,
  ): Promise<MenteeProfileDto> {
    await this.assertCatalogExists(dto);

    // Ghi trong một giao dịch: nếu một bước lỗi thì không có thay đổi nào được
    // lưu, tránh trạng thái nửa vời như đã đổi tên mà chưa đổi kỹ năng.
    await this.prisma.$transaction(async (tx) => {
      if (dto.fullName !== undefined) {
        await tx.user.update({
          where: { id: userId },
          data: { fullName: dto.fullName },
        });
      }

      await tx.menteeProfile.upsert({
        where: { userId },
        create: {
          userId,
          cohortYear: dto.cohortYear ?? null,
          majorId: dto.majorId ?? null,
          bio: dto.bio ?? null,
          goals: dto.goals ?? null,
        },
        update: {
          ...(dto.cohortYear !== undefined && { cohortYear: dto.cohortYear }),
          ...(dto.majorId !== undefined && { majorId: dto.majorId }),
          ...(dto.bio !== undefined && { bio: dto.bio }),
          ...(dto.goals !== undefined && { goals: dto.goals }),
        },
      });

      // Với quan hệ nhiều-nhiều, xóa hết rồi ghi lại đơn giản và đúng hơn là
      // đi so sánh tìm phần thêm/bớt. Số dòng ở đây tối đa 15 nên không đáng lo.
      if (dto.fieldIds) {
        await tx.menteeInterest.deleteMany({ where: { menteeId: userId } });
        if (dto.fieldIds.length > 0) {
          await tx.menteeInterest.createMany({
            data: dto.fieldIds.map((fieldId) => ({
              menteeId: userId,
              fieldId,
            })),
          });
        }
      }

      if (dto.skillIds) {
        await tx.menteeSkill.deleteMany({ where: { menteeId: userId } });
        if (dto.skillIds.length > 0) {
          await tx.menteeSkill.createMany({
            data: dto.skillIds.map((skillId) => ({
              menteeId: userId,
              skillId,
            })),
          });
        }
      }
    });

    return this.get(userId);
  }

  /**
   * Kiểm tra các mã danh mục có thật và còn đang sử dụng.
   * Không có bước này thì khóa ngoại sẽ báo lỗi 23503 với thông báo khó hiểu.
   */
  private async assertCatalogExists(
    dto: UpdateMenteeProfileDto,
  ): Promise<void> {
    if (dto.majorId) {
      const major = await this.prisma.major.findFirst({
        where: { id: dto.majorId, isActive: true },
        select: { id: true },
      });
      if (!major) {
        throw new BadRequestException('Chuyên ngành không tồn tại');
      }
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

  /** Mức hoàn thiện hồ sơ, dùng để nhắc người dùng bổ sung phần còn thiếu */
  private computeCompleteness(input: {
    avatarUrl: string | null;
    cohortYear: number | null;
    majorId: string | null;
    bio: string | null;
    goals: string | null;
    interestCount: number;
    skillCount: number;
  }): number {
    let score = 0;
    if (input.avatarUrl) score += COMPLETENESS_WEIGHTS.avatar;
    if (input.cohortYear) score += COMPLETENESS_WEIGHTS.cohortYear;
    if (input.majorId) score += COMPLETENESS_WEIGHTS.major;
    if (input.bio && input.bio.length >= 50) score += COMPLETENESS_WEIGHTS.bio;
    if (input.goals && input.goals.length >= 30)
      score += COMPLETENESS_WEIGHTS.goals;
    if (input.interestCount > 0) score += COMPLETENESS_WEIGHTS.interests;
    if (input.skillCount > 0) score += COMPLETENESS_WEIGHTS.skills;
    return score;
  }
}
