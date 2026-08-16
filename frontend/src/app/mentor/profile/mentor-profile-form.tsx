'use client';

import { Check, Loader2, Star, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import {
  ChipSelect,
  Field,
  Select,
  Textarea,
  TextInput,
} from '@/components/ui/field';
import {
  api,
  ApiError,
  type Catalog,
  type MentorProfile,
  type MentorType,
} from '@/lib/api';
import { ExperienceList } from './experience-list';
import { TopicList } from './topic-list';

/** 5 nhóm Mentor (QĐ-07) */
const MENTOR_TYPES: { value: MentorType; label: string; hint: string }[] = [
  { value: 'STUDENT', label: 'Sinh viên NEU', hint: 'Đang học tại trường' },
  { value: 'ALUMNI', label: 'Cựu sinh viên', hint: 'Đã tốt nghiệp NEU' },
  { value: 'LECTURER', label: 'Giảng viên', hint: 'Giảng viên trong trường' },
  { value: 'PROFESSIONAL', label: 'Người đi làm', hint: 'Đang làm trong ngành' },
  {
    value: 'ENTERPRISE_PARTNER',
    label: 'Đối tác doanh nghiệp',
    hint: 'Doanh nghiệp hợp tác với trường',
  },
];

const STATUS_LABELS: Record<string, { label: string; tone: 'neutral' | 'blue' | 'yellow' | 'green' }> = {
  DRAFT: { label: 'Đang khai hồ sơ', tone: 'neutral' },
  PENDING: { label: 'Chờ quản trị viên xét', tone: 'yellow' },
  ACTIVE: { label: 'Đang hoạt động', tone: 'green' },
  SUSPENDED: { label: 'Tạm ngưng', tone: 'yellow' },
  REVOKED: { label: 'Đã thu hồi', tone: 'neutral' },
};

const COHORTS = (() => {
  const newest = new Date().getFullYear() - 1958;
  return Array.from({ length: newest - 49 }, (_, i) => newest - i);
})();

/** Nhãn từng điều kiện trong checklist BR-14 */
const ELIGIBILITY_LABELS: { key: keyof MentorProfile['eligibility']; label: string }[] = [
  { key: 'hasMentorType', label: 'Đã chọn loại mentor' },
  { key: 'hasHeadline', label: 'Đã có tiêu đề nghề nghiệp' },
  { key: 'hasBio', label: 'Giới thiệu bản thân từ 100 ký tự' },
  { key: 'hasExperience', label: 'Có ít nhất 1 kinh nghiệm' },
  { key: 'hasField', label: 'Chọn ít nhất 1 lĩnh vực mentoring' },
  { key: 'hasSkill', label: 'Chọn ít nhất 1 kỹ năng' },
  { key: 'hasTopic', label: 'Khai ít nhất 1 chủ đề có thể hỗ trợ' },
];

interface FormState {
  mentorType: MentorType;
  headline: string;
  bio: string;
  yearsExperience: string;
  currentPosition: string;
  company: string;
  majorId: string;
  cohortYear: string;
  fieldIds: string[];
  skillIds: string[];
}

export function MentorProfileForm() {
  const [profile, setProfile] = useState<MentorProfile | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<
    { tone: 'success' | 'error'; text: string } | null
  >(null);

  const applyProfile = (p: MentorProfile) => {
    setProfile(p);
    setForm({
      mentorType: p.mentorType ?? 'STUDENT',
      headline: p.headline ?? '',
      bio: p.bio ?? '',
      yearsExperience: p.yearsExperience.toString(),
      currentPosition: p.currentPosition ?? '',
      company: p.company ?? '',
      majorId: p.major?.id ?? '',
      cohortYear: p.cohortYear?.toString() ?? '',
      fieldIds: p.fields.map((f) => f.id),
      skillIds: p.skills.map((s) => s.id),
    });
  };

  useEffect(() => {
    void (async () => {
      try {
        const [p, c] = await Promise.all([api.myMentorProfile(), api.catalog()]);
        applyProfile(p);
        setCatalog(c);
      } catch (e) {
        setMessage({
          tone: 'error',
          text:
            e instanceof ApiError ? e.message : 'Không tải được hồ sơ Mentor.',
        });
      }
    })();
  }, []);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setMessage(null);
    try {
      const updated = await api.updateMyMentorProfile({
        mentorType: form.mentorType,
        headline: form.headline,
        bio: form.bio,
        yearsExperience: Number(form.yearsExperience || 0),
        currentPosition: form.currentPosition,
        company: form.company,
        majorId: form.majorId === '' ? null : form.majorId,
        cohortYear: form.cohortYear === '' ? null : Number(form.cohortYear),
        fieldIds: form.fieldIds,
        skillIds: form.skillIds,
      });
      applyProfile(updated);
      setMessage({ tone: 'success', text: 'Đã lưu hồ sơ Mentor.' });
    } catch (e) {
      setMessage({
        tone: 'error',
        text: e instanceof ApiError ? e.message : 'Không lưu được hồ sơ.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!profile || !catalog || !form) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        {message ? (
          <Alert tone="error">{message.text}</Alert>
        ) : (
          <>
            <Loader2 className="size-7 animate-spin text-neu-600" aria-hidden />
            <p className="text-sm text-gray-500">Đang tải hồ sơ Mentor…</p>
          </>
        )}
      </div>
    );
  }

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  const status = STATUS_LABELS[profile.status] ?? STATUS_LABELS.DRAFT;
  const done = ELIGIBILITY_LABELS.filter(
    (item) => profile.eligibility[item.key],
  ).length;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Hồ sơ Mentor</h1>
          <p className="mt-2 text-[15px] text-gray-600">
            Đây là thông tin Mentee thấy khi tìm kiếm và trước khi gửi yêu cầu.
          </p>
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      {/* Thẻ tổng quan */}
      <Card className="mt-6 p-6">
        <div className="flex items-center gap-4">
          {/* Chỉ hiện, không cho đổi ở đây. Ảnh nằm trên tài khoản chứ không
              thuộc riêng hồ sơ Mentor, nên chỗ đổi ảnh đặt ở Hồ sơ của tôi để
              chỉ có một nơi duy nhất làm việc đó (BR-11) */}
          <Avatar src={profile.avatarUrl} name={profile.fullName} size="xl" />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold text-gray-900">
              {profile.fullName}
            </p>
            <p className="truncate text-sm text-gray-600">
              {profile.headline || 'Chưa có tiêu đề nghề nghiệp'}
            </p>
            <p className="mt-0.5 text-xs text-gray-500">
              <Link
                href="/me/profile"
                className="font-medium text-neu-600 hover:underline"
              >
                Đổi ảnh đại diện
              </Link>{' '}
              ở Hồ sơ của tôi
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-sm text-gray-600">
              <span className="flex items-center gap-1">
                <Star
                  className={
                    profile.ratingAvg
                      ? 'size-4 fill-accent-500 text-accent-500'
                      : 'size-4 text-gray-300'
                  }
                  aria-hidden
                />
                {profile.ratingAvg
                  ? `${profile.ratingAvg.toFixed(1)} · ${profile.ratingCount} đánh giá`
                  : 'Chưa đủ đánh giá'}
              </span>
              <span>{profile.completedSessionCount} buổi đã hoàn thành</span>
            </div>
          </div>
        </div>
      </Card>

      {/* Checklist điều kiện (BR-14) */}
      <Card className="mt-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-gray-900">
            Điều kiện để đăng ký làm Mentor
          </h2>
          <span className="text-sm font-medium text-neu-700">
            {done}/{ELIGIBILITY_LABELS.length}
          </span>
        </div>

        <ul className="mt-4 space-y-2.5">
          {ELIGIBILITY_LABELS.map((item) => {
            const ok = profile.eligibility[item.key];
            return (
              <li key={item.key} className="flex items-center gap-2.5 text-sm">
                <span
                  className={
                    ok
                      ? 'grid size-5 shrink-0 place-items-center rounded-full bg-green-100 text-green-700'
                      : 'grid size-5 shrink-0 place-items-center rounded-full bg-gray-100 text-gray-400'
                  }
                  aria-hidden
                >
                  {ok ? <Check className="size-3.5" /> : <X className="size-3.5" />}
                </span>
                <span className={ok ? 'text-gray-700' : 'text-gray-500'}>
                  {item.label}
                </span>
              </li>
            );
          })}
        </ul>

        {profile.eligibility.isComplete ? (
          <Alert tone="success" className="mt-5" title="Hồ sơ đã đủ điều kiện">
            Bạn có thể gửi đơn đăng ký làm Mentor. Chức năng gửi đơn sẽ có ở tuần
            3 theo kế hoạch.
          </Alert>
        ) : (
          <p className="mt-5 text-sm text-gray-600">
            Hoàn thành đủ {ELIGIBILITY_LABELS.length} điều kiện trên để gửi đơn
            đăng ký làm Mentor.
          </p>
        )}
      </Card>

      {message && (
        <Alert tone={message.tone} className="mt-6">
          {message.text}
        </Alert>
      )}

      {/* Thông tin chung */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className="mt-6 space-y-6"
      >
        <Card className="space-y-5 p-6">
          <h2 className="font-semibold text-gray-900">Bạn là ai</h2>

          <Field label="Loại mentor" required>
            {({ id }) => (
              <div id={id} className="space-y-2">
                {MENTOR_TYPES.map((type) => (
                  <label
                    key={type.value}
                    className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-gray-200 p-3 hover:border-neu-300 hover:bg-neu-50/50 has-checked:border-neu-600 has-checked:bg-neu-50"
                  >
                    <input
                      type="radio"
                      name="mentorType"
                      value={type.value}
                      checked={form.mentorType === type.value}
                      onChange={() => set('mentorType', type.value)}
                      className="mt-0.5 size-4 text-neu-600"
                    />
                    <span>
                      <span className="block text-sm font-medium text-gray-900">
                        {type.label}
                      </span>
                      <span className="block text-xs text-gray-500">
                        {type.hint}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </Field>

          <Field
            label="Tiêu đề nghề nghiệp"
            hint="Dòng Mentee thấy đầu tiên ở kết quả tìm kiếm"
            required
          >
            {({ id }) => (
              <TextInput
                id={id}
                value={form.headline}
                onChange={(e) => set('headline', e.target.value)}
                maxLength={160}
                placeholder="Business Analyst tại VPBank"
              />
            )}
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Vị trí hiện tại" hint="Không bắt buộc">
              {({ id }) => (
                <TextInput
                  id={id}
                  value={form.currentPosition}
                  onChange={(e) => set('currentPosition', e.target.value)}
                  placeholder="Business Analyst"
                />
              )}
            </Field>

            <Field label="Công ty, tổ chức" hint="Không bắt buộc">
              {({ id }) => (
                <TextInput
                  id={id}
                  value={form.company}
                  onChange={(e) => set('company', e.target.value)}
                  placeholder="VPBank"
                />
              )}
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Số năm kinh nghiệm">
              {({ id }) => (
                <TextInput
                  id={id}
                  type="number"
                  min={0}
                  max={60}
                  value={form.yearsExperience}
                  onChange={(e) => set('yearsExperience', e.target.value)}
                />
              )}
            </Field>

            <Field label="Khóa" hint="Không bắt buộc">
              {({ id }) => (
                <Select
                  id={id}
                  value={form.cohortYear}
                  onChange={(e) => set('cohortYear', e.target.value)}
                >
                  <option value="">Chưa chọn</option>
                  {COHORTS.map((k) => (
                    <option key={k} value={k}>
                      Khóa {k}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            <Field label="Chuyên ngành" hint="Không bắt buộc">
              {({ id }) => (
                <Select
                  id={id}
                  value={form.majorId}
                  onChange={(e) => set('majorId', e.target.value)}
                >
                  <option value="">Chưa chọn</option>
                  {catalog.majors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <Field
            label="Giới thiệu bản thân"
            hint={`${form.bio.length}/2000 ký tự · cần từ 100 ký tự để đủ điều kiện`}
            required
          >
            {({ id }) => (
              <Textarea
                id={id}
                value={form.bio}
                onChange={(e) => set('bio', e.target.value)}
                maxLength={2000}
                className="min-h-36"
                placeholder="Bạn đã trải qua những gì, có thể giúp Mentee ở khía cạnh nào?"
              />
            )}
          </Field>
        </Card>

        <Card className="space-y-5 p-6">
          <h2 className="font-semibold text-gray-900">Lĩnh vực và kỹ năng</h2>

          <Field
            label="Lĩnh vực mentoring"
            hint={`Đã chọn ${form.fieldIds.length}/8 · Mentee lọc theo mục này`}
            required
          >
            {() => (
              <ChipSelect
                options={catalog.fields}
                value={form.fieldIds}
                onChange={(next) => set('fieldIds', next)}
                max={8}
              />
            )}
          </Field>

          <Field label="Kỹ năng" hint={`Đã chọn ${form.skillIds.length}/15`} required>
            {() => (
              <ChipSelect
                options={catalog.skills}
                value={form.skillIds}
                onChange={(next) => set('skillIds', next)}
                max={15}
              />
            )}
          </Field>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" size="lg" disabled={saving}>
            {saving ? 'Đang lưu…' : 'Lưu thông tin'}
          </Button>
        </div>
      </form>

      {/* Kinh nghiệm và chủ đề lưu ngay khi thao tác, nên đặt ngoài form */}
      <Card className="mt-6 space-y-5 p-6">
        <h2 className="font-semibold text-gray-900">Kinh nghiệm</h2>
        <ExperienceList
          experiences={profile.experiences}
          onChange={applyProfile}
        />
      </Card>

      <Card className="mt-6 space-y-5 p-6">
        <h2 className="font-semibold text-gray-900">Nội dung tôi có thể hỗ trợ</h2>
        <TopicList
          topics={profile.topics}
          fields={catalog.fields}
          onChange={applyProfile}
        />
      </Card>
    </div>
  );
}
