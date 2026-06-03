"use client";

import { useEffect, useState } from "react";
import { strapiClient, type AuthUser } from "@stock-management/api-client";
import { clearAuthSession, hasAuthToken, saveAuthUser } from "@/lib/auth-session";

interface AuthGuardProps {
  children: (user: AuthUser) => React.ReactNode;
}

export function AuthGuard({ children }: AuthGuardProps) {
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    if (!hasAuthToken()) {
      window.location.replace("/login");
      return;
    }

    strapiClient
      .getCurrentUser()
      .then((currentUser) => {
        saveAuthUser(currentUser);
        setUser(currentUser);
      })
      .catch(() => {
        clearAuthSession();
        window.location.replace("/login");
      });
  }, []);

  if (!user) {
    return (
      <div className="grid min-h-screen place-items-center bg-neutral-50">
        <div className="text-sm text-neutral-500">กำลังตรวจสอบการเข้าสู่ระบบ...</div>
      </div>
    );
  }

  return children(user);
}
