"use client";

import { AuthGuard } from "@/components/auth/auth-guard";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import type { SectionId } from "@/types";

interface AppShellProps {
  activeSection: SectionId;
  children: React.ReactNode;
}

export function AppShell({ activeSection, children }: AppShellProps) {
  return (
    <AuthGuard>
      {(user) => (
        <div className="flex min-h-screen bg-neutral-50 text-neutral-950">
          <Sidebar activeSection={activeSection} />
          <div className="flex min-w-0 flex-1 flex-col">
            <Header activeSection={activeSection} user={user} />
            <main className="flex-1 p-4 lg:p-6">{children}</main>
          </div>
        </div>
      )}
    </AuthGuard>
  );
}
