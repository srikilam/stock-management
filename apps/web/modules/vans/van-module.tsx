"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Pencil, Plus, Search } from "lucide-react";
import { strapiClient } from "@stock-management/api-client";
import type { Van } from "@stock-management/types";
import { DataTable, type Column } from "@/components/common/data-table";
import { FormInput } from "@/components/common/form-input";
import { Modal } from "@/components/common/modal";
import { PageShell } from "@/components/common/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PAGE_SIZE = 10;

export function VanModule() {
  const [open, setOpen] = useState(false);
  const [editingVan, setEditingVan] = useState<Van | null>(null);
  const [vans, setVans] = useState<Van[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const columns: Column<Van>[] = [
    { key: "code", header: "รหัสรถ", cell: (row) => row.code },
    { key: "plate_no", header: "ทะเบียนรถ", cell: (row) => row.plate_no },
    {
      key: "assigned_employees",
      header: "เซลส์",
      cell: (row) => row.assigned_employees?.map((employee) => employee.name).join(", ") || "-",
    },
    { key: "active", header: "สถานะ", cell: (row) => (row.active ? "ใช้งาน" : "ปิด") },
    {
      key: "actions",
      header: "",
      className: "w-14",
      cell: (row) => (
        <Button
          aria-label={`แก้ไข ${row.code}`}
          className="h-8 w-8 px-0"
          onClick={() => handleOpenEdit(row)}
          title={`แก้ไข ${row.code}`}
          variant="ghost"
        >
          <Pencil className="h-4 w-4" />
        </Button>
      ),
    },
  ];
  const filteredVans = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return vans;
    }

    return vans.filter((van) =>
      [
        van.code,
        van.plate_no,
        ...(van.assigned_employees?.map((employee) => employee.name) ?? []),
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [search, vans]);
  const totalPages = Math.max(1, Math.ceil(filteredVans.length / PAGE_SIZE));
  const paginatedVans = filteredVans.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  async function loadVans() {
    setLoading(true);
    setError(null);
    try {
      const data = await strapiClient.getVans({
        sort: ["code:asc"],
        pagination: { pageSize: 100 },
        populate: {
          assigned_employees: true,
        },
      });
      setVans(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลรถไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadVans();
  }, []);

  function handleOpenCreate() {
    setEditingVan(null);
    setOpen(true);
  }

  function handleOpenEdit(van: Van) {
    setEditingVan(van);
    setOpen(true);
  }

  function handleClose() {
    setEditingVan(null);
    setOpen(false);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    const formData = new FormData(event.currentTarget);

    try {
      const vanData = {
        code: String(formData.get("code") ?? "").trim(),
        plate_no: String(formData.get("plate_no") ?? "").trim(),
        active: String(formData.get("active") ?? "true") === "true",
      };

      if (editingVan) {
        await strapiClient.updateVan(editingVan.documentId, vanData);
        setSuccess("แก้ไขรถแล้ว");
      } else {
        await strapiClient.createVan(vanData);
        setSuccess("บันทึกรถแล้ว");
      }
      handleClose();
      await loadVans();
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกรถไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageShell
        action={
          <Button onClick={handleOpenCreate}>
            <Plus className="h-4 w-4" />
            เพิ่มรถ
          </Button>
        }
        description="ข้อมูลรถสำหรับโหลดสินค้าและบันทึกยอดขาย"
        title="รถสินค้า"
      >
        {loading && <div className="p-4 text-sm text-neutral-500">กำลังโหลดข้อมูล...</div>}
        {error && <div className="p-4 text-sm text-red-600">{error}</div>}
        {success && <div className="p-4 text-sm text-green-700">{success}</div>}
        {!loading && !error && (
          <div className="border-b border-neutral-200 p-4">
            <label className="relative block max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <Input
                className="pl-9"
                onChange={(event) => handleSearchChange(event.target.value)}
                placeholder="ค้นหารหัสรถ / ทะเบียนรถ / เซลส์"
                value={search}
              />
            </label>
          </div>
        )}
        {!loading && !error && (
          <>
            <DataTable columns={columns} data={paginatedVans} emptyMessage="ไม่พบรถที่ค้นหา" />
            <div className="flex flex-col gap-3 border-t border-neutral-200 px-4 py-3 text-sm text-neutral-600 sm:flex-row sm:items-center sm:justify-between">
              <div>
                แสดง {filteredVans.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}-
                {Math.min(page * PAGE_SIZE, filteredVans.length)} จาก{" "}
                {filteredVans.length.toLocaleString()} รายการ
              </div>
              <div className="flex items-center gap-2">
                <Button
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  variant="outline"
                >
                  ก่อนหน้า
                </Button>
                <span className="min-w-20 text-center">
                  {page} / {totalPages}
                </span>
                <Button
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  variant="outline"
                >
                  ถัดไป
                </Button>
              </div>
            </div>
          </>
        )}
      </PageShell>
      <Modal onClose={handleClose} open={open} title={editingVan ? "แก้ไขรถ" : "เพิ่มรถ"}>
        <form className="grid gap-4" key={editingVan?.documentId ?? "create"} onSubmit={handleSave}>
          <FormInput defaultValue={editingVan?.code} label="รหัสรถ" name="code" placeholder="VAN-04" />
          <FormInput defaultValue={editingVan?.plate_no} label="ทะเบียนรถ" name="plate_no" placeholder="4งจ 1234" />
          <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
            สถานะ
            <select
              className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
              defaultValue={editingVan?.active === false ? "false" : "true"}
              name="active"
            >
              <option value="true">ใช้งาน</option>
              <option value="false">ปิด</option>
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <Button onClick={handleClose} variant="outline">
              ยกเลิก
            </Button>
            <Button disabled={saving} type="submit">
              {saving ? "กำลังบันทึก..." : "บันทึก"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
