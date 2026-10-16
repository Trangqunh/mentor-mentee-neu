'use client';

import { Loader2, Save, Zap } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { Field, TextInput } from '@/components/ui/field';
import {
  BUFFER_OPTIONS,
  DURATION_OPTIONS,
  describeLength,
  slotsInWindow,
} from '@/features/availability/time';
import {
  api,
  ApiError,
  type AcceptedMode,
  type Availability,
} from '@/lib/api';
import { cn } from '@/lib/utils';
import { DayOffList } from './day-off-list';
import { SlotPreview } from './slot-preview';
import { WeeklyRules } from './weekly-rules';

// BR-25 · Các mức thời lượng hợp lệ lấy từ một chỗ dùng chung, khớp với quy
// tắc backend kiểm (bội số của 15 phút, từ 30 đến 120)

const MODES: { value: AcceptedMode; label: string; hint: string }[] = [
  { value: 'ONLINE', label: 'Trực tuyến', hint: 'Google Meet, Zoom…' },
  { value: 'OFFLINE', label: 'Gặp tại trường', hint: 'Hẹn ở một địa điểm' },
  { value: 'BOTH', label: 'Cả hai', hint: 'Mentee chọn khi đặt' },
];

interface ConfigState {
  sessionDurationMinutes: number;
  bufferMinutes: number;
  acceptedMode: AcceptedMode;
  defaultMeetingUrl: string;
  defaultLocation: string;
  autoConfirm: boolean;
}

