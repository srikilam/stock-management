"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, Download, PackagePlus, Pencil, Plus, ReceiptText, RotateCcw, Search, Trash2, X } from "lucide-react";
import { strapiClient } from "@stock-management/api-client";
import type { Employee, Product, SalesEntry, Van } from "@stock-management/types";
import { PageShell } from "@/components/common/page-shell";
import { Modal } from "@/components/common/modal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatProductQty,
  getBaseUnit,
  getConversionQty,
  getPrimaryUnit,
  toBaseQty,
} from "@/modules/products/product-units";

interface SalesModuleProps {
  selectedCode?: string;
}

const HISTORY_PAGE_SIZE = 10;
const API_PAGE_SIZE = 100;

type SalesDraftRow = {
  loaded_qty: string;
  sold_qty: string;
  return_qty: string;
  waste_qty: string;
};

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

function previousDate(date: string) {
  const value = new Date(`${date}T00:00:00Z`);

  value.setUTCDate(value.getUTCDate() - 1);
  return value.toISOString().slice(0, 10);
}

function toNumber(value: string | undefined) {
  return Number(value ?? 0) || 0;
}

function fromBaseQty(product: Product, quantity: number, unit?: string | null) {
  return String(
    (unit || getPrimaryUnit(product)) === getPrimaryUnit(product)
      ? quantity / getConversionQty(product)
      : quantity,
  );
}

