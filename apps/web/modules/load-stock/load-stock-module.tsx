"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, Download, PackagePlus, Pencil, Plus, RotateCcw, Search, Trash2, X } from "lucide-react";
import { strapiClient } from "@stock-management/api-client";
import type { Employee, LoadStock, Product, Van } from "@stock-management/types";
import { Modal } from "@/components/common/modal";
import { PageShell } from "@/components/common/page-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import {
  formatBaseQty,
  formatProductQty,
  getBaseUnit,
  getConversionQty,
  getPrimaryUnit,
  toBaseQty,
} from "@/modules/products/product-units";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface LoadStockModuleProps {
  selectedCode?: string;
}

const HISTORY_PAGE_SIZE = 10;
const API_PAGE_SIZE = 100;

function today() {
  return new Date().toISOString().slice(0, 10);
}

function documentNumber(prefix: string) {
  return `${prefix}-${Date.now()}`;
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

function fromBaseQty(product: Product, quantity: number) {
  return String(
    (product.load_unit || getPrimaryUnit(product)) === getPrimaryUnit(product)
      ? quantity / getConversionQty(product)
      : quantity,
  );
}

export function LoadStockModule({ selectedCode }: LoadStockModuleProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [vans, setVans] = useState<Van[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [documents, setDocuments] = useState<LoadStock[]>([]);
  const [qtyByProduct, setQtyByProduct] = useState<Record<string, string>>({});
  const [productSearch, setProductSearch] = useState("");
  const [draftProductId, setDraftProductId] = useState("");
  const [draftQty, setDraftQty] = useState("");
  const [loadDate, setLoadDate] = useState("");
  const [selectedVanId, setSelectedVanId] = useState("");
  const [historyDateFrom, setHistoryDateFrom] = useState("");
  const [historyDateTo, setHistoryDateTo] = useState("");
  const [historyVanId, setHistoryVanId] = useState("");
  const [historyEmployeeId, setHistoryEmployeeId] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const [editingDocumentId, setEditingDocumentId] = useState("");
  const [editingDocumentNo, setEditingDocumentNo] = useState("");
  const [editingLoadDate, setEditingLoadDate] = useState("");
  const [editingEmployeeId, setEditingEmployeeId] = useState("");
  const [editingVanId, setEditingVanId] = useState("");
  const [editingQtyByProduct, setEditingQtyByProduct] = useState<Record<string, string>>({});
  const [existingItemIds, setExistingItemIds] = useState<Record<string, string>>({});
  const [editError, setEditError] = useState<string | null>(null);
  const [cancellingDocument, setCancellingDocument] = useState<LoadStock | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [itemError, setItemError] = useState<string | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const hasFormOptions = vans.length > 0 && employees.length > 0 && products.length > 0;
  const selectedVan = vans.find((van) => van.documentId === selectedVanId);
  const selectedRows = useMemo(
    () =>
      products
        .map((product) => ({
          product,
          qty: Number(qtyByProduct[product.documentId] ?? 0),
          baseQty: toBaseQty(
            product,
            Number(qtyByProduct[product.documentId] ?? 0),
            product.load_unit || getPrimaryUnit(product),
          ),
        }))
        .filter((row) => row.qty > 0),
    [products, qtyByProduct],
  );
  const filteredProducts = useMemo(() => {
    const query = productSearch.trim().toLowerCase();

    if (!query) {
      return [];
    }

    return products.filter((product) =>
      [
        product.code,
        product.name,
        product.unit,
        product.package_size ?? "",
        product.primary_unit ?? "",
        product.base_unit ?? "",
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [products, productSearch]);
  const draftProduct = products.find((product) => product.documentId === draftProductId);
  const totalQty = selectedRows.reduce((total, row) => total + row.qty, 0);
  const editingRows = useMemo(
    () =>
      products
        .map((product) => ({
          product,
          qty: Number(editingQtyByProduct[product.documentId] ?? 0),
          baseQty: toBaseQty(
            product,
            Number(editingQtyByProduct[product.documentId] ?? 0),
            product.load_unit || getPrimaryUnit(product),
          ),
        }))
        .filter((row) => editingQtyByProduct[row.product.documentId] !== undefined),
    [editingQtyByProduct, products],
  );
  const filteredDocuments = useMemo(
    () =>
      documents
        .filter((document) => {
          if (historyDateFrom && document.load_date < historyDateFrom) {
            return false;
          }
          if (historyDateTo && document.load_date > historyDateTo) {
            return false;
          }
          if (historyVanId && document.van?.documentId !== historyVanId) {
            return false;
          }
          if (historyEmployeeId && document.employee?.documentId !== historyEmployeeId) {
            return false;
          }
          return true;
        })
        .sort((left, right) => {
          const dateCompare = right.load_date.localeCompare(left.load_date);

          return dateCompare || right.id - left.id;
        }),
    [
      documents,
      historyDateFrom,
      historyDateTo,
      historyEmployeeId,
      historyVanId,
    ],
  );
  const historyTotalPages = Math.max(
    1,
    Math.ceil(filteredDocuments.length / HISTORY_PAGE_SIZE),
  );
  const paginatedDocuments = filteredDocuments.slice(
    (historyPage - 1) * HISTORY_PAGE_SIZE,
    historyPage * HISTORY_PAGE_SIZE,
  );

  const loadAllDocuments = useCallback(async () => {
    const allDocuments: LoadStock[] = [];
    let page = 1;

    while (true) {
      const currentPage = await strapiClient.getLoadStocks({
        sort: ["load_date:desc", "createdAt:desc"],
        pagination: { page, pageSize: API_PAGE_SIZE },
        populate: {
          van: true,
          employee: true,
          items: {
            populate: {
              product: true,
            },
          },
        },
      });

      allDocuments.push(...currentPage);

      if (currentPage.length < API_PAGE_SIZE) {
        return allDocuments;
      }

      page += 1;
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [productData, vanData, employeeData, loadStockData] = await Promise.all([
        strapiClient.getProducts({
          filters: { active: { $eq: true } },
          sort: ["code:asc"],
          pagination: { pageSize: 100 },
        }),
        strapiClient.getVans({
          filters: { active: { $eq: true } },
          sort: ["code:asc"],
          pagination: { pageSize: 100 },
        }),
        strapiClient.getEmployees({
          filters: { active: { $eq: true } },
          sort: ["code:asc"],
          pagination: { pageSize: 100 },
          populate: {
            default_van: true,
          },
        }),
        loadAllDocuments(),
      ]);
      setProducts(productData);
      setVans(vanData);
      setEmployees(employeeData);
      setDocuments(loadStockData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลโหลดสินค้าไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [loadAllDocuments]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setLoadDate(today());
  }, []);

  useEffect(() => {
    if (!selectedCode) {
      return;
    }

    setProductSearch(selectedCode);
  }, [selectedCode]);

  function handlePickProduct(productId: string) {
    if (!productId) {
      setDraftProductId("");
      setDraftQty("");
      return;
    }

    if (qtyByProduct[productId]) {
      const product = products.find((item) => item.documentId === productId);

      setDraftProductId("");
      setDraftQty("");
      setProductSearch("");
      setItemError(
        `${product?.name ?? "สินค้านี้"} อยู่ในรายการแล้ว กรุณาแก้ไขจำนวนจากตาราง`,
      );
      setSuccess(null);
      return;
    }

    setDraftProductId(productId);
    setDraftQty("");
    setProductSearch("");
    setItemError(null);
    setSuccess(null);
  }

  function handleEmployeeChange(employeeId: string) {
    const employee = employees.find((item) => item.documentId === employeeId);

    if (employee?.default_van?.documentId) {
      setSelectedVanId(employee.default_van.documentId);
    }
  }

  function handleSaveDraftItem() {
    setItemError(null);
    setDocumentError(null);
    setSuccess(null);

    if (!draftProductId) {
      setItemError("กรุณาเลือกสินค้า");
      return;
    }

    if (qtyByProduct[draftProductId]) {
      setItemError("สินค้านี้อยู่ในรายการแล้ว กรุณาแก้ไขจำนวนจากตาราง");
      return;
    }

    const qty = Number(draftQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setItemError("กรุณาระบุจำนวนที่ต้องการเบิกเพิ่ม");
      return;
    }

    setQtyByProduct((current) => ({
      ...current,
      [draftProductId]: String(qty),
    }));
    setProductSearch("");
    setDraftProductId("");
    setDraftQty("");
    setSuccess("เพิ่มสินค้าในรายการแล้ว");
    setItemError(null);
  }

  function handleRemoveItem(productId: string) {
    setQtyByProduct((current) => {
      const next = { ...current };
      delete next[productId];
      return next;
    });
  }

  function handleClearHistoryFilters() {
    setHistoryDateFrom("");
    setHistoryDateTo("");
    setHistoryVanId("");
    setHistoryEmployeeId("");
    setHistoryPage(1);
  }

  function handleHistoryDateFromChange(value: string) {
    setHistoryDateFrom(value);

    if (value && historyDateTo && value > historyDateTo) {
      setHistoryDateTo(value);
    }

    setHistoryPage(1);
  }

  function handleExportHistory() {
    downloadCsv(
      `load-stock-history-${historyDateFrom || "all"}-${historyDateTo || "all"}.csv`,
      [
        ["วันที่", "รถ", "ทะเบียนรถ", "เซลส์", "จำนวนสินค้า"],
        ...filteredDocuments.map((document) => [
          document.load_date,
          document.van?.code ?? "",
          document.van?.plate_no ?? "",
          document.employee?.name ?? "",
          `${(document.items?.length ?? 0).toLocaleString()} รายการ`,
        ]),
      ],
    );
  }

  function handleExportEditingDocument() {
    const van = vans.find((item) => item.documentId === editingVanId);
    const employee = employees.find((item) => item.documentId === editingEmployeeId);

    downloadCsv(
      `load-stock-detail-${editingLoadDate || "unknown"}.csv`,
      [
        ["วันที่", "รถ", "ทะเบียนรถ", "เซลส์", "รหัสสินค้า", "สินค้า", "จำนวนโหลด"],
        ...editingRows.map((row) => [
          editingLoadDate,
          van?.code ?? "",
          van?.plate_no ?? "",
          employee?.name ?? "",
          row.product.code,
          row.product.name,
          formatProductQty(row.product, row.baseQty),
        ]),
      ],
    );
  }

  function closeEditDrawer() {
    setEditingDocumentId("");
    setEditingDocumentNo("");
    setEditingLoadDate("");
    setEditingEmployeeId("");
    setEditingVanId("");
    setEditingQtyByProduct({});
    setExistingItemIds({});
    setEditError(null);
  }

  function handleEditDocument(document: LoadStock) {
    if (document.status === "CANCELLED") {
      return;
    }

    const nextQtyByProduct: Record<string, string> = {};
    const nextItemIds: Record<string, string> = {};

    document.items?.forEach((item) => {
      const product = item.product;

      if (!product) {
        return;
      }

      nextQtyByProduct[product.documentId] = fromBaseQty(product, Number(item.qty));
      nextItemIds[product.documentId] = item.documentId;
    });

    setEditingDocumentId(document.documentId);
    setEditingDocumentNo(document.document_no);
    setEditingLoadDate(document.load_date);
    setEditingEmployeeId(document.employee?.documentId ?? "");
    setEditingVanId(document.van?.documentId ?? "");
    setEditingQtyByProduct(nextQtyByProduct);
    setExistingItemIds(nextItemIds);
    setEditError(null);
  }

  function handleEditingEmployeeChange(employeeId: string) {
    const employee = employees.find((item) => item.documentId === employeeId);

    setEditingEmployeeId(employeeId);

    if (employee?.default_van?.documentId) {
      setEditingVanId(employee.default_van.documentId);
    }
  }

  function removeEditingItem(productId: string) {
    setEditingQtyByProduct((current) => {
      const next = { ...current };
      delete next[productId];
      return next;
    });
  }

  async function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setEditError(null);
    setSuccess(null);

    try {
      if (!editingDocumentId || !editingVanId || !editingEmployeeId || editingRows.length === 0) {
        throw new Error("กรุณาเลือกรถ เซลส์ และสินค้าอย่างน้อย 1 รายการ");
      }

      if (editingRows.some((row) => !Number.isFinite(row.qty) || row.qty <= 0)) {
        throw new Error("จำนวนเบิกเพิ่มต้องมากกว่า 0");
      }

      const loadStock = await strapiClient.updateLoadStock(editingDocumentId, {
        document_no: editingDocumentNo,
        load_date: editingLoadDate,
        status: "POSTED",
        van: editingVanId,
        employee: editingEmployeeId,
      });

      await Promise.all(
        editingRows.map((row) => {
          const itemData = {
            load_stock: loadStock.documentId,
            product: row.product.documentId,
            qty: row.baseQty,
          };
          const itemId = existingItemIds[row.product.documentId];

          return itemId
            ? strapiClient.updateLoadStockItem(itemId, itemData)
            : strapiClient.createLoadStockItem(itemData);
        }),
      );

      const selectedProductIds = new Set(editingRows.map((row) => row.product.documentId));
      await Promise.all(
        Object.entries(existingItemIds)
          .filter(([productId]) => !selectedProductIds.has(productId))
          .map(([, itemId]) => strapiClient.deleteLoadStockItem(itemId)),
      );

      closeEditDrawer();
      setSuccess("แก้ไขรายการโหลดสินค้าแล้ว");
      await loadData();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "แก้ไขเอกสารโหลดสินค้าไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setDocumentError(null);
    setItemError(null);
    setSuccess(null);

    const formData = new FormData(event.currentTarget);
    const documentNo = documentNumber("LS");
    const vanDocumentId = selectedVanId;
    const employeeDocumentId = String(formData.get("employee") ?? "");

    try {
      if (!vanDocumentId || !employeeDocumentId || selectedRows.length === 0) {
        throw new Error("กรุณาเลือกรถ เซลส์ และสินค้าอย่างน้อย 1 รายการ");
      }

      const loadStock = await strapiClient.createLoadStock({
        document_no: documentNo,
        load_date: String(formData.get("load_date") ?? today()),
        status: "POSTED",
        // Strapi v5 REST relation payloads use documentId for document APIs.
        van: vanDocumentId,
        employee: employeeDocumentId,
      });

      await Promise.all(
        selectedRows.map((row) =>
          strapiClient.createLoadStockItem({
            load_stock: loadStock.documentId,
            product: row.product.documentId,
            qty: row.baseQty,
          }),
        ),
      );

      setQtyByProduct({});
      setSuccess("บันทึกเอกสารโหลดสินค้าแล้ว");
      await loadData();
    } catch (err) {
      setDocumentError(
        err instanceof Error ? err.message : "บันทึกเอกสารโหลดสินค้าไม่สำเร็จ",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelDocument() {
    if (!cancellingDocument) {
      return;
    }

    setSaving(true);
    setDocumentError(null);
    setSuccess(null);

    try {
      await strapiClient.updateLoadStock(cancellingDocument.documentId, {
        document_no: cancellingDocument.document_no,
        load_date: cancellingDocument.load_date,
        status: "CANCELLED",
        van: cancellingDocument.van?.documentId ?? "",
        employee: cancellingDocument.employee?.documentId ?? "",
      });
      setSuccess("ยกเลิกรายการโหลดสินค้าแล้ว");
      setCancellingDocument(null);
      await loadData();
    } catch (err) {
      setDocumentError(
        err instanceof Error ? err.message : "ยกเลิกรายการโหลดสินค้าไม่สำเร็จ",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageShell
      description="สร้างเอกสารโหลดสินค้าเข้ารถสำหรับเซลส์แต่ละวัน"
      title="โหลดสินค้าเข้ารถ"
    >
      {loading && <div className="p-4 text-sm text-neutral-500">กำลังโหลดข้อมูล...</div>}
      {error && <div className="p-4 text-sm text-red-600">{error}</div>}
      {success && <div className="p-4 text-sm text-green-700">{success}</div>}

      {!loading && (
        <form className="grid gap-4 p-4" onSubmit={handleSubmit}>
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                วันที่
                <DatePicker
                  name="load_date"
                  onChange={setLoadDate}
                  value={loadDate}
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                เซลส์
                <select
                  className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
                  name="employee"
                  onChange={(event) => handleEmployeeChange(event.target.value)}
                >
                  <option value="">เลือกเซลส์</option>
                  {employees.map((employee) => (
                    <option key={employee.documentId} value={employee.documentId}>
                      {employee.code} - {employee.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                รถ
                <select
                  className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
                  onChange={(event) => setSelectedVanId(event.target.value)}
                  value={selectedVanId}
                >
                  <option value="">เลือกรถ</option>
                  {vans.map((van) => (
                    <option key={van.documentId} value={van.documentId}>
                      {van.code}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                ทะเบียนรถ
                <Input disabled value={selectedVan?.plate_no ?? ""} />
              </label>
            </div>
          </div>

          <div className="relative max-w-xl">
            <label className="grid gap-1.5 text-sm font-semibold text-neutral-800">
              ค้นหาสินค้า
              <span className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <Input
                  className="h-10 pl-9"
                  onChange={(event) => setProductSearch(event.target.value)}
                  placeholder="รหัสสินค้า / ชื่อสินค้า"
                  value={productSearch}
                />
              </span>
            </label>
            {productSearch.trim() && (
              <div className="absolute z-20 mt-2 grid w-full gap-1 rounded-md border border-neutral-200 bg-white p-2 shadow-lg">
                {filteredProducts.length === 0 && (
                  <div className="px-3 py-2 text-sm text-neutral-500">ไม่พบสินค้าที่ค้นหา</div>
                )}
                {filteredProducts.slice(0, 6).map((product) => {
                  const isAdded = Boolean(qtyByProduct[product.documentId]);

                  return (
                    <button
                      className="grid min-h-9 grid-cols-[88px_1fr_auto] items-center gap-2 rounded-md px-3 text-left text-sm enabled:hover:bg-neutral-50 disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-400"
                      disabled={isAdded}
                      key={product.documentId}
                      onClick={() => handlePickProduct(product.documentId)}
                      type="button"
                    >
                      <span className="font-medium text-neutral-950">{product.code}</span>
                      <span className="truncate text-neutral-600">{product.name}</span>
                      {isAdded ? (
                        <span className="text-xs font-medium text-neutral-500">เพิ่มแล้ว</span>
                      ) : (
                        <Plus className="h-4 w-4 text-neutral-500" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
            <Card className="self-start overflow-hidden">
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12"></TableHead>
                    <TableHead className="w-28">รหัส</TableHead>
                    <TableHead>รายการ</TableHead>
                    <TableHead className="w-32">ขนาด</TableHead>
                    <TableHead className="w-36">เบิกเพิ่ม</TableHead>
                    <TableHead className="w-36 text-right">ยอดหน่วยย่อย</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedRows.length === 0 && (
                    <TableRow>
                      <TableCell className="py-10 text-center text-neutral-500" colSpan={7}>
                        ยังไม่มีสินค้าในเอกสาร
                      </TableCell>
                    </TableRow>
                  )}
                  {selectedRows.map((row) => (
                    <TableRow className="hover:bg-neutral-50/70" key={row.product.documentId}>
                      <TableCell>
                        <span className="flex h-5 w-5 items-center justify-center rounded-md border border-neutral-300 bg-neutral-950 text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      </TableCell>
                      <TableCell className="font-medium">{row.product.code}</TableCell>
                      <TableCell className="truncate">{row.product.name}</TableCell>
                      <TableCell>{row.product.package_size ?? "-"}</TableCell>
                      <TableCell>
                        <Input
                          className="h-9 max-w-24 text-right"
                          min="0"
                          onChange={(event) =>
                            setQtyByProduct((current) => ({
                              ...current,
                              [row.product.documentId]: event.target.value,
                            }))
                          }
                          type="number"
                          value={qtyByProduct[row.product.documentId] ?? ""}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="font-medium text-neutral-950">
                          {formatBaseQty(row.product, row.baseQty)}
                        </div>
                        <div className="text-xs text-neutral-500">
                          {formatProductQty(row.product, row.baseQty)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button
                          aria-label="ลบสินค้า"
                          className="h-8 w-8 px-0 text-neutral-500 hover:text-red-600"
                          onClick={() => handleRemoveItem(row.product.documentId)}
                          variant="ghost"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="grid justify-items-end gap-3 border-t border-neutral-200 bg-neutral-50 px-4 py-3 text-sm">
                <div className="flex items-center justify-end gap-4">
                  <span className="font-medium text-neutral-600">สรุปยอด</span>
                  <span className="min-w-20 border-b border-neutral-300 pb-1 text-right text-base font-semibold text-neutral-950">
                    {totalQty.toLocaleString()} หน่วยหลัก
                  </span>
                </div>
                {documentError && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-right text-sm text-red-700">
                    {documentError}
                  </div>
                )}
                <Button className="w-full sm:w-auto sm:min-w-48" disabled={saving || !hasFormOptions} type="submit">
                  <PackagePlus className="h-4 w-4" />
                  {saving ? "กำลังบันทึก..." : "บันทึก"}
                </Button>
              </div>
            </Card>

            <Card className="self-start p-4">
              <div className="grid gap-4">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                  <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                    รหัส
                    <select
                      className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
                      onChange={(event) => handlePickProduct(event.target.value)}
                      value={draftProductId}
                    >
                      <option value="">เลือกจากผลค้นหา</option>
                      {filteredProducts.map((product) => (
                        <option
                          disabled={Boolean(qtyByProduct[product.documentId])}
                          key={product.documentId}
                          value={product.documentId}
                        >
                          {product.code}
                          {qtyByProduct[product.documentId] ? " - เพิ่มแล้ว" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                    สินค้า
                    <Input disabled value={draftProduct?.name ?? ""} />
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                  <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                    ขนาด
                    <Input disabled value={draftProduct?.package_size ?? ""} />
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                    เบิกเพิ่ม
                    <Input
                      min="0"
                      onChange={(event) => setDraftQty(event.target.value)}
                      placeholder="0"
                      type="number"
                      value={draftQty}
                    />
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-[1fr_120px] sm:items-end xl:grid-cols-1">
                  <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                    หน่วย
                    <Input disabled value={draftProduct ? getPrimaryUnit(draftProduct) : ""} />
                  </label>
                  <div className="text-sm">
                    <div className="text-neutral-500">รวมยอดหน่วยย่อย</div>
                    <div className="mt-2 border-b border-neutral-300 pb-1 text-right font-semibold text-neutral-950">
                      {draftProduct
                        ? formatBaseQty(
                            draftProduct,
                            toBaseQty(
                              draftProduct,
                              Number(draftQty) || 0,
                              draftProduct.load_unit || getPrimaryUnit(draftProduct),
                            ),
                          )
                        : "0"}
                    </div>
                  </div>
                </div>
                {draftProduct && (
                  <div className="rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-600">
                    1 {getPrimaryUnit(draftProduct)} ={" "}
                    {getConversionQty(draftProduct).toLocaleString()} {getBaseUnit(draftProduct)}
                  </div>
                )}
                {itemError && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {itemError}
                  </div>
                )}
                <Button onClick={handleSaveDraftItem}>
                  <PackagePlus className="h-4 w-4" />
                  เพิ่ม
                </Button>
              </div>
            </Card>
          </div>

        </form>
      )}

      {!loading && (
        <div className="border-t border-neutral-200 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-neutral-950">ประวัติรายการโหลดสินค้า</h3>
            <Button
              disabled={filteredDocuments.length === 0}
              onClick={handleExportHistory}
              variant="outline"
            >
              <Download className="h-4 w-4" />
              Export Excel
            </Button>
          </div>
          <Card className="overflow-hidden">
            <div className="grid gap-3 border-b border-neutral-200 p-4 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                วันที่เริ่ม
                <DatePicker
                  max={historyDateTo || undefined}
                  onChange={handleHistoryDateFromChange}
                  value={historyDateFrom}
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                วันที่สิ้นสุด
                <DatePicker
                  min={historyDateFrom || undefined}
                  onChange={(value) => {
                    setHistoryDateTo(value);
                    setHistoryPage(1);
                  }}
                  value={historyDateTo}
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                รถ
                <select
                  className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
                  onChange={(event) => {
                    setHistoryVanId(event.target.value);
                    setHistoryPage(1);
                  }}
                  value={historyVanId}
                >
                  <option value="">ทั้งหมด</option>
                  {vans.map((van) => (
                    <option key={van.documentId} value={van.documentId}>
                      {van.code}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                เซลส์
                <select
                  className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
                  onChange={(event) => {
                    setHistoryEmployeeId(event.target.value);
                    setHistoryPage(1);
                  }}
                  value={historyEmployeeId}
                >
                  <option value="">ทั้งหมด</option>
                  {employees.map((employee) => (
                    <option key={employee.documentId} value={employee.documentId}>
                      {employee.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex items-end">
                <Button
                  className="w-full whitespace-nowrap xl:w-auto"
                  onClick={handleClearHistoryFilters}
                  variant="outline"
                >
                  <RotateCcw className="h-4 w-4" />
                  ล้าง
                </Button>
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>วันที่</TableHead>
                  <TableHead>รถ / ทะเบียนรถ</TableHead>
                  <TableHead>เซลส์</TableHead>
                  <TableHead className="text-right">จำนวนสินค้า</TableHead>
                  <TableHead className="w-24 text-right">จัดการ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedDocuments.length === 0 && (
                  <TableRow>
                    <TableCell className="py-8 text-center text-neutral-500" colSpan={5}>
                      ไม่พบรายการโหลดสินค้า
                    </TableCell>
                  </TableRow>
                )}
                {paginatedDocuments.map((document) => (
                  <TableRow key={document.documentId}>
                    <TableCell>{document.load_date}</TableCell>
                    <TableCell>
                      {document.van
                        ? `${document.van.code} / ${document.van.plate_no}`
                        : "-"}
                    </TableCell>
                    <TableCell>{document.employee?.name ?? "-"}</TableCell>
                    <TableCell className="text-right">
                      {(document.items?.length ?? 0).toLocaleString()} รายการ
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          aria-label="แก้ไขรายการโหลดสินค้า"
                          className="h-8 w-8 px-0"
                          disabled={document.status === "CANCELLED"}
                          onClick={() => handleEditDocument(document)}
                          title={
                            document.status === "CANCELLED"
                              ? "รายการถูกยกเลิกแล้ว"
                              : "แก้ไขรายการ"
                          }
                          variant="ghost"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          aria-label="ยกเลิกรายการโหลดสินค้า"
                          className="h-8 w-8 px-0 text-neutral-500 hover:text-red-600"
                          disabled={document.status === "CANCELLED"}
                          onClick={() => setCancellingDocument(document)}
                          title={
                            document.status === "CANCELLED"
                              ? "เอกสารถูกยกเลิกแล้ว"
                              : "ยกเลิกเอกสาร"
                          }
                          variant="ghost"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex flex-col gap-3 border-t border-neutral-200 px-4 py-3 text-sm text-neutral-600 sm:flex-row sm:items-center sm:justify-between">
              <div>
                แสดง{" "}
                {filteredDocuments.length === 0
                  ? 0
                  : (historyPage - 1) * HISTORY_PAGE_SIZE + 1}
                -{Math.min(historyPage * HISTORY_PAGE_SIZE, filteredDocuments.length)} จาก{" "}
                {filteredDocuments.length.toLocaleString()} รายการ
              </div>
              <div className="flex items-center gap-2">
                <Button
                  disabled={historyPage <= 1}
                  onClick={() => setHistoryPage((current) => Math.max(1, current - 1))}
                  variant="outline"
                >
                  ก่อนหน้า
                </Button>
                <span className="min-w-20 text-center">
                  {historyPage} / {historyTotalPages}
                </span>
                <Button
                  disabled={historyPage >= historyTotalPages}
                  onClick={() =>
                    setHistoryPage((current) => Math.min(historyTotalPages, current + 1))
                  }
                  variant="outline"
                >
                  ถัดไป
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {editingDocumentId && (
        <div className="fixed inset-0 z-50">
          <button
            aria-label="ปิดหน้าต่างแก้ไข"
            className="absolute inset-0 bg-black/30"
            onClick={closeEditDrawer}
            type="button"
          />
          <form
            className="absolute inset-y-0 right-0 flex w-full max-w-2xl flex-col bg-white shadow-xl"
            onSubmit={handleEditSubmit}
          >
            <div className="flex items-start justify-between gap-3 border-b border-neutral-200 px-5 py-4">
              <h2 className="font-semibold text-neutral-950">แก้ไขรายการโหลดสินค้า</h2>
              <div className="flex items-center gap-1">
                <Button
                  disabled={editingRows.length === 0}
                  onClick={handleExportEditingDocument}
                  type="button"
                  variant="outline"
                >
                  <Download className="h-4 w-4" />
                  Export Excel
                </Button>
                <Button
                  aria-label="ปิดหน้าต่างแก้ไข"
                  className="h-8 w-8 px-0"
                  onClick={closeEditDrawer}
                  type="button"
                  variant="ghost"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="grid flex-1 content-start gap-5 overflow-y-auto p-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                  วันที่
                  <DatePicker
                    onChange={setEditingLoadDate}
                    value={editingLoadDate}
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                  เซลส์
                  <select
                    className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
                    onChange={(event) => handleEditingEmployeeChange(event.target.value)}
                    value={editingEmployeeId}
                  >
                    <option value="">เลือกเซลส์</option>
                    {employees.map((employee) => (
                      <option key={employee.documentId} value={employee.documentId}>
                        {employee.code} - {employee.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                  รถ
                  <select
                    className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
                    onChange={(event) => setEditingVanId(event.target.value)}
                    value={editingVanId}
                  >
                    <option value="">เลือกรถ</option>
                    {vans.map((van) => (
                      <option key={van.documentId} value={van.documentId}>
                        {van.code} - {van.plate_no}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid gap-3">
                <h3 className="text-sm font-semibold text-neutral-950">รายการสินค้า</h3>
                {editingRows.length === 0 && (
                  <div className="rounded-md border border-neutral-200 px-3 py-6 text-center text-sm text-neutral-500">
                    ไม่มีสินค้าในเอกสาร
                  </div>
                )}
                {editingRows.map((row) => (
                  <Card className="grid gap-3 p-3" key={row.product.documentId}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-neutral-950">
                          {row.product.code} - {row.product.name}
                        </div>
                        <div className="mt-1 text-xs text-neutral-500">
                          {row.product.package_size ?? "-"}
                        </div>
                      </div>
                      <Button
                        aria-label={`ลบ ${row.product.name}`}
                        className="h-8 w-8 shrink-0 px-0 text-neutral-500 hover:text-red-600"
                        onClick={() => removeEditingItem(row.product.documentId)}
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
                      <label className="grid gap-1.5 text-xs font-medium text-neutral-600">
                        เบิกเพิ่ม ({getPrimaryUnit(row.product)})
                        <Input
                          className="text-right"
                          min="0"
                          onChange={(event) =>
                            setEditingQtyByProduct((current) => ({
                              ...current,
                              [row.product.documentId]: event.target.value,
                            }))
                          }
                          type="number"
                          value={editingQtyByProduct[row.product.documentId] ?? ""}
                        />
                      </label>
                      <div className="text-right text-xs text-neutral-600">
                        <div>{formatBaseQty(row.product, row.baseQty)}</div>
                        <div className="mt-1 font-medium text-neutral-950">
                          {formatProductQty(row.product, row.baseQty)}
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              {editError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {editError}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-neutral-200 bg-neutral-50 px-5 py-4">
              <Button onClick={closeEditDrawer} type="button" variant="outline">
                ยกเลิก
              </Button>
              <Button disabled={saving} type="submit">
                <PackagePlus className="h-4 w-4" />
                {saving ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
              </Button>
            </div>
          </form>
        </div>
      )}

      <Modal
        onClose={() => setCancellingDocument(null)}
        open={Boolean(cancellingDocument)}
        title="ยกเลิกรายการโหลดสินค้า"
      >
        <div className="grid gap-4">
          <p className="text-sm text-neutral-700">
            ต้องการยกเลิกรายการโหลดสินค้าวันที่ {cancellingDocument?.load_date} รถ{" "}
            {cancellingDocument?.van?.code ?? "-"} เซลส์{" "}
            {cancellingDocument?.employee?.name ?? "-"} หรือไม่?
          </p>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setCancellingDocument(null)} variant="outline">
              กลับ
            </Button>
            <Button disabled={saving} onClick={handleCancelDocument}>
              <Trash2 className="h-4 w-4" />
              {saving ? "กำลังยกเลิก..." : "ยืนยันยกเลิกรายการ"}
            </Button>
          </div>
        </div>
      </Modal>

    </PageShell>
  );
}
