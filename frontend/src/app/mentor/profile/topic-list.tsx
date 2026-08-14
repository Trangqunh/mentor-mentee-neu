'use client';

import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/card';
import { Field, Select, Textarea, TextInput } from '@/components/ui/field';
import {
  api,
  ApiError,
  type CatalogItem,
  type MentorProfile,
  type Topic,
  type TopicInput,
} from '@/lib/api';

const MAX_TOPICS = 10;

const EMPTY: TopicInput = {
  title: '',
  fieldId: '',
  description: '',
};

export function TopicList({
  topics,
  fields,
  onChange,
}: {
  topics: Topic[];
  fields: CatalogItem[];
  onChange: (profile: MentorProfile) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<TopicInput>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setAdding(false);
    setEditingId(null);
    setError(null);
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const payload: TopicInput = {
        title: draft.title,
        fieldId: draft.fieldId === '' ? null : draft.fieldId,
        description: draft.description === '' ? null : draft.description,
      };
      const updated = editingId
        ? await api.updateTopic(editingId, payload)
        : await api.addTopic(payload);
      onChange(updated);
      close();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Không lưu được chủ đề.');
    } finally {
      setBusy(false);
    }
  };

  const act = async (fn: () => Promise<MentorProfile>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      onChange(await fn());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : fallback);
    } finally {
      setBusy(false);
    }
  };

  const formOpen = adding || editingId !== null;
  const atLimit = topics.length >= MAX_TOPICS;

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-gray-600">
        Đây là danh sách Mentee thấy khi bấm đặt lịch với bạn. Mỗi chủ đề nên cụ
        thể, ví dụ <em>Định hướng nghề nghiệp Business Analyst</em> thay vì{' '}
        <em>Tư vấn nghề nghiệp</em>.
      </p>

      {topics.length === 0 && !formOpen && (
        <p className="text-sm text-gray-500">
          Chưa có chủ đề nào. Cần ít nhất một chủ đề để đủ điều kiện làm Mentor.
        </p>
      )}

      <ul className="space-y-3">
        {topics.map((topic, index) => (
          <li
            key={topic.id}
            className="flex gap-3 rounded-lg border border-gray-200 p-4"
          >
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-neu-50 text-sm font-semibold text-neu-700">
              {index + 1}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p
                  className={
                    topic.isActive
                      ? 'font-medium text-gray-900'
                      : 'font-medium text-gray-400 line-through'
                  }
                >
                  {topic.title}
                </p>
                {topic.field && <Badge tone="blue">{topic.field.name}</Badge>}
                {!topic.isActive && <Badge>Đang ẩn</Badge>}
              </div>
              {topic.description && (
                <p className="mt-1.5 text-sm leading-relaxed text-gray-600">
                  {topic.description}
                </p>
              )}
            </div>

            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                onClick={() =>
                  void act(
                    () =>
                      api.updateTopic(topic.id, {
                        title: topic.title,
                        fieldId: topic.field?.id ?? null,
                        description: topic.description,
                        isActive: !topic.isActive,
                      }),
                    'Không đổi được trạng thái chủ đề.',
                  )
                }
                disabled={busy}
                className="grid size-8 place-items-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                aria-label={topic.isActive ? `Ẩn ${topic.title}` : `Hiện ${topic.title}`}
              >
                {topic.isActive ? (
                  <Eye className="size-4" aria-hidden />
                ) : (
                  <EyeOff className="size-4" aria-hidden />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft({
                    title: topic.title,
                    fieldId: topic.field?.id ?? '',
                    description: topic.description ?? '',
                  });
                  setEditingId(topic.id);
                  setAdding(false);
                }}
                className="grid size-8 place-items-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                aria-label={`Sửa ${topic.title}`}
              >
                <Pencil className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() =>
                  void act(
                    () => api.removeTopic(topic.id),
                    'Không xóa được chủ đề.',
                  )
                }
                disabled={busy}
                className="grid size-8 place-items-center rounded-md text-gray-400 hover:bg-red-50 hover:text-red-600"
                aria-label={`Xóa ${topic.title}`}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
          </li>
        ))}
      </ul>

      {error && <Alert tone="error">{error}</Alert>}

      {formOpen ? (
        <div className="space-y-4 rounded-lg border border-neu-200 bg-neu-50/40 p-4">
          <Field label="Tên chủ đề" required>
            {({ id }) => (
              <TextInput
                id={id}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                maxLength={200}
                placeholder="Định hướng nghề nghiệp Business Analyst"
              />
            )}
          </Field>

          <Field label="Lĩnh vực" hint="Không bắt buộc">
            {({ id }) => (
              <Select
                id={id}
                value={draft.fieldId ?? ''}
                onChange={(e) => setDraft({ ...draft, fieldId: e.target.value })}
              >
                <option value="">Chưa chọn</option>
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field label="Mô tả" hint="Bạn sẽ trao đổi những gì trong chủ đề này?">
            {({ id }) => (
              <Textarea
                id={id}
                value={draft.description ?? ''}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
                maxLength={1000}
                className="min-h-20"
                placeholder="Kỹ năng cần học, công cụ cần biết, kinh nghiệm tìm thực tập…"
              />
            )}
          </Field>

          <div className="flex gap-2">
            <Button
              onClick={() => void submit()}
              disabled={busy || draft.title.trim() === ''}
            >
              {busy ? 'Đang lưu…' : editingId ? 'Lưu thay đổi' : 'Thêm chủ đề'}
            </Button>
            <Button variant="ghost" onClick={close} disabled={busy}>
              Hủy
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <Button
            variant="outline"
            onClick={() => {
              setDraft(EMPTY);
              setAdding(true);
              setEditingId(null);
            }}
            disabled={atLimit}
          >
            <Plus className="size-4" aria-hidden />
            Thêm chủ đề
          </Button>
          <p className="mt-2 text-xs text-gray-500">
            Đã khai {topics.length}/{MAX_TOPICS} chủ đề
            {atLimit && ' · đã đạt giới hạn, hãy xóa bớt trước khi thêm mới'}
          </p>
        </div>
      )}
    </div>
  );
}
