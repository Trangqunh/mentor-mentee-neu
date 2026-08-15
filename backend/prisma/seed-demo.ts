/**
 * Dữ liệu mẫu để phát triển và demo.
 *
 * Tách khỏi `seed.ts` vì hai việc khác nhau: `seed.ts` tạo dữ liệu nền mà hệ
 * thống thật cũng cần (danh mục, tài khoản Admin), còn file này chỉ tạo dữ liệu
 * giả để có cái mà xem và thử.
 *
 * Đặt SEED_DEMO="false" trong .env để bỏ qua phần này.
 *
 * AN TOÀN KHI CHẠY LẠI: mọi tài khoản mẫu dùng email kết thúc bằng
 * @demo.neu-mentor.local và được xóa sạch trước khi tạo lại.
 */
import { hash } from '@node-rs/argon2';
import type { PrismaClient } from '../src/generated/prisma/client';
import type { ExperienceType, MentorType } from '../src/generated/prisma/enums';

const DEMO_DOMAIN = '@demo.neu-mentor.local';
const DEMO_PASSWORD = 'MatKhau123';

/** BR-23 · Chưa đủ số đánh giá này thì không công bố điểm trung bình */
const MIN_REVIEWS_TO_PUBLISH = 3;

interface MentorSeed {
  fullName: string;
  email: string;
  mentorType: MentorType;
  headline: string;
  bio: string;
  yearsExperience: number;
  currentPosition?: string;
  company?: string;
  major?: string;
  cohortYear?: number;
  sessionDurationMinutes: 30 | 45 | 60;
  acceptedMode: 'ONLINE' | 'OFFLINE' | 'BOTH';
  autoConfirm?: boolean;
  fields: string[];
  skills: string[];
  topics: { title: string; field?: string; description: string }[];
  experiences: {
    type: ExperienceType;
    organization: string;
    title: string;
    from: string;
    to?: string;
    description?: string;
  }[];
  /** Khung giờ rảnh: [thứ trong tuần (0=CN), giờ bắt đầu, giờ kết thúc] */
  availability: [number, string, string][];
}

