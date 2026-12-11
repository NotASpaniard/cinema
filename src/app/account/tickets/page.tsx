import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { formatDateVN, formatTimeVN, formatVND } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function MyTicketsPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login?redirect=/account/tickets");
  }

  const bookings = await prisma.booking.findMany({
    where: { userId: session.userId },
    orderBy: { createdAt: "desc" },
    include: {
      showtime: {
        include: {
          movie: true,
          room: { include: { cinema: true } },
        },
      },
      seats: { include: { seat: true } },
      combos: { include: { combo: true } },
    },
  });

  const statusLabel: Record<string, string> = {
    CONFIRMED: "Đã xác nhận",
    PENDING: "Đang giữ ghế",
    CANCELLED: "Đã hủy",
    EXPIRED: "Hết hạn",
  };
  const now = new Date();

  return (
    <div className="enter mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-4xl font-semibold tracking-tight text-ink">Vé của tôi</h1>
      <p className="mt-2 text-sm text-ink-2">{session.fullName}</p>

      {bookings.length === 0 ? (
        <div className="sheet ruled mt-8 px-6 py-12 text-center">
          <p className="text-ink">Bạn chưa đặt vé nào</p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper-hi transition-colors hover:bg-ink-2"
          >
            Xem lịch chiếu hôm nay
          </Link>
        </div>
      ) : (
        <ul className="mt-8 space-y-5">
          {bookings.map((b) => {
            const past = b.showtime.startTime < now;
            return (
              <li key={b.id} className={`sheet grid grid-cols-1 overflow-hidden sm:grid-cols-[1fr_auto] ${past ? "opacity-70" : ""}`}>
                <div className="p-5 sm:p-6">
                  <p className="font-mono text-sm text-ink">
                    {formatTimeVN(b.showtime.startTime)} · {formatDateVN(b.showtime.startTime)}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-semibold leading-tight tracking-tight text-ink">
                    {b.showtime.movie.title}
                  </h2>
                  <p className="mt-1 text-sm text-ink-2">
                    {b.showtime.room.cinema.name} · {b.showtime.room.name}
                  </p>

                  <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3 text-sm">
                    <div>
                      <dt className="text-xs text-muted">Ghế</dt>
                      <dd className="font-mono text-ink">
                        {b.seats.map((s) => `${s.seat.rowLabel}${s.seat.seatNumber}`).sort().join(", ")}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Tổng tiền</dt>
                      <dd className="font-mono text-ink">{formatVND(b.totalAmount)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Mã đặt vé</dt>
                      <dd className="whitespace-nowrap font-mono text-ink">{b.bookingCode}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Trạng thái</dt>
                      <dd className="text-ink">{past ? "Đã chiếu" : statusLabel[b.status] ?? b.status}</dd>
                    </div>
                  </dl>

                  {b.combos.length > 0 && (
                    <p className="mt-3 text-sm text-ink-2">
                      {b.combos.map((c) => `${c.combo.name} × ${c.quantity}`).join(", ")}
                    </p>
                  )}
                </div>

                {b.qrData && (
                  <div className="flex flex-col items-center justify-center gap-2 border-t border-dashed border-rule-strong p-5 sm:border-l sm:border-t-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={b.qrData}
                      alt={`Mã QR vé ${b.bookingCode}`}
                      className="h-32 w-32 rounded-md border border-rule bg-white p-1.5"
                    />
                    <p className="text-xs text-muted">Quét tại cửa phòng chiếu</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
