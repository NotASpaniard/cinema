import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { AUTH_COOKIE_NAME, signToken } from "@/lib/auth";
import { LIMITS, clientIp, isLimited, recordHit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, fullName, phone } = body;

    if (!email || !password || !fullName) {
      return NextResponse.json(
        { error: "Vui lòng điền đầy đủ họ tên, email và mật khẩu." },
        { status: 400 }
      );
    }

    if (String(password).length < 6) {
      return NextResponse.json(
        { error: "Mật khẩu phải có ít nhất 6 ký tự." },
        { status: 400 }
      );
    }

    const ip = clientIp(request);
    const ipKey = ip ? `register:ip:${ip}` : null;
    if (ipKey && (await isLimited(ipKey, LIMITS.registerIp))) {
      return NextResponse.json(
        { error: "Bạn đã tạo quá nhiều tài khoản. Vui lòng thử lại sau." },
        { status: 429 }
      );
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254) {
      return NextResponse.json({ error: "Email không hợp lệ." }, { status: 400 });
    }
    if (String(fullName).trim().length < 2 || String(fullName).length > 100) {
      return NextResponse.json({ error: "Họ tên không hợp lệ." }, { status: 400 });
    }
    if (String(password).length > 72) {
      return NextResponse.json(
        { error: "Mật khẩu tối đa 72 ký tự." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    // Tính cả lần trùng email, để không dò được hàng loạt email đã đăng ký.
    if (ipKey) await recordHit(ipKey);

    if (existing) {
      return NextResponse.json(
        { error: "Email này đã được đăng ký." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        fullName: String(fullName).trim(),
        phone: phone ? String(phone).trim() : null,
      },
    });

    const token = await signToken({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });

    const res = NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
        },
      },
      { status: 201 }
    );

    res.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (error) {
    console.error("POST /api/auth/register error:", error);
    return NextResponse.json(
      { error: "Đăng ký thất bại. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
