"use client";

import { useRef } from "react";
import { Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { navItems } from "./sidebar";
import type { SectionId } from "@/types";

interface HeaderProps {
  activeSection: SectionId;
}

export function Header({ activeSection }: HeaderProps) {
  const mobileMenuRef = useRef<HTMLDetailsElement>(null);

  const closeMenu = () => {
    mobileMenuRef.current?.removeAttribute("open");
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
                {navItems.map((item) => {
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
          <div className="grid h-9 w-9 place-items-center rounded-full bg-neutral-200 text-xs font-semibold text-neutral-700">
            VS
          </div>
        </div>
      </div>
      <div className="hidden border-t border-neutral-100 px-4 py-2 md:block lg:hidden">
        <div className="flex gap-1 overflow-x-auto">
          {navItems.map((item) => (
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
