import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { AUTH_COOKIE_NAME, signToken } from "@/lib/auth";
import {
  LIMITS,
  clearHits,
  clientIp,
  hitAndCheck,
  isLimited,
  recordHit,
} from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Vui lòng nhập email và mật khẩu." },
        { status: 400 }
      );
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const emailKey = `login:email:${normalizedEmail}`;
    const ip = clientIp(request);
    const ipKey = ip ? `login:ip:${ip}` : null;
    const tooMany = () =>
      NextResponse.json(
        { error: "Bạn đã đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút." },
        { status: 429 }
      );

    if (ipKey && (await isLimited(ipKey, LIMITS.loginIp))) {
      return tooMany();
    }
    // Ghi lần thử trước khi kiểm tra mật khẩu (xóa đi nếu đăng nhập đúng),
    // để một loạt request song song không cùng lọt qua giới hạn.
    if (await hitAndCheck(emailKey, LIMITS.loginEmail)) {
      return tooMany();
    }

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    const valid = user ? await bcrypt.compare(String(password), user.passwordHash) : false;
    if (!user || !valid) {
      if (ipKey) await recordHit(ipKey);
      return NextResponse.json(
        { error: "Email hoặc mật khẩu không chính xác." },
        { status: 401 }
      );
    }

    await clearHits(emailKey);

    const token = await signToken({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
    });

    res.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { error: "Đăng nhập thất bại. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
