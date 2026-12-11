import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { FoxMark } from "./FoxMark";

export async function Footer() {
  const cinemas = await prisma.cinema.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, address: true, city: true },
  });

  return (
    <footer className="mt-24 border-t border-rule bg-paper-hi">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-12 sm:px-6 md:grid-cols-12 lg:px-8">
        <div className="md:col-span-5">
          <div className="flex items-center gap-2.5">
            <FoxMark className="h-7 w-auto" strokeWidth={34} />
            <span className="font-display text-lg font-semibold tracking-tight">F.o.X</span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-2">
            Đặt vé xem phim: chọn suất, chọn ghế trên sơ đồ phòng chiếu, nhận vé QR để quét tại rạp.
          </p>
        </div>

        <div className="md:col-span-3">
          <h2 className="text-sm font-medium text-ink">Trang</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-2">
            <li>
              <Link href="/" className="hover:text-ink hover:underline">
                Lịch chiếu hôm nay
              </Link>
            </li>
            <li>
              <Link href="/movies" className="hover:text-ink hover:underline">
                Tất cả phim
              </Link>
            </li>
            <li>
              <Link href="/account/tickets" className="hover:text-ink hover:underline">
                Vé của tôi
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4">
          <h2 className="text-sm font-medium text-ink">Rạp</h2>
          <ul className="mt-3 space-y-2.5 text-sm">
            {cinemas.map((c) => (
              <li key={c.id}>
                <span className="text-ink">{c.name}</span>
                <span className="block text-muted">
                  {c.address}, {c.city}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-rule">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-muted sm:px-6 lg:px-8">
          © {new Date().getFullYear()} F.o.X
        </p>
      </div>
    </footer>
  );
}
