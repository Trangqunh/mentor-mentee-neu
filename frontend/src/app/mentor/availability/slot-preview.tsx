'use client';

import { CalendarX2 } from 'lucide-react';
import { dayLabel, slotTime } from '@/features/availability/time';
import type { SlotDay } from '@/lib/api';

/**
 * Bản xem trước lịch trống 2 tuần (UC-14 bước 5).
 *
 * Đây là chỗ mentor tự kiểm tra lại: khung giờ vừa khai sẽ thành những buổi cụ
 * thể nào. Buổi đã có người đặt hoặc quá gần hiện tại vẫn hiện nhưng bị gạch
 * mờ, giống đúng cách Mentee nhìn thấy.
 */
export function SlotPreview({ days }: { days: SlotDay[] }) {
  if (days.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-gray-500">
        <CalendarX2 className="size-4" aria-hidden />
        Chưa có buổi nào trong 2 tuần tới. Hãy khai khung giờ rảnh ở trên.
      </p>
    );
  }

  const total = days.reduce((sum, d) => sum + d.availableCount, 0);

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">
        <span className="font-semibold text-neu-700">{total} buổi</span> đang mở
        cho Mentee đặt trong 2 tuần tới. Giờ Việt Nam (GMT+7).
      </p>

      <ul className="space-y-3">
        {days.map((day) => (
          <li key={day.date} className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
            <span className="w-32 shrink-0 text-sm font-medium text-gray-800">
              {dayLabel(day.date)}
            </span>

            <div className="flex flex-wrap gap-1.5">
              {day.slots.map((slot) => (
                <span
                  key={slot.startAt}
                  title={
                    slot.available
                      ? 'Mentee đặt được buổi này'
                      : slot.reason === 'BOOKED'
                        ? 'Đã có người đặt'
                        : 'Cách hiện tại dưới 12 giờ nên không nhận đặt (BR-28)'
                  }
                  className={
                    slot.available
                      ? 'rounded-md border border-neu-200 bg-white px-2 py-1 text-xs font-medium text-neu-800'
                      : 'rounded-md border border-gray-200 bg-gray-50 px-2 py-1 text-xs text-gray-400 line-through'
                  }
                >
                  {slotTime(slot.startAt)}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ul>

      <p className="text-xs text-gray-500">
        Buổi bị gạch mờ là buổi đã có người đặt, hoặc cách hiện tại dưới 12 giờ
        nên hệ thống không nhận đặt nữa (BR-28).
      </p>
    </div>
  );
}
