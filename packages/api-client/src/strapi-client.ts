import type {
  AppRole,
  Employee,
  LoadStock,
  LoadStockItem,
  Product,
  SalesEntry,
  SalesEntryItem,
  TransactionStatus,
  Van,
} from "@stock-management/types";

type Primitive = string | number | boolean;
type QueryValue = Primitive | Primitive[] | QueryParams | QueryParams[];
export interface QueryParams {
  [key: string]: QueryValue | null | undefined;
}

type StrapiResponse<T> = {
  data: T;
  error?: {
    status?: number;
    name?: string;
    message?: string;
  };
};

type ApiClientOptions = {
  baseUrl?: string;
  token?: string;
};

export type AuthUser = {
  id: number;
  documentId?: string;
  username: string;
  email: string;
  app_role?: AppRole;
};

export type AuthSession = {
  jwt: string;
  user: AuthUser;
};

export const AUTH_TOKEN_STORAGE_KEY = "van-stock-auth-token";
export const AUTH_USER_STORAGE_KEY = "van-stock-auth-user";

export type CreateProductInput = Pick<Product, "code" | "name" | "unit"> & {
  package_size?: string;
  primary_unit?: string;
  base_unit?: string;
  conversion_qty?: number;
  load_unit?: string;
  sale_unit?: string;
  return_unit?: string;
  damage_unit?: string;
  price: number;
  active?: boolean;
};

export type CreateVanInput = Pick<Van, "code" | "plate_no"> & {
  active?: boolean;
};

export type CreateEmployeeInput = Pick<Employee, "code" | "name"> & {
  position?: string;
  default_van?: string | null;
  active?: boolean;
};

export type CreateLoadStockInput = {
  document_no: string;
  load_date: string;
  status?: TransactionStatus;
  van: string;
  employee: string;
};

export type CreateLoadStockItemInput = {
  load_stock: string;
  product: string;
  qty: number;
};

export type CreateSalesEntryInput = {
  document_no: string;
  sales_date: string;
  status?: TransactionStatus;
  van: string;
  employee: string;
};

export type CreateSalesEntryItemInput = {
  sales_entry: string;
  product: string;
  loaded_qty: number;
  sold_qty: number;
  return_qty: number;
  waste_qty?: number;
  remain_qty: number;
};

const DEFAULT_API_URL = "http://localhost:1337";

function getBaseUrl(baseUrl?: string) {
  return (
    baseUrl ??
    process.env.NEXT_PUBLIC_API_URL ??
    process.env.API_URL ??
    DEFAULT_API_URL
  ).replace(/\/$/, "");
}

function appendQuery(
  searchParams: URLSearchParams,
  key: string,
  value: QueryValue | null | undefined,
) {
  if (value === undefined || value === null || value === "") {
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => appendQuery(searchParams, `${key}[${index}]`, item));
    return;
  }

  if (typeof value === "object") {
    Object.entries(value).forEach(([childKey, childValue]) => {
      appendQuery(searchParams, `${key}[${childKey}]`, childValue);
    });
    return;
  }

  searchParams.set(key, String(value));
}

export function buildQueryString(params?: QueryParams) {
  if (!params) {
    return "";
  }

  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => appendQuery(searchParams, key, value));
  const queryString = searchParams.toString();

  return queryString ? `?${queryString}` : "";
}

function normalizeEntity<T>(entity: unknown): T {
  if (!entity || typeof entity !== "object") {
    return entity as T;
  }

  const record = entity as Record<string, unknown>;
  const attributes = record.attributes;

  if (attributes && typeof attributes === "object") {
    return {
      ...record,
      ...(attributes as Record<string, unknown>),
    } as T;
  }

  return record as T;
}

export function normalizeStrapiResponse<T>(payload: unknown): T {
  const body = payload as StrapiResponse<unknown>;
  const data = body && typeof body === "object" && "data" in body ? body.data : payload;

  if (Array.isArray(data)) {
    return data.map((item) => normalizeEntity(item)) as T;
  }

  return normalizeEntity(data) as T;
}

