'use client';

import { CalendarOff, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, TextInput } from '@/components/ui/field';
import {
  addDays,
  shortDate,
  todayInVietnam,
} from '@/features/availability/time';
import type { AvailabilityException } from '@/lib/api';

interface Props {
  exceptions: AvailabilityException[];
  onAdd: (input: {
    startDate: string;
    endDate: string;
    reason?: string | null;
  }) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  busy: boolean;
}

/** Ngày nghỉ, theo một ngày hoặc một khoảng ngày (BR-30) */
export function DayOffList({ exceptions, onAdd, onRemove, busy }: Props) {
  const today = todayInVietnam();
  const [startDate, setStartDate] = useState(addDays(today, 1));
  const [endDate, setEndDate] = useState(addDays(today, 1));
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (endDate < startDate) {
      setError('Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.');
      return;
    }

    setError(null);
    try {
      await onAdd({ startDate, endDate, reason: reason.trim() || null });
      setReason('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thêm được ngày nghỉ.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-[auto_auto_1fr_auto] sm:items-end">
        <Field label="Nghỉ từ ngày">
          {({ id }) => (
            <TextInput
              id={id}
              type="date"
              min={today}
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                // Kéo ngày kết thúc theo cho khỏi phải sửa hai lần
                if (e.target.value > endDate) setEndDate(e.target.value);
              }}
              className="sm:w-44"
            />
          )}
        </Field>

        <Field label="Đến ngày">
          {({ id }) => (
            <TextInput
              id={id}
              type="date"
              min={startDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="sm:w-44"
            />
          )}
        </Field>

        <Field label="Lý do (không bắt buộc)">
          {({ id }) => (
            <TextInput
              id={id}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Đi công tác, nghỉ Tết…"
              maxLength={200}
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

      {exceptions.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-gray-500">
          <CalendarOff className="size-4" aria-hidden />
          Chưa khai ngày nghỉ nào.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
          {exceptions.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900">
                  {item.startDate === item.endDate
                    ? shortDate(item.startDate)
                    : `${shortDate(item.startDate)} – ${shortDate(item.endDate)}`}
                </p>
                {item.reason && (
                  <p className="truncate text-sm text-gray-600">{item.reason}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => void onRemove(item.id)}
                disabled={busy}
                aria-label={`Bỏ ngày nghỉ ${shortDate(item.startDate)}`}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
