'use client';

import { Loader2, Pencil, Plus, PowerOff, Trash2, Zap } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { Field, TextInput } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import {
  AdminShell,
  EmptyBlock,
  LoadingBlock,
} from '@/features/admin/admin-ui';
import { useAdminData } from '@/features/admin/use-admin-data';
import { useAuth } from '@/features/auth/auth-context';
import {
  ApiError,
  api,
  type AdminCatalogItem,
  type CatalogKind,
} from '@/lib/api';
import { cn } from '@/lib/utils';

const KINDS: { kind: CatalogKind; label: string; noun: string }[] = [
  { kind: 'fields', label: 'Lĩnh vực mentoring', noun: 'lĩnh vực' },
  { kind: 'skills', label: 'Kỹ năng', noun: 'kỹ năng' },
  { kind: 'majors', label: 'Chuyên ngành', noun: 'chuyên ngành' },
];

const NAME_MIN = 2;
const NAME_MAX = 120;

/**
 * A-07 · Quản lý danh mục lĩnh vực, kỹ năng, chuyên ngành (M-15).
 *
 * Điều màn hình này phải làm rõ nhất là **ngưng sử dụng chứ không xóa** (BR-18,
 * BR-19). Một lĩnh vực đã có 40 hồ sơ Mentor chọn thì xóa đi sẽ làm 40 hồ sơ mất
 * dữ liệu. Vì vậy mỗi mục hiện kèm số hồ sơ đang dùng, nút Xóa chỉ mở khi số đó
 * bằng 0, còn lại chỉ có Ngưng sử dụng.
 *
 * Mục đã ngưng vẫn hiện ở đây (khác `GET /catalog` công khai) để Admin bật lại
 * được — bật lại là cách đúng khi cần dùng lại một mục cũ, vì các hồ sơ đã chọn
 * mục đó trước đây sẽ hiện lại đúng thay vì trỏ vào một mục mới trùng tên.
 */
