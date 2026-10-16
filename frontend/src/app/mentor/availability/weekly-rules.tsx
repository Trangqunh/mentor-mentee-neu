'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, Select, TextInput } from '@/components/ui/field';
import {
  describeLength,
  leftoverMinutes,
  minuteToTime,
  slotStartMinutes,
  timeToMinute,
  WEEKDAY_LABELS,
  WEEKDAY_ORDER,
} from '@/features/availability/time';
import type { AvailabilityRule } from '@/lib/api';

interface Props {
  rules: AvailabilityRule[];
  durationMinutes: number;
  /** BR-26 · Nghỉ giữa hai buổi. 0 = kề sát nhau */
  bufferMinutes: number;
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
  bufferMinutes,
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

      <NewRulePreview
        from={from}
        to={to}
        weekday={Number(weekday)}
        durationMinutes={durationMinutes}
        bufferMinutes={bufferMinutes}
      />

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
        {bufferMinutes > 0 ? (
          <>
            Hệ thống đang chèn {bufferMinutes} phút nghỉ giữa hai buổi liền
            nhau, nên bạn khai một khung dài là đủ. Muốn đổi mức nghỉ thì sửa ở
            phần Cấu hình nhận lịch phía trên.
          </>
        ) : (
          <>
            Các buổi trong cùng một khung đang kề sát nhau, không có thời gian
            nghỉ. Muốn nghỉ giữa các buổi thì chọn mức nghỉ ở phần Cấu hình nhận
            lịch phía trên, hoặc khai nhiều khung rời nhau.
          </>
        )}
      </p>
    </div>
  );
}

/**
 * Xem trước khung giờ đang nhập sẽ thành mấy buổi (UC-14 bước 5).
 *
 * VÌ SAO CẦN: câu "hệ thống tự chia khung giờ thành các buổi" là chỗ khó hình
 * dung nhất của màn hình này. Mentor nhập 19:00–22:00 mà không biết sẽ ra 3 buổi
 * hay 4 buổi, và nhất là không biết phần dư cuối khung bị bỏ. Trước đây con số
 * đó chỉ hiện SAU khi đã lưu, nên Mentor phải lưu rồi mới biết mình nhập đúng ý
 * chưa — rồi lại xóa và khai lại.
 *
 * Khối này tính ngay tại máy trong lúc đang nhập, bằng đúng quy tắc backend
 * dùng. Nó không thay việc kiểm tra ở server, chỉ bỏ bớt một vòng thử–sai.
 */
function NewRulePreview({
  from,
  to,
  weekday,
  durationMinutes,
  bufferMinutes,
}: {
  from: string;
  to: string;
  weekday: number;
  durationMinutes: number;
  bufferMinutes: number;
}) {
  const startMinute = timeToMinute(from);
  const endMinute = timeToMinute(to);

  // Giờ chưa hợp lệ thì im lặng — thông báo lỗi là việc của nút Thêm, khối này
  // chỉ giải thích khi có gì đáng giải thích
  if (startMinute === null || endMinute === null) return null;
  if (endMinute <= startMinute) return null;

  const starts = slotStartMinutes(
    startMinute,
    endMinute,
    durationMinutes,
    bufferMinutes,
  );
  const leftover = leftoverMinutes(
    startMinute,
    endMinute,
    durationMinutes,
    bufferMinutes,
  );
  const length = endMinute - startMinute;

  if (starts.length === 0) {
    return (
      <Alert tone="warning" title="Khung này chưa đủ cho một buổi">
        Khung {minuteToTime(startMinute)}–{minuteToTime(endMinute)} dài{' '}
        {describeLength(length)}, trong khi mỗi buổi của bạn dài{' '}
        {durationMinutes} phút. Bạn nới khung ra, hoặc giảm thời lượng buổi ở
        phần Cấu hình nhận lịch phía trên.
      </Alert>
    );
  }

  return (
    <div className="rounded-lg border border-neu-200 bg-neu-50/60 px-4 py-3">
      <p className="text-sm text-neu-900">
        <span className="font-medium">
          {WEEKDAY_LABELS[weekday]} {minuteToTime(startMinute)}–
          {minuteToTime(endMinute)}
        </span>{' '}
        sẽ thành{' '}
        <span className="font-semibold">
          {starts.length} buổi {durationMinutes} phút
        </span>
        {bufferMinutes > 0 && `, nghỉ ${bufferMinutes} phút giữa các buổi`}, lặp
        lại mỗi tuần:
      </p>

      <ul className="mt-2 flex flex-wrap gap-1.5">
        {starts.map((minute) => (
          <li
            key={minute}
            className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-neu-800 ring-1 ring-neu-200"
          >
            {minuteToTime(minute)}–{minuteToTime(minute + durationMinutes)}
          </li>
        ))}
      </ul>

      {/* Phần dư là chỗ hay gây bất ngờ nhất, nên nói thẳng con số ra */}
      {leftover > 0 && (
        <p className="mt-2 text-xs leading-relaxed text-accent-600">
          {describeLength(leftover)} cuối khung (từ{' '}
          {minuteToTime(endMinute - leftover)}) không đủ cho một buổi nữa nên sẽ
          không được dùng. Muốn dùng hết thì đổi giờ kết thúc thành{' '}
          {minuteToTime(endMinute - leftover)}, hoặc nới tới{' '}
          {/* Thêm một buổi nữa thì cần chỗ cho cả khoảng nghỉ trước nó */}
          {minuteToTime(
            starts[starts.length - 1] +
              durationMinutes +
              bufferMinutes +
              durationMinutes,
          )}
          .
        </p>
      )}
    </div>
  );
}