export function SalesModule({ selectedCode }: SalesModuleProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [vans, setVans] = useState<Van[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [salesEntries, setSalesEntries] = useState<SalesEntry[]>([]);
  const [openingByProduct, setOpeningByProduct] = useState<Record<string, number>>({});
  const [rows, setRows] = useState<Record<string, SalesDraftRow>>({});
  const [productSearch, setProductSearch] = useState("");
  const [draftProductId, setDraftProductId] = useState("");
  const [draftRow, setDraftRow] = useState<SalesDraftRow>({
    loaded_qty: "",
    sold_qty: "",
    return_qty: "",
    waste_qty: "",
  });
  const [salesDate, setSalesDate] = useState("");
  const [selectedVanId, setSelectedVanId] = useState("");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [historyDateFrom, setHistoryDateFrom] = useState("");
  const [historyDateTo, setHistoryDateTo] = useState("");
  const [historyVanId, setHistoryVanId] = useState("");
  const [historyEmployeeId, setHistoryEmployeeId] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const [editingEntryId, setEditingEntryId] = useState("");
  const [editingDocumentNo, setEditingDocumentNo] = useState("");
  const [editingSalesDate, setEditingSalesDate] = useState("");
  const [editingVanId, setEditingVanId] = useState("");
  const [editingEmployeeId, setEditingEmployeeId] = useState("");
  const [editingRows, setEditingRows] = useState<Record<string, SalesDraftRow>>({});
  const [existingItemIds, setExistingItemIds] = useState<Record<string, string>>({});
  const [editError, setEditError] = useState<string | null>(null);
  const [cancellingEntry, setCancellingEntry] = useState<SalesEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [itemError, setItemError] = useState<string | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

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
  const selectedRows = useMemo(
    () =>
      products
        .map((product) => {
          const row = rows[product.documentId];
          const loadedQty = toNumber(row?.loaded_qty);
          const soldQty = toNumber(row?.sold_qty);
          const returnQty = toNumber(row?.return_qty);
          const wasteQty = toNumber(row?.waste_qty);
          const loadedBaseQty = toBaseQty(
            product,
            loadedQty,
            product.load_unit || getPrimaryUnit(product),
          );
          const soldBaseQty = toBaseQty(
            product,
            soldQty,
            product.sale_unit || getPrimaryUnit(product),
          );
          const returnBaseQty = toBaseQty(
            product,
            returnQty,
            product.return_unit || getBaseUnit(product),
          );
          const wasteBaseQty = toBaseQty(
            product,
            wasteQty,
            product.damage_unit || getBaseUnit(product),
          );
          const remainQty = loadedBaseQty - soldBaseQty - returnBaseQty - wasteBaseQty;
          const revenue = soldQty * Number(product.price ?? 0);

          return {
            product,
            loadedQty,
            soldQty,
            returnQty,
            wasteQty,
            loadedBaseQty,
            soldBaseQty,
            returnBaseQty,
            wasteBaseQty,
            remainQty,
            revenue,
            valid: remainQty >= 0,
          };
        })
        .filter(
          (row) =>
            row.loadedQty > 0 ||
            row.soldQty > 0 ||
            row.returnQty > 0 ||
            row.wasteQty > 0,
        ),
    [products, rows],
  );
  const totalSold = selectedRows.reduce((total, row) => total + row.soldQty, 0);
  const totalRevenue = selectedRows.reduce((total, row) => total + row.revenue, 0);
  const hasInvalidRows = selectedRows.some((row) => !row.valid);
  const hasFormOptions = vans.length > 0 && employees.length > 0 && products.length > 0;
  const editingSelectedRows = useMemo(
    () =>
      products
        .map((product) => {
          const row = editingRows[product.documentId];
          const loadedQty = toNumber(row?.loaded_qty);
          const soldQty = toNumber(row?.sold_qty);
          const returnQty = toNumber(row?.return_qty);
          const wasteQty = toNumber(row?.waste_qty);
          const loadedBaseQty = toBaseQty(
            product,
            loadedQty,
            product.load_unit || getPrimaryUnit(product),
          );
          const soldBaseQty = toBaseQty(
            product,
            soldQty,
            product.sale_unit || getPrimaryUnit(product),
          );
          const returnBaseQty = toBaseQty(
            product,
            returnQty,
            product.return_unit || getBaseUnit(product),
          );
          const wasteBaseQty = toBaseQty(
            product,
            wasteQty,
            product.damage_unit || getBaseUnit(product),
          );
          const remainQty = loadedBaseQty - soldBaseQty - returnBaseQty - wasteBaseQty;

          return {
            product,
            loadedBaseQty,
            soldBaseQty,
            returnBaseQty,
            wasteBaseQty,
            remainQty,
            valid: remainQty >= 0,
          };
        })
        .filter((row) => Boolean(editingRows[row.product.documentId])),
    [editingRows, products],
  );
  const hasInvalidEditingRows = editingSelectedRows.some((row) => !row.valid);
  const filteredEntries = useMemo(
    () =>
      salesEntries
        .filter((entry) => {
          if (historyDateFrom && entry.sales_date < historyDateFrom) {
            return false;
          }
          if (historyDateTo && entry.sales_date > historyDateTo) {
            return false;
          }
          if (historyVanId && entry.van?.documentId !== historyVanId) {
            return false;
          }
          if (historyEmployeeId && entry.employee?.documentId !== historyEmployeeId) {
            return false;
          }
          return true;
        })
        .sort((left, right) => {
          const dateCompare = right.sales_date.localeCompare(left.sales_date);

          return dateCompare || right.id - left.id;
        }),
    [historyDateFrom, historyDateTo, historyEmployeeId, historyVanId, salesEntries],
  );
  const historyTotalPages = Math.max(
    1,
    Math.ceil(filteredEntries.length / HISTORY_PAGE_SIZE),
  );
  const paginatedEntries = filteredEntries.slice(
    (historyPage - 1) * HISTORY_PAGE_SIZE,
    historyPage * HISTORY_PAGE_SIZE,
  );

  const getOpeningPrimaryQty = useCallback((product: Product) => {
    const openingBaseQty = openingByProduct[product.documentId] ?? 0;
    const openingPrimaryQty = openingBaseQty / getConversionQty(product);

    return String(openingPrimaryQty);
  }, [openingByProduct]);

  const loadAllSalesEntries = useCallback(async () => {
    const allEntries: SalesEntry[] = [];
    let page = 1;

    while (true) {
      const currentPage = await strapiClient.getSalesEntries({
        sort: ["sales_date:desc", "createdAt:desc"],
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

      allEntries.push(...currentPage);

      if (currentPage.length < API_PAGE_SIZE) {
        return allEntries;
      }

      page += 1;
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [productData, vanData, employeeData, salesEntryData] = await Promise.all([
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
        loadAllSalesEntries(),
      ]);
      setProducts(productData);
      setVans(vanData);
      setEmployees(employeeData);
      setSalesEntries(salesEntryData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลยอดขายไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [loadAllSalesEntries]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setSalesDate(today());
  }, []);

  useEffect(() => {
    async function loadOpeningStock() {
      if (!salesDate || !selectedVanId) {
        setOpeningByProduct({});
        return;
      }

      try {
        const previousSalesDate = previousDate(salesDate);
        const previousSalesEntries = await strapiClient.getSalesEntries({
          filters: {
            sales_date: { $eq: previousSalesDate },
            van: { documentId: { $eq: selectedVanId } },
            status: { $ne: "CANCELLED" },
          },
          sort: ["createdAt:desc"],
          pagination: { pageSize: 1 },
          populate: {
            items: {
              populate: {
                product: true,
              },
            },
          },
        });
        const nextOpeningByProduct: Record<string, number> = {};
        const previousSalesEntry = (previousSalesEntries as SalesEntry[])[0];

        previousSalesEntry?.items?.forEach((item) => {
          const productId = item.product?.documentId;

          if (!productId) {
            return;
          }

          nextOpeningByProduct[productId] = Number(item.remain_qty ?? 0);
        });

        setOpeningByProduct(nextOpeningByProduct);
      } catch (err) {
        setDocumentError(
          err instanceof Error ? err.message : "โหลดยอดยกมาจากยอดขายวันก่อนไม่สำเร็จ",
        );
      }
    }

    void loadOpeningStock();
  }, [salesDate, selectedVanId]);

  useEffect(() => {
    setRows((current) => {
      const next = { ...current };

      Object.keys(next).forEach((productId) => {
        const product = products.find((item) => item.documentId === productId);

        if (!product) {
          return;
        }

        next[productId] = {
          ...next[productId],
          loaded_qty: getOpeningPrimaryQty(product),
        };
      });

      return next;
    });

    if (draftProduct) {
      setDraftRow((current) => ({
        ...current,
        loaded_qty: getOpeningPrimaryQty(draftProduct),
      }));
    }
  }, [draftProduct, getOpeningPrimaryQty, products]);

  useEffect(() => {
    if (!selectedCode) {
      return;
    }

    setProductSearch(selectedCode);
  }, [selectedCode]);

  function handlePickProduct(productId: string) {
    if (!productId) {
      setDraftProductId("");
      setDraftRow({
        loaded_qty: "",
        sold_qty: "",
        return_qty: "",
        waste_qty: "",
      });
      return;
    }

    if (rows[productId]) {
      const product = products.find((item) => item.documentId === productId);

      setDraftProductId("");
      setDraftRow({
        loaded_qty: "",
        sold_qty: "",
        return_qty: "",
        waste_qty: "",
      });
      setProductSearch("");
      setItemError(
        `${product?.name ?? "สินค้านี้"} อยู่ในรายการแล้ว กรุณาแก้ไขจำนวนจากตาราง`,
      );
      setSuccess(null);
      return;
    }

    setDraftProductId(productId);
    const product = products.find((item) => item.documentId === productId);

    setDraftRow(
      {
        loaded_qty: product ? getOpeningPrimaryQty(product) : "0",
        sold_qty: "",
        return_qty: "",
        waste_qty: "",
      },
    );
    setProductSearch("");
    setItemError(null);
    setSuccess(null);
  }

  function handleEmployeeChange(employeeId: string) {
    const employee = employees.find((item) => item.documentId === employeeId);

    setSelectedEmployeeId(employeeId);

    if (employee?.default_van?.documentId) {
      setSelectedVanId(employee.default_van.documentId);
    }
  }

  function updateDraftRow(key: keyof SalesDraftRow, value: string) {
    setDraftRow((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function updateTableRow(productId: string, key: keyof SalesDraftRow, value: string) {
    setRows((current) => ({
      ...current,
      [productId]: {
        loaded_qty: current[productId]?.loaded_qty ?? "",
        sold_qty: current[productId]?.sold_qty ?? "",
        return_qty: current[productId]?.return_qty ?? "",
        waste_qty: current[productId]?.waste_qty ?? "",
        [key]: value,
      },
    }));
  }

  function handleAddDraftItem() {
    setItemError(null);
    setDocumentError(null);
    setSuccess(null);

    if (!draftProductId) {
      setItemError("กรุณาเลือกสินค้า");
      return;
    }

    if (rows[draftProductId]) {
      setItemError("สินค้านี้อยู่ในรายการแล้ว กรุณาแก้ไขจำนวนจากตาราง");
      return;
    }

    const loadedQty = toNumber(draftRow.loaded_qty);
    const soldQty = toNumber(draftRow.sold_qty);
    const returnQty = toNumber(draftRow.return_qty);
    const wasteQty = toNumber(draftRow.waste_qty);

    if (loadedQty <= 0 && soldQty <= 0 && returnQty <= 0 && wasteQty <= 0) {
      setItemError("กรุณาระบุยอดยกมา ขาย คืน หรือเสีย อย่างน้อย 1 ค่า");
      return;
    }

    setRows((current) => ({
      ...current,
      [draftProductId]: {
        loaded_qty: String(loadedQty),
        sold_qty: String(soldQty),
        return_qty: String(returnQty),
        waste_qty: String(wasteQty),
      },
    }));
    setDraftProductId("");
    setDraftRow({
      loaded_qty: "",
      sold_qty: "",
      return_qty: "",
      waste_qty: "",
    });
    setSuccess("เพิ่มรายการยอดขายแล้ว");
    setItemError(null);
  }

  function handleRemoveItem(productId: string) {
    setRows((current) => {
      const next = { ...current };
      delete next[productId];
      return next;
    });
  }

  function resetDocumentForm() {
    setRows({});
    setDraftProductId("");
    setDraftRow({
      loaded_qty: "",
      sold_qty: "",
      return_qty: "",
      waste_qty: "",
    });
    setItemError(null);
    setDocumentError(null);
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

  function getEntryRevenue(entry: SalesEntry) {
    return (entry.items ?? []).reduce((total, item) => {
      const product = item.product;

      if (!product) {
        return total;
      }

      return total + (Number(item.sold_qty ?? 0) / getConversionQty(product)) * Number(product.price ?? 0);
    }, 0);
  }

  function handleExportHistory() {
    downloadCsv(
      `sales-history-${historyDateFrom || "all"}-${historyDateTo || "all"}.csv`,
      [
        ["วันที่", "รถ", "ทะเบียนรถ", "เซลส์", "จำนวนสินค้า", "ยอดขายรวม"],
        ...filteredEntries.map((entry) => [
          entry.sales_date,
          entry.van?.code ?? "",
          entry.van?.plate_no ?? "",
          entry.employee?.name ?? "",
          `${(entry.items?.length ?? 0).toLocaleString()} รายการ`,
          getEntryRevenue(entry),
        ]),
      ],
    );
  }

  function handleExportEditingEntry() {
    const van = vans.find((item) => item.documentId === editingVanId);
    const employee = employees.find((item) => item.documentId === editingEmployeeId);

    downloadCsv(
      `sales-detail-${editingSalesDate || "unknown"}.csv`,
      [
        ["วันที่", "รถ", "ทะเบียนรถ", "เซลส์", "รหัสสินค้า", "สินค้า", "ยอดยกมา", "ขาย", "คืน", "เสีย", "คงเหลือ", "ยอดขาย"],
        ...editingSelectedRows.map((row) => [
          editingSalesDate,
          van?.code ?? "",
          van?.plate_no ?? "",
          employee?.name ?? "",
          row.product.code,
          row.product.name,
          formatProductQty(row.product, row.loadedBaseQty),
          formatProductQty(row.product, row.soldBaseQty),
          formatProductQty(row.product, row.returnBaseQty),
          formatProductQty(row.product, row.wasteBaseQty),
          formatProductQty(row.product, row.remainQty),
          (row.soldBaseQty / getConversionQty(row.product)) * Number(row.product.price ?? 0),
        ]),
      ],
    );
  }

  function closeEditDrawer() {
    setEditingEntryId("");
    setEditingDocumentNo("");
    setEditingSalesDate("");
    setEditingVanId("");
    setEditingEmployeeId("");
    setEditingRows({});
    setExistingItemIds({});
    setEditError(null);
  }

  function handleEditEntry(entry: SalesEntry) {
    if (entry.status === "CANCELLED") {
      return;
    }

    const nextRows: Record<string, SalesDraftRow> = {};
    const nextItemIds: Record<string, string> = {};

    entry.items?.forEach((item) => {
      const product = item.product;

      if (!product) {
        return;
      }

      nextRows[product.documentId] = {
        loaded_qty: fromBaseQty(product, Number(item.loaded_qty), product.load_unit),
        sold_qty: fromBaseQty(product, Number(item.sold_qty), product.sale_unit),
        return_qty: fromBaseQty(product, Number(item.return_qty), product.return_unit),
        waste_qty: fromBaseQty(product, Number(item.waste_qty ?? 0), product.damage_unit),
      };
      nextItemIds[product.documentId] = item.documentId;
    });

    setEditingEntryId(entry.documentId);
    setEditingDocumentNo(entry.document_no);
    setEditingSalesDate(entry.sales_date);
    setEditingEmployeeId(entry.employee?.documentId ?? "");
    setEditingVanId(entry.van?.documentId ?? "");
    setEditingRows(nextRows);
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

  function updateEditingRow(productId: string, key: keyof SalesDraftRow, value: string) {
    setEditingRows((current) => ({
      ...current,
      [productId]: {
        ...current[productId],
        [key]: value,
      },
    }));
  }

  function removeEditingRow(productId: string) {
    setEditingRows((current) => {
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
      if (!editingEntryId || !editingVanId || !editingEmployeeId || editingSelectedRows.length === 0) {
        throw new Error("กรุณาเลือกรถ เซลส์ และสินค้าอย่างน้อย 1 รายการ");
      }

      if (hasInvalidEditingRows) {
        throw new Error("มีรายการที่ยอดขาย/คืน/เสีย มากกว่ายอดยกมา กรุณาแก้ไขก่อนบันทึก");
      }

      const salesEntry = await strapiClient.updateSalesEntry(editingEntryId, {
        document_no: editingDocumentNo,
        sales_date: editingSalesDate,
        status: "POSTED",
        van: editingVanId,
        employee: editingEmployeeId,
      });

      await Promise.all(
        editingSelectedRows.map((row) => {
          const itemData = {
            sales_entry: salesEntry.documentId,
            product: row.product.documentId,
            loaded_qty: row.loadedBaseQty,
            sold_qty: row.soldBaseQty,
            return_qty: row.returnBaseQty,
            waste_qty: row.wasteBaseQty,
            remain_qty: row.remainQty,
          };
          const itemId = existingItemIds[row.product.documentId];

          return itemId
            ? strapiClient.updateSalesEntryItem(itemId, itemData)
            : strapiClient.createSalesEntryItem(itemData);
        }),
      );

      const selectedProductIds = new Set(editingSelectedRows.map((row) => row.product.documentId));
      await Promise.all(
        Object.entries(existingItemIds)
          .filter(([productId]) => !selectedProductIds.has(productId))
          .map(([, itemId]) => strapiClient.deleteSalesEntryItem(itemId)),
      );

      closeEditDrawer();
      setSuccess("แก้ไขรายการยอดขายแล้ว");
      await loadData();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "แก้ไขเอกสารยอดขายไม่สำเร็จ");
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

    try {
      if (!selectedVanId || !selectedEmployeeId || selectedRows.length === 0) {
        throw new Error("กรุณาเลือกรถ เซลส์ และสินค้าอย่างน้อย 1 รายการ");
      }

      if (hasInvalidRows) {
        throw new Error("มีรายการที่ยอดขาย/คืน/เสีย มากกว่ายอดยกมา กรุณาแก้ไขก่อนบันทึก");
      }

      const documentData = {
        document_no: documentNumber("SE"),
        sales_date: String(formData.get("sales_date") ?? today()),
        status: "POSTED",
        van: selectedVanId,
        employee: selectedEmployeeId,
      } as const;
      const salesEntry = await strapiClient.createSalesEntry(documentData);

      await Promise.all(
        selectedRows.map((row) => {
          const itemData = {
            sales_entry: salesEntry.documentId,
            product: row.product.documentId,
            loaded_qty: row.loadedBaseQty,
            sold_qty: row.soldBaseQty,
            return_qty: row.returnBaseQty,
            waste_qty: row.wasteBaseQty,
            remain_qty: row.remainQty,
          };
          return strapiClient.createSalesEntryItem(itemData);
        }),
      );

      resetDocumentForm();
      setSuccess("บันทึกเอกสารยอดขายแล้ว");
      await loadData();
    } catch (err) {
      setDocumentError(err instanceof Error ? err.message : "บันทึกเอกสารยอดขายไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelEntry() {
    if (!cancellingEntry) {
      return;
    }

    setSaving(true);
    setDocumentError(null);
    setSuccess(null);

    try {
      await strapiClient.updateSalesEntry(cancellingEntry.documentId, {
        document_no: cancellingEntry.document_no,
        sales_date: cancellingEntry.sales_date,
        status: "CANCELLED",
        van: cancellingEntry.van?.documentId ?? "",
        employee: cancellingEntry.employee?.documentId ?? "",
      });
      setSuccess("ยกเลิกรายการยอดขายแล้ว");
      setCancellingEntry(null);
      await loadData();
    } catch (err) {
      setDocumentError(err instanceof Error ? err.message : "ยกเลิกรายการยอดขายไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageShell
      description="บันทึกยอดขายและตรวจสอบยอดคงเหลือก่อนบันทึกเอกสาร"
      title="ยอดขาย"
    >
      {loading && <div className="p-4 text-sm text-neutral-500">กำลังโหลดข้อมูล...</div>}
      {error && <div className="p-4 text-sm text-red-600">{error}</div>}
      {success && <div className="p-4 text-sm text-green-700">{success}</div>}

      {!loading && (
        <form className="grid gap-4 p-4" onSubmit={handleSubmit}>
          <div className="grid gap-3 lg:grid-cols-3">
            <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
              วันที่
              <DatePicker
                name="sales_date"
                onChange={setSalesDate}
                value={salesDate}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
              เซลส์
              <select
                className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
                onChange={(event) => handleEmployeeChange(event.target.value)}
                value={selectedEmployeeId}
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
                onChange={(event) => setSelectedVanId(event.target.value)}
                value={selectedVanId}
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
                  const isAdded = Boolean(rows[product.documentId]);

                  return (
                    <button
                      className="grid min-h-9 grid-cols-[88px_1fr_auto] items-center gap-2 rounded-md px-3 text-left text-sm enabled:hover:bg-neutral-50 disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-400"
                      disabled={isAdded}
                      key={product.documentId}
                      onClick={() => handlePickProduct(product.documentId)}
                      type="button"
                    >
                      <span className="font-medium text-neutral-950 disabled:text-neutral-400">
                        {product.code}
                      </span>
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

          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
            <Card className="self-start overflow-hidden">
              <Table className="min-w-[1180px] table-fixed">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12"></TableHead>
                    <TableHead className="w-28">รหัส</TableHead>
                    <TableHead className="w-64">รายการ</TableHead>
                    <TableHead className="w-28 text-right">ยอดยกมา</TableHead>
                    <TableHead className="w-24 text-right">ขาย</TableHead>
                    <TableHead className="w-24 text-right">คืน</TableHead>
                    <TableHead className="w-24 text-right">เสีย</TableHead>
                    <TableHead className="w-32 text-right">คงเหลือ</TableHead>
                    <TableHead className="w-28 text-right">ยอดขาย</TableHead>
                    <TableHead className="w-24 text-center">Validate</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedRows.length === 0 && (
                    <TableRow>
                      <TableCell className="py-10 text-center text-neutral-500" colSpan={11}>
                        ยังไม่มีรายการยอดขาย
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
                      <TableCell className="font-medium">
                        <span className="block truncate">{row.product.code}</span>
                      </TableCell>
                      <TableCell>
                        <span className="block max-w-60 truncate">{row.product.name}</span>
                      </TableCell>
                      {(["loaded_qty", "sold_qty", "return_qty", "waste_qty"] as const).map(
                        (key) => (
                          <TableCell key={key}>
                            {key === "loaded_qty" ? (
                              <div className="text-right text-sm font-medium text-neutral-950">
                                {formatProductQty(row.product, row.loadedBaseQty)}
                              </div>
                            ) : (
                              <Input
                                className="h-9 text-right"
                                min="0"
                                onChange={(event) =>
                                  updateTableRow(row.product.documentId, key, event.target.value)
                                }
                                type="number"
                                value={rows[row.product.documentId]?.[key] ?? ""}
                              />
                            )}
                          </TableCell>
                        ),
                      )}
                      <TableCell className="text-right text-sm font-medium text-neutral-950">
                        {formatProductQty(row.product, row.remainQty)}
                      </TableCell>
                      <TableCell className="text-right font-medium text-neutral-950">
                        ฿{row.revenue.toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <span
                          className={
                            row.valid
                              ? "mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-green-50 text-green-700"
                              : "mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-red-50 text-red-700"
                          }
                        >
                          {row.valid ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                        </span>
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
                <div className="grid gap-1 text-right">
                  <div>
                    <span className="font-medium text-neutral-600">สรุปยอดต่อวัน</span>
                    <span className="ml-4 min-w-20 border-b border-neutral-300 pb-1 text-base font-semibold text-neutral-950">
                      {totalSold.toLocaleString()} หน่วยหลัก
                    </span>
                  </div>
                  <div className="text-neutral-600">
                    ยอดขายรวม{" "}
                    <span className="font-semibold text-neutral-950">
                      ฿{totalRevenue.toLocaleString()}
                    </span>
                  </div>
                </div>
                {documentError && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-right text-sm text-red-700">
                    {documentError}
                  </div>
                )}
                {hasInvalidRows && !documentError && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-right text-sm text-red-700">
                    มีรายการที่ขาย/คืน/เสีย มากกว่ายอดยกมา กรุณาแก้ไขก่อนบันทึก
                  </div>
                )}
                <Button
                  className="w-full sm:w-auto sm:min-w-48"
                  disabled={saving || !hasFormOptions}
                  type="submit"
                >
                  <ReceiptText className="h-4 w-4" />
                  {saving ? "กำลังบันทึก..." : "บันทึก"}
                </Button>
              </div>
            </Card>

            <Card className="self-start p-4">
              <div className="grid gap-4">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                  <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                    ชื่อสินค้า
                    <Input disabled value={draftProduct?.name ?? ""} />
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                    ยอดยกมา
                    <Input
                      disabled
                      placeholder="0"
                      value={
                        draftProduct
                          ? formatProductQty(
                              draftProduct,
                              toBaseQty(
                                draftProduct,
                                toNumber(draftRow.loaded_qty),
                                draftProduct.load_unit || getPrimaryUnit(draftProduct),
                              ),
                            )
                          : ""
                      }
                    />
                  </label>
                </div>
                <div className="rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-600">
                  ยอดยกมาดึงจากยอดคงเหลือของวันก่อนหน้า ตามวันที่และรถที่เลือก
                </div>
                <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
                  <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                    ขาย ({draftProduct ? getPrimaryUnit(draftProduct) : "หน่วยหลัก"})
                    <Input
                      min="0"
                      onChange={(event) => updateDraftRow("sold_qty", event.target.value)}
                      placeholder="0"
                      type="number"
                      value={draftRow.sold_qty}
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                    คืน ({draftProduct ? getBaseUnit(draftProduct) : "หน่วยย่อย"})
                    <Input
                      min="0"
                      onChange={(event) => updateDraftRow("return_qty", event.target.value)}
                      placeholder="0"
                      type="number"
                      value={draftRow.return_qty}
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                    เสีย ({draftProduct ? getBaseUnit(draftProduct) : "หน่วยย่อย"})
                    <Input
                      min="0"
                      onChange={(event) => updateDraftRow("waste_qty", event.target.value)}
                      placeholder="0"
                      type="number"
                      value={draftRow.waste_qty}
                    />
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-[1fr_120px] sm:items-end xl:grid-cols-1">
                  <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                    หน่วย
                    <Input
                      disabled
                      value={
                        draftProduct
                          ? `${getPrimaryUnit(draftProduct)} / ${getBaseUnit(draftProduct)}`
                          : ""
                      }
                    />
                  </label>
                  <div className="text-sm">
                    <div className="text-neutral-500">ยอดขาย</div>
                    <div className="mt-2 border-b border-neutral-300 pb-1 text-right font-semibold text-neutral-950">
                      ฿
                      {(
                        toNumber(draftRow.sold_qty) * Number(draftProduct?.price ?? 0)
                      ).toLocaleString()}
                    </div>
                  </div>
                </div>
                {draftProduct && (
                  <div className="rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-600">
                    1 {getPrimaryUnit(draftProduct)} ={" "}
                    {getConversionQty(draftProduct).toLocaleString()} {getBaseUnit(draftProduct)}
                    <div className="mt-1 font-medium text-neutral-900">
                      คงเหลือ{" "}
                      {formatProductQty(
                        draftProduct,
                        toBaseQty(
                          draftProduct,
                          toNumber(draftRow.loaded_qty),
                          draftProduct.load_unit || getPrimaryUnit(draftProduct),
                        ) -
                          toBaseQty(
                            draftProduct,
                            toNumber(draftRow.sold_qty),
                            draftProduct.sale_unit || getPrimaryUnit(draftProduct),
                          ) -
                          toBaseQty(
                            draftProduct,
                            toNumber(draftRow.return_qty),
                            draftProduct.return_unit || getBaseUnit(draftProduct),
                          ) -
                          toBaseQty(
                            draftProduct,
                            toNumber(draftRow.waste_qty),
                            draftProduct.damage_unit || getBaseUnit(draftProduct),
                          ),
                      )}
                    </div>
                  </div>
                )}
                {itemError && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {itemError}
                  </div>
                )}
                <Button onClick={handleAddDraftItem}>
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
            <h3 className="text-sm font-semibold text-neutral-950">ประวัติรายการยอดขาย</h3>
            <Button
              disabled={filteredEntries.length === 0}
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
                  <TableHead className="text-right">ยอดขายรวม</TableHead>
                  <TableHead className="w-24 text-right">จัดการ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedEntries.length === 0 && (
                  <TableRow>
                    <TableCell className="py-8 text-center text-neutral-500" colSpan={6}>
                      ไม่พบรายการยอดขาย
                    </TableCell>
                  </TableRow>
                )}
                {paginatedEntries.map((entry) => (
                  <TableRow key={entry.documentId}>
                    <TableCell>{entry.sales_date}</TableCell>
                    <TableCell>
                      {entry.van ? `${entry.van.code} / ${entry.van.plate_no}` : "-"}
                    </TableCell>
                    <TableCell>{entry.employee?.name ?? "-"}</TableCell>
                    <TableCell className="text-right">
                      {(entry.items?.length ?? 0).toLocaleString()} รายการ
                    </TableCell>
                    <TableCell className="text-right">
                      ฿{getEntryRevenue(entry).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          aria-label="แก้ไขรายการยอดขาย"
                          className="h-8 w-8 px-0"
                          disabled={entry.status === "CANCELLED"}
                          onClick={() => handleEditEntry(entry)}
                          title={
                            entry.status === "CANCELLED"
                              ? "รายการถูกยกเลิกแล้ว"
                              : "แก้ไขรายการ"
                          }
                          variant="ghost"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          aria-label="ยกเลิกรายการยอดขาย"
                          className="h-8 w-8 px-0 text-neutral-500 hover:text-red-600"
                          disabled={entry.status === "CANCELLED"}
                          onClick={() => setCancellingEntry(entry)}
                          title={
                            entry.status === "CANCELLED"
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
                {filteredEntries.length === 0 ? 0 : (historyPage - 1) * HISTORY_PAGE_SIZE + 1}
                -{Math.min(historyPage * HISTORY_PAGE_SIZE, filteredEntries.length)} จาก{" "}
                {filteredEntries.length.toLocaleString()} รายการ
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

      {editingEntryId && (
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
              <h2 className="font-semibold text-neutral-950">แก้ไขรายการยอดขาย</h2>
              <div className="flex items-center gap-1">
                <Button
                  disabled={editingSelectedRows.length === 0}
                  onClick={handleExportEditingEntry}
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
                    onChange={setEditingSalesDate}
                    value={editingSalesDate}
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
                {editingSelectedRows.length === 0 && (
                  <div className="rounded-md border border-neutral-200 px-3 py-6 text-center text-sm text-neutral-500">
                    ไม่มีสินค้าในเอกสาร
                  </div>
                )}
                {editingSelectedRows.map((row) => (
                  <Card className="grid gap-3 p-3" key={row.product.documentId}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-neutral-950">
                          {row.product.code} - {row.product.name}
                        </div>
                        <div className="mt-1 text-xs text-neutral-500">
                          ยอดยกมา {formatProductQty(row.product, row.loadedBaseQty)}
                        </div>
                      </div>
                      <Button
                        aria-label={`ลบ ${row.product.name}`}
                        className="h-8 w-8 shrink-0 px-0 text-neutral-500 hover:text-red-600"
                        onClick={() => removeEditingRow(row.product.documentId)}
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {(["sold_qty", "return_qty", "waste_qty"] as const).map((key) => (
                        <label
                          className="grid gap-1.5 text-xs font-medium text-neutral-600"
                          key={key}
                        >
                          {key === "sold_qty"
                            ? `ขาย (${getPrimaryUnit(row.product)})`
                            : key === "return_qty"
                              ? `คืน (${getBaseUnit(row.product)})`
                              : `เสีย (${getBaseUnit(row.product)})`}
                          <Input
                            className="text-right"
                            min="0"
                            onChange={(event) =>
                              updateEditingRow(row.product.documentId, key, event.target.value)
                            }
                            type="number"
                            value={editingRows[row.product.documentId]?.[key] ?? ""}
                          />
                        </label>
                      ))}
                    </div>
                    <div
                      className={
                        row.valid
                          ? "text-right text-xs font-medium text-green-700"
                          : "text-right text-xs font-medium text-red-700"
                      }
                    >
                      คงเหลือ {formatProductQty(row.product, row.remainQty)}
                    </div>
                  </Card>
                ))}
              </div>

              {editError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {editError}
                </div>
              )}
              {hasInvalidEditingRows && !editError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  มีรายการที่ขาย/คืน/เสีย มากกว่ายอดยกมา กรุณาแก้ไขก่อนบันทึก
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-neutral-200 bg-neutral-50 px-5 py-4">
              <Button onClick={closeEditDrawer} type="button" variant="outline">
                ยกเลิก
              </Button>
              <Button disabled={saving} type="submit">
                <ReceiptText className="h-4 w-4" />
                {saving ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
              </Button>
            </div>
          </form>
        </div>
      )}

      <Modal
        onClose={() => setCancellingEntry(null)}
        open={Boolean(cancellingEntry)}
        title="ยกเลิกรายการยอดขาย"
      >
        <div className="grid gap-4">
          <p className="text-sm text-neutral-700">
            ต้องการยกเลิกรายการยอดขายวันที่ {cancellingEntry?.sales_date} รถ{" "}
            {cancellingEntry?.van?.code ?? "-"} เซลส์{" "}
            {cancellingEntry?.employee?.name ?? "-"} หรือไม่?
          </p>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setCancellingEntry(null)} variant="outline">
              กลับ
            </Button>
            <Button disabled={saving} onClick={handleCancelEntry}>
              <Trash2 className="h-4 w-4" />
              {saving ? "กำลังยกเลิก..." : "ยืนยันยกเลิกรายการ"}
            </Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}