export function AdminCatalogView() {
  const { user: me } = useAuth();
  const isAdmin = me?.roles.includes('ADMIN') ?? false;

  const [kind, setKind] = useState<CatalogKind>('fields');
  const [flash, setFlash] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  /** `'new'` nghĩa là đang thêm mục mới */
  const [editing, setEditing] = useState<AdminCatalogItem | 'new' | null>(null);
  const [removing, setRemoving] = useState<AdminCatalogItem | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const load = useCallback(() => api.adminCatalog(kind), [kind]);
  const { data, loading, error, reload } = useAdminData(load, isAdmin);

  const current = KINDS.find((k) => k.kind === kind)!;

  const save = async (input: { name: string; sortOrder: number }) => {
    if (!editing) return;
    const id = editing === 'new' ? 'new' : editing.id;
    setBusyId(id);
    setDialogError(null);
    try {
      if (editing === 'new') {
        await api.createCatalogItem(kind, input);
        setFlash(`Đã thêm ${current.noun} "${input.name}".`);
      } else {
        await api.updateCatalogItem(kind, editing.id, {
          ...input,
          isActive: editing.isActive,
        });
        setFlash(`Đã cập nhật ${current.noun} "${input.name}".`);
      }
      setEditing(null);
      reload();
    } catch (err) {
      setDialogError((err as ApiError).message);
    } finally {
      setBusyId(null);
    }
  };

  const toggleActive = async (item: AdminCatalogItem) => {
    setBusyId(item.id);
    setFlash(null);
    setActionError(null);
    try {
      await api.updateCatalogItem(kind, item.id, {
        name: item.name,
        sortOrder: item.sortOrder,
        isActive: !item.isActive,
      });
      setFlash(
        item.isActive
          ? `Đã ngưng dùng "${item.name}". ${item.usageCount} hồ sơ đã chọn mục này vẫn giữ nguyên, chỉ là người dùng mới không chọn được nữa.`
          : `Đã dùng lại "${item.name}". Mục này hiện lại trong ô chọn và bộ lọc tìm kiếm.`,
      );
      reload();
    } catch (err) {
      setActionError((err as ApiError).message);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    if (!removing) return;
    setBusyId(removing.id);
    setDialogError(null);
    try {
      const result = await api.removeCatalogItem(kind, removing.id);
      setFlash(result.message);
      setRemoving(null);
      reload();
    } catch (err) {
      setDialogError((err as ApiError).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell
      code="A-07"
      title="Quản lý danh mục"
      subtitle="Thêm, sửa, ngưng dùng lĩnh vực, kỹ năng và chuyên ngành."
      loading={loading}
      onReload={reload}
      toolbar={
        <div
          className="flex gap-1 border-b border-gray-200"
          role="tablist"
          aria-label="Loại danh mục"
        >
          {KINDS.map((tab) => {
            const active = kind === tab.kind;
            return (
              <button
                key={tab.kind}
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setKind(tab.kind);
                  setFlash(null);
                  setActionError(null);
                }}
                className={cn(
                  '-mb-px border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'border-neu-600 text-neu-700'
                    : 'border-transparent text-gray-500 hover:text-gray-800',
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600">
          {data
            ? `${data.filter((x) => x.isActive).length} mục đang dùng, ${data.filter((x) => !x.isActive).length} mục đã ngưng`
            : ' '}
        </p>
        <Button
          size="sm"
          onClick={() => {
            setEditing('new');
            setDialogError(null);
          }}
        >
          <Plus className="size-4" aria-hidden />
          Thêm {current.noun}
        </Button>
      </div>

      {flash && <Alert tone="success">{flash}</Alert>}
      {(error ?? actionError) && <Alert tone="error">{error ?? actionError}</Alert>}

      {loading ? (
        <LoadingBlock />
      ) : !data || data.length === 0 ? (
        <EmptyBlock>Chưa có mục nào trong danh mục này.</EmptyBlock>
      ) : (
        <Card className="divide-y divide-gray-100">
          {data.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span
                    className={cn(
                      'font-medium',
                      item.isActive ? 'text-gray-900' : 'text-gray-500',
                    )}
                  >
                    {item.name}
                  </span>
                  {!item.isActive && <Badge tone="neutral">Đã ngưng dùng</Badge>}
                </div>
                <p className="text-xs text-gray-500">
                  {item.slug} · thứ tự {item.sortOrder} ·{' '}
                  {item.usageCount === 0
                    ? 'chưa hồ sơ nào chọn'
                    : `${item.usageCount} hồ sơ đang chọn`}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busyId === item.id}
                  onClick={() => {
                    setEditing(item);
                    setDialogError(null);
                  }}
                >
                  <Pencil className="size-4" aria-hidden />
                  Sửa
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busyId === item.id}
                  onClick={() => void toggleActive(item)}
                >
                  {item.isActive ? (
                    <>
                      <PowerOff className="size-4" aria-hidden />
                      Ngưng dùng
                    </>
                  ) : (
                    <>
                      <Zap className="size-4" aria-hidden />
                      Dùng lại
                    </>
                  )}
                </Button>

                {/* BR-18 · Chỉ xóa cứng được mục chưa ai chọn */}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busyId === item.id || item.usageCount > 0}
                  title={
                    item.usageCount > 0
                      ? 'Mục đang được hồ sơ khác dùng. Hãy chọn Ngưng dùng.'
                      : undefined
                  }
                  onClick={() => {
                    setRemoving(item);
                    setDialogError(null);
                  }}
                >
                  <Trash2 className="size-4" aria-hidden />
                  <span className="sr-only">Xóa {item.name}</span>
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      {editing && (
        <CatalogItemDialog
          noun={current.noun}
          item={editing === 'new' ? null : editing}
          busy={busyId !== null}
          error={dialogError}
          onClose={() => setEditing(null)}
          onSave={(input) => void save(input)}
        />
      )}

      {removing && (
        <Modal
          open
          title={`Xóa ${current.noun}`}
          description={<>{removing.name}</>}
          onClose={() => setRemoving(null)}
          footer={
            <>
              <Button
                variant="outline"
                onClick={() => setRemoving(null)}
                disabled={busyId !== null}
              >
                Quay lại
              </Button>
              <Button
                variant="danger"
                disabled={busyId !== null}
                onClick={() => void remove()}
              >
                {busyId && <Loader2 className="size-4 animate-spin" aria-hidden />}
                Xóa hẳn
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <Alert tone="warning">
              Chưa hồ sơ nào chọn mục này nên xóa hẳn được. Nếu sau này cần lại thì
              phải thêm mới. Muốn giữ lại để tra cứu thì chọn Ngưng dùng thay vì xóa.
            </Alert>
            {dialogError && <Alert tone="error">{dialogError}</Alert>}
          </div>
        </Modal>
      )}
    </AdminShell>
  );
}

/**
 * Hộp thoại thêm hoặc sửa một mục.
 *
 * Cha chỉ dựng khi cần nên trạng thái ô nhập tự khởi tạo đúng theo mục đang sửa,
 * không cần đặt lại bằng effect.
 */
function CatalogItemDialog({
  noun,
  item,
  busy,
  error,
  onClose,
  onSave,
}: {
  noun: string;
  item: AdminCatalogItem | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (input: { name: string; sortOrder: number }) => void;
}) {
  const [name, setName] = useState(item?.name ?? '');
  const [sortOrder, setSortOrder] = useState(String(item?.sortOrder ?? 0));
  const [touched, setTouched] = useState(false);

  const trimmed = name.trim();
  const invalid = trimmed.length < NAME_MIN;

  return (
    <Modal
      open
      title={item ? `Sửa ${noun}` : `Thêm ${noun}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Quay lại
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              setTouched(true);
              if (!invalid) {
                onSave({ name: trimmed, sortOrder: Number(sortOrder) || 0 });
              }
            }}
          >
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {item ? 'Lưu' : 'Thêm'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label="Tên hiển thị"
          required
          error={touched && invalid ? `Tên cần ít nhất ${NAME_MIN} ký tự.` : undefined}
          hint={
            item
              ? `Mã tra cứu giữ nguyên là "${item.slug}" dù đổi tên, để những chỗ đang trỏ theo mã không bị hỏng.`
              : 'Mã tra cứu sẽ tự sinh từ tên, bỏ dấu tiếng Việt.'
          }
        >
          {({ id, invalid: hasError }) => (
            <TextInput
              id={id}
              invalid={hasError}
              value={name}
              maxLength={NAME_MAX}
              placeholder="Ví dụ: Phân tích dữ liệu"
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setTouched(true)}
            />
          )}
        </Field>

        <Field
          label="Thứ tự hiển thị"
          hint="Số nhỏ lên trước. Các mục cùng số thì xếp theo tên."
        >
          {({ id }) => (
            <TextInput
              id={id}
              type="number"
              min={0}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            />
          )}
        </Field>

        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </Modal>
  );
}
