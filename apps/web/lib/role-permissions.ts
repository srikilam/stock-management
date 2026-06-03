import type { AppRole } from "@stock-management/types";
import type { SectionId } from "@/types";

export const roleLabels: Record<AppRole, string> = {
  admin: "ผู้ดูแลระบบ",
  sales: "เซลส์",
  driver: "คนขับรถ",
};

export const roleSectionAccess: Record<AppRole, SectionId[]> = {
  admin: ["dashboard", "load-stock", "sales", "products", "employees", "vans", "reports"],
  sales: ["dashboard", "load-stock", "sales", "products", "reports"],
  driver: ["dashboard", "load-stock", "products", "vans"],
};

export function canAccessSection(role: AppRole | undefined, section: SectionId) {
  if (!role) {
    return false;
  }

  return roleSectionAccess[role].includes(section);
}

export function getDefaultSection(role: AppRole | undefined) {
  if (!role) {
    return "/";
  }

  const firstSection = roleSectionAccess[role][0];

  switch (firstSection) {
    case "load-stock":
      return "/load-stock";
    case "sales":
      return "/sales";
    case "products":
      return "/products";
    case "employees":
      return "/employees";
    case "vans":
      return "/vans";
    case "reports":
      return "/reports";
    default:
      return "/";
  }
}
