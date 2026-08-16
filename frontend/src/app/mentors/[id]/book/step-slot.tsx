'use client';

import { CalendarX2, Clock, Info, MapPin, Video } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { dayLabel, describeLength, slotTime } from '@/features/availability/time';
import { cn } from '@/lib/utils';
import type { AcceptedMode, SessionMode, SlotDay } from '@/lib/api';

/** BR-28 · Buổi hẹn phải cách hiện tại tối thiểu 12 giờ */
const MIN_NOTICE_HOURS = 12;

const REASON_HINT: Record<string, string> = {
  BOOKED: 'Giờ này đã có người đặt',
  TOO_SOON: `Còn dưới ${MIN_NOTICE_HOURS} giờ nên không nhận đặt nữa`,
};

/**
 * Bước 2 · Chọn ngày, giờ và hình thức (UC-16 bước 5–8).
 *
 * Slot không đặt được vẫn hiện ra nhưng bị gạch mờ, không bị ẩn đi. Ẩn hẳn thì
 * Mentee thấy lịch trống trơn mà không hiểu vì sao — hiện gạch mờ kèm lý do thì
 * biết ngay là giờ đó có người đặt hay là quá gần hiện tại.
 */
export function StepSlot({
  days,
  durationMinutes,
  acceptedMode,
  defaultLocation,
  selectedStartAt,
  mode,
  error,
  onSelectSlot,
  onSelectMode,
}: {
  days: SlotDay[];
  durationMinutes: number;
  acceptedMode: AcceptedMode;
  defaultLocation: string | null;
  selectedStartAt: string | null;
  mode: SessionMode | null;
  error?: string;
  onSelectSlot: (startAt: string) => void;
  onSelectMode: (mode: SessionMode) => void;
}) {
  const visibleDays = days.filter((d) => d.slots.length > 0);
  const totalFree = days.reduce((sum, d) => sum + d.availableCount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Chọn giờ hẹn</h2>
        <p className="mt-1 text-sm text-gray-600">
          Mỗi buổi dài {describeLength(durationMinutes)}. Giờ hiển thị theo giờ
          Việt Nam (GMT+7).
        </p>
      </div>

      {visibleDays.length === 0 ? (
        <Alert tone="warning" title="Chưa có giờ trống">
          Mentor chưa mở giờ nào trong 4 tuần tới. Bạn thử lại sau, hoặc tìm
          Mentor khác cùng lĩnh vực.
        </Alert>
      ) : totalFree === 0 ? (
        <Alert tone="warning" title="Các giờ đều đã kín">
          Toàn bộ giờ trong 4 tuần tới đã có người đặt hoặc quá gần hiện tại.
        </Alert>
      ) : null}

      {visibleDays.length > 0 && (
        <div className="space-y-4">
          {visibleDays.map((day) => (
            <div key={day.date}>
              <p className="mb-2 text-sm font-medium text-gray-800">
                {dayLabel(day.date)}
                {day.availableCount === 0 && (
                  <span className="ml-2 text-xs font-normal text-gray-500">
                    đã kín
                  </span>
                )}
              </p>

              <div className="flex flex-wrap gap-2">
                {day.slots.map((slot) => {
                  const active = selectedStartAt === slot.startAt;
                  const hint = slot.reason ? REASON_HINT[slot.reason] : undefined;

                  return (
                    <button
                      key={slot.startAt}
                      type="button"
                      disabled={!slot.available}
                      title={hint}
                      aria-pressed={active}
                      aria-label={`${slotTime(slot.startAt)} ngày ${dayLabel(day.date)}${
                        hint ? ` — ${hint}` : ''
                      }`}
                      onClick={() => onSelectSlot(slot.startAt)}
                      className={cn(
                        'rounded-lg border px-3.5 py-2 text-sm font-medium tabular-nums transition-colors',
                        !slot.available &&
                          'cursor-not-allowed border-gray-200 bg-gray-50 text-gray-400 line-through',
                        slot.available &&
                          !active &&
                          'border-gray-300 bg-white text-gray-800 hover:border-neu-400 hover:bg-neu-50',
                        active &&
                          'border-neu-600 bg-neu-600 text-white ring-1 ring-neu-600',
                      )}
                    >
                      {slotTime(slot.startAt)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <p className="flex items-start gap-1.5 text-xs text-gray-500">
            <Info className="mt-px size-3.5 shrink-0" aria-hidden />
            Giờ bị gạch mờ là giờ đã có người đặt, hoặc còn dưới{' '}
            {MIN_NOTICE_HOURS} giờ nên hệ thống không nhận đặt nữa để Mentor có
            thời gian chuẩn bị.
          </p>
        </div>
      )}

      {/* --- Hình thức (BR-41) ------------------------------------------- */}
      <fieldset className="border-t border-gray-100 pt-5">
        <legend className="mb-2.5 text-sm font-medium text-gray-800">
          Hình thức buổi hẹn
        </legend>

        {acceptedMode === 'BOTH' ? (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <ModeOption
              active={mode === 'ONLINE'}
              icon={<Video className="size-4.5" aria-hidden />}
              title="Trực tuyến"
              note="Link họp sẽ có khi Mentor xác nhận"
              onClick={() => onSelectMode('ONLINE')}
            />
            <ModeOption
              active={mode === 'OFFLINE'}
              icon={<MapPin className="size-4.5" aria-hidden />}
              title="Gặp tại trường"
              note={defaultLocation ?? 'Địa điểm do Mentor hẹn'}
              onClick={() => onSelectMode('OFFLINE')}
            />
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm text-gray-700">
            {acceptedMode === 'ONLINE' ? (
              <>
                <Video className="size-4.5 text-gray-400" aria-hidden />
                Trực tuyến — Mentor này chỉ nhận hình thức trực tuyến.
              </>
            ) : (
              <>
                <MapPin className="size-4.5 text-gray-400" aria-hidden />
                Gặp tại trường
                {defaultLocation ? ` — ${defaultLocation}` : ''}.
              </>
            )}
          </p>
        )}
      </fieldset>

      {selectedStartAt && (
        <p className="flex items-center gap-2 rounded-lg bg-neu-50 px-3.5 py-2.5 text-sm text-neu-800">
          <Clock className="size-4 shrink-0" aria-hidden />
          Đã chọn: <strong>{slotTime(selectedStartAt)}</strong>
          {' · '}
          {dayLabel(selectedStartAt.slice(0, 10))}
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {visibleDays.length === 0 && (
        <p className="flex items-center gap-2 text-sm text-gray-500">
          <CalendarX2 className="size-4" aria-hidden />
          Không có giờ nào để chọn.
        </p>
      )}
    </div>
  );
}

function ModeOption({
  active,
  icon,
  title,
  note,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  title: string;
  note: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        'flex items-start gap-3 rounded-lg border px-4 py-3 text-left transition-colors',
        active
          ? 'border-neu-600 bg-neu-50 ring-1 ring-neu-600'
          : 'border-gray-200 bg-white hover:border-neu-300 hover:bg-neu-50/50',
      )}
    >
      <span className={active ? 'text-neu-600' : 'text-gray-400'}>{icon}</span>
      <span>
        <span className="block font-medium text-gray-900">{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-gray-600">
          {note}
        </span>
      </span>
    </button>
  );
}
