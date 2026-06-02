"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { FileSpreadsheet, Pencil, Plus, Search } from "lucide-react";
import { strapiClient } from "@stock-management/api-client";
import type { Product } from "@stock-management/types";
import { DataTable, type Column } from "@/components/common/data-table";
import { FormInput } from "@/components/common/form-input";
import { Modal } from "@/components/common/modal";
import { PageShell } from "@/components/common/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PAGE_SIZE = 10;

function parseProductUnits(unit: string, packageSize: string) {
  const overrideUnits = unit.split("/");
  const packageMatch = packageSize.match(/^(\d+)?([^/\d]+)?\/([^/]+)$/);

  if (!packageMatch) {
    const primaryUnit = overrideUnits[0]?.trim() || "";
    const baseUnit = overrideUnits[1]?.trim() || primaryUnit;

    return {
      primaryUnit,
      baseUnit,
      conversionQty: 1,
    };
  }

  const [, quantityText, childUnitText, parentUnitText] = packageMatch;
  const conversionQty = Number(quantityText || 1);

  return {
    primaryUnit: parentUnitText.trim(),
    baseUnit: (childUnitText || parentUnitText).trim(),
    conversionQty: Number.isFinite(conversionQty) && conversionQty > 0 ? conversionQty : 1,
  };
}

