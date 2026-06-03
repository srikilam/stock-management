"use client";

import { useEffect } from "react";
import { AuthGuard } from "@/components/auth/auth-guard";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { canAccessSection, getDefaultSection } from "@/lib/role-permissions";
import type { SectionId } from "@/types";
import type { AuthUser } from "@stock-management/api-client";

interface AppShellProps {
  activeSection: SectionId;
  children: React.ReactNode;
}

export function AppShell({ activeSection, children }: AppShellProps) {
  return (
    <AuthGuard>
      {(user) => (
        <AppShellContent activeSection={activeSection} user={user}>
          {children}
        </AppShellContent>
      )}
    </AuthGuard>
  );
}

function AppShellContent({
  activeSection,
  children,
  user,
}: Readonly<{
  activeSection: SectionId;
  children: React.ReactNode;
  user: AuthUser;
}>) {
  const allowed = canAccessSection(user.app_role, activeSection);

  useEffect(() => {
    if (allowed || !user.app_role) {
      return;
    }

    window.location.replace(getDefaultSection(user.app_role));
  }, [allowed, user.app_role]);

  if (!allowed) {
    return (
      <div className="grid min-h-screen place-items-center bg-neutral-50">
        <div className="text-sm text-neutral-500">คุณไม่มีสิทธิ์เข้าหน้านี้</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-neutral-50 text-neutral-950">
      <Sidebar activeSection={activeSection} role={user.app_role} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header activeSection={activeSection} role={user.app_role} user={user} />
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
