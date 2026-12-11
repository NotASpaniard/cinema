"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Film, Calendar, Ticket, Plus, Trash2 } from "lucide-react";
import { formatDateVN, formatTimeVN, formatVND } from "@/lib/format";
import { SakugaButton } from "./SakugaVfx";

/** Database enums shown to staff in Vietnamese. */
const STATUS_LABEL: Record<string, string> = {
  PENDING: "Đang giữ chỗ",
  CONFIRMED: "Đã thanh toán",
  CANCELLED: "Đã huỷ",
  EXPIRED: "Hết hạn",
  NOW_SHOWING: "Đang chiếu",
  COMING_SOON: "Sắp chiếu",
  ENDED: "Đã ngừng chiếu",
};

interface AdminMovie {
  id: string;
  title: string;
  genre: string;
  durationMins: number;
  status: string;
  ageRating: string;
}

interface AdminRoom {
  id: string;
  name: string;
  format: string;
  cinemaName: string;
}

interface AdminShowtime {
  id: string;
  movieTitle: string;
  cinemaName: string;
  roomName: string;
  startTime: string;
  basePrice: number;
  format: string;
}

interface AdminBooking {
  id: string;
  bookingCode: string;
  customerName: string;
  customerEmail: string;
  movieTitle: string;
  cinemaName: string;
  seats: string;
  totalAmount: number;
  status: string;
  createdAt: string;
}

interface Props {
  stats: {
    totalRevenue: number;
    totalBookings: number;
    totalMovies: number;
    totalShowtimes: number;
  };
  movies: AdminMovie[];
  rooms: AdminRoom[];
  showtimes: AdminShowtime[];
  bookings: AdminBooking[];
}

