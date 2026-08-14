'use client';

import { Briefcase, GraduationCap, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/card';
import { Field, Select, Textarea, TextInput } from '@/components/ui/field';
import {
  api,
  ApiError,
  type Experience,
  type ExperienceInput,
  type ExperienceType,
  type MentorProfile,
} from '@/lib/api';

const TYPE_LABELS: Record<ExperienceType, string> = {
  EDUCATION: 'Học tập',
  WORK: 'Làm việc',
  INTERNSHIP: 'Thực tập',
};

const TYPE_ICONS: Record<ExperienceType, typeof Briefcase> = {
  EDUCATION: GraduationCap,
  WORK: Briefcase,
  INTERNSHIP: Briefcase,
};

const EMPTY: ExperienceInput = {
  type: 'WORK',
  organization: '',
  title: '',
  startDate: '',
  endDate: '',
  description: '',
};

/** Hiển thị "09/2020 – 06/2024" hoặc "06/2023 – nay" */
function period(exp: Experience): string {
  const fmt = (d: string) => {
    const [y, m] = d.split('-');
    return `${m}/${y}`;
  };
  return `${fmt(exp.startDate)} – ${exp.endDate ? fmt(exp.endDate) : 'nay'}`;
}

export function ExperienceList({
  experiences,
  onChange,
}: {
  experiences: Experience[];
  onChange: (profile: MentorProfile) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<ExperienceInput>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openAdd = () => {
    setDraft(EMPTY);
    setAdding(true);
    setEditingId(null);
    setError(null);
  };

  const openEdit = (exp: Experience) => {
    setDraft({
      type: exp.type,
      organization: exp.organization,
      title: exp.title,
      startDate: exp.startDate,
      endDate: exp.endDate ?? '',
      description: exp.description ?? '',
    });
    setEditingId(exp.id);
    setAdding(false);
    setError(null);
  };

  const close = () => {
    setAdding(false);
    setEditingId(null);
    setError(null);
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const payload: ExperienceInput = {
        ...draft,
        endDate: draft.endDate === '' ? null : draft.endDate,
        description: draft.description === '' ? null : draft.description,
      };
      const updated = editingId
        ? await api.updateExperience(editingId, payload)
        : await api.addExperience(payload);
      onChange(updated);
      close();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Không lưu được kinh nghiệm.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      onChange(await api.removeExperience(id));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Không xóa được kinh nghiệm.');
    } finally {
      setBusy(false);
    }
  };

  const formOpen = adding || editingId !== null;

  return (
    <div className="space-y-4">
      {experiences.length === 0 && !formOpen && (
        <p className="text-sm text-gray-500">
          Chưa có kinh nghiệm nào. Cần ít nhất một mục để đủ điều kiện làm Mentor.
        </p>
      )}

      <ul className="space-y-3">
        {experiences.map((exp) => {
          const Icon = TYPE_ICONS[exp.type];
          return (
            <li
              key={exp.id}
              className="flex gap-3 rounded-lg border border-gray-200 p-4"
            >
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-neu-50 text-neu-700">
                <Icon className="size-4.5" aria-hidden />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-gray-900">{exp.title}</p>
                  <Badge tone="blue">{TYPE_LABELS[exp.type]}</Badge>
                </div>
                <p className="text-sm text-gray-700">{exp.organization}</p>
                <p className="mt-0.5 text-xs text-gray-500">{period(exp)}</p>
                {exp.description && (
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">
                    {exp.description}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(exp)}
                  className="grid size-8 place-items-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                  aria-label={`Sửa ${exp.title}`}
                >
                  <Pencil className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => void remove(exp.id)}
                  disabled={busy}
                  className="grid size-8 place-items-center rounded-md text-gray-400 hover:bg-red-50 hover:text-red-600"
                  aria-label={`Xóa ${exp.title}`}
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {error && <Alert tone="error">{error}</Alert>}

      {formOpen ? (
        <div className="space-y-4 rounded-lg border border-neu-200 bg-neu-50/40 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Loại" required>
              {({ id }) => (
                <Select
                  id={id}
                  value={draft.type}
                  onChange={(e) =>
                    setDraft({ ...draft, type: e.target.value as ExperienceType })
                  }
                >
                  {Object.entries(TYPE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            <Field
              label={draft.type === 'EDUCATION' ? 'Trường' : 'Công ty, tổ chức'}
              required
            >
              {({ id }) => (
                <TextInput
                  id={id}
                  value={draft.organization}
                  onChange={(e) =>
                    setDraft({ ...draft, organization: e.target.value })
                  }
                  placeholder={
                    draft.type === 'EDUCATION'
                      ? 'Đại học Kinh tế Quốc dân'
                      : 'VPBank'
                  }
                />
              )}
            </Field>
          </div>

          <Field
            label={draft.type === 'EDUCATION' ? 'Ngành học' : 'Chức danh'}
            required
          >
            {({ id }) => (
              <TextInput
                id={id}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder={
                  draft.type === 'EDUCATION'
                    ? 'Hệ thống thông tin quản lý'
                    : 'Business Analyst'
                }
              />
            )}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Từ ngày" required>
              {({ id }) => (
                <TextInput
                  id={id}
                  type="date"
                  value={draft.startDate}
                  onChange={(e) =>
                    setDraft({ ...draft, startDate: e.target.value })
                  }
                />
              )}
            </Field>

            <Field label="Đến ngày" hint="Để trống nếu đang làm hoặc đang học">
              {({ id }) => (
                <TextInput
                  id={id}
                  type="date"
                  value={draft.endDate ?? ''}
                  onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
                />
              )}
            </Field>
          </div>

          <Field label="Mô tả" hint="Không bắt buộc">
            {({ id }) => (
              <Textarea
                id={id}
                value={draft.description ?? ''}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
                maxLength={1000}
                className="min-h-20"
                placeholder="Bạn làm gì ở vị trí này?"
              />
            )}
          </Field>

          <div className="flex gap-2">
            <Button
              onClick={() => void submit()}
              disabled={
                busy ||
                draft.organization.trim() === '' ||
                draft.title.trim() === '' ||
                draft.startDate === ''
              }
            >
              {busy ? 'Đang lưu…' : editingId ? 'Lưu thay đổi' : 'Thêm'}
            </Button>
            <Button variant="ghost" onClick={close} disabled={busy}>
              Hủy
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" onClick={openAdd}>
          <Plus className="size-4" aria-hidden />
          Thêm kinh nghiệm
        </Button>
      )}
    </div>
  );
}
