"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SakugaButton } from "@/components/SakugaVfx";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Đăng nhập thất bại.");
        return;
      }
      router.push(data.user.role === "ADMIN" && redirect === "/" ? "/admin" : redirect);
      router.refresh();
    } catch {
      setError("Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="enter mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="sheet p-8">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Đăng nhập</h1>
        <p className="mt-2 text-sm text-ink-2">
          Để đặt vé và xem lại vé QR đã mua.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="field-1" className="block text-sm text-ink-2">
              Email
            </label>
            <input id="field-1"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="mt-1.5 w-full rounded-md border border-rule-strong bg-paper-hi px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-pencil focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="field-2" className="block text-sm text-ink-2">
              Mật khẩu
            </label>
            <input id="field-2"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-md border border-rule-strong bg-paper-hi px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-pencil focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-md border border-key/40 bg-key/5 px-3 py-2 text-sm text-ink">
              {error}
            </p>
          )}

          <SakugaButton
            type="submit"
            disabled={loading}
            className="w-full cursor-pointer rounded-md bg-ink py-3 text-sm font-medium text-paper-hi transition-colors hover:bg-ink-2 disabled:opacity-50"
          >
            {loading ? "Đang xác thực..." : "Đăng nhập"}
          </SakugaButton>
        </form>

        <p className="mt-6 text-center text-xs text-ink-2">
          Chưa có tài khoản?{" "}
          <Link href="/register" className="text-ink underline hover:text-key">
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[75vh]" />}>
      <LoginForm />
    </Suspense>
  );
}
