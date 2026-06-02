import type {
  KpiCard,
  LoadStockRow,
  Product,
  ReportItem,
  SalesItem,
} from "@/types";
import type { Employee, Van } from "@stock-management/types";

export const dashboardCards: KpiCard[] = [
  {
    title: "ยอดขายวันนี้",
    value: "฿48,250",
    helper: "จากรถขาย 6 คัน",
  },
  {
    title: "รถขายดีที่สุด",
    value: "VAN-03",
    helper: "ยอดขาย ฿14,900",
  },
  {
    title: "สินค้าขายดี",
    value: "น้ำดื่ม 600ml",
    helper: "ขายแล้ว 180 แพ็ค",
  },
  {
    title: "สินค้าใกล้หมด",
    value: "12 รายการ",
    helper: "ควรเติมสต็อกวันนี้",
  },
];

export const loadStockItems: LoadStockRow[] = [
  { code: "P-001", name: "น้ำดื่ม 600ml", quantity: 120, additional: 24, unit: "แพ็ค" },
  { code: "P-002", name: "ชาเขียว", quantity: 80, additional: 10, unit: "ลัง" },
  { code: "P-003", name: "กาแฟกระป๋อง", quantity: 64, additional: 0, unit: "ลัง" },
  { code: "P-004", name: "โซดา", quantity: 48, additional: 12, unit: "ลัง" },
];

export const salesItems: SalesItem[] = [
  { name: "น้ำดื่ม 600ml", code: "P-001", opening: 144, sold: 95, returned: 18 },
  { name: "ชาเขียว", code: "P-002", opening: 90, sold: 42, returned: 6 },
  { name: "กาแฟกระป๋อง", code: "P-003", opening: 64, sold: 70, returned: 0 },
  { name: "โซดา", code: "P-004", opening: 60, sold: 24, returned: 8 },
];

export const products: Product[] = [
  { id: 1, documentId: "mock-product-1", code: "P-001", name: "น้ำดื่ม 600ml", price: 45, unit: "แพ็ค", active: true },
  { id: 2, documentId: "mock-product-2", code: "P-002", name: "ชาเขียว", price: 320, unit: "ลัง", active: true },
  { id: 3, documentId: "mock-product-3", code: "P-003", name: "กาแฟกระป๋อง", price: 385, unit: "ลัง", active: true },
  { id: 4, documentId: "mock-product-4", code: "P-004", name: "โซดา", price: 210, unit: "ลัง", active: true },
];

export const employees: Employee[] = [
  { id: 1, documentId: "mock-employee-1", code: "E-001", name: "สมชาย ใจดี", position: "พนักงานขาย", active: true },
  { id: 2, documentId: "mock-employee-2", code: "E-002", name: "วิภา แก้วใส", position: "หัวหน้าคลัง", active: true },
  { id: 3, documentId: "mock-employee-3", code: "E-003", name: "อนันต์ บุญมี", position: "คนขับรถ", active: true },
];

export const vans: Van[] = [
  { id: 1, documentId: "mock-van-1", code: "VAN-01", plate_no: "1กข 2345", active: true },
  { id: 2, documentId: "mock-van-2", code: "VAN-02", plate_no: "2ขค 4567", active: true },
  { id: 3, documentId: "mock-van-3", code: "VAN-03", plate_no: "3คง 7890", active: true },
];

export const reportItems: ReportItem[] = [
  { code: "R-001", product: "น้ำดื่ม 600ml", quantity: 180, revenue: 8100 },
  { code: "R-002", product: "ชาเขียว", quantity: 58, revenue: 18560 },
  { code: "R-003", product: "กาแฟกระป๋อง", quantity: 44, revenue: 16940 },
  { code: "R-004", product: "โซดา", quantity: 32, revenue: 6720 },
];
