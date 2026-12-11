import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Giới hạn tần suất lưu trong database (bảng `RateLimitHit`), nên vẫn đúng khi
 * chạy nhiều instance hoặc serverless. Mỗi "hit" là một lần bị tính (đăng nhập
 * sai, đăng ký); một khóa bị chặn khi số hit trong cửa sổ thời gian đạt giới hạn.
 */
export const LIMITS = {
  loginEmail: { max: 5, windowMs: 15 * 60_000 },
  loginIp: { max: 30, windowMs: 15 * 60_000 },
  registerIp: { max: 10, windowMs: 60 * 60_000 },
} as const;

const LONGEST_WINDOW_MS = Math.max(...Object.values(LIMITS).map((l) => l.windowMs));

/**
 * IP của người gọi theo header của proxy. Trả về null khi không có header
 * (tự host không qua proxy): khi đó bỏ qua giới hạn theo IP, vì mọi request
 * sẽ dồn chung một khóa và vài lần sai có thể khóa đăng nhập của tất cả mọi người.
 */
export function clientIp(request: NextRequest): string | null {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || null;
}

/**
 * Ghi một hit TRƯỚC rồi mới đếm, nên các request song song không cùng lọt qua
 * trước khi kịp ghi. Trả về true nếu đã vượt giới hạn (tính cả hit vừa ghi).
 */
export async function hitAndCheck(
  key: string,
  limit: { max: number; windowMs: number }
): Promise<boolean> {
  await recordHit(key);
  const count = await prisma.rateLimitHit.count({
    where: { key, createdAt: { gt: new Date(Date.now() - limit.windowMs) } },
  });
  return count > limit.max;
}

export async function isLimited(
  key: string,
  limit: { max: number; windowMs: number }
): Promise<boolean> {
  const count = await prisma.rateLimitHit.count({
    where: { key, createdAt: { gt: new Date(Date.now() - limit.windowMs) } },
  });
  return count >= limit.max;
}

export async function recordHit(...keys: string[]): Promise<void> {
  const now = Date.now();
  await prisma.$transaction([
    prisma.rateLimitHit.createMany({ data: keys.map((key) => ({ key })) }),
    // Dọn các hit đã quá mọi cửa sổ để bảng không phình ra.
    prisma.rateLimitHit.deleteMany({
      where: { createdAt: { lt: new Date(now - LONGEST_WINDOW_MS) } },
    }),
  ]);
}

export async function clearHits(key: string): Promise<void> {
  await prisma.rateLimitHit.deleteMany({ where: { key } });
}