const MENTORS: MentorSeed[] = [
  {
    fullName: 'Nguyễn Minh Anh',
    email: 'minhanh',
    mentorType: 'ALUMNI',
    headline: 'Business Analyst tại VPBank',
    bio: 'Mình là cựu sinh viên khóa 62 ngành Hệ thống thông tin quản lý, hiện làm Business Analyst tại VPBank sau khi bắt đầu từ vị trí thực tập. Mình từng loay hoay không biết BA làm gì, nên hiểu rõ cảm giác của các bạn đang muốn vào nghề này. Mình có thể chia sẻ về công việc thực tế, bộ kỹ năng cần có và cách chuẩn bị hồ sơ ứng tuyển.',
    yearsExperience: 3,
    currentPosition: 'Business Analyst',
    company: 'VPBank',
    major: 'Hệ thống thông tin quản lý',
    cohortYear: 62,
    sessionDurationMinutes: 45,
    acceptedMode: 'BOTH',
    fields: ['Business Analyst', 'Phân tích dữ liệu', 'Định hướng nghề nghiệp'],
    skills: ['SQL', 'Excel', 'Power BI', 'Phân tích dữ liệu', 'Viết CV'],
    topics: [
      {
        title: 'Định hướng nghề nghiệp Business Analyst',
        field: 'Business Analyst',
        description:
          'Công việc BA thực tế gồm những gì, kỹ năng cần học, công cụ cần biết và lộ trình từ thực tập tới nhân viên chính thức.',
      },
      {
        title: 'Chuẩn bị hồ sơ ứng tuyển vị trí BA',
        field: 'CV và phỏng vấn',
        description:
          'Cách viết CV khi chưa có kinh nghiệm, kể dự án học tập sao cho thuyết phục, và các câu hỏi phỏng vấn thường gặp.',
      },
      {
        title: 'Học SQL và Power BI từ đầu',
        field: 'Phân tích dữ liệu',
        description:
          'Lộ trình tự học, nên học gì trước, và cách làm một dự án nhỏ để đưa vào CV.',
      },
    ],
    experiences: [
      {
        type: 'WORK',
        organization: 'VPBank',
        title: 'Business Analyst',
        from: '2023-07-01',
        description:
          'Phân tích nghiệp vụ cho khối ngân hàng số, làm việc với nhóm phát triển và các phòng nghiệp vụ.',
      },
      {
        type: 'INTERNSHIP',
        organization: 'FPT Software',
        title: 'Thực tập sinh phân tích nghiệp vụ',
        from: '2022-06-01',
        to: '2022-12-31',
      },
      {
        type: 'EDUCATION',
        organization: 'Đại học Kinh tế Quốc dân',
        title: 'Hệ thống thông tin quản lý',
        from: '2020-09-01',
        to: '2024-06-30',
      },
    ],
    availability: [
      [2, '19:00', '21:30'],
      [4, '19:00', '21:00'],
    ],
  },
  {
    fullName: 'Trần Quốc Bảo',
    email: 'quocbao',
    mentorType: 'PROFESSIONAL',
    headline: 'Senior Auditor tại Deloitte Việt Nam',
    bio: 'Mình có 6 năm làm kiểm toán tại một trong bốn công ty kiểm toán lớn, đi qua nhiều mùa busy season và nhiều loại khách hàng. Mình muốn giúp các bạn hiểu thực chất công việc kiểm toán trước khi quyết định theo nghề, vì đây là nghề nhiều bạn vào rồi mới thấy không phù hợp.',
    yearsExperience: 6,
    currentPosition: 'Senior Auditor',
    company: 'Deloitte Việt Nam',
    major: 'Kiểm toán',
    sessionDurationMinutes: 60,
    acceptedMode: 'ONLINE',
    fields: ['Kế toán - Kiểm toán', 'Định hướng nghề nghiệp'],
    skills: ['Kế toán tài chính', 'Excel', 'Tư duy phản biện', 'Tiếng Anh'],
    topics: [
      {
        title: 'Thực chất công việc kiểm toán viên',
        field: 'Kế toán - Kiểm toán',
        description:
          'Một ngày làm việc của kiểm toán viên, busy season ra sao, và những gì trường không dạy.',
      },
      {
        title: 'Chuẩn bị cho kỳ tuyển dụng Big4',
        field: 'CV và phỏng vấn',
        description:
          'Các vòng thi, dạng đề, cách ôn và kinh nghiệm phỏng vấn nhóm.',
      },
    ],
    experiences: [
      {
        type: 'WORK',
        organization: 'Deloitte Việt Nam',
        title: 'Senior Auditor',
        from: '2020-10-01',
      },
      {
        type: 'WORK',
        organization: 'Deloitte Việt Nam',
        title: 'Audit Associate',
        from: '2018-09-01',
        to: '2020-09-30',
      },
    ],
    availability: [
      [6, '09:00', '11:00'],
      [0, '14:00', '17:00'],
    ],
  },
  {
    fullName: 'Lê Thu Hà',
    email: 'thuha',
    mentorType: 'ALUMNI',
    headline: 'Brand Manager tại Unilever Việt Nam',
    bio: 'Cựu sinh viên khóa 58 ngành Marketing. Mình đi từ thực tập sinh lên Brand Manager trong 7 năm, làm qua cả agency và client. Mình hay chia sẻ về cách xây dựng portfolio marketing khi còn là sinh viên, và cách chọn giữa agency và client cho người mới.',
    yearsExperience: 7,
    currentPosition: 'Brand Manager',
    company: 'Unilever Việt Nam',
    major: 'Marketing',
    cohortYear: 58,
    sessionDurationMinutes: 45,
    acceptedMode: 'BOTH',
    autoConfirm: true,
    fields: ['Marketing', 'Định hướng nghề nghiệp'],
    skills: [
      'Digital Marketing',
      'Nghiên cứu thị trường',
      'Content Marketing',
      'Thuyết trình',
      'Lập kế hoạch kinh doanh',
    ],
    topics: [
      {
        title: 'Chọn giữa agency và client khi mới ra trường',
        field: 'Marketing',
        description:
          'Hai môi trường khác nhau thế nào, ai phù hợp với cái nào, và ảnh hưởng tới lộ trình dài hạn.',
      },
      {
        title: 'Xây portfolio marketing khi còn là sinh viên',
        field: 'Marketing',
        description:
          'Làm gì để có sản phẩm thật đưa vào CV: câu lạc bộ, cuộc thi, dự án cá nhân.',
      },
      {
        title: 'Quản trị thương hiệu cho người mới bắt đầu',
        field: 'Marketing',
        description: 'Brand là gì trong thực tế, khác gì với truyền thông.',
      },
    ],
    experiences: [
      {
        type: 'WORK',
        organization: 'Unilever Việt Nam',
        title: 'Brand Manager',
        from: '2022-01-01',
      },
      {
        type: 'WORK',
        organization: 'Dentsu Redder',
        title: 'Account Manager',
        from: '2019-03-01',
        to: '2021-12-31',
      },
      {
        type: 'EDUCATION',
        organization: 'Đại học Kinh tế Quốc dân',
        title: 'Marketing',
        from: '2016-09-01',
        to: '2020-06-30',
      },
    ],
    availability: [
      [3, '20:00', '22:00'],
      [6, '10:00', '12:00'],
    ],
  },
  {
    fullName: 'Phạm Đức Duy',
    email: 'ducduy',
    mentorType: 'STUDENT',
    headline: 'Sinh viên K64 Tài chính - Ngân hàng, GPA 3.85',
    bio: 'Mình đang học năm cuối ngành Tài chính - Ngân hàng, từng nhận học bổng khuyến khích học tập bốn kỳ liên tiếp và giải Nhì nghiên cứu khoa học cấp trường. Mình muốn giúp các bạn khóa dưới về cách học các môn khó của ngành và cách bắt đầu một đề tài nghiên cứu.',
    yearsExperience: 0,
    major: 'Tài chính - Ngân hàng',
    cohortYear: 64,
    sessionDurationMinutes: 30,
    acceptedMode: 'BOTH',
    autoConfirm: true,
    fields: ['Kỹ năng học tập', 'Nghiên cứu khoa học', 'Tài chính - Ngân hàng'],
    skills: ['Excel', 'Mô hình tài chính', 'Quản lý thời gian', 'Thuyết trình'],
    topics: [
      {
        title: 'Cách học các môn khó của ngành Tài chính',
        field: 'Kỹ năng học tập',
        description:
          'Kinh nghiệm học Tài chính doanh nghiệp, Đầu tư tài chính, Định giá và cách ôn thi hiệu quả.',
      },
      {
        title: 'Bắt đầu một đề tài nghiên cứu khoa học',
        field: 'Nghiên cứu khoa học',
        description:
          'Chọn đề tài, tìm tài liệu, xin hướng dẫn và trình bày trước hội đồng.',
      },
    ],
    experiences: [
      {
        type: 'EDUCATION',
        organization: 'Đại học Kinh tế Quốc dân',
        title: 'Tài chính - Ngân hàng',
        from: '2022-09-01',
        description: 'GPA 3.85, học bổng khuyến khích học tập 4 kỳ.',
      },
    ],
    availability: [
      [1, '19:30', '21:30'],
      [5, '19:30', '21:30'],
    ],
  },
  {
    fullName: 'Hoàng Thị Lan',
    email: 'thilan',
    mentorType: 'LECTURER',
    headline: 'Tiến sĩ, Giảng viên Viện Ngân hàng - Tài chính',
    bio: 'Mình giảng dạy tại Viện Ngân hàng - Tài chính, hướng dẫn nhiều khóa luận và đề tài nghiên cứu của sinh viên. Mình nhận mentoring về định hướng học thuật, cách viết đề cương nghiên cứu và chuẩn bị hồ sơ xin học bổng sau đại học.',
    yearsExperience: 12,
    currentPosition: 'Giảng viên',
    company: 'Đại học Kinh tế Quốc dân',
    major: 'Tài chính - Ngân hàng',
    sessionDurationMinutes: 30,
    acceptedMode: 'OFFLINE',
    fields: ['Nghiên cứu khoa học', 'Học bổng và du học'],
    skills: ['Tư duy phản biện', 'Tiếng Anh', 'Thuyết trình'],
    topics: [
      {
        title: 'Viết đề cương nghiên cứu khoa học',
        field: 'Nghiên cứu khoa học',
        description:
          'Cấu trúc một đề cương tốt, cách xác định khoảng trống nghiên cứu và chọn phương pháp.',
      },
      {
        title: 'Hồ sơ xin học bổng thạc sĩ',
        field: 'Học bổng và du học',
        description:
          'Chọn trường, viết thư động lực, xin thư giới thiệu và chuẩn bị hồ sơ học thuật.',
      },
    ],
    experiences: [
      {
        type: 'WORK',
        organization: 'Đại học Kinh tế Quốc dân',
        title: 'Giảng viên Viện Ngân hàng - Tài chính',
        from: '2014-09-01',
      },
      {
        type: 'EDUCATION',
        organization: 'University of Nottingham',
        title: 'Tiến sĩ Kinh tế',
        from: '2010-09-01',
        to: '2014-06-30',
      },
    ],
    availability: [[3, '14:00', '16:30']],
  },
  {
    fullName: 'Vũ Nam Khánh',
    email: 'namkhanh',
    mentorType: 'PROFESSIONAL',
    headline: 'Data Analyst tại Shopee',
    bio: 'Mình học Toán kinh tế và chuyển sang làm phân tích dữ liệu cho thương mại điện tử. Con đường của mình không thẳng, phải tự học rất nhiều thứ ngoài trường. Mình có thể giúp các bạn xây lộ trình tự học và làm dự án đầu tiên có thể đưa vào CV.',
    yearsExperience: 4,
    currentPosition: 'Data Analyst',
    company: 'Shopee',
    major: 'Toán kinh tế',
    cohortYear: 60,
    sessionDurationMinutes: 45,
    acceptedMode: 'ONLINE',
    fields: [
      'Phân tích dữ liệu',
      'Thương mại điện tử',
      'Định hướng nghề nghiệp',
    ],
    skills: ['SQL', 'Python', 'Tableau', 'Phân tích dữ liệu', 'Power BI'],
    topics: [
      {
        title: 'Lộ trình tự học phân tích dữ liệu',
        field: 'Phân tích dữ liệu',
        description:
          'Học gì trước, học ở đâu, và cách biết mình đã đủ để đi xin việc.',
      },
      {
        title: 'Làm dự án dữ liệu đầu tiên cho CV',
        field: 'Phân tích dữ liệu',
        description:
          'Chọn bộ dữ liệu, đặt câu hỏi phân tích, trình bày kết quả sao cho nhà tuyển dụng hiểu.',
      },
    ],
    experiences: [
      {
        type: 'WORK',
        organization: 'Shopee',
        title: 'Data Analyst',
        from: '2022-04-01',
      },
      {
        type: 'WORK',
        organization: 'Tiki',
        title: 'Business Intelligence Analyst',
        from: '2021-01-01',
        to: '2022-03-31',
      },
    ],
    availability: [
      [2, '20:00', '22:00'],
      [4, '20:00', '22:00'],
    ],
  },
  {
    fullName: 'Đỗ Phương Linh',
    email: 'phuonglinh',
    mentorType: 'ALUMNI',
    headline: 'HR Business Partner tại Techcombank',
    bio: 'Cựu sinh viên khóa 61 ngành Quản trị nhân lực. Mình làm tuyển dụng rồi chuyển sang HR Business Partner, nên nhìn được cả hai phía: nhà tuyển dụng cần gì và ứng viên thường thiếu gì. Mình hay giúp các bạn sửa CV và tập phỏng vấn.',
    yearsExperience: 4,
    currentPosition: 'HR Business Partner',
    company: 'Techcombank',
    major: 'Quản trị nhân lực',
    cohortYear: 61,
    sessionDurationMinutes: 45,
    acceptedMode: 'BOTH',
    fields: ['Nhân sự', 'CV và phỏng vấn', 'Định hướng nghề nghiệp'],
    skills: ['Viết CV', 'Trả lời phỏng vấn', 'Giao tiếp', 'Làm việc nhóm'],
    topics: [
      {
        title: 'Sửa CV cùng người làm tuyển dụng',
        field: 'CV và phỏng vấn',
        description:
          'Mang CV hiện tại của bạn tới, mình chỉ ra chỗ nhà tuyển dụng sẽ bỏ qua và cách viết lại.',
      },
      {
        title: 'Tập phỏng vấn thử',
        field: 'CV và phỏng vấn',
        description:
          'Phỏng vấn thử theo vị trí bạn đang nhắm, sau đó nhận xét cụ thể từng câu trả lời.',
      },
      {
        title: 'Nghề nhân sự có gì ngoài tuyển dụng',
        field: 'Nhân sự',
        description:
          'Các nhánh trong nghề HR và lộ trình phát triển từng nhánh.',
      },
    ],
    experiences: [
      {
        type: 'WORK',
        organization: 'Techcombank',
        title: 'HR Business Partner',
        from: '2023-01-01',
      },
      {
        type: 'WORK',
        organization: 'Techcombank',
        title: 'Talent Acquisition Specialist',
        from: '2021-06-01',
        to: '2022-12-31',
      },
    ],
    availability: [
      [1, '20:00', '21:30'],
      [3, '20:00', '21:30'],
      [6, '09:00', '11:00'],
    ],
  },
  {
    fullName: 'Bùi Tuấn Minh',
    email: 'tuanminh',
    mentorType: 'ENTERPRISE_PARTNER',
    headline: 'Trưởng phòng Tuyển dụng, FPT Software',
    bio: 'Mình phụ trách tuyển dụng nhân sự mới tại FPT Software và trực tiếp làm việc với các trường trong chương trình hợp tác. Mỗi năm mình đọc hàng nghìn CV sinh viên, nên biết rõ đâu là điểm khiến hồ sơ bị loại ngay và đâu là điều làm một ứng viên nổi bật.',
    yearsExperience: 9,
    currentPosition: 'Trưởng phòng Tuyển dụng',
    company: 'FPT Software',
    sessionDurationMinutes: 30,
    acceptedMode: 'ONLINE',
    fields: ['Tìm kiếm thực tập', 'CV và phỏng vấn', 'Công nghệ thông tin'],
    skills: ['Viết CV', 'Trả lời phỏng vấn', 'Giao tiếp'],
    topics: [
      {
        title: 'Vì sao CV của bạn bị loại từ vòng đầu',
        field: 'CV và phỏng vấn',
        description:
          'Những lỗi phổ biến nhất mình thấy khi sàng lọc hồ sơ sinh viên, và cách sửa.',
      },
      {
        title: 'Cơ hội thực tập tại doanh nghiệp công nghệ',
        field: 'Tìm kiếm thực tập',
        description:
          'Các chương trình thực tập, thời điểm tuyển, và cách chuẩn bị từ sớm.',
      },
    ],
    experiences: [
      {
        type: 'WORK',
        organization: 'FPT Software',
        title: 'Trưởng phòng Tuyển dụng',
        from: '2021-03-01',
      },
      {
        type: 'WORK',
        organization: 'VNG Corporation',
        title: 'Recruitment Lead',
        from: '2017-01-01',
        to: '2021-02-28',
      },
    ],
    availability: [[5, '20:00', '21:30']],
  },
  {
    fullName: 'Nguyễn Hải Yến',
    email: 'haiyen',
    mentorType: 'STUDENT',
    headline: 'Sinh viên K63 Kinh tế quốc tế, học bổng trao đổi Hàn Quốc',
    bio: 'Mình vừa trở về sau một kỳ trao đổi tại Hàn Quốc theo học bổng của trường. Quá trình xin học bổng mình phải mò mẫm khá nhiều nên muốn giúp các bạn khóa dưới làm hồ sơ gọn gàng hơn, đỡ mất thời gian như mình.',
    yearsExperience: 0,
    major: 'Kinh tế quốc tế',
    cohortYear: 63,
    sessionDurationMinutes: 30,
    acceptedMode: 'BOTH',
    autoConfirm: true,
    fields: ['Học bổng và du học', 'Kỹ năng học tập'],
    skills: ['Tiếng Anh', 'Viết CV', 'Quản lý thời gian'],
    topics: [
      {
        title: 'Xin học bổng trao đổi của trường',
        field: 'Học bổng và du học',
        description:
          'Điều kiện, thời điểm mở đơn, hồ sơ cần gì và kinh nghiệm phỏng vấn.',
      },
    ],
    experiences: [
      {
        type: 'EDUCATION',
        organization: 'Kyung Hee University',
        title: 'Sinh viên trao đổi ngành Kinh tế',
        from: '2025-03-01',
        to: '2025-07-31',
      },
      {
        type: 'EDUCATION',
        organization: 'Đại học Kinh tế Quốc dân',
        title: 'Kinh tế quốc tế',
        from: '2021-09-01',
      },
    ],
    availability: [[0, '19:00', '21:00']],
  },
  {
    fullName: 'Trịnh Văn Sơn',
    email: 'vanson',
    mentorType: 'PROFESSIONAL',
    headline: 'Supply Chain Planner tại Nestlé Việt Nam',
    bio: 'Mình làm trong chuỗi cung ứng của một tập đoàn hàng tiêu dùng, phụ trách lập kế hoạch cung ứng cho khu vực miền Bắc. Ngành logistics đang tuyển nhiều nhưng sinh viên thường không rõ các vị trí khác nhau thế nào, mình muốn nói rõ phần đó.',
    yearsExperience: 5,
    currentPosition: 'Supply Chain Planner',
    company: 'Nestlé Việt Nam',
    major: 'Logistics và Quản lý chuỗi cung ứng',
    sessionDurationMinutes: 45,
    acceptedMode: 'ONLINE',
    fields: ['Logistics - Chuỗi cung ứng', 'Định hướng nghề nghiệp'],
    skills: ['Excel', 'Quản trị dự án', 'Phân tích dữ liệu'],
    topics: [
      {
        title: 'Các vị trí trong chuỗi cung ứng',
        field: 'Logistics - Chuỗi cung ứng',
        description:
          'Planning, procurement, warehouse, logistics khác nhau ra sao và ai phù hợp với vị trí nào.',
      },
    ],
    experiences: [
      {
        type: 'WORK',
        organization: 'Nestlé Việt Nam',
        title: 'Supply Chain Planner',
        from: '2021-08-01',
      },
    ],
    availability: [[4, '20:30', '22:00']],
  },
  {
    fullName: 'Mai Xuân Thành',
    email: 'xuanthanh',
    mentorType: 'LECTURER',
    headline: 'Phó Giáo sư, Viện Kế toán - Kiểm toán',
    bio: 'Mình nghiên cứu và giảng dạy về kế toán quản trị, đồng thời tham gia tư vấn cho một số doanh nghiệp. Mình nhận mentoring về định hướng học thuật ngành kế toán và cách chuẩn bị cho các chứng chỉ nghề nghiệp quốc tế.',
    yearsExperience: 15,
    currentPosition: 'Phó Giáo sư',
    company: 'Đại học Kinh tế Quốc dân',
    major: 'Kế toán',
    sessionDurationMinutes: 60,
    acceptedMode: 'OFFLINE',
    fields: ['Kế toán - Kiểm toán', 'Nghiên cứu khoa học'],
    skills: ['Kế toán tài chính', 'Tư duy phản biện'],
    topics: [
      {
        title: 'Định hướng học thuật ngành Kế toán',
        field: 'Kế toán - Kiểm toán',
        description:
          'Học tiếp cao học hay đi làm, và chuẩn bị gì cho mỗi hướng.',
      },
      {
        title: 'Chứng chỉ ACCA, CPA nên bắt đầu từ đâu',
        field: 'Kế toán - Kiểm toán',
        description:
          'Thứ tự học, chi phí, thời gian và giá trị thực tế khi đi làm.',
      },
    ],
    experiences: [
      {
        type: 'WORK',
        organization: 'Đại học Kinh tế Quốc dân',
        title: 'Phó Giáo sư, Viện Kế toán - Kiểm toán',
        from: '2011-09-01',
      },
    ],
    availability: [[2, '14:00', '16:00']],
  },
  {
    fullName: 'Ngô Bảo Châu',
    email: 'baochau',
    mentorType: 'ALUMNI',
    headline: 'Đồng sáng lập một startup giáo dục',
    bio: 'Mình khởi nghiệp từ năm cuối đại học, thất bại một lần rồi làm lại. Hiện công ty của mình có 15 người. Mình thích nói chuyện với các bạn đang có ý tưởng nhưng chưa biết bắt đầu, và đặc biệt là chia sẻ những gì mình làm sai ở lần đầu.',
    yearsExperience: 5,
    currentPosition: 'Đồng sáng lập',
    major: 'Quản trị kinh doanh',
    cohortYear: 59,
    sessionDurationMinutes: 45,
    acceptedMode: 'BOTH',
    fields: ['Khởi nghiệp', 'Định hướng nghề nghiệp'],
    skills: ['Lập kế hoạch kinh doanh', 'Thuyết trình', 'Quản trị dự án'],
    topics: [
      {
        title: 'Từ ý tưởng tới sản phẩm đầu tiên',
        field: 'Khởi nghiệp',
        description:
          'Cách kiểm tra ý tưởng có ai cần không trước khi bỏ thời gian làm.',
      },
      {
        title: 'Những sai lầm ở lần khởi nghiệp đầu',
        field: 'Khởi nghiệp',
        description: 'Mình đã mất hai năm và bao nhiêu tiền để học những gì.',
      },
    ],
    experiences: [
      {
        type: 'WORK',
        organization: 'EduNext',
        title: 'Đồng sáng lập',
        from: '2022-05-01',
      },
      {
        type: 'WORK',
        organization: 'Startup đầu tiên (đã dừng)',
        title: 'Nhà sáng lập',
        from: '2020-06-01',
        to: '2022-01-31',
      },
    ],
    availability: [[5, '20:00', '22:00']],
  },
];