export function AdminDashboardClient({
  stats,
  movies,
  rooms,
  showtimes,
  bookings,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"OVERVIEW" | "MOVIES" | "SHOWTIMES">("OVERVIEW");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // New movie form state
  const [movieForm, setMovieForm] = useState({
    title: "",
    originalTitle: "",
    genre: "",
    director: "",
    cast: "",
    durationMins: "120",
    ageRating: "T13",
    status: "NOW_SHOWING",
    description: "",
  });

  // New showtime form state
  const [showtimeForm, setShowtimeForm] = useState({
    movieId: movies[0]?.id || "",
    roomId: rooms[0]?.id || "",
    startTime: "",
    basePrice: "95000",
  });

  const handleCreateMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/movies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...movieForm,
          durationMins: Number(movieForm.durationMins),
          formats: ["2D", "IMAX"],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Không thể thêm phim.");
        return;
      }
      setMessage(`Đã thêm phim "${data.movie.title}".`);
      setMovieForm({
        title: "",
        originalTitle: "",
        genre: "",
        director: "",
        cast: "",
        durationMins: "120",
        ageRating: "T13",
        status: "NOW_SHOWING",
        description: "",
      });
      router.refresh();
    } catch {
      setError("Lỗi kết nối.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMovie = async (id: string, title: string) => {
    if (!confirm(`Xóa phim "${title}"? Thao tác này sẽ xóa cả suất chiếu liên quan.`)) {
      return;
    }
    const res = await fetch(`/api/movies/${id}`, { method: "DELETE" });
    if (res.ok) {
      setMessage(`Đã xóa phim "${title}".`);
      router.refresh();
    }
  };

  const handleCreateShowtime = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/showtimes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...showtimeForm,
          basePrice: Number(showtimeForm.basePrice),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Không thể tạo suất chiếu.");
        return;
      }
      setMessage("Đã tạo suất chiếu mới.");
      router.refresh();
    } catch {
      setError("Lỗi kết nối.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="enter mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-rule pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Quản trị</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "OVERVIEW", label: "Đơn vé", icon: Ticket },
            { id: "MOVIES", label: "Phim", icon: Film },
            { id: "SHOWTIMES", label: "Suất chiếu", icon: Calendar },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id as typeof tab);
                  setError("");
                  setMessage("");
                }}
                aria-pressed={tab === item.id}
                className={`flex cursor-pointer items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors ${
                  tab === item.id
                    ? "bg-ink text-paper-hi"
                    : "text-ink-2 hover:bg-paper-lo hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.5} />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="border border-rule bg-paper-hi p-5">
          <p className="font-mono text-[11px] text-muted">
            Tổng doanh thu
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-pencil-ink">
            {formatVND(stats.totalRevenue)}
          </p>
        </div>
        <div className="border border-rule bg-paper-hi p-5">
          <p className="font-mono text-[11px] text-muted">
            Đơn đặt vé
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-ink">
            {stats.totalBookings}
          </p>
        </div>
        <div className="border border-rule bg-paper-hi p-5">
          <p className="font-mono text-[11px] text-muted">
            Phim trong hệ thống
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-ink">
            {stats.totalMovies}
          </p>
        </div>
        <div className="border border-rule bg-paper-hi p-5">
          <p className="font-mono text-[11px] text-muted">
            Suất chiếu đang mở
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-ink">
            {stats.totalShowtimes}
          </p>
        </div>
      </div>

      {message && (
        <div className="mt-5 border border-pencil/50 bg-pencil/10 px-4 py-3 text-xs text-ink">
          {message}
        </div>
      )}
      {error && (
        <div role="alert" className="mt-5 rounded-md border border-key/40 bg-key/5 px-4 py-3 text-sm text-ink">
          {error}
        </div>
      )}

      {/* TAB: OVERVIEW */}
      {tab === "OVERVIEW" && (
        <div className="mt-8 border border-rule bg-paper-hi">
          <div className="border-b border-rule px-5 py-4">
            <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
              Đơn đặt vé gần đây
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-rule bg-paper-hi font-mono text-muted">
                <tr>
                  <th className="px-5 py-3">Mã vé</th>
                  <th className="px-5 py-3">Khách hàng</th>
                  <th className="px-5 py-3">Phim / Rạp</th>
                  <th className="px-5 py-3">Ghế</th>
                  <th className="px-5 py-3">Tổng tiền</th>
                  <th className="px-5 py-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-muted">
                      Chưa có đơn đặt vé nào.
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-paper-lo">
                      <td className="px-5 py-3.5 font-mono text-pencil-ink">
                        {b.bookingCode}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-ink">{b.customerName}</p>
                        <p className="text-[11px] text-muted">{b.customerEmail}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-ink">{b.movieTitle}</p>
                        <p className="text-[11px] text-muted">{b.cinemaName}</p>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-ink">{b.seats}</td>
                      <td className="px-5 py-3.5 font-mono text-ink">
                        {formatVND(b.totalAmount)}
                      </td>
                      <td className={`px-5 py-3.5 text-xs ${b.status === "CONFIRMED" ? "text-ok" : "text-ink-2"}`}>
                        {STATUS_LABEL[b.status] ?? b.status}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: MOVIES */}
      {tab === "MOVIES" && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="border border-rule bg-paper-hi p-6 lg:col-span-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-ink">
              <Plus className="h-4 w-4" strokeWidth={1.5} /> Thêm phim mới
            </h2>
            <form onSubmit={handleCreateMovie} className="mt-5 space-y-3.5 text-xs">
              <input
                type="text"
                required
                placeholder="Tên phim *"
                value={movieForm.title}
                onChange={(e) => setMovieForm({ ...movieForm, title: e.target.value })}
                className="w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 text-ink focus:border-pencil focus:outline-none"
              />
              <input
                type="text"
                placeholder="Tên gốc"
                value={movieForm.originalTitle}
                onChange={(e) =>
                  setMovieForm({ ...movieForm, originalTitle: e.target.value })
                }
                className="w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 text-ink focus:border-pencil focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Thể loại *"
                  value={movieForm.genre}
                  onChange={(e) => setMovieForm({ ...movieForm, genre: e.target.value })}
                  className="w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 text-ink focus:border-pencil focus:outline-none"
                />
                <input
                  type="number"
                  required
                  placeholder="Thời lượng (phút)"
                  value={movieForm.durationMins}
                  onChange={(e) =>
                    setMovieForm({ ...movieForm, durationMins: e.target.value })
                  }
                  className="w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 text-ink focus:border-pencil focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={movieForm.ageRating}
                  onChange={(e) =>
                    setMovieForm({ ...movieForm, ageRating: e.target.value })
                  }
                  className="w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 text-ink focus:border-pencil focus:outline-none"
                >
                  <option value="P">P - Mọi lứa tuổi</option>
                  <option value="T13">T13</option>
                  <option value="T16">T16</option>
                  <option value="T18">T18</option>
                </select>
                <select
                  value={movieForm.status}
                  onChange={(e) => setMovieForm({ ...movieForm, status: e.target.value })}
                  className="w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 text-ink focus:border-pencil focus:outline-none"
                >
                  <option value="NOW_SHOWING">Đang chiếu</option>
                  <option value="COMING_SOON">Sắp chiếu</option>
                </select>
              </div>
              <textarea
                required
                rows={3}
                placeholder="Mô tả nội dung phim *"
                value={movieForm.description}
                onChange={(e) =>
                  setMovieForm({ ...movieForm, description: e.target.value })
                }
                className="w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 text-ink focus:border-pencil focus:outline-none"
              />
              <SakugaButton
                type="submit"
                disabled={loading}
                className="w-full cursor-pointer rounded-md bg-ink py-2.5 text-sm font-medium text-paper-hi transition-colors hover:bg-ink-2 disabled:opacity-50"
              >
                {loading ? "Đang lưu..." : "Lưu phim"}
              </SakugaButton>
            </form>
          </div>

          <div className="border border-rule bg-paper-hi lg:col-span-7">
            <div className="border-b border-rule px-5 py-4">
              <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
                Danh sách phim ({movies.length})
              </h2>
            </div>
            <div className="divide-y divide-rule">
              {movies.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-ink">{m.title}</p>
                    <p className="mt-0.5 text-muted">
                      {m.genre} • {m.durationMins} phút • {m.ageRating} •{" "}
                      <span className="text-pencil-ink">{STATUS_LABEL[m.status] ?? m.status}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMovie(m.id, m.title)}
                    className="cursor-pointer border border-rule p-2 text-ink-2 hover:border-key hover:text-key"
                    title="Xóa phim"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: SHOWTIMES */}
      {tab === "SHOWTIMES" && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="border border-rule bg-paper-hi p-6 lg:col-span-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-ink">
              <Plus className="h-4 w-4" strokeWidth={1.5} /> Tạo suất chiếu
            </h2>
            <form onSubmit={handleCreateShowtime} className="mt-5 space-y-3.5 text-xs">
              <div>
                <label className="mb-1 block text-ink-2">Phim</label>
                <select
                  value={showtimeForm.movieId}
                  onChange={(e) =>
                    setShowtimeForm({ ...showtimeForm, movieId: e.target.value })
                  }
                  className="w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 text-ink focus:border-pencil focus:outline-none"
                >
                  {movies.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-ink-2">Rạp & Phòng chiếu</label>
                <select
                  value={showtimeForm.roomId}
                  onChange={(e) =>
                    setShowtimeForm({ ...showtimeForm, roomId: e.target.value })
                  }
                  className="w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 text-ink focus:border-pencil focus:outline-none"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.cinemaName} — {r.name} ({r.format})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="field-1" className="mb-1 block text-ink-2">Thời gian chiếu</label>
                <input id="field-1"
                  type="datetime-local"
                  required
                  value={showtimeForm.startTime}
                  onChange={(e) =>
                    setShowtimeForm({ ...showtimeForm, startTime: e.target.value })
                  }
                  className="w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 text-ink focus:border-pencil focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="field-2" className="mb-1 block text-ink-2">Giá vé cơ bản (VNĐ)</label>
                <input id="field-2"
                  type="number"
                  required
                  step={5000}
                  value={showtimeForm.basePrice}
                  onChange={(e) =>
                    setShowtimeForm({ ...showtimeForm, basePrice: e.target.value })
                  }
                  className="w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 text-ink focus:border-pencil focus:outline-none"
                />
              </div>
              <SakugaButton
                type="submit"
                disabled={loading}
                className="w-full cursor-pointer rounded-md bg-ink py-2.5 text-sm font-medium text-paper-hi transition-colors hover:bg-ink-2 disabled:opacity-50"
              >
                {loading ? "Đang tạo..." : "Mở suất chiếu"}
              </SakugaButton>
            </form>
          </div>

          <div className="border border-rule bg-paper-hi lg:col-span-7">
            <div className="border-b border-rule px-5 py-4">
              <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
                Suất chiếu gần nhất ({showtimes.length})
              </h2>
            </div>
            <div className="max-h-[480px] divide-y divide-rule overflow-y-auto">
              {showtimes.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-4 px-5 py-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-ink">{st.movieTitle}</p>
                    <p className="mt-0.5 text-muted">
                      {st.cinemaName} — {st.roomName}
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="text-ink">
                      {formatTimeVN(st.startTime)} • {formatDateVN(st.startTime)}
                    </p>
                    <p className="text-pencil-ink">{formatVND(st.basePrice)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