export function AvailabilityForm() {
  const [data, setData] = useState<Availability | null>(null);
  const [config, setConfig] = useState<ConfigState | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<
    { tone: 'success' | 'error'; text: string } | null
  >(null);

  const apply = (next: Availability) => {
    setData(next);
    setConfig({
      sessionDurationMinutes: next.sessionDurationMinutes,
      bufferMinutes: next.bufferMinutes,
      acceptedMode: next.acceptedMode,
      defaultMeetingUrl: next.defaultMeetingUrl ?? '',
      defaultLocation: next.defaultLocation ?? '',
      autoConfirm: next.autoConfirm,
    });
  };

  useEffect(() => {
    void (async () => {
      try {
        apply(await api.myAvailability());
      } catch (e) {
        setMessage({
          tone: 'error',
          text: e instanceof ApiError ? e.message : 'Không tải được lịch.',
        });
      }
    })();
  }, []);

  const saveConfig = async () => {
    if (!config) return;
    setSaving(true);
    setMessage(null);
    try {
      apply(
        await api.updateAvailabilityConfig({
          sessionDurationMinutes: config.sessionDurationMinutes,
          bufferMinutes: config.bufferMinutes,
          acceptedMode: config.acceptedMode,
          defaultMeetingUrl: config.defaultMeetingUrl.trim() || null,
          defaultLocation: config.defaultLocation.trim() || null,
          autoConfirm: config.autoConfirm,
        }),
      );
      setMessage({ tone: 'success', text: 'Đã lưu cấu hình nhận lịch.' });
    } catch (e) {
      setMessage({
        tone: 'error',
        text: e instanceof ApiError ? e.message : 'Không lưu được cấu hình.',
      });
    } finally {
      setSaving(false);
    }
  };

  /**
   * Gói các thao tác thêm/xóa lại một chỗ: khóa nút trong lúc chờ, cập nhật
   * toàn bộ trạng thái từ phản hồi, và để lỗi nổi lên cho component con hiển thị
   * ngay cạnh ô nhập gây ra lỗi.
   */
  const run = async (action: () => Promise<Availability>) => {
    setBusy(true);
    setMessage(null);
    try {
      apply(await action());
    } finally {
      setBusy(false);
    }
  };

  if (!data || !config) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        {message ? (
          <Alert tone="error">{message.text}</Alert>
        ) : (
          <>
            <Loader2 className="size-7 animate-spin text-neu-600" aria-hidden />
            <p className="text-sm text-gray-500">Đang tải lịch…</p>
          </>
        )}
      </div>
    );
  }

  if (!data.hasMentorProfile) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-2xl font-bold text-gray-900">Lịch nhận hẹn</h1>
        <Alert tone="info" className="mt-6" title="Cần khai hồ sơ Mentor trước">
          <p>
            Lịch nhận hẹn gắn với hồ sơ Mentor của bạn. Hãy khai hồ sơ trước, sau
            đó quay lại đây để mở lịch.
          </p>
          <Link
            href="/mentor/profile"
            className="mt-2 inline-block font-semibold underline"
          >
            Sang trang hồ sơ Mentor
          </Link>
        </Alert>
      </div>
    );
  }

  const set = <K extends keyof ConfigState>(key: K, value: ConfigState[K]) =>
    setConfig((prev) => (prev ? { ...prev, [key]: value } : prev));

  const needsUrl = config.acceptedMode !== 'OFFLINE';
  const needsPlace = config.acceptedMode !== 'ONLINE';
  const unusableRules = data.rules.filter((r) => r.slotCount === 0).length;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Lịch nhận hẹn</h1>
          <p className="mt-2 text-[15px] text-gray-600">
            Khai khung giờ rảnh một lần, hệ thống tự chia thành các buổi để Mentee
            chọn.
          </p>
        </div>
        <Badge tone={data.slotsPerWeek > 0 ? 'green' : 'neutral'}>
          {data.slotsPerWeek > 0
            ? `${data.slotsPerWeek} buổi mỗi tuần`
            : 'Chưa mở lịch'}
        </Badge>
      </div>

      {data.status !== 'ACTIVE' && (
        <Alert tone="info" className="mt-6">
          Hồ sơ Mentor của bạn chưa được duyệt nên lịch này chưa hiện với Mentee.
          Bạn vẫn khai trước được, lịch sẽ tự xuất hiện ngay khi hồ sơ được duyệt.
        </Alert>
      )}

      {message && (
        <Alert tone={message.tone} className="mt-6">
          {message.text}
        </Alert>
      )}

      {/* --- Cấu hình nhận lịch ------------------------------------------- */}
      <Card className="mt-6 p-6">
        <h2 className="font-semibold text-gray-900">Cấu hình nhận lịch</h2>

        <div className="mt-5 space-y-5">
          <div>
            <p className="text-sm font-medium text-gray-800">
              Thời lượng mỗi buổi
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {DURATION_OPTIONS.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => set('sessionDurationMinutes', value)}
                  aria-pressed={config.sessionDurationMinutes === value}
                  className={cn(
                    'rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors',
                    config.sessionDurationMinutes === value
                      ? 'border-neu-600 bg-neu-600 text-white'
                      : 'border-gray-300 bg-white text-gray-700 hover:border-neu-300 hover:bg-neu-50',
                  )}
                >
                  {value} phút
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-gray-500">
              Áp dụng cho mọi buổi của bạn, Mentee không chọn thời lượng. Mỗi
              khung giờ rảnh sẽ được chia thành các buổi dài đúng mức này. Đổi
              mức này không làm thay đổi các buổi đã đặt.
            </p>

          </div>

          {/* --- BR-26 · Nghỉ giữa hai buổi -------------------------------- */}
          <div>
            <p className="text-sm font-medium text-gray-800">
              Nghỉ giữa hai buổi
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {BUFFER_OPTIONS.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => set('bufferMinutes', value)}
                  aria-pressed={config.bufferMinutes === value}
                  className={cn(
                    'rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors',
                    config.bufferMinutes === value
                      ? 'border-neu-600 bg-neu-600 text-white'
                      : 'border-gray-300 bg-white text-gray-700 hover:border-neu-300 hover:bg-neu-50',
                  )}
                >
                  {value === 0 ? 'Không nghỉ' : `${value} phút`}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-gray-500">
              Khoảng trống hệ thống chèn giữa hai buổi liền nhau, để bạn có thời
              gian thoát phòng họp, ghi lại vài ý, hoặc di chuyển nếu gặp trực
              tiếp. Buổi cuối trong mỗi khung giờ không cần nghỉ theo sau nên
              không mất chỗ oan. Chọn &ldquo;Không nghỉ&rdquo; thì các buổi kề
              sát nhau như trước.
            </p>
          </div>

          <ScheduleImpact
            rules={data.rules}
            savedDuration={data.sessionDurationMinutes}
            savedBuffer={data.bufferMinutes}
            pendingDuration={config.sessionDurationMinutes}
            pendingBuffer={config.bufferMinutes}
            savedSlotsPerWeek={data.slotsPerWeek}
          />

          <div>
            <p className="text-sm font-medium text-gray-800">Hình thức nhận</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {MODES.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  onClick={() => set('acceptedMode', mode.value)}
                  aria-pressed={config.acceptedMode === mode.value}
                  className={cn(
                    'rounded-lg border px-4 py-3 text-left transition-colors',
                    config.acceptedMode === mode.value
                      ? 'border-neu-600 bg-neu-50'
                      : 'border-gray-300 bg-white hover:border-neu-300',
                  )}
                >
                  <span className="block text-sm font-medium text-gray-900">
                    {mode.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-gray-500">
                    {mode.hint}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {needsUrl && (
            <Field
              label="Link họp mặc định"
              required
              hint="Gửi kèm cho Mentee khi buổi hẹn được xác nhận."
            >
              {({ id }) => (
                <TextInput
                  id={id}
                  type="url"
                  value={config.defaultMeetingUrl}
                  onChange={(e) => set('defaultMeetingUrl', e.target.value)}
                  placeholder="https://meet.google.com/abc-defg-hij"
                />
              )}
            </Field>
          )}

          {needsPlace && (
            <Field label="Địa điểm gặp mặc định" required>
              {({ id }) => (
                <TextInput
                  id={id}
                  value={config.defaultLocation}
                  onChange={(e) => set('defaultLocation', e.target.value)}
                  placeholder="Sảnh nhà A2, Đại học Kinh tế Quốc dân"
                />
              )}
            </Field>
          )}

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-4">
            <input
              type="checkbox"
              checked={config.autoConfirm}
              onChange={(e) => set('autoConfirm', e.target.checked)}
              className="mt-0.5 size-4 rounded border-gray-300 text-neu-600 focus:ring-neu-500"
            />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-medium text-gray-900">
                <Zap className="size-4 text-accent-500" aria-hidden />
                Tự động xác nhận lịch hẹn
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-gray-600">
                Bật thì yêu cầu của Mentee vào trạng thái Đã xác nhận ngay, bạn
                không phải duyệt từng buổi. Tắt thì bạn xem nội dung yêu cầu rồi
                quyết định nhận hay không.
              </span>
            </span>
          </label>
        </div>

        <div className="mt-6 flex justify-end">
          <Button onClick={() => void saveConfig()} disabled={saving}>
            {saving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Save className="size-4" aria-hidden />
            )}
            Lưu cấu hình
          </Button>
        </div>
      </Card>

      {/* --- Khung giờ rảnh ----------------------------------------------- */}
      <Card className="mt-6 p-6">
        <h2 className="font-semibold text-gray-900">Khung giờ rảnh hằng tuần</h2>
        <p className="mt-1.5 text-sm text-gray-600">
          Khung giờ lặp lại mỗi tuần. Mỗi khung được chia thành các buổi{' '}
          {data.sessionDurationMinutes} phút
          {data.bufferMinutes > 0
            ? `, cách nhau ${data.bufferMinutes} phút`
            : ' liên tiếp'}
          , phần dư cuối khung không đủ một buổi thì bỏ.
        </p>

        <div className="mt-5">
          <WeeklyRules
            rules={data.rules}
            durationMinutes={data.sessionDurationMinutes}
            bufferMinutes={data.bufferMinutes}
            busy={busy}
            onAdd={(input) => run(() => api.addAvailabilityRule(input))}
            onRemove={(id) => run(() => api.removeAvailabilityRule(id))}
          />
        </div>

        {unusableRules > 0 && (
          <Alert tone="warning" className="mt-5">
            {unusableRules} khung giờ hiện không đủ chỗ cho buổi nào (cần tối
            thiểu {data.sessionDurationMinutes} phút). Hãy nới khung, giảm thời
            lượng, hoặc giảm thời gian nghỉ.
          </Alert>
        )}

        {data.sessionsOutsideRules > 0 && (
          <Alert tone="warning" className="mt-4">
            Bạn còn {data.sessionsOutsideRules} buổi đã đặt nằm ngoài khung giờ
            hiện tại. Các buổi này vẫn giữ nguyên, bạn không cần làm gì thêm.
          </Alert>
        )}
      </Card>

      {/* --- Ngày nghỉ ---------------------------------------------------- */}
      <Card className="mt-6 p-6">
        <h2 className="font-semibold text-gray-900">Ngày nghỉ</h2>
        <p className="mt-1.5 text-sm text-gray-600">
          Trong những ngày này toàn bộ khung giờ trên bị tạm vô hiệu, không ai đặt
          được.
        </p>

        <div className="mt-5">
          <DayOffList
            exceptions={data.exceptions}
            busy={busy}
            onAdd={(input) => run(() => api.addAvailabilityException(input))}
            onRemove={(id) => run(() => api.removeAvailabilityException(id))}
          />
        </div>
      </Card>

      {/* --- Bản xem trước ------------------------------------------------ */}
      <Card className="mt-6 p-6">
        <h2 className="font-semibold text-gray-900">
          Lịch trống 2 tuần tới, đúng như Mentee nhìn thấy
        </h2>
        <div className="mt-5">
          <SlotPreview days={data.preview} />
        </div>
      </Card>
    </div>
  );
}

