import type { AppRole } from "@stock-management/types";
import type { LucideIcon } from "lucide-react";
export type {
  Employee,
  LoadStock,
  LoadStockItem,
  Product,
  SalesEntry,
  SalesEntryItem,
  TransactionStatus,
  Van,
} from "@stock-management/types";

export type SectionId =
  | "dashboard"
  | "load-stock"
  | "sales"
  | "products"
  | "employees"
  | "vans"
  | "reports";

export interface NavItem {
  id: SectionId;
  label: string;
  icon: LucideIcon;
  href: string;
}

export interface CurrentUser {
  id: number;
  documentId?: string;
  username: string;
  email: string;
  app_role?: AppRole;
}

export interface KpiCard {
  title: string;
  value: string;
  helper: string;
}

export interface LoadStockRow {
  code: string;
  name: string;
  quantity: number;
  additional: number;
  unit: string;
}

export interface SalesItem {
  name: string;
  code: string;
  opening: number;
  sold: number;
  returned: number;
}

export interface ReportItem {
  code: string;
  product: string;
  quantity: number;
  revenue: number;
}
