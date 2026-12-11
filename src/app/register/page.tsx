"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SakugaButton } from "@/components/SakugaVfx";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Đăng ký thất bại.");
        return;
      }
      router.push("/");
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
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Tạo tài khoản</h1>
        <p className="mt-2 text-sm text-ink-2">
          Lưu vé điện tử và đặt vé nhanh hơn ở lần sau.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="field-1" className="block text-sm text-ink-2">
              Họ và tên
            </label>
            <input id="field-1"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nguyễn Văn A"
              className="mt-1.5 w-full rounded-md border border-rule-strong bg-paper-hi px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-pencil focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="field-2" className="block text-sm text-ink-2">
              Email
            </label>
            <input id="field-2"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="mt-1.5 w-full rounded-md border border-rule-strong bg-paper-hi px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-pencil focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="field-3" className="block text-sm text-ink-2">
              Số điện thoại
            </label>
            <input id="field-3"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="090xxxxxxx"
              className="mt-1.5 w-full rounded-md border border-rule-strong bg-paper-hi px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-pencil focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="field-4" className="block text-sm text-ink-2">
              Mật khẩu
            </label>
            <input id="field-4"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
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
            {loading ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
          </SakugaButton>
        </form>

        <p className="mt-6 text-center text-xs text-ink-2">
          Đã có tài khoản?{" "}
          <Link href="/login" className="text-ink underline hover:text-key">
            Đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
}
