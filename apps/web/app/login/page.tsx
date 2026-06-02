"use client";

import { useEffect, useState, type FormEvent } from "react";
import { LockKeyhole, LogIn } from "lucide-react";
import { strapiClient } from "@stock-management/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hasAuthToken, saveAuthSession } from "@/lib/auth-session";

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (hasAuthToken()) {
      window.location.replace("/");
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const session = await strapiClient.login(identifier.trim(), password);
      saveAuthSession(session);
      window.location.replace("/");
    } catch {
      setError("อีเมล ชื่อผู้ใช้ หรือรหัสผ่านไม่ถูกต้อง");
      setIsSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-neutral-100 p-4">
      <section className="w-full max-w-sm rounded-md border border-neutral-200 bg-white p-6 shadow-sm">
        <div className="mb-6">
          <div className="mb-3 grid h-10 w-10 place-items-center rounded-md bg-neutral-900 text-white">
            <LockKeyhole className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold text-neutral-950">เข้าสู่ระบบ Van Stock</h1>
          <p className="mt-1 text-sm text-neutral-500">กรอกบัญชีผู้ใช้เพื่อจัดการสต็อกสินค้า</p>
        </div>

        <form className="grid gap-4" onSubmit={handleSubmit}>
          <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
            อีเมลหรือชื่อผู้ใช้
            <Input
              autoComplete="username"
              autoFocus
              onChange={(event) => setIdentifier(event.target.value)}
              required
              value={identifier}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
            รหัสผ่าน
            <Input
              autoComplete="current-password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <Button className="mt-1 h-10 w-full" disabled={isSubmitting} type="submit">
            <LogIn className="h-4 w-4" />
            {isSubmitting ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
          </Button>
        </form>
      </section>
    </main>
  );
}
