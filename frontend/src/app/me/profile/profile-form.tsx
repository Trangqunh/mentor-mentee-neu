'use client';

import { CalendarCheck, Loader2, MailWarning } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { AvatarEditor } from '@/features/profile/avatar-editor';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  ChipSelect,
  Field,
  Select,
  Textarea,
  TextInput,
} from '@/components/ui/field';
import { useAuth } from '@/features/auth/auth-context';
import {
  api,
  ApiError,
  type Catalog,
  type MenteeProfile,
} from '@/lib/api';

/** Khóa hiện hành của NEU: từ khóa 60 tới khóa hiện tại + 1 */
const COHORTS = (() => {
  const newest = new Date().getFullYear() - 1958; // khóa 1 nhập học năm 1959
  return Array.from({ length: newest - 59 }, (_, i) => newest - i);
})();

interface FormState {
  fullName: string;
  cohortYear: string;
  majorId: string;
  bio: string;
  goals: string;
  fieldIds: string[];
  skillIds: string[];
}

export function ProfileForm() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState<MenteeProfile | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<
    { tone: 'success' | 'error'; text: string } | null
  >(null);

  useEffect(() => {
    void (async () => {
      try {
        const [p, c] = await Promise.all([api.myProfile(), api.catalog()]);
        setProfile(p);
        setCatalog(c);
        setForm({
          fullName: p.fullName,
          cohortYear: p.cohortYear?.toString() ?? '',
          majorId: p.major?.id ?? '',
          bio: p.bio ?? '',
          goals: p.goals ?? '',
          fieldIds: p.interests.map((i) => i.id),
          skillIds: p.skills.map((s) => s.id),
        });
      } catch (e) {
        setMessage({
          tone: 'error',
          text:
            e instanceof ApiError ? e.message : 'Không tải được hồ sơ của bạn.',
        });
      }
    })();
  }, []);

  const save = async () => {
    if (!form) return;

    setSaving(true);
    setMessage(null);
    try {
      const updated = await api.updateMyProfile({
        fullName: form.fullName,
        cohortYear: form.cohortYear === '' ? null : Number(form.cohortYear),
        majorId: form.majorId === '' ? null : form.majorId,
        bio: form.bio,
        goals: form.goals,
        fieldIds: form.fieldIds,
        skillIds: form.skillIds,
      });
      setProfile(updated);
      await refreshUser();
      setMessage({ tone: 'success', text: 'Đã lưu hồ sơ.' });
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
            <p className="text-sm text-gray-500">Đang tải hồ sơ…</p>
          </>
        )}
      </div>
    );
  }

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-bold text-gray-900">Hồ sơ của tôi</h1>
      <p className="mt-2 text-[15px] text-gray-600">
        Thông tin này giúp Mentor hiểu nhu cầu của bạn trước khi nhận lịch hẹn.
      </p>

      {!profile.emailVerified && (
        <Alert tone="warning" className="mt-6" title="Chưa xác thực email">
          <span className="flex flex-wrap items-center gap-1.5">
            <MailWarning className="size-4" aria-hidden />
            Bạn cần xác thực email trước khi đặt lịch mentoring.
            <Link
              href="/verify-email/pending"
              className="font-medium underline"
            >
              Gửi lại liên kết xác thực
            </Link>
          </span>
        </Alert>
      )}

      {/* Thẻ tổng quan */}
      <Card className="mt-6 p-6">
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-gray-900">
            {profile.fullName}
          </p>
          <p className="truncate text-sm text-gray-600">{profile.email}</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-gray-600">
            <CalendarCheck className="size-4 text-gray-400" aria-hidden />
            {profile.completedSessionCount} buổi mentoring đã hoàn thành
          </p>
        </div>

        {/* Ảnh đại diện nằm trên `users` nên đổi ở đây là đổi cho cả hai vai:
            Mentee và Mentor đều dùng chung một ảnh (BR-11) */}
        <div className="mt-5 border-t border-gray-100 pt-5">
          <AvatarEditor
            onChanged={() => {
              // Nạp lại hồ sơ để thanh mức hoàn thiện tính lại: có ảnh hay
              // không là một phần của điểm hoàn thiện
              void api.myProfile().then(setProfile);
            }}
          />
        </div>

        {/* Mức hoàn thiện hồ sơ */}
        <div className="mt-5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-gray-800">Mức hoàn thiện hồ sơ</span>
            <span className="font-semibold text-neu-700">
              {profile.completeness}%
            </span>
          </div>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100"
            role="progressbar"
            aria-valuenow={profile.completeness}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Mức hoàn thiện hồ sơ"
          >
            <div
              className="h-full rounded-full bg-neu-600 transition-all"
              style={{ width: `${profile.completeness}%` }}
            />
          </div>
          {/* Câu cũ ở đây ghi "Ảnh đại diện sẽ bổ sung trong bản sau" — chữ
              còn sót từ lúc chưa làm chức năng tải ảnh, mà ô đổi ảnh thì nằm
              ngay phía trên cùng trang này. */}
          {profile.completeness < 100 && (
            <p className="mt-2 text-xs text-gray-500">
              Hồ sơ đầy đủ giúp Mentor hiểu bạn cần gì và dễ nhận lời hơn.
            </p>
          )}
        </div>
      </Card>

      {message && (
        <Alert tone={message.tone} className="mt-6">
          {message.text}
        </Alert>
      )}

      {/* Biểu mẫu */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className="mt-6 space-y-6"
      >
        <Card className="space-y-5 p-6">
          <h2 className="font-semibold text-gray-900">Thông tin cơ bản</h2>

          <Field label="Họ và tên" required>
            {({ id }) => (
              <TextInput
                id={id}
                value={form.fullName}
                onChange={(e) => set('fullName', e.target.value)}
                maxLength={120}
              />
            )}
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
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
        </Card>

        <Card className="space-y-5 p-6">
          <h2 className="font-semibold text-gray-900">Giới thiệu và mục tiêu</h2>

          <Field
            label="Giới thiệu bản thân"
            hint={`${form.bio.length}/1000 ký tự`}
          >
            {({ id }) => (
              <Textarea
                id={id}
                value={form.bio}
                onChange={(e) => set('bio', e.target.value)}
                maxLength={1000}
                placeholder="Bạn đang học gì, quan tâm điều gì, đang gặp khó khăn ở đâu…"
              />
            )}
          </Field>

          <Field
            label="Mục tiêu mentoring"
            hint={`${form.goals.length}/1000 ký tự · Bạn muốn đạt được gì sau các buổi mentoring?`}
          >
            {({ id }) => (
              <Textarea
                id={id}
                value={form.goals}
                onChange={(e) => set('goals', e.target.value)}
                maxLength={1000}
                placeholder="Ví dụ: hiểu rõ công việc Business Analyst và lộ trình để vào nghề"
              />
            )}
          </Field>
        </Card>

        <Card className="space-y-5 p-6">
          <h2 className="font-semibold text-gray-900">Lĩnh vực và kỹ năng</h2>

          <Field
            label="Lĩnh vực quan tâm"
            hint={`Đã chọn ${form.fieldIds.length}/10`}
          >
            {() => (
              <ChipSelect
                options={catalog.fields}
                value={form.fieldIds}
                onChange={(next) => set('fieldIds', next)}
                max={10}
              />
            )}
          </Field>

          <Field
            label="Kỹ năng của bạn"
            hint={`Đã chọn ${form.skillIds.length}/15`}
          >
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

        <div className="flex justify-end gap-3">
          <Button type="submit" size="lg" disabled={saving}>
            {saving ? 'Đang lưu…' : 'Lưu hồ sơ'}
          </Button>
        </div>
      </form>
    </div>
  );
}
