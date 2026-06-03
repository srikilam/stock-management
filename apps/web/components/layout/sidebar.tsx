"use client";

import {
  BarChart3,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Package,
  Truck,
  Users,
} from "lucide-react";
import type { AppRole } from "@stock-management/types";
import { cn } from "@/lib/utils";
import { canAccessSection } from "@/lib/role-permissions";
import type { NavItem, SectionId } from "@/types";

const navItems: NavItem[] = [
  { id: "dashboard", label: "แดชบอร์ด", icon: LayoutDashboard, href: "/" },
  { id: "load-stock", label: "โหลดสินค้าเข้ารถ", icon: Boxes, href: "/load-stock" },
  { id: "sales", label: "ยอดขาย", icon: ClipboardList, href: "/sales" },
  { id: "products", label: "สินค้า", icon: Package, href: "/products" },
  { id: "employees", label: "เซลส์", icon: Users, href: "/employees" },
  { id: "vans", label: "รถสินค้า", icon: Truck, href: "/vans" },
  { id: "reports", label: "รายงาน", icon: BarChart3, href: "/reports" },
];

interface SidebarProps {
  activeSection: SectionId;
  role?: AppRole;
}

export function Sidebar({ activeSection, role }: SidebarProps) {
  const visibleItems = navItems.filter((item) => canAccessSection(role, item.id));

  return (
    <aside className="hidden w-64 shrink-0 border-r border-neutral-200 bg-white lg:block">
      <div className="border-b border-neutral-200 px-5 py-4">
        <div className="text-sm font-semibold text-neutral-950">Van Stock</div>
        <div className="mt-1 text-xs text-neutral-500">Management Console</div>
      </div>
      <nav className="grid gap-1 p-3">
        {visibleItems.map((item) => {
          const Icon = item.icon;

          return (
            <a
              className={cn(
                "flex h-10 items-center gap-3 rounded-md px-3 text-left text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950",
                activeSection === item.id &&
                  "bg-neutral-100 text-neutral-950",
              )}
              href={item.href}
              key={item.id}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </a>
          );
        })}
      </nav>
    </aside>
  );
}

export { navItems };
