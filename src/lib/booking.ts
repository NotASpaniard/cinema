import QRCode from "qrcode";
import type { Prisma } from "@prisma/client";

export const HOLD_MS = 5 * 60_000;
export const MAX_SEATS_PER_BOOKING = 8;
export const MAX_COMBO_QUANTITY = 10;
export const PAYMENT_METHODS = ["VNPAY", "MOMO", "ATM"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/**
 * Thanh toán giả lập (`POST /api/bookings/[id]/pay` và thẻ ATM).
 * `ALLOW_MOCK_PAYMENT=true|false` quyết định; không đặt thì chỉ bật ngoài production.
 * Khi tắt, chỉ webhook ngân hàng mới xác nhận được vé.
 */
export function isMockPaymentEnabled(): boolean {
  const flag = process.env.ALLOW_MOCK_PAYMENT?.trim().toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  return process.env.NODE_ENV !== "production";
}

/** Đơn đang chiếm ghế: đã xác nhận, hoặc đang giữ và chưa hết hạn. */
export function activeBookingWhere(now: Date): Prisma.BookingWhereInput {
  return {
    OR: [{ status: "CONFIRMED" }, { status: "PENDING", expiresAt: { gt: now } }],
  };
}

/**
 * Khóa dòng suất chiếu đến hết transaction. Mọi thao tác chiếm ghế của cùng
 * một suất chiếu (đặt vé, xác nhận thanh toán trễ) phải gọi hàm này trước khi
 * kiểm tra ghế trống, để hai yêu cầu đồng thời không cùng thấy ghế còn trống.
 */
export async function lockShowtime(tx: Prisma.TransactionClient, showtimeId: string) {
  await tx.$queryRaw`SELECT id FROM "Showtime" WHERE id = ${showtimeId} FOR UPDATE`;
}

/** Mã đơn dạng FX-XXXXXXXX-XXXX (8 ký tự thời gian base36 + 4 ký tự ngẫu nhiên). */
export function generateBookingCode(): string {
  const time = Date.now().toString(36).toUpperCase().padStart(8, "0").slice(-8);
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, "0");
  return `FX-${time}-${rand}`;
}

/** Nội dung chuyển khoản: mã đơn bỏ dấu gạch. */
export function toTransferContent(bookingCode: string): string {
  return bookingCode.replace(/-/g, "");
}

/**
 * Tìm mã đơn trong nội dung chuyển khoản do ngân hàng gửi về. Ngân hàng có thể
 * bỏ dấu gạch và nối thêm chữ trước hoặc sau mã, nên chỉ lấy đúng 12 ký tự sau "FX".
 */
export function extractBookingCode(text: string): string | null {
  const m = text.toUpperCase().match(/FX-?([A-Z0-9]{8})-?([A-Z0-9]{4})/);
  return m ? `FX-${m[1]}-${m[2]}` : null;
}

type TicketSource = {
  bookingCode: string;
  showtime: {
    startTime: Date;
    movie: { title: string };
    room: { name: string; cinema: { name: string } };
  };
  seats: { seat: { rowLabel: string; seatNumber: number } }[];
};

/** QR trên vé (soát vé tại rạp), lưu vào `Booking.qrData` khi đơn được xác nhận. */
export async function buildTicketQr(booking: TicketSource): Promise<string> {
  const payload = JSON.stringify({
    code: booking.bookingCode,
    movie: booking.showtime.movie.title,
    cinema: booking.showtime.room.cinema.name,
    room: booking.showtime.room.name,
    time: booking.showtime.startTime.toISOString(),
    seats: booking.seats.map((bs) => `${bs.seat.rowLabel}${bs.seat.seatNumber}`).sort(),
  });
  return QRCode.toDataURL(payload, {
    width: 240,
    margin: 1,
    color: { dark: "#232428", light: "#FFFFFF" },
  });
}

/** Phần include đủ để dựng vé và trả về cho client. */
export const bookingTicketInclude = {
  showtime: {
    include: {
      movie: true,
      room: { include: { cinema: true } },
    },
  },
  seats: { include: { seat: true } },
  combos: { include: { combo: true } },
} satisfies Prisma.BookingInclude;