const MENTEES = [
  { fullName: 'Trần Thị Mai', email: 'mai', cohortYear: 65, major: 'Kế toán' },
  {
    fullName: 'Nguyễn Văn Hùng',
    email: 'hung',
    cohortYear: 64,
    major: 'Marketing',
  },
  {
    fullName: 'Phạm Thu Trang',
    email: 'trang',
    cohortYear: 66,
    major: 'Tài chính - Ngân hàng',
  },
  {
    fullName: 'Lê Minh Quân',
    email: 'quan',
    cohortYear: 65,
    major: 'Hệ thống thông tin quản lý',
  },
];

/** Nhận xét mẫu, gán kèm số sao để nội dung khớp với điểm */
const REVIEW_TEXTS: Record<number, string[]> = {
  5: [
    'Anh chị nói rất cụ thể, không nói chung chung. Em biết mình phải làm gì tiếp theo.',
    'Buổi trao đổi rất đáng giá. Em hỏi gì cũng được trả lời thẳng và có ví dụ thật.',
    'Em cảm ơn anh chị đã dành thời gian. Phần chỉ ra lỗi trong CV của em rất hữu ích.',
    'Rất nhiệt tình và kiên nhẫn. Em vốn hơi ngại nhưng nói chuyện xong thấy tự tin hơn nhiều.',
  ],
  4: [
    'Buổi nói chuyện hữu ích. Nếu có thêm thời gian thì tốt hơn vì em còn nhiều câu chưa hỏi kịp.',
    'Em học được nhiều điều mới. Một số phần hơi nhanh nên em phải xem lại ghi chú.',
    'Anh chị chia sẻ thật và không tô hồng nghề. Em thấy quý điều đó.',
  ],
  3: [
    'Buổi trao đổi ổn, nhưng nội dung hơi chung so với những gì em mong đợi.',
  ],
};