export function ProductModule() {
  const [open, setOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [productUnit, setProductUnit] = useState("");
  const [packageSize, setPackageSize] = useState("");
  const [primaryUnit, setPrimaryUnit] = useState("");
  const [baseUnit, setBaseUnit] = useState("");
  const [conversionQty, setConversionQty] = useState("1");
  const [loadUnit, setLoadUnit] = useState("");
  const [saleUnit, setSaleUnit] = useState("");
  const [returnUnit, setReturnUnit] = useState("");
  const [damageUnit, setDamageUnit] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const columns: Column<Product>[] = [
    { key: "code", header: "รหัส", cell: (row) => row.code },
    { key: "name", header: "ชื่อสินค้า", cell: (row) => row.name },
    { key: "price", header: "ราคา", cell: (row) => `฿${Number(row.price).toLocaleString()}` },
    { key: "package_size", header: "ขนาดบรรจุ", cell: (row) => row.package_size ?? "-" },
    { key: "unit", header: "หน่วย", cell: (row) => row.unit },
    {
      key: "primary_unit",
      header: "หน่วยหลัก",
      cell: (row) => row.primary_unit ?? "-",
    },
    {
      key: "base_unit",
      header: "หน่วยย่อย",
      cell: (row) => row.base_unit ?? "-",
    },
    {
      key: "conversion_qty",
      header: "ตัวคูณ",
      cell: (row) => Number(row.conversion_qty ?? 1).toLocaleString(),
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
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return products;
    }

    return products.filter((product) =>
      [
        product.code,
        product.name,
        product.unit,
        product.package_size ?? "",
        product.primary_unit ?? "",
        product.base_unit ?? "",
        String(product.conversion_qty ?? ""),
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [products, search]);
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const paginatedProducts = filteredProducts.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  function handleUnitChange(unit: string, nextPackageSize = packageSize) {
    setProductUnit(unit);

    const parsed = parseProductUnits(unit, nextPackageSize);
    setPrimaryUnit(parsed.primaryUnit);
    setBaseUnit(parsed.baseUnit);
    setConversionQty(String(parsed.conversionQty));
    setLoadUnit(parsed.primaryUnit);
    setSaleUnit(parsed.primaryUnit);
    setReturnUnit(parsed.baseUnit);
    setDamageUnit(parsed.baseUnit);
  }

  function handlePackageSizeChange(nextPackageSize: string) {
    setPackageSize(nextPackageSize);
    handleUnitChange(productUnit, nextPackageSize);
  }

  function resetProductForm() {
    setProductUnit("");
    setPackageSize("");
    setPrimaryUnit("");
    setBaseUnit("");
    setConversionQty("1");
    setLoadUnit("");
    setSaleUnit("");
    setReturnUnit("");
    setDamageUnit("");
  }

  async function loadProducts() {
    setLoading(true);
    setError(null);
    try {
      const data = await strapiClient.getProducts({
        sort: ["code:asc"],
        pagination: { pageSize: 100 },
      });
      setProducts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลสินค้าไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProducts();
  }, []);

  function handleOpenCreate() {
    setEditingProduct(null);
    resetProductForm();
    setOpen(true);
  }

  function handleOpenEdit(product: Product) {
    setEditingProduct(product);
    setProductUnit(product.unit);
    setPackageSize(product.package_size ?? "");
    setPrimaryUnit(product.primary_unit ?? "");
    setBaseUnit(product.base_unit ?? "");
    setConversionQty(String(product.conversion_qty ?? 1));
    setLoadUnit(product.load_unit ?? "");
    setSaleUnit(product.sale_unit ?? "");
    setReturnUnit(product.return_unit ?? "");
    setDamageUnit(product.damage_unit ?? "");
    setOpen(true);
  }

  function handleClose() {
    setEditingProduct(null);
    resetProductForm();
    setOpen(false);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    const formData = new FormData(event.currentTarget);

    try {
      const productData = {
        code: String(formData.get("code") ?? "").trim(),
        name: String(formData.get("name") ?? "").trim(),
        price: Number(formData.get("price") ?? 0),
        unit: String(formData.get("unit") ?? "").trim(),
        package_size: String(formData.get("package_size") ?? "").trim(),
        primary_unit: String(formData.get("primary_unit") ?? "").trim(),
        base_unit: String(formData.get("base_unit") ?? "").trim(),
        conversion_qty: Number(formData.get("conversion_qty") ?? 1),
        load_unit: String(formData.get("load_unit") ?? "").trim(),
        sale_unit: String(formData.get("sale_unit") ?? "").trim(),
        return_unit: String(formData.get("return_unit") ?? "").trim(),
        damage_unit: String(formData.get("damage_unit") ?? "").trim(),
        active: String(formData.get("active") ?? "true") === "true",
      };

      if (editingProduct) {
        await strapiClient.updateProduct(editingProduct.documentId, productData);
        setSuccess("แก้ไขสินค้าแล้ว");
      } else {
        await strapiClient.createProduct(productData);
        setSuccess("บันทึกสินค้าแล้ว");
      }
      handleClose();
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกสินค้าไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageShell
        action={
          <div className="flex flex-wrap gap-2">
          <Button onClick={handleOpenCreate}>
              <Plus className="h-4 w-4" />
              เพิ่มสินค้า
            </Button>
            <Button disabled title="ยังไม่เปิดใช้งาน" variant="outline">
              <FileSpreadsheet className="h-4 w-4" />
              import excel
            </Button>
          </div>
        }
        description="ข้อมูลสินค้า ราคา หน่วยขาย และขนาดบรรจุ"
        title="สินค้า"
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
                placeholder="ค้นหารหัส / ชื่อสินค้า / หน่วย / ขนาด"
                value={search}
              />
            </label>
          </div>
        )}
        {!loading && !error && (
          <>
            <DataTable
              columns={columns}
              data={paginatedProducts}
              emptyMessage="ไม่พบสินค้าที่ค้นหา"
            />
            <div className="flex flex-col gap-3 border-t border-neutral-200 px-4 py-3 text-sm text-neutral-600 sm:flex-row sm:items-center sm:justify-between">
              <div>
                แสดง {filteredProducts.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}-
                {Math.min(page * PAGE_SIZE, filteredProducts.length)} จาก{" "}
                {filteredProducts.length.toLocaleString()} รายการ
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
      <Modal
        onClose={handleClose}
        open={open}
        title={editingProduct ? "แก้ไขสินค้า" : "เพิ่มสินค้า"}
      >
        <form className="grid gap-4" key={editingProduct?.documentId ?? "create"} onSubmit={handleSave}>
          <FormInput defaultValue={editingProduct?.code} label="รหัส" name="code" placeholder="P-005" />
          <FormInput defaultValue={editingProduct?.name} label="ชื่อสินค้า" name="name" placeholder="ชื่อสินค้า" />
          <FormInput defaultValue={editingProduct?.price} label="ราคา" name="price" placeholder="0.00" type="number" />
          <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
            หน่วย
            <Input
              name="unit"
              onChange={(event) => handleUnitChange(event.target.value)}
              placeholder="ลัง/ขวด"
              value={productUnit}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
            ขนาดบรรจุ
            <Input
              name="package_size"
              onChange={(event) => handlePackageSizeChange(event.target.value)}
              placeholder="24ขวด/ลัง"
              value={packageSize}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
              หน่วยหลัก
              <Input
                name="primary_unit"
                onChange={(event) => setPrimaryUnit(event.target.value)}
                placeholder="ลัง"
                value={primaryUnit}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
              หน่วยย่อย
              <Input
                name="base_unit"
                onChange={(event) => setBaseUnit(event.target.value)}
                placeholder="ขวด"
                value={baseUnit}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
              ตัวคูณ
              <Input
                min="1"
                name="conversion_qty"
                onChange={(event) => setConversionQty(event.target.value)}
                placeholder="24"
                type="number"
                value={conversionQty}
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
              หน่วยโหลด
              <Input
                name="load_unit"
                onChange={(event) => setLoadUnit(event.target.value)}
                placeholder="ลัง"
                value={loadUnit}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
              หน่วยขาย
              <Input
                name="sale_unit"
                onChange={(event) => setSaleUnit(event.target.value)}
                placeholder="ลัง"
                value={saleUnit}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
              หน่วยคืน
              <Input
                name="return_unit"
                onChange={(event) => setReturnUnit(event.target.value)}
                placeholder="ขวด"
                value={returnUnit}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
              หน่วยเสีย
              <Input
                name="damage_unit"
                onChange={(event) => setDamageUnit(event.target.value)}
                placeholder="ขวด"
                value={damageUnit}
              />
            </label>
          </div>
          <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
            สถานะ
            <select
              className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
              defaultValue={editingProduct?.active === false ? "false" : "true"}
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
