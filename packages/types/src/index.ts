export const TRANSACTION_STATUSES = ["DRAFT", "POSTED", "CANCELLED"] as const;
export const APP_ROLES = ["admin", "sales", "driver"] as const;

export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];
export type AppRole = (typeof APP_ROLES)[number];

export type Product = {
  id: number;
  documentId: string;
  code: string;
  name: string;
  unit: string;
  package_size?: string | null;
  primary_unit?: string | null;
  base_unit?: string | null;
  conversion_qty?: number | null;
  load_unit?: string | null;
  sale_unit?: string | null;
  return_unit?: string | null;
  damage_unit?: string | null;
  price: number;
  active: boolean;
};

export type Van = {
  id: number;
  documentId: string;
  code: string;
  plate_no: string;
  assigned_employees?: Employee[];
  active: boolean;
};

export type Employee = {
  id: number;
  documentId: string;
  code: string;
  name: string;
  position?: string | null;
  default_van?: Van | null;
  active: boolean;
};

export type LoadStock = {
  id: number;
  documentId: string;
  document_no: string;
  load_date: string;
  status: TransactionStatus;
  van?: Van | null;
  employee?: Employee | null;
  items?: LoadStockItem[];
};

export type LoadStockItem = {
  id: number;
  documentId: string;
  product?: Product | null;
  qty: number;
};

export type SalesEntry = {
  id: number;
  documentId: string;
  document_no: string;
  sales_date: string;
  status: TransactionStatus;
  van?: Van | null;
  employee?: Employee | null;
  items?: SalesEntryItem[];
};

export type SalesEntryItem = {
  id: number;
  documentId: string;
  product?: Product | null;
  loaded_qty: number;
  sold_qty: number;
  return_qty: number;
  waste_qty?: number;
  remain_qty: number;
};
