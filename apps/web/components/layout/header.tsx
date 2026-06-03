"use client";

import { useRef } from "react";
import { LogOut, Menu } from "lucide-react";
import type { AuthUser } from "@stock-management/api-client";
import { cn } from "@/lib/utils";
import { clearAuthSession } from "@/lib/auth-session";
import { canAccessSection, roleLabels } from "@/lib/role-permissions";
import { navItems } from "./sidebar";
import type { SectionId } from "@/types";
import type { AppRole } from "@stock-management/types";

interface HeaderProps {
  activeSection: SectionId;
  user: AuthUser;
  role?: AppRole;
}

export function Header({ activeSection, user, role }: HeaderProps) {
  const mobileMenuRef = useRef<HTMLDetailsElement>(null);
  const visibleItems = role
    ? navItems.filter((item) => canAccessSection(role, item.id))
    : navItems;

  const closeMenu = () => {
    mobileMenuRef.current?.removeAttribute("open");
  };

  const logout = () => {
    clearAuthSession();
    window.location.replace("/login");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white">
      <div className="flex h-14 items-center justify-between gap-3 px-4 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <details className="lg:hidden" ref={mobileMenuRef}>
            <summary
              aria-label="เปิดเมนู"
              className="grid h-10 w-10 shrink-0 cursor-pointer list-none place-items-center rounded-md border border-neutral-200 bg-white text-neutral-900 shadow-sm [&::-webkit-details-marker]:hidden"
            >
              <Menu className="h-5 w-5" />
            </summary>
            <div className="fixed left-0 right-0 top-14 z-50 border-t border-neutral-200 bg-white p-3 shadow-lg">
              <nav className="grid gap-1">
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
                      onClick={closeMenu}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </a>
                  );
                })}
              </nav>
            </div>
          </details>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-neutral-950">Van Stock</div>
            <div className="truncate text-xs text-neutral-500">
              ระบบจัดการรถขายและสต็อกสินค้า
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <div className="text-sm font-medium text-neutral-800">{user.username}</div>
            <div className="text-xs text-neutral-500">{user.email}</div>
          </div>
          {role ? (
            <div className="hidden rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-700 sm:block">
              {roleLabels[role]}
            </div>
          ) : null}
          <button
            aria-label="ออกจากระบบ"
            className="grid h-9 w-9 place-items-center rounded-md border border-neutral-200 bg-white text-neutral-600 shadow-sm hover:bg-neutral-50 hover:text-neutral-950"
            onClick={logout}
            title="ออกจากระบบ"
            type="button"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="hidden border-t border-neutral-100 px-4 py-2 md:block lg:hidden">
        <div className="flex gap-1 overflow-x-auto">
          {visibleItems.map((item) => (
            <a
              className={cn(
                "flex h-8 shrink-0 items-center rounded-md px-3 text-xs font-medium text-neutral-600 hover:bg-neutral-100",
                activeSection === item.id && "bg-neutral-100 text-neutral-950",
              )}
              href={item.href}
              key={item.id}
              onClick={closeMenu}
            >
              {item.label}
            </a>
          ))}
        </div>
      </div>
    </header>
  );
}
