"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, PackageCheck, Truck, Wallet } from "lucide-react";
import { strapiClient } from "@stock-management/api-client";
import type { Product, SalesEntry, Van } from "@stock-management/types";
import { Card, CardContent } from "@/components/ui/card";
import { formatProductQty, getConversionQty, getPrimaryUnit } from "@/modules/products/product-units";

type TopProduct = {
  code: string;
  name: string;
  soldPrimaryQty: number;
  unit: string;
  revenue: number;
};

type StockRow = {
  code: string;
  name: string;
  remainQty: string;
  isLow: boolean;
};

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function DashboardModule() {
  const [salesEntries, setSalesEntries] = useState<SalesEntry[]>([]);
  const [vans, setVans] = useState<Van[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [date, setDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const revenueByVan = new Map<string, number>();
    const productMap = new Map<string, TopProduct>();
    const stockMap = new Map<string, { product: Product; remainQty: number }>();

    for (const entry of salesEntries) {
      const vanCode = entry.van?.code ?? "-";
      let entryRevenue = 0;

      for (const item of entry.items ?? []) {
        const product = item.product;

        if (!product) {
          continue;
        }

        const conversionQty = getConversionQty(product);
        const soldPrimaryQty = Number(item.sold_qty ?? 0) / conversionQty;
        const revenue = soldPrimaryQty * Number(product.price ?? 0);
        const currentProduct = productMap.get(product.documentId) ?? {
          code: product.code,
          name: product.name,
          soldPrimaryQty: 0,
          unit: getPrimaryUnit(product),
          revenue: 0,
        };

        currentProduct.soldPrimaryQty += soldPrimaryQty;
        currentProduct.revenue += revenue;
        productMap.set(product.documentId, currentProduct);
        stockMap.set(product.documentId, {
          product,
          remainQty: Number(item.remain_qty ?? 0),
        });
        entryRevenue += revenue;
      }

      revenueByVan.set(vanCode, (revenueByVan.get(vanCode) ?? 0) + entryRevenue);
    }

    const totalRevenue = Array.from(revenueByVan.values()).reduce(
      (total, revenue) => total + revenue,
      0,
    );
    const topVan = Array.from(revenueByVan.entries()).sort((a, b) => b[1] - a[1])[0];
    const topProduct = Array.from(productMap.values()).sort((a, b) => b.revenue - a.revenue)[0];
    const lowStockRows: StockRow[] = Array.from(stockMap.values())
      .map(({ product, remainQty }) => ({
        code: product.code,
        name: product.name,
        remainQty: formatProductQty(product, remainQty),
        isLow: remainQty <= getConversionQty(product),
      }))
      .sort((a, b) => Number(b.isLow) - Number(a.isLow))
      .slice(0, 5);

    return {
      activeVanCount: revenueByVan.size,
      lowStockCount: Array.from(stockMap.values()).filter(
        ({ product, remainQty }) => remainQty <= getConversionQty(product),
      ).length,
      lowStockRows,
      topProducts: Array.from(productMap.values()).sort((a, b) => b.revenue - a.revenue),
      topProduct,
      topVan,
      totalRevenue,
    };
  }, [salesEntries]);

  async function loadDashboard(targetDate: string) {
    setLoading(true);
    setError(null);

    try {
      const [salesData, vanData, productData] = await Promise.all([
        strapiClient.getSalesEntries({
          filters: {
            sales_date: { $eq: targetDate },
            status: { $ne: "CANCELLED" },
          },
          sort: ["sales_date:desc", "createdAt:desc"],
          pagination: { pageSize: 100 },
          populate: {
            van: true,
            employee: true,
            items: { populate: { product: true } },
          },
        }),
        strapiClient.getVans({
          filters: { active: { $eq: true } },
          sort: ["code:asc"],
          pagination: { pageSize: 100 },
        }),
        strapiClient.getProducts({
          filters: { active: { $eq: true } },
          sort: ["code:asc"],
          pagination: { pageSize: 100 },
        }),
      ]);

      setSalesEntries(salesData);
      setVans(vanData);
      setProducts(productData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลด Dashboard ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const currentDate = today();

    setDate(currentDate);
    void loadDashboard(currentDate);
  }, []);

  const cards = [
    {
      helper: `จากรถขาย ${metrics.activeVanCount.toLocaleString()} คัน`,
      icon: Wallet,
      title: "ยอดขายวันนี้",
      value: `฿${metrics.totalRevenue.toLocaleString()}`,
    },
    {
      helper: metrics.topVan ? `ยอดขาย ฿${metrics.topVan[1].toLocaleString()}` : "ยังไม่มียอดขาย",
      icon: Truck,
      title: "รถขายดีที่สุด",
      value: metrics.topVan?.[0] ?? "-",
    },
    {
      helper: metrics.topProduct
        ? `ขายแล้ว ${metrics.topProduct.soldPrimaryQty.toLocaleString()} ${metrics.topProduct.unit}`
        : "ยังไม่มียอดขาย",
      icon: PackageCheck,
      title: "สินค้าขายดี",
      value: metrics.topProduct?.name ?? "-",
    },
    {
      helper: `จากสินค้า active ${products.length.toLocaleString()} รายการ`,
      icon: AlertTriangle,
      title: "สินค้าใกล้หมด",
      value: `${metrics.lowStockCount.toLocaleString()} รายการ`,
    },
  ];

  return (
    <section className="grid gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-950">Dashboard</h1>
          <p className="mt-1 text-sm text-neutral-500">
            ภาพรวมการขายและสถานะสต็อกรถขายประจำวันที่ {date || "-"}
          </p>
        </div>
        <div className="text-sm text-neutral-500">รถ active {vans.length.toLocaleString()} คัน</div>
      </div>

      {loading && <div className="p-4 text-sm text-neutral-500">กำลังโหลดข้อมูล...</div>}
      {error && <div className="p-4 text-sm text-red-600">{error}</div>}

      {!loading && !error && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map((card) => {
              const Icon = card.icon;

              return (
                <Card key={card.title}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-neutral-500">{card.title}</p>
                        <p className="mt-2 truncate text-2xl font-semibold text-neutral-950">
                          {card.value}
                        </p>
                        <p className="mt-1 text-sm text-neutral-500">{card.helper}</p>
                      </div>
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-neutral-100 text-neutral-700">
                        <Icon className="h-5 w-5" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardContent className="p-4">
                <h2 className="text-base font-semibold text-neutral-950">สินค้าขายวันนี้</h2>
                <div className="mt-4 grid gap-3">
                  {metrics.topProducts.length === 0 && (
                    <div className="text-sm text-neutral-500">ยังไม่มียอดขายวันนี้</div>
                  )}
                  {metrics.topProducts.slice(0, 5).map((item) => (
                      <div
                        className="flex items-center justify-between gap-4 border-b border-neutral-100 pb-3 text-sm last:border-0 last:pb-0"
                        key={item.code}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-neutral-700">{item.name}</div>
                          <div className="text-xs text-neutral-500">
                            {item.soldPrimaryQty.toLocaleString()} {item.unit}
                          </div>
                        </div>
                        <span className="font-medium text-neutral-950">
                          ฿{item.revenue.toLocaleString()}
                        </span>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <h2 className="text-base font-semibold text-neutral-950">ตรวจสต็อกขาย</h2>
                <div className="mt-4 grid gap-3">
                  {metrics.lowStockRows.length === 0 && (
                    <div className="text-sm text-neutral-500">ยังไม่มีรายการคงเหลือวันนี้</div>
                  )}
                  {metrics.lowStockRows.map((item) => (
                    <div
                      className="flex items-center justify-between gap-4 border-b border-neutral-100 pb-3 text-sm last:border-0 last:pb-0"
                      key={item.code}
                    >
                      <span className="min-w-0 truncate text-neutral-600">{item.name}</span>
                      <span className={item.isLow ? "text-red-600" : "text-green-700"}>
                        เหลือ {item.remainQty}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </section>
  );
}
