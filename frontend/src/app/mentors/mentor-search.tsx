'use client';

import { Loader2, Search, SlidersHorizontal, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Select, TextInput } from '@/components/ui/field';
import {
  MENTOR_TYPE_LABELS,
  MENTOR_TYPE_ORDER,
} from '@/features/mentors/labels';
import {
  api,
  ApiError,
  type Catalog,
  type MentorSearchResult,
  type MentorType,
} from '@/lib/api';
import { MentorCard } from './mentor-card';

/**
 * Bộ lọc được lưu trong địa chỉ trang, không lưu trong state.
 *
 * Nhờ vậy người dùng chia sẻ được đường dẫn kèm bộ lọc, bấm nút quay lại của
 * trình duyệt cũng đúng, và tải lại trang không mất bộ lọc (UC-11 bước 7).
 */
export function MentorSearch() {
  const router = useRouter();
  const params = useSearchParams();

  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Lưu kèm bộ lọc đã dùng để lấy dữ liệu. Nhờ vậy biết được đang tải hay không
  // bằng cách so sánh trong lúc render, thay vì đặt state trong useEffect.
  const [loaded, setLoaded] = useState<{
    query: string;
    result: MentorSearchResult;
  } | null>(null);

  // Ô từ khóa cần state riêng vì phải chờ người dùng ngừng gõ mới tìm
  const [keyword, setKeyword] = useState(params.get('q') ?? '');

  const queryString = params.toString();

  useEffect(() => {
    void api
      .catalog()
      .then(setCatalog)
      .catch(() => setError('Không tải được danh mục.'));
  }, []);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const data = await api.searchMentors(queryString);
        if (!cancelled) {
          setLoaded({ query: queryString, result: data });
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setError(
            e instanceof ApiError
              ? e.message
              : 'Không tải được danh sách Mentor.',
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [queryString]);

  const result = loaded?.result ?? null;
  const loading = error === null && loaded?.query !== queryString;

  /** Đổi một tham số trong địa chỉ trang, luôn quay về trang 1 */
  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value === null || value === '') next.delete(key);
    else next.set(key, value);
    next.delete('page');
    router.push(`/mentors?${next.toString()}`, { scroll: false });
  };

  /** Bật hoặc tắt một mã trong tham số dạng danh sách, ví dụ fieldIds=a,b */
  const toggleInList = (key: string, id: string) => {
    const current = (params.get(key) ?? '').split(',').filter(Boolean);
    const next = current.includes(id)
      ? current.filter((x) => x !== id)
      : [...current, id];
    setParam(key, next.join(','));
  };

  const inList = (key: string, id: string) =>
    (params.get(key) ?? '').split(',').filter(Boolean).includes(id);

  // Chờ 400 ms sau khi ngừng gõ mới cập nhật địa chỉ trang
  useEffect(() => {
    const current = params.get('q') ?? '';
    if (keyword === current) return;

    const timer = setTimeout(() => setParam('q', keyword), 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyword]);

  const activeCount = useMemo(() => {
    let n = 0;
    for (const key of [
      'q',
      'fieldIds',
      'skillIds',
      'majorId',
      'mentorTypes',
      'minYears',
      'minRating',
      'mode',
    ]) {
      const v = params.get(key);
      if (v) n += key.endsWith('Ids') || key === 'mentorTypes' ? v.split(',').length : 1;
    }
    return n;
  }, [params]);

  const clearAll = () => {
    setKeyword('');
    router.push('/mentors', { scroll: false });
  };

  const goToPage = (page: number) => {
    const next = new URLSearchParams(params.toString());
    next.set('page', String(page));
    router.push(`/mentors?${next.toString()}`);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900 md:text-3xl">
        Tìm Mentor
      </h1>
      <p className="mt-2 text-[15px] text-gray-600">
        Chọn người phù hợp với điều bạn đang cần. Không cần đăng nhập để xem hồ
        sơ.
      </p>

      {/* Ô từ khóa */}
      <div className="mt-6 flex gap-2.5">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-3.5 left-3.5 size-4.5 text-gray-400"
            aria-hidden
          />
          <TextInput
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tên, tiêu đề nghề nghiệp hoặc công ty"
            className="pl-11"
            aria-label="Tìm kiếm Mentor"
          />
        </div>

        <Button
          variant="outline"
          onClick={() => setFiltersOpen((v) => !v)}
          className="lg:hidden"
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          Lọc
          {activeCount > 0 && (
            <span className="ml-0.5 grid size-5 place-items-center rounded-full bg-neu-600 text-[11px] font-bold text-white">
              {activeCount}
            </span>
          )}
        </Button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[16rem_1fr]">
        {/* ===== Bộ lọc ===== */}
        <aside
          className={
            filtersOpen
              ? 'space-y-5 lg:sticky lg:top-20 lg:self-start'
              : 'hidden space-y-5 lg:sticky lg:top-20 lg:block lg:self-start'
          }
        >
          {activeCount > 0 && (
            <button
              onClick={clearAll}
              className="flex items-center gap-1.5 text-sm font-medium text-neu-600 hover:underline"
            >
              <X className="size-4" aria-hidden />
              Bỏ tất cả bộ lọc ({activeCount})
            </button>
          )}

          <FilterGroup title="Loại Mentor">
            {MENTOR_TYPE_ORDER.map((type) => (
              <CheckboxRow
                key={type}
                label={MENTOR_TYPE_LABELS[type as MentorType]}
                checked={inList('mentorTypes', type)}
                onChange={() => toggleInList('mentorTypes', type)}
              />
            ))}
          </FilterGroup>

          {catalog && (
            <FilterGroup title="Lĩnh vực mentoring" scroll>
              {catalog.fields.map((f) => (
                <CheckboxRow
                  key={f.id}
                  label={f.name}
                  checked={inList('fieldIds', f.id)}
                  onChange={() => toggleInList('fieldIds', f.id)}
                />
              ))}
            </FilterGroup>
          )}

          {catalog && (
            <FilterGroup title="Kỹ năng" scroll>
              {catalog.skills.map((s) => (
                <CheckboxRow
                  key={s.id}
                  label={s.name}
                  checked={inList('skillIds', s.id)}
                  onChange={() => toggleInList('skillIds', s.id)}
                />
              ))}
            </FilterGroup>
          )}

          <div className="space-y-4">
            {catalog && (
              <Field label="Chuyên ngành">
                {({ id }) => (
                  <Select
                    id={id}
                    value={params.get('majorId') ?? ''}
                    onChange={(e) => setParam('majorId', e.target.value)}
                  >
                    <option value="">Tất cả</option>
                    {catalog.majors.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            )}

            <Field label="Kinh nghiệm tối thiểu">
              {({ id }) => (
                <Select
                  id={id}
                  value={params.get('minYears') ?? ''}
                  onChange={(e) => setParam('minYears', e.target.value)}
                >
                  <option value="">Không yêu cầu</option>
                  <option value="1">Từ 1 năm</option>
                  <option value="3">Từ 3 năm</option>
                  <option value="5">Từ 5 năm</option>
                  <option value="10">Từ 10 năm</option>
                </Select>
              )}
            </Field>

            <Field label="Đánh giá tối thiểu">
              {({ id }) => (
                <Select
                  id={id}
                  value={params.get('minRating') ?? ''}
                  onChange={(e) => setParam('minRating', e.target.value)}
                >
                  <option value="">Không yêu cầu</option>
                  <option value="4">Từ 4 sao</option>
                  <option value="5">5 sao</option>
                </Select>
              )}
            </Field>

            <Field label="Hình thức">
              {({ id }) => (
                <Select
                  id={id}
                  value={params.get('mode') ?? ''}
                  onChange={(e) => setParam('mode', e.target.value)}
                >
                  <option value="">Cả hai</option>
                  <option value="ONLINE">Trực tuyến</option>
                  <option value="OFFLINE">Gặp tại trường</option>
                </Select>
              )}
            </Field>
          </div>
        </aside>

        {/* ===== Kết quả ===== */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-gray-600">
              {loading ? (
                'Đang tìm…'
              ) : (
                <>
                  Tìm thấy{' '}
                  <span className="font-semibold text-gray-900">
                    {result?.total ?? 0}
                  </span>{' '}
                  Mentor
                </>
              )}
            </p>

            <label className="flex items-center gap-2 text-sm text-gray-600">
              Sắp xếp
              <Select
                value={params.get('sort') ?? 'rating'}
                onChange={(e) => setParam('sort', e.target.value)}
                className="h-9 w-auto py-0 text-sm"
              >
                <option value="rating">Điểm cao nhất</option>
                <option value="sessions">Nhiều buổi nhất</option>
                <option value="newest">Mới tham gia</option>
              </Select>
            </label>
          </div>

          {error && (
            <Alert tone="error" className="mt-5">
              {error}
            </Alert>
          )}

          {loading && !result && (
            <div className="flex justify-center py-20">
              <Loader2 className="size-7 animate-spin text-neu-600" aria-hidden />
            </div>
          )}

          {result && result.items.length === 0 && (
            <Card className="mt-5 p-10 text-center">
              <p className="font-medium text-gray-900">
                Không có Mentor nào khớp bộ lọc
              </p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-gray-600">
                Thử bỏ bớt một vài điều kiện. Bộ lọc lĩnh vực và kỹ năng càng
                nhiều thì kết quả càng rộng, còn kinh nghiệm và đánh giá càng cao
                thì càng hẹp.
              </p>
              {activeCount > 0 && (
                <Button variant="outline" onClick={clearAll} className="mt-5">
                  Bỏ tất cả bộ lọc
                </Button>
              )}
            </Card>
          )}

          {result && result.items.length > 0 && (
            <>
              <div
                className={
                  loading
                    ? 'mt-5 grid gap-4 opacity-50 transition-opacity sm:grid-cols-2'
                    : 'mt-5 grid gap-4 transition-opacity sm:grid-cols-2'
                }
              >
                {result.items.map((m) => (
                  <MentorCard key={m.id} mentor={m} />
                ))}
              </div>

              {result.totalPages > 1 && (
                <nav
                  className="mt-8 flex items-center justify-center gap-2"
                  aria-label="Phân trang"
                >
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={result.page <= 1}
                    onClick={() => goToPage(result.page - 1)}
                  >
                    Trang trước
                  </Button>
                  <span className="px-2 text-sm text-gray-600">
                    Trang {result.page} / {result.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={result.page >= result.totalPages}
                    onClick={() => goToPage(result.page + 1)}
                  >
                    Trang sau
                  </Button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function FilterGroup({
  title,
  scroll,
  children,
}: {
  title: string;
  scroll?: boolean;
  children: React.ReactNode;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-gray-900">
        {title}
      </legend>
      <div
        className={
          scroll
            ? 'max-h-52 space-y-0.5 overflow-y-auto pr-1'
            : 'space-y-0.5'
        }
      >
        {children}
      </div>
    </fieldset>
  );
}

function CheckboxRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-1 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="size-4 rounded border-gray-300 text-neu-600"
      />
      {label}
    </label>
  );
}
