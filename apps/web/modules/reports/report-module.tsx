"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import { strapiClient } from "@stock-management/api-client";
import type { QueryParams } from "@stock-management/api-client";
import type { Employee, SalesEntry, Van } from "@stock-management/types";
import { DataTable, type Column } from "@/components/common/data-table";
import { FilterGrid } from "@/components/common/filter-grid";
import { PageShell } from "@/components/common/page-shell";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  formatProductQty,
  getConversionQty,
  getPrimaryUnit,
} from "@/modules/products/product-units";

type ReportRow = {
  sales_date: string;
  van: string;
  employee: string;
  product_code: string;
  product_name: string;
  sold_qty: string;
  return_qty: string;
  waste_qty: string;
  remain_qty: string;
  revenue: number;
};

function today() {
  return new Date().toISOString().slice(0, 10);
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

export function ReportModule() {
  const [entries, setEntries] = useState<SalesEntry[]>([]);
  const [vans, setVans] = useState<Van[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [van, setVan] = useState("");
  const [employee, setEmployee] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const rows = useMemo<ReportRow[]>(
    () =>
      entries.flatMap((entry) =>
        (entry.items ?? []).map((item) => {
          const product = item.product;
          const soldBaseQty = Number(item.sold_qty ?? 0);
          const conversionQty = getConversionQty(product);
          const soldPrimaryQty = soldBaseQty / conversionQty;
          const revenue = soldPrimaryQty * Number(product?.price ?? 0);

          return {
            sales_date: entry.sales_date,
            van: entry.van?.code ?? "-",
            employee: entry.employee?.name ?? "-",
            product_code: product?.code ?? "-",
            product_name: product?.name ?? "-",
            sold_qty: product
              ? `${soldPrimaryQty.toLocaleString()} ${getPrimaryUnit(product)}`
              : soldBaseQty.toLocaleString(),
            return_qty: product
              ? formatProductQty(product, Number(item.return_qty ?? 0))
              : Number(item.return_qty ?? 0).toLocaleString(),
            waste_qty: product
              ? formatProductQty(product, Number(item.waste_qty ?? 0))
              : Number(item.waste_qty ?? 0).toLocaleString(),
            remain_qty: product
              ? formatProductQty(product, Number(item.remain_qty ?? 0))
              : Number(item.remain_qty ?? 0).toLocaleString(),
            revenue,
          };
        }),
      ),
    [entries],
  );

  const totalRevenue = rows.reduce((total, row) => total + row.revenue, 0);

  const columns: Column<ReportRow>[] = [
    { key: "sales_date", header: "วันที่", cell: (row) => row.sales_date },
    { key: "van", header: "รถ", cell: (row) => row.van },
    { key: "employee", header: "เซลส์", cell: (row) => row.employee },
    { key: "product_code", header: "รหัส", cell: (row) => row.product_code },
    { key: "product_name", header: "สินค้า", cell: (row) => row.product_name },
    { key: "sold_qty", header: "ขาย", cell: (row) => row.sold_qty },
    { key: "return_qty", header: "คืน", cell: (row) => row.return_qty },
    { key: "waste_qty", header: "เสีย", cell: (row) => row.waste_qty },
    { key: "remain_qty", header: "คงเหลือ", cell: (row) => row.remain_qty },
    {
      key: "revenue",
      header: "ยอดขาย",
      cell: (row) => `฿${row.revenue.toLocaleString()}`,
    },
  ];

  function handleExportCsv() {
    downloadCsv(`sales-report-${dateFrom || "all"}-${dateTo || "all"}.csv`, [
      [
        "วันที่",
        "รถ",
        "เซลส์",
        "รหัส",
        "สินค้า",
        "ขาย",
        "คืน",
        "เสีย",
        "คงเหลือ",
        "ยอดขาย",
      ],
      ...rows.map((row) => [
        row.sales_date,
        row.van,
        row.employee,
        row.product_code,
        row.product_name,
        row.sold_qty,
        row.return_qty,
        row.waste_qty,
        row.remain_qty,
        row.revenue,
      ]),
      ["", "", "", "", "", "", "", "", "ยอดขายรวม", totalRevenue],
    ]);
  }

  function handleClearFilters() {
    setDateFrom("");
    setDateTo(today());
    setVan("");
    setEmployee("");
  }

  function handleDateFromChange(value: string) {
    setDateFrom(value);

    if (value && dateTo && value > dateTo) {
      setDateTo(value);
    }
  }

  async function loadOptions() {
    try {
      const [vanData, employeeData] = await Promise.all([
        strapiClient.getVans({
          filters: { active: { $eq: true } },
          sort: ["code:asc"],
          pagination: { pageSize: 100 },
        }),
        strapiClient.getEmployees({
          filters: { active: { $eq: true } },
          sort: ["code:asc"],
          pagination: { pageSize: 100 },
        }),
      ]);
      setVans(vanData);
      setEmployees(employeeData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดตัวกรองไม่สำเร็จ");
    }
  }

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filters: QueryParams = {};
      filters.status = { $ne: "CANCELLED" };

      if (dateFrom || dateTo) {
        filters.sales_date = {
          ...(dateFrom ? { $gte: dateFrom } : {}),
          ...(dateTo ? { $lte: dateTo } : {}),
        };
      }
      if (van) {
        filters.van = { documentId: { $eq: van } };
      }
      if (employee) {
        filters.employee = { documentId: { $eq: employee } };
      }

      const data = await strapiClient.getSalesEntries({
        filters,
        sort: ["sales_date:desc", "document_no:desc"],
        pagination: { pageSize: 100 },
        populate: {
          van: true,
          employee: true,
          items: { populate: { product: true } },
        },
      });
      setEntries(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดรายงานไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, employee, van]);

  useEffect(() => {
    void loadOptions();
  }, []);

  useEffect(() => {
    setDateTo(today());
  }, []);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  return (
    <PageShell
      action={
        <Button disabled={rows.length === 0} onClick={handleExportCsv} variant="outline">
          <Download className="h-4 w-4" />
          Export Excel
        </Button>
      }
      description="สรุปยอดขายตามช่วงวันที่ รถ และเซลส์"
      title="รายงาน"
    >
      <FilterGrid>
        <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
          วันที่เริ่ม
          <DatePicker
            max={dateTo || undefined}
            onChange={handleDateFromChange}
            value={dateFrom}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
          วันที่สิ้นสุด
          <DatePicker
            min={dateFrom || undefined}
            onChange={setDateTo}
            value={dateTo}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
          รถ
          <select
            className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
            onChange={(event) => setVan(event.target.value)}
            value={van}
          >
            <option value="">ทั้งหมด</option>
            {vans.map((item) => (
              <option key={item.documentId} value={item.documentId}>
                {item.code}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
          เซลส์
          <select
            className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
            onChange={(event) => setEmployee(event.target.value)}
            value={employee}
          >
            <option value="">ทั้งหมด</option>
            {employees.map((item) => (
              <option key={item.documentId} value={item.documentId}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <Button className="w-full whitespace-nowrap lg:w-auto" onClick={handleClearFilters} variant="outline">
            <RotateCcw className="h-4 w-4" />
            ล้าง
          </Button>
        </div>
      </FilterGrid>
      {loading && <div className="p-4 text-sm text-neutral-500">กำลังโหลดข้อมูล...</div>}
      {error && <div className="p-4 text-sm text-red-600">{error}</div>}
      {!loading && !error && (
        <>
          <div className="border-y border-neutral-200 bg-neutral-50 px-4 py-3 text-right text-sm text-neutral-600">
            ยอดขายรวม{" "}
            <span className="font-semibold text-neutral-950">
              ฿{totalRevenue.toLocaleString()}
            </span>
          </div>
          <DataTable columns={columns} data={rows} emptyMessage="ไม่พบข้อมูลรายงาน" />
        </>
      )}
    </PageShell>
  );
}