/**
 * Hệ quả của việc đổi thời lượng hoặc khoảng nghỉ, hiện TRƯỚC khi lưu
 * (UC-14 ngoại lệ E3c).
 *
 * VÌ SAO CẦN: cả hai đều là thao tác một cú bấm nhưng hệ quả lan ra toàn bộ
 * lịch. Chuyển từ 60 sang 90 phút có thể làm khung 19:00–21:00 từ 2 buổi còn 1;
 * bật nghỉ 15 phút làm khung 19:00–22:00 từ 3 buổi còn 2. Trước đây Mentor chỉ
 * thấy điều đó SAU khi bấm Lưu, nên phải lưu rồi mới biết mình vừa làm gì.
 *
 * Khối này tính lại bằng chính quy tắc backend dùng và so sánh với giá trị đã
 * lưu. Không có gì đổi thì không hiện gì — không làm ồn khi không có gì để nói.
 */
function ScheduleImpact({
  rules,
  savedDuration,
  savedBuffer,
  pendingDuration,
  pendingBuffer,
  savedSlotsPerWeek,
}: {
  rules: Availability['rules'];
  savedDuration: number;
  savedBuffer: number;
  pendingDuration: number;
  pendingBuffer: number;
  savedSlotsPerWeek: number;
}) {
  const changed =
    pendingDuration !== savedDuration || pendingBuffer !== savedBuffer;
  if (!changed || rules.length === 0) return null;

  const nextSlots = rules.reduce(
    (sum, rule) =>
      sum +
      slotsInWindow(
        rule.startMinute,
        rule.endMinute,
        pendingDuration,
        pendingBuffer,
      ),
    0,
  );
  const nextUnusable = rules.filter(
    (rule) =>
      slotsInWindow(
        rule.startMinute,
        rule.endMinute,
        pendingDuration,
        pendingBuffer,
      ) === 0,
  ).length;

  // Nói rõ cái gì vừa đổi, vì hai tham số cho ra cùng một hệ quả "ít buổi hơn"
  // nhưng lý do khác nhau
  const parts: string[] = [];
  if (pendingDuration !== savedDuration) {
    parts.push(
      `buổi dài ${describeLength(pendingDuration)} thay vì ${describeLength(savedDuration)}`,
    );
  }
  if (pendingBuffer !== savedBuffer) {
    parts.push(
      pendingBuffer === 0
        ? 'các buổi kề sát nhau, không nghỉ'
        : `nghỉ ${pendingBuffer} phút giữa hai buổi${savedBuffer === 0 ? '' : ` thay vì ${savedBuffer} phút`}`,
    );
  }

  const fewer = nextSlots < savedSlotsPerWeek;
  const tone = nextSlots === 0 || nextUnusable > 0 ? 'warning' : 'info';

  return (
    <Alert tone={tone} className="mt-1">
      <p className="text-sm">
        Với {parts.join(' và ')}: lịch của bạn sẽ thành{' '}
        <strong>{nextSlots} buổi mỗi tuần</strong>{' '}
        {fewer ? 'thay vì' : nextSlots > savedSlotsPerWeek ? 'thay vì' : 'vẫn là'}{' '}
        {savedSlotsPerWeek} buổi.
      </p>

      {nextUnusable > 0 && (
        <p className="mt-1.5 text-sm">
          {nextUnusable} trong {rules.length} khung giờ hiện có sẽ{' '}
          <strong>không còn đủ chỗ cho buổi nào</strong>. Các khung đó không bị
          xóa — bạn nới chúng ra lúc nào cũng được.
        </p>
      )}

      <p className="mt-1.5 text-xs text-current/80">
        Chưa có gì thay đổi cho tới khi bạn bấm Lưu cấu hình. Các buổi đã đặt
        giữ nguyên giờ cũ.
      </p>
    </Alert>
  );
}
