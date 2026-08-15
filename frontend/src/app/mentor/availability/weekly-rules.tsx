'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, Select, TextInput } from '@/components/ui/field';
import {
  describeLength,
  minuteToTime,
  timeToMinute,
  WEEKDAY_LABELS,
  WEEKDAY_ORDER,
} from '@/features/availability/time';
import type { AvailabilityRule } from '@/lib/api';

interface Props {
  rules: AvailabilityRule[];
  durationMinutes: number;
  onAdd: (input: {
    weekday: number;
    startMinute: number;
    endMinute: number;
  }) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  busy: boolean;
}

/**
 * Khung giờ rảnh lặp theo tuần (BR-24).
 *
 * Hiển thị theo từng thứ để mentor thấy ngay tuần của mình trông thế nào, thay
 * vì một danh sách phẳng khó hình dung.
 */
export function WeeklyRules({
  rules,
  durationMinutes,
  onAdd,
  onRemove,
  busy,
}: Props) {
  const [weekday, setWeekday] = useState('2');
  const [from, setFrom] = useState('19:00');
  const [to, setTo] = useState('21:00');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const startMinute = timeToMinute(from);
    const endMinute = timeToMinute(to);

    if (startMinute === null || endMinute === null) {
      setError('Giờ chưa đúng định dạng. Ví dụ 19:00.');
      return;
    }
    if (endMinute <= startMinute) {
      setError('Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }
    // Kiểm tra ngay tại giao diện cho phản hồi nhanh; backend vẫn kiểm tra lại
    if (endMinute - startMinute < durationMinutes) {
      setError(
        `Khung giờ phải dài tối thiểu ${durationMinutes} phút, đúng bằng thời ` +
          `lượng một buổi của bạn.`,
      );
      return;
    }

    setError(null);
    try {
      await onAdd({ weekday: Number(weekday), startMinute, endMinute });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thêm được khung giờ.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
        <Field label="Thứ">
          {({ id }) => (
            <Select
              id={id}
              value={weekday}
              onChange={(e) => setWeekday(e.target.value)}
            >
              {WEEKDAY_ORDER.map((day) => (
                <option key={day} value={day}>
                  {WEEKDAY_LABELS[day]}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label="Từ">
          {({ id }) => (
            <TextInput
              id={id}
              type="time"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="sm:w-32"
            />
          )}
        </Field>

        <Field label="Đến">
          {({ id }) => (
            <TextInput
              id={id}
              type="time"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="sm:w-32"
            />
          )}
        </Field>

        <Button
          type="button"
          variant="outline"
          onClick={() => void submit()}
          disabled={busy}
        >
          <Plus className="size-4" aria-hidden />
          Thêm
        </Button>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <div className="divide-y divide-gray-100 rounded-lg border border-gray-200">
        {WEEKDAY_ORDER.map((day) => {
          const ofDay = rules
            .filter((r) => r.weekday === day)
            .sort((a, b) => a.startMinute - b.startMinute);

          return (
            <div
              key={day}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3"
            >
              <span className="w-20 shrink-0 text-sm font-medium text-gray-800">
                {WEEKDAY_LABELS[day]}
              </span>

              {ofDay.length === 0 ? (
                <span className="text-sm text-gray-400">Không nhận hẹn</span>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {ofDay.map((rule) => {
                    const length = rule.endMinute - rule.startMinute;
                    const unusable = rule.slotCount === 0;

                    return (
                      <span
                        key={rule.id}
                        className={
                          unusable
                            ? 'inline-flex items-center gap-2 rounded-full border border-accent-100 bg-accent-50 py-1 pr-1 pl-3 text-sm text-accent-600'
                            : 'inline-flex items-center gap-2 rounded-full border border-neu-200 bg-neu-50 py-1 pr-1 pl-3 text-sm text-neu-800'
                        }
                      >
                        <span className="font-medium">
                          {minuteToTime(rule.startMinute)}–
                          {minuteToTime(rule.endMinute)}
                        </span>
                        <span className="text-xs opacity-80">
                          {describeLength(length)} ·{' '}
                          {unusable
                            ? 'không đủ cho 1 buổi'
                            : `${rule.slotCount} buổi`}
                        </span>
                        <button
                          type="button"
                          onClick={() => void onRemove(rule.id)}
                          disabled={busy}
                          aria-label={`Xóa khung ${minuteToTime(
                            rule.startMinute,
                          )} đến ${minuteToTime(rule.endMinute)} ${
                            WEEKDAY_LABELS[day]
                          }`}
                          className="grid size-6 place-items-center rounded-full text-current/60 hover:bg-white hover:text-red-600"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-xs leading-relaxed text-gray-500">
        Hệ thống không tự chèn thời gian nghỉ giữa hai buổi (BR-26). Muốn nghỉ 15
        phút thì khai hai khung rời nhau, ví dụ 19:00–19:45 và 20:00–20:45, thay
        vì một khung dài liên tục.
      </p>
    </div>
  );
}