export async function seedDemoData(prisma: PrismaClient): Promise<void> {
  console.log('\n=== Du lieu mau ===');

  // Xóa sạch dữ liệu mẫu cũ. Các bảng liên quan có onDelete: Cascade nên
  // xóa người dùng là xóa theo toàn bộ hồ sơ, buổi hẹn, đánh giá.
  const removed = await prisma.user.deleteMany({
    where: { email: { endsWith: DEMO_DOMAIN } },
  });
  if (removed.count > 0) {
    console.log(`  da xoa ${removed.count} tai khoan mau cu`);
  }

  const passwordHash = await hash(DEMO_PASSWORD);

  const fields = await prisma.field.findMany({
    select: { id: true, name: true },
  });
  const skills = await prisma.skill.findMany({
    select: { id: true, name: true },
  });
  const majors = await prisma.major.findMany({
    select: { id: true, name: true },
  });

  const fieldId = (name: string) => {
    const found = fields.find((f) => f.name === name);
    if (!found) throw new Error(`Khong tim thay linh vuc "${name}"`);
    return found.id;
  };
  const skillId = (name: string) => {
    const found = skills.find((s) => s.name === name);
    if (!found) throw new Error(`Khong tim thay ky nang "${name}"`);
    return found.id;
  };
  const majorId = (name?: string) =>
    name ? (majors.find((m) => m.name === name)?.id ?? null) : null;

  const toMinutes = (hhmm: string): number => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };

  // --- Mentor ---------------------------------------------------------------
  const mentorIds: { id: string; duration: number; mode: string }[] = [];

  for (const m of MENTORS) {
    const user = await prisma.user.create({
      data: {
        email: `${m.email}${DEMO_DOMAIN}`,
        passwordHash,
        fullName: m.fullName,
        emailVerifiedAt: new Date(),
        roles: { create: [{ role: 'MENTEE' }, { role: 'MENTOR' }] },
        menteeProfile: { create: {} },
        mentorProfile: {
          create: {
            mentorType: m.mentorType,
            headline: m.headline,
            bio: m.bio,
            yearsExperience: m.yearsExperience,
            currentPosition: m.currentPosition ?? null,
            company: m.company ?? null,
            majorId: majorId(m.major),
            cohortYear: m.cohortYear ?? null,
            status: 'ACTIVE',
            approvedAt: new Date(),
            sessionDurationMinutes: m.sessionDurationMinutes,
            acceptedMode: m.acceptedMode,
            defaultMeetingUrl:
              m.acceptedMode === 'OFFLINE'
                ? null
                : 'https://meet.google.com/demo-neu-mentor',
            defaultLocation:
              m.acceptedMode === 'ONLINE'
                ? null
                : 'Sảnh nhà A2, Đại học Kinh tế Quốc dân',
            autoConfirm: m.autoConfirm ?? false,
            fields: { create: m.fields.map((f) => ({ fieldId: fieldId(f) })) },
            skills: { create: m.skills.map((s) => ({ skillId: skillId(s) })) },
            experiences: {
              create: m.experiences.map((e) => ({
                type: e.type,
                organization: e.organization,
                title: e.title,
                startDate: new Date(`${e.from}T00:00:00Z`),
                endDate: e.to ? new Date(`${e.to}T00:00:00Z`) : null,
                description: e.description ?? null,
              })),
            },
            topics: {
              create: m.topics.map((t, i) => ({
                title: t.title,
                description: t.description,
                fieldId: t.field ? fieldId(t.field) : null,
                sortOrder: i,
              })),
            },
            availability: {
              create: m.availability.map(([weekday, from, to]) => ({
                weekday,
                startMinute: toMinutes(from),
                endMinute: toMinutes(to),
              })),
            },
          },
        },
      },
      select: { id: true },
    });

    mentorIds.push({
      id: user.id,
      duration: m.sessionDurationMinutes,
      mode: m.acceptedMode,
    });
  }
  console.log(`  mentor        : ${mentorIds.length}`);

  // --- Mentee --------------------------------------------------------------
  const menteeIds: string[] = [];
  for (const m of MENTEES) {
    const user = await prisma.user.create({
      data: {
        email: `${m.email}${DEMO_DOMAIN}`,
        passwordHash,
        fullName: m.fullName,
        emailVerifiedAt: new Date(),
        roles: { create: { role: 'MENTEE' } },
        menteeProfile: {
          create: {
            cohortYear: m.cohortYear,
            majorId: majorId(m.major),
            bio: 'Em đang tìm hiểu về định hướng nghề nghiệp và muốn nghe kinh nghiệm thực tế từ các anh chị đi trước.',
            goals:
              'Hiểu rõ công việc trong ngành và biết mình cần chuẩn bị những gì.',
          },
        },
      },
      select: { id: true },
    });
    menteeIds.push(user.id);
  }
  console.log(`  mentee        : ${menteeIds.length}`);

  // --- Buổi mentoring đã hoàn thành và đánh giá ----------------------------
  //
  // Chỉ tạo buổi trong QUÁ KHỨ ở trạng thái COMPLETED. Ràng buộc EXCLUDE chỉ áp
  // cho PENDING / CONFIRMED / RESCHEDULE_PROPOSED nên các buổi này không xung đột.
  //
  // Số đánh giá được chia có chủ ý: vài mentor nhiều đánh giá, hai mentor dưới 3
  // đánh giá để thấy quy tắc BR-23 (chưa đủ 3 thì không công bố điểm), và hai
  // mentor chưa có buổi nào.
  const REVIEW_PLAN = [6, 5, 7, 4, 2, 5, 8, 3, 1, 2, 0, 0];

  let sessionCount = 0;
  let reviewCount = 0;
  const now = Date.now();

  for (const [index, mentor] of mentorIds.entries()) {
    const count = REVIEW_PLAN[index] ?? 0;

    for (let i = 0; i < count; i += 1) {
      const menteeId = menteeIds[(index + i) % menteeIds.length];

      // Rải các buổi vào quá khứ, mỗi buổi một mốc riêng để không mentee nào
      // bị hai buổi trùng giờ
      const daysAgo = 7 + index * 3 + i * 5;
      const hour = 13 + ((index + i) % 6);
      const startAt = new Date(now - daysAgo * 86_400_000);
      startAt.setUTCHours(hour, 0, 0, 0);
      const endAt = new Date(startAt.getTime() + mentor.duration * 60_000);

      const topics = await prisma.mentorTopic.findMany({
        where: { mentorId: mentor.id },
        select: { id: true, title: true },
      });
      const topic = topics[i % topics.length];

      const session = await prisma.mentoringSession.create({
        data: {
          mentorId: mentor.id,
          menteeId,
          topicId: topic.id,
          topicText: topic.title,
          goal: 'Hiểu rõ hơn về hướng đi và biết cần chuẩn bị những gì cho bước tiếp theo.',
          supportContent:
            'Em muốn nghe về kinh nghiệm thực tế, những kỹ năng cần học và cách bắt đầu.',
          startAt,
          endAt,
          durationMinutes: mentor.duration,
          mode: mentor.mode === 'OFFLINE' ? 'OFFLINE' : 'ONLINE',
          meetingUrl:
            mentor.mode === 'OFFLINE'
              ? null
              : 'https://meet.google.com/demo-neu-mentor',
          location:
            mentor.mode === 'OFFLINE'
              ? 'Sảnh nhà A2, Đại học Kinh tế Quốc dân'
              : null,
          status: 'COMPLETED',
          confirmedAt: new Date(startAt.getTime() - 2 * 86_400_000),
          completedAt: endAt,
        },
        select: { id: true },
      });
      sessionCount += 1;

      // Đa số 5 sao, thỉnh thoảng 4, rất ít 3 — giống phân bố thật
      const rating = i % 7 === 6 ? 3 : i % 3 === 2 ? 4 : 5;
      const texts = REVIEW_TEXTS[rating];

      await prisma.review.create({
        data: {
          sessionId: session.id,
          mentorId: mentor.id,
          menteeId,
          rating,
          comment: texts[i % texts.length],
          editableUntil: new Date(endAt.getTime() + 86_400_000),
          createdAt: new Date(endAt.getTime() + 3_600_000),
        },
      });
      reviewCount += 1;

      await prisma.menteeProfile.update({
        where: { userId: menteeId },
        data: { completedSessionCount: { increment: 1 } },
      });
    }

    // Cập nhật cột tính sẵn từ đánh giá thật (BR-62).
    //
    // `ratingAvg` chỉ mang ĐIỂM ĐÃ CÔNG BỐ: chưa đủ 3 đánh giá thì để NULL
    // (BR-23). Nhờ vậy việc sắp xếp và lọc theo điểm ở tầng database tự động
    // xếp mentor chưa đủ đánh giá xuống cuối, không cần xử lý thêm.
    const stats = await prisma.review.aggregate({
      where: { mentorId: mentor.id, isHidden: false },
      _avg: { rating: true },
      _count: true,
    });

    await prisma.mentorProfile.update({
      where: { userId: mentor.id },
      data: {
        ratingAvg:
          stats._count >= MIN_REVIEWS_TO_PUBLISH ? stats._avg.rating : null,
        ratingCount: stats._count,
        completedSessionCount: count,
      },
    });
  }

  console.log(`  buoi hoan thanh: ${sessionCount}`);
  console.log(`  danh gia      : ${reviewCount}`);
  console.log(`\n  Tai khoan mau dang nhap bang mat khau: ${DEMO_PASSWORD}`);
  console.log(
    `  Vi du: minhanh${DEMO_DOMAIN} (Mentor) · mai${DEMO_DOMAIN} (Mentee)`,
  );
}