export function createStrapiClient(options: ApiClientOptions = {}) {
  const baseUrl = getBaseUrl(options.baseUrl);

  function getToken() {
    if (options.token) {
      return options.token;
    }

    if (typeof window === "undefined") {
      return undefined;
    }

    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ?? undefined;
  }

  async function request<T>(
    path: string,
    init: RequestInit = {},
    params?: QueryParams,
  ): Promise<T> {
    const token = getToken();
    const response = await fetch(`${baseUrl}${path}${buildQueryString(params)}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      const strapiError = (payload as StrapiResponse<unknown> | null)?.error;
      const message =
        strapiError?.message ??
        `Strapi request failed with status ${response.status}`;
      throw new Error(message);
    }

    return normalizeStrapiResponse<T>(payload);
  }

  function get<T>(path: string, params?: QueryParams, init?: RequestInit) {
    return request<T>(path, { method: "GET", ...init }, params);
  }

  function post<T>(path: string, data: unknown, init?: RequestInit) {
    return request<T>(path, {
      method: "POST",
      body: JSON.stringify({ data }),
      ...init,
    });
  }

  function put<T>(path: string, data: unknown, init?: RequestInit) {
    return request<T>(path, {
      method: "PUT",
      body: JSON.stringify({ data }),
      ...init,
    });
  }

  function del<T>(path: string, init?: RequestInit) {
    return request<T>(path, { method: "DELETE", ...init });
  }

  function login(identifier: string, password: string) {
    return request<AuthSession>("/api/auth/local", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    });
  }

  return {
    delete: del,
    get,
    getCurrentUser: () => get<AuthUser>("/api/users/me"),
    login,
    post,
    put,
    getProducts: (params?: QueryParams) => get<Product[]>("/api/products", params),
    createProduct: (data: CreateProductInput) => post<Product>("/api/products", data),
    updateProduct: (documentId: string, data: CreateProductInput) =>
      put<Product>(`/api/products/${documentId}`, data),
    getVans: (params?: QueryParams) => get<Van[]>("/api/vans", params),
    createVan: (data: CreateVanInput) => post<Van>("/api/vans", data),
    updateVan: (documentId: string, data: CreateVanInput) =>
      put<Van>(`/api/vans/${documentId}`, data),
    getEmployees: (params?: QueryParams) => get<Employee[]>("/api/employees", params),
    createEmployee: (data: CreateEmployeeInput) =>
      post<Employee>("/api/employees", data),
    updateEmployee: (documentId: string, data: CreateEmployeeInput) =>
      put<Employee>(`/api/employees/${documentId}`, data),
    getLoadStocks: (params?: QueryParams) =>
      get<LoadStock[]>("/api/load-stocks", params),
    createLoadStock: (data: CreateLoadStockInput) =>
      post<LoadStock>("/api/load-stocks", data),
    updateLoadStock: (documentId: string, data: CreateLoadStockInput) =>
      put<LoadStock>(`/api/load-stocks/${documentId}`, data),
    createLoadStockItem: (data: CreateLoadStockItemInput) =>
      post<LoadStockItem>("/api/load-stock-items", data),
    updateLoadStockItem: (documentId: string, data: CreateLoadStockItemInput) =>
      put<LoadStockItem>(`/api/load-stock-items/${documentId}`, data),
    deleteLoadStockItem: (documentId: string) =>
      del<LoadStockItem>(`/api/load-stock-items/${documentId}`),
    getSalesEntries: (params?: QueryParams) =>
      get<SalesEntry[]>("/api/sales-entries", params),
    createSalesEntry: (data: CreateSalesEntryInput) =>
      post<SalesEntry>("/api/sales-entries", data),
    updateSalesEntry: (documentId: string, data: CreateSalesEntryInput) =>
      put<SalesEntry>(`/api/sales-entries/${documentId}`, data),
    createSalesEntryItem: (data: CreateSalesEntryItemInput) =>
      post<SalesEntryItem>("/api/sales-entry-items", data),
    updateSalesEntryItem: (documentId: string, data: CreateSalesEntryItemInput) =>
      put<SalesEntryItem>(`/api/sales-entry-items/${documentId}`, data),
    deleteSalesEntryItem: (documentId: string) =>
      del<SalesEntryItem>(`/api/sales-entry-items/${documentId}`),
  };
}

export const strapiClient = createStrapiClient();
