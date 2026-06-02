"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Download, Pencil, Plus, Search } from "lucide-react";
import { strapiClient } from "@stock-management/api-client";
import type { Employee, Van } from "@stock-management/types";
import { DataTable, type Column } from "@/components/common/data-table";
import { FormInput } from "@/components/common/form-input";
import { Modal } from "@/components/common/modal";
import { PageShell } from "@/components/common/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PAGE_SIZE = 10;
const SALES_POSITION = "พนักงานขาย(เซลล์)";
const POSITION_OPTIONS = [SALES_POSITION, "คนขับรถ"];

function normalizePosition(position?: string | null) {
  return position === "คนขับรถ" ? position : SALES_POSITION;
}

function escapeCsvCell(value: string | number) {
  const text = String(value);

  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

function downloadCsv(filename: string, rows: Array<Array<string | number>>) {
  const csv = rows.map((row) => row.map(escapeCsvCell).join(",")).join("\n");
  const blob = new Blob([`\uFEFF${csv}`], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function EmployeeModule() {
  const [open, setOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [vans, setVans] = useState<Van[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const columns: Column<Employee>[] = [
    { key: "code", header: "รหัส", cell: (row) => row.code },
    { key: "name", header: "ชื่อ", cell: (row) => row.name },
    { key: "position", header: "ตำแหน่ง", cell: (row) => row.position ?? "-" },
    {
      key: "default_van",
      header: "รถประจำ",
      cell: (row) => row.default_van?.plate_no ?? "-",
    },
    { key: "active", header: "สถานะ", cell: (row) => (row.active ? "ใช้งาน" : "ปิด") },
    {
      key: "actions",
      header: "",
      className: "w-14",
      cell: (row) => (
        <Button
          aria-label={`แก้ไข ${row.name}`}
          className="h-8 w-8 px-0"
          onClick={() => handleOpenEdit(row)}
          title={`แก้ไข ${row.name}`}
          variant="ghost"
        >
          <Pencil className="h-4 w-4" />
        </Button>
      ),
    },
  ];
  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return employees;
    }

    return employees.filter((employee) =>
      [
        employee.code,
        employee.name,
        employee.position ?? "",
        employee.default_van?.code ?? "",
        employee.default_van?.plate_no ?? "",
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [employees, search]);
  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / PAGE_SIZE));
  const paginatedEmployees = filteredEmployees.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  function handleExportCsv() {
    downloadCsv("sales-reps.csv", [
      ["รหัส", "ชื่อ", "ตำแหน่ง", "รหัสรถประจำ", "ทะเบียนรถประจำ", "สถานะ"],
      ...filteredEmployees.map((employee) => [
        employee.code,
        employee.name,
        employee.position ?? "",
        employee.default_van?.code ?? "",
        employee.default_van?.plate_no ?? "",
        employee.active ? "ใช้งาน" : "ปิด",
      ]),
    ]);
  }

  async function loadEmployees() {
    setLoading(true);
    setError(null);
    try {
      const data = await strapiClient.getEmployees({
        sort: ["code:asc"],
        pagination: { pageSize: 100 },
        populate: {
          default_van: true,
        },
      });
      setEmployees(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลเซลส์ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  async function loadVans() {
    try {
      const data = await strapiClient.getVans({
        filters: { active: { $eq: true } },
        sort: ["code:asc"],
        pagination: { pageSize: 100 },
      });
      setVans(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลรถไม่สำเร็จ");
    }
  }

  useEffect(() => {
    void loadEmployees();
    void loadVans();
  }, []);

  function handleOpenCreate() {
    setEditingEmployee(null);
    setOpen(true);
  }

  function handleOpenEdit(employee: Employee) {
    setEditingEmployee(employee);
    setOpen(true);
  }

  function handleClose() {
    setEditingEmployee(null);
    setOpen(false);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    const formData = new FormData(event.currentTarget);

    try {
      const employeeData = {
        code: String(formData.get("code") ?? "").trim(),
        name: String(formData.get("name") ?? "").trim(),
        position: String(formData.get("position") ?? "").trim(),
        default_van: String(formData.get("default_van") ?? "") || null,
        active: String(formData.get("active") ?? "true") === "true",
      };

      if (editingEmployee) {
        await strapiClient.updateEmployee(editingEmployee.documentId, employeeData);
        setSuccess("แก้ไขเซลส์แล้ว");
      } else {
        await strapiClient.createEmployee(employeeData);
        setSuccess("บันทึกเซลส์แล้ว");
      }
      handleClose();
      await loadEmployees();
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกเซลส์ไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageShell
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={!loading && filteredEmployees.length === 0}
              onClick={handleExportCsv}
              variant="outline"
            >
              <Download className="h-4 w-4" />
              Export Excel
            </Button>
            <Button onClick={handleOpenCreate}>
              <Plus className="h-4 w-4" />
              เพิ่มเซลส์
            </Button>
          </div>
        }
        description="ข้อมูลเซลส์และรถประจำสำหรับโหลดสินค้าและบันทึกยอดขาย"
        title="เซลส์"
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
                placeholder="ค้นหารหัส / ชื่อ / ตำแหน่ง / รถประจำ"
                value={search}
              />
            </label>
          </div>
        )}
        {!loading && !error && (
          <>
            <DataTable
              columns={columns}
              data={paginatedEmployees}
              emptyMessage="ไม่พบเซลส์ที่ค้นหา"
            />
            <div className="flex flex-col gap-3 border-t border-neutral-200 px-4 py-3 text-sm text-neutral-600 sm:flex-row sm:items-center sm:justify-between">
              <div>
                แสดง {filteredEmployees.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}-
                {Math.min(page * PAGE_SIZE, filteredEmployees.length)} จาก{" "}
                {filteredEmployees.length.toLocaleString()} รายการ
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
      <Modal onClose={handleClose} open={open} title={editingEmployee ? "แก้ไขเซลส์" : "เพิ่มเซลส์"}>
        <form className="grid gap-4" key={editingEmployee?.documentId ?? "create"} onSubmit={handleSave}>
          <FormInput defaultValue={editingEmployee?.code} label="รหัส" name="code" placeholder="E-004" />
          <FormInput defaultValue={editingEmployee?.name} label="ชื่อ" name="name" placeholder="ชื่อเซลส์" />
          <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
            ตำแหน่ง
            <select
              className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
              defaultValue={normalizePosition(editingEmployee?.position)}
              name="position"
            >
              {POSITION_OPTIONS.map((position) => (
                <option key={position} value={position}>
                  {position}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
            รถประจำ
            <select
              className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
              defaultValue={editingEmployee?.default_van?.documentId ?? ""}
              name="default_van"
            >
              <option value="">ไม่ระบุ</option>
              {vans.map((van) => (
                <option key={van.documentId} value={van.documentId}>
                  {van.code} - {van.plate_no}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
            สถานะ
            <select
              className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
              defaultValue={editingEmployee?.active === false ? "false" : "true"}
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
