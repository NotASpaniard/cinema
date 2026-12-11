"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Crosshair,
  Minus,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { calculateSeatPrice, formatDateVN, formatTimeVN, formatVND } from "@/lib/format";
import { SakugaButton, fxClick, fxDone, fxPop, fxTick } from "./SakugaVfx";
import { PencilCircle } from "./PencilCircle";
import { IconExpandButton } from "./IconExpand";

interface SeatItem {
  id: string;
  rowLabel: string;
  seatNumber: number;
  type: "STANDARD" | "VIP" | "COUPLE";
}

interface ComboItem {
  id: string;
  name: string;
  description: string;
  price: number;
}

interface ShowtimeInfo {
  id: string;
  startTime: string;
  basePrice: number;
  format: string;
  movie: {
    title: string;
    ageRating: string;
    durationMins: number;
    backdropUrl: string;
  };
  room: {
    name: string;
    cinema: {
      name: string;
      address: string;
    };
  };
}

interface PendingBooking {
  id: string;
  bookingCode: string;
  transferContent?: string;
  totalAmount: number;
  expiresAt: string;
  paymentMethod: string;
  paymentQrData: string | null;
  bankInfo?: {
    bankId: string;
    accountNo: string;
    accountName: string;
  } | null;
  seats: { seat: { rowLabel: string; seatNumber: number } }[];
}

interface ConfirmedBooking {
  bookingCode: string;
  totalAmount: number;
  qrData: string | null;
  seats: { seat: { rowLabel: string; seatNumber: number } }[];
}

interface Props {
  showtime: ShowtimeInfo;
  seats: SeatItem[];
  occupiedSeatIds: string[];
  combos: ComboItem[];
  isLoggedIn: boolean;
  /** Bật thanh toán giả lập (nút xác nhận thủ công, thẻ ATM). Tắt: chỉ chuyển khoản QR. */
  mockPaymentEnabled: boolean;
}

export function BookingClient({
  showtime,
  seats,
  occupiedSeatIds,
  combos,
  isLoggedIn,
  mockPaymentEnabled,
}: Props) {
  const router = useRouter();
  const [liveOccupiedIds, setLiveOccupiedIds] = useState<string[]>(occupiedSeatIds);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [comboQty, setComboQty] = useState<Record<string, number>>({});
  const [paymentMethod, setPaymentMethod] = useState("VNPAY");
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [holdSeconds, setHoldSeconds] = useState<number>(300);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingBooking, setPendingBooking] = useState<PendingBooking | null>(null);
  const [paying, setPaying] = useState(false);
  const [cardNumber, setCardNumber] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [confirmed, setConfirmed] = useState<ConfirmedBooking | null>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  const payRef = useRef<HTMLButtonElement | null>(null);

  const occupiedSet = useMemo(() => new Set(liveOccupiedIds), [liveOccupiedIds]);

  const availableCount = Math.max(0, seats.length - occupiedSet.size);

  const refreshSeats = useCallback(
    async (el?: Element) => {
      setRefreshing(true);
      setNotice("");
      try {
        const res = await fetch(`/api/showtimes/${showtime.id}/seats`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.occupiedSeatIds)) {
          const nextOccupied = new Set<string>(data.occupiedSeatIds);
          setLiveOccupiedIds(data.occupiedSeatIds);
          setSelectedIds((prev) => {
            const kept = prev.filter((id) => !nextOccupied.has(id));
            if (kept.length < prev.length) {
              setError("Một số ghế bạn vừa chọn đã có người đặt trước và được gỡ khỏi danh sách.");
            }
            return kept;
          });
          setNotice("Đã cập nhật sơ đồ ghế mới nhất.");
          if (el) fxTick(el);
        }
      } catch {
        setError("Không thể làm mới sơ đồ ghế lúc này.");
      } finally {
        setRefreshing(false);
      }
    },
    [showtime.id]
  );

  useEffect(() => {
    if (confirmed) return;
    if (pendingBooking) {
      const targetMs = new Date(pendingBooking.expiresAt).getTime();
      const tick = () => {
        const left = Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));
        setHoldSeconds(left);
        if (left <= 0) {
          setPendingBooking(null);
          setSelectedIds([]);
          setError("Hết thời gian thanh toán (05:00). Ghế đã được mở lại.");
          void refreshSeats();
        }
      };
      tick();
      const timer = window.setInterval(tick, 1000);
      return () => window.clearInterval(timer);
    }
    if (selectedIds.length === 0) return;
    const timer = window.setInterval(() => {
      setHoldSeconds((prev) => {
        if (prev <= 1) {
          setSelectedIds([]);
          setError("Hết thời gian giữ ghế (05:00). Vui lòng chọn lại ghế.");
          void refreshSeats();
          return 300;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [selectedIds.length, confirmed, pendingBooking, refreshSeats]);

  useEffect(() => {
    if (!pendingBooking || confirmed || pendingBooking.paymentMethod === "ATM") return;
    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch(`/api/bookings/${pendingBooking.id}/status`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        if (data.status === "CONFIRMED" && data.booking) {
          if (payRef.current) fxDone(payRef.current);
          setConfirmed(data.booking);
          setPendingBooking(null);
        } else if (data.status === "EXPIRED" || data.status === "CANCELLED") {
          setPendingBooking(null);
          setSelectedIds([]);
          setError("Phiên giữ ghế đã hết hạn hoặc bị hủy. Vui lòng chọn lại ghế.");
          void refreshSeats();
        }
      } catch {
        // Retry on next interval
      }
    };

    const interval = window.setInterval(() => {
      void poll();
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [pendingBooking, confirmed, refreshSeats]);

  const formatHold = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const rows = useMemo(() => {
    const map = new Map<string, SeatItem[]>();
    for (const s of seats) {
      if (!map.has(s.rowLabel)) map.set(s.rowLabel, []);
      map.get(s.rowLabel)!.push(s);
    }
    return Array.from(map.entries());
  }, [seats]);

  const selectedSeats = useMemo(
    () => seats.filter((s) => selectedIds.includes(s.id)),
    [seats, selectedIds]
  );

  const seatTotal = useMemo(
    () =>
      selectedSeats.reduce(
        (sum, s) => sum + calculateSeatPrice(showtime.basePrice, s.type),
        0
      ),
    [selectedSeats, showtime.basePrice]
  );

  const comboTotal = useMemo(
    () =>
      combos.reduce((sum, c) => sum + c.price * (comboQty[c.id] || 0), 0),
    [combos, comboQty]
  );

  const grandTotal = seatTotal + comboTotal;

  const toggleSeat = (seat: SeatItem, e: React.MouseEvent<HTMLButtonElement>) => {
    if (occupiedSet.has(seat.id)) return;
    setError("");
    setNotice("");

    if (selectedIds.includes(seat.id)) {
      setSelectedIds((prev) => {
        const next = prev.filter((id) => id !== seat.id);
        if (next.length === 0) setHoldSeconds(300);
        return next;
      });
      fxPop(e.currentTarget);
      return;
    }
    if (selectedIds.length >= 8) {
      setError("Mỗi lần đặt tối đa 8 ghế. Bỏ chọn một ghế để chọn ghế khác.");
      return;
    }
    if (selectedIds.length === 0) setHoldSeconds(300);
    setSelectedIds((prev) => [...prev, seat.id]);
    fxClick(e.currentTarget);
  };

  const removeSeatById = (seatId: string, el: Element) => {
    setSelectedIds((prev) => {
      const next = prev.filter((id) => id !== seatId);
      if (next.length === 0) setHoldSeconds(300);
      return next;
    });
    fxPop(el);
  };

  const clearSelection = (el: Element) => {
    setSelectedIds([]);
    setHoldSeconds(300);
    setError("");
    setNotice("");
    fxPop(el);
  };

  const pickBestSeats = (count: number, el: Element) => {
    setError("");
    setNotice("");
    const midRow = (rows.length - 1) / 2;
    let bestScore = Infinity;
    let bestIds: string[] = [];

    rows.forEach(([, rowSeats], rIdx) => {
      const midCol = (rowSeats.length - 1) / 2;
      for (let i = 0; i <= rowSeats.length - count; i++) {
        const slice = rowSeats.slice(i, i + count);
        if (slice.some((s) => occupiedSet.has(s.id))) continue;
        // Prefer contiguous seats on the same side of the aisle (idx 5 splits aisle)
        if (count > 1 && i <= 4 && i + count - 1 >= 5) continue;
        const avgCol = i + (count - 1) / 2;
        const dist = Math.abs(rIdx - midRow) * 1.6 + Math.abs(avgCol - midCol);
        const typePenalty = slice.some((s) => s.type === "VIP") ? -0.35 : 0;
        const score = dist + typePenalty;
        if (score < bestScore) {
          bestScore = score;
          bestIds = slice.map((s) => s.id);
        }
      }
    });

    if (bestIds.length === 0) {
      setError(`Không còn ${count} ghế trống liền kề phù hợp.`);
      return;
    }
    setHoldSeconds(300);
    setSelectedIds(bestIds);
    fxClick(el);
    setNotice(`Đã chọn ${bestIds.length} ghế vị trí trung tâm.`);
  };

  const hasSingleSeatGap = useMemo(() => {
    if (selectedIds.length === 0) return false;
    const selectedSet = new Set(selectedIds);
    for (const [, rowSeats] of rows) {
      for (let i = 0; i < rowSeats.length; i++) {
        const seat = rowSeats[i];
        if (occupiedSet.has(seat.id) || selectedSet.has(seat.id)) continue;
        const leftBlocked = i === 0 || occupiedSet.has(rowSeats[i - 1].id) || selectedSet.has(rowSeats[i - 1].id);
        const rightBlocked =
          i === rowSeats.length - 1 || occupiedSet.has(rowSeats[i + 1].id) || selectedSet.has(rowSeats[i + 1].id);
        const touchesSelected =
          (i > 0 && selectedSet.has(rowSeats[i - 1].id)) ||
          (i < rowSeats.length - 1 && selectedSet.has(rowSeats[i + 1].id));
        if (leftBlocked && rightBlocked && touchesSelected) return true;
      }
    }
    return false;
  }, [rows, occupiedSet, selectedIds]);

  const copyBookingCode = async (code: string, el: Element) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      fxTick(el);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const updateCombo = (id: string, delta: number, el?: Element) => {
    setComboQty((prev) => {
      const next = Math.max(0, Math.min(10, (prev[id] || 0) + delta));
      return { ...prev, [id]: next };
    });
    if (el) fxTick(el);
  };

  const handleCheckout = async () => {
    if (!isLoggedIn) {
      router.push(`/login?redirect=/booking/${showtime.id}`);
      return;
    }
    if (selectedIds.length === 0) {
      setError("Vui lòng chọn ít nhất một ghế trước khi thanh toán.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const comboList = Object.entries(comboQty)
        .filter(([, q]) => q > 0)
        .map(([comboId, quantity]) => ({ comboId, quantity }));

      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          showtimeId: showtime.id,
          seatIds: selectedIds,
          combos: comboList,
          paymentMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Không thể giữ ghế.");
        return;
      }
      if (confirmRef.current) fxTick(confirmRef.current);
      setPendingBooking(data.booking);
      setCardNumber("");
      setCardHolder("");
      setOtp("");
      setOtpSent(false);
    } catch {
      setError("Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (!pendingBooking) return;
    setPaying(true);
    setError("");
    try {
      const res = await fetch(`/api/bookings/${pendingBooking.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          pendingBooking.paymentMethod === "ATM"
            ? { cardNumber, cardHolder, otp }
            : {}
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Thanh toán không thành công.");
        return;
      }
      if (payRef.current) fxDone(payRef.current);
      setConfirmed(data.booking);
      setPendingBooking(null);
    } catch {
      setError("Không kết nối được cổng thanh toán. Vui lòng thử lại.");
    } finally {
      setPaying(false);
    }
  };

  const handleCancelPending = async () => {
    if (!pendingBooking) return;
    try {
      await fetch(`/api/bookings/${pendingBooking.id}/cancel`, { method: "POST" });
    } catch {
      // Ignore network error on cancel
    }
    setPendingBooking(null);
    setError("");
    setNotice("Đã hủy giữ ghế. Bạn có thể chọn lại ghế khác.");
    void refreshSeats();
  };

  const seatLabel = (s: { rowLabel: string; seatNumber: number }) => `${s.rowLabel}${s.seatNumber}`;
  const typeName = { STANDARD: "Ghế thường", VIP: "Ghế VIP", COUPLE: "Ghế đôi" } as const;

  if (confirmed) {
    return (
      <div className="enter mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="sheet overflow-hidden">
          <div className="flex items-center gap-3 border-b border-rule px-6 py-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ok text-paper-hi">
              <Check className="h-4 w-4" strokeWidth={2} />
            </span>
            <p className="font-medium text-ink">Đặt vé thành công</p>
          </div>

          <div className="px-6 py-6">
            <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-ink">
              {showtime.movie.title}
            </h1>
            <p className="mt-2 text-sm text-ink-2">
              {showtime.room.cinema.name} · {showtime.room.name}
            </p>
            <p className="mt-1 font-mono text-sm text-ink">
              {formatTimeVN(showtime.startTime)} · {formatDateVN(showtime.startTime)}
            </p>
          </div>

          <div className="grid grid-cols-1 items-center gap-6 border-t border-dashed border-rule-strong px-6 py-6 sm:grid-cols-[auto_1fr]">
            {confirmed.qrData && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={confirmed.qrData}
                alt={`Mã QR vé ${confirmed.bookingCode}`}
                className="mx-auto h-44 w-44 rounded-md border border-rule bg-white p-2"
              />
            )}
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted">Mã đặt vé</dt>
                <dd className="font-mono text-lg font-medium text-ink">{confirmed.bookingCode}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Ghế</dt>
                <dd className="font-mono text-ink">
                  {confirmed.seats.map((s) => seatLabel(s.seat)).sort().join(", ")}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Đã thanh toán</dt>
                <dd className="font-mono text-ink">{formatVND(confirmed.totalAmount)}</dd>
              </div>
            </dl>
          </div>

          <p className="border-t border-rule px-6 py-3 text-xs text-muted">
            Đưa mã QR cho nhân viên soát vé tại cửa phòng chiếu.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Link
            href="/account/tickets"
            className="rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper-hi transition-colors hover:bg-ink-2"
          >
            Xem trong Vé của tôi
          </Link>
          <Link
            href="/"
            className="rounded-md border border-rule-strong px-4 py-2.5 text-sm text-ink-2 transition-colors hover:border-ink hover:text-ink"
          >
            Về lịch chiếu
          </Link>
          <IconExpandButton
            label={copied ? "Đã sao chép mã" : "Sao chép mã vé"}
            icon={
              copied ? (
                <Check className="h-4 w-4 text-ok" strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
              )
            }
            active={copied}
            fx="none"
            onClick={(e) => copyBookingCode(confirmed.bookingCode, e.currentTarget)}
            className="border border-rule-strong"
          />
          <IconExpandButton
            label="In / Lưu vé"
            icon={<Printer className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />}
            onClick={() => window.print()}
            className="border border-rule-strong"
          />
        </div>
      </div>
    );
  }

  if (pendingBooking) {
    const isAtm = pendingBooking.paymentMethod === "ATM";
    const providerLabel =
      pendingBooking.paymentMethod === "MOMO"
        ? "Ví MoMo"
        : pendingBooking.paymentMethod === "ATM"
        ? "Thẻ ATM nội địa"
        : "VNPay QR";

    return (
      <div className="enter mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Thanh toán đơn vé
            </h1>
            <p className="mt-1 text-sm text-ink-2">
              {showtime.movie.title} · {formatTimeVN(showtime.startTime)} · {showtime.room.cinema.name}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 font-mono text-sm ${
              holdSeconds <= 60
                ? "border-key/50 bg-key/10 text-key"
                : "border-rule-strong bg-paper-hi text-ink"
            }`}
          >
            <span className="frame-blink h-2 w-2 rounded-full bg-key" aria-hidden="true" />
            <Clock className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
            {formatHold(holdSeconds)}
          </span>
        </div>

        <div className="sheet overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule px-6 py-4">
            <div>
              <p className="text-xs text-muted">Phương thức</p>
              <p className="font-medium text-ink">{providerLabel}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted">Số tiền cần thanh toán</p>
              <p className="font-mono text-2xl font-medium text-ink">
                {formatVND(pendingBooking.totalAmount)}
              </p>
            </div>
          </div>

          <div className="px-6 py-6">
            {isAtm ? (
              <div className="space-y-4">
                <div>
                  <label htmlFor="atm-number" className="block text-sm text-ink-2">
                    Số thẻ ATM (16–19 chữ số)
                  </label>
                  <input
                    id="atm-number"
                    type="text"
                    inputMode="numeric"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="9704 1234 5678 9012"
                    className="mt-1.5 w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 font-mono text-sm text-ink focus:border-pencil focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="atm-holder" className="block text-sm text-ink-2">
                    Tên chủ thẻ (không dấu)
                  </label>
                  <input
                    id="atm-holder"
                    type="text"
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                    placeholder="NGUYEN VAN A"
                    className="mt-1.5 w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 text-sm text-ink focus:border-pencil focus:outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="atm-otp" className="block text-sm text-ink-2">
                      Mã OTP xác thực (6 chữ số)
                    </label>
                    <button
                      type="button"
                      onClick={(e) => {
                        setOtpSent(true);
                        fxTick(e.currentTarget);
                      }}
                      className="cursor-pointer text-xs text-pencil-ink hover:underline"
                    >
                      {otpSent ? "Gửi lại mã OTP" : "Nhận mã OTP"}
                    </button>
                  </div>
                  <input
                    id="atm-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="Nhập 6 chữ số"
                    className="mt-1.5 w-full rounded-md border border-rule-strong bg-paper-hi px-3 py-2 font-mono text-sm text-ink focus:border-pencil focus:outline-none"
                  />
                  {otpSent && (
                    <p className="mt-1.5 text-xs text-ok">
                      Đã gửi mã OTP xác thực tới số điện thoại đăng ký thẻ.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-[auto_1fr]">
                {pendingBooking.paymentQrData && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={pendingBooking.paymentQrData}
                    alt={`Mã QR thanh toán ${providerLabel}`}
                    className="mx-auto h-48 w-48 rounded-md border border-rule bg-white p-2.5"
                  />
                )}
                <dl className="space-y-3 text-sm">
                  {pendingBooking.bankInfo && (
                    <div>
                      <dt className="text-xs text-muted">Tài khoản nhận</dt>
                      <dd className="mt-0.5 font-mono text-ink">
                        {pendingBooking.bankInfo.bankId} · {pendingBooking.bankInfo.accountNo}
                        {pendingBooking.bankInfo.accountName && (
                          <span className="block font-sans text-xs text-ink-2">
                            {pendingBooking.bankInfo.accountName}
                          </span>
                        )}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-xs text-muted">Nội dung chuyển khoản</dt>
                    <dd className="mt-0.5 flex items-center gap-2">
                      <span className="font-mono text-base font-medium text-ink">
                        {pendingBooking.transferContent || pendingBooking.bookingCode}
                      </span>
                      <IconExpandButton
                        label={copied ? "Đã sao chép" : "Sao chép"}
                        icon={
                          copied ? (
                            <Check className="h-3.5 w-3.5 text-ok" strokeWidth={1.8} aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                          )
                        }
                        active={copied}
                        fx="none"
                        onClick={(e) =>
                          copyBookingCode(
                            pendingBooking.transferContent || pendingBooking.bookingCode,
                            e.currentTarget
                          )
                        }
                        className="h-7 border border-rule-strong px-2 text-xs"
                      />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Ghế đang giữ</dt>
                    <dd className="font-mono text-ink">
                      {pendingBooking.seats.map((s) => seatLabel(s.seat)).sort().join(", ")}
                    </dd>
                  </div>
                  <div className="flex items-center gap-2 rounded-md border border-pencil/40 bg-pencil/10 px-3 py-2 text-xs text-pencil-ink">
                    <span className="frame-blink h-2 w-2 shrink-0 rounded-full bg-pencil" aria-hidden="true" />
                    <span>
                      Đang chờ hệ thống ngân hàng tự động xác nhận… Vé QR sẽ tự xuất ngay sau khi tiền vào.
                    </span>
                  </div>
                </dl>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="mt-5 flex items-start gap-2 rounded-md border border-key/40 bg-key/5 p-3 text-sm text-ink"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-key" strokeWidth={1.5} />
                <span>{error}</span>
              </p>
            )}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {isAtm ? (
                <SakugaButton
                  ref={payRef}
                  type="button"
                  reaction="key"
                  disabled={paying}
                  onClick={handleConfirmPayment}
                  className="flex flex-1 cursor-pointer items-center justify-center rounded-md bg-key px-4 py-3.5 text-sm font-medium text-white transition-colors hover:bg-key-hover disabled:cursor-wait disabled:opacity-60"
                >
                  {paying
                    ? "Đang xác nhận giao dịch…"
                    : `Thanh toán ${formatVND(pendingBooking.totalAmount)}`}
                </SakugaButton>
              ) : (
                mockPaymentEnabled && (
                  <SakugaButton
                    ref={payRef}
                    type="button"
                    reaction="key"
                    disabled={paying}
                    onClick={handleConfirmPayment}
                    className="flex flex-1 cursor-pointer items-center justify-center rounded-md bg-key px-4 py-3.5 text-sm font-medium text-white transition-colors hover:bg-key-hover disabled:cursor-wait disabled:opacity-60"
                  >
                    {paying
                      ? "Đang giả lập xác nhận…"
                      : "Mô phỏng đã chuyển khoản (Dev)"}
                  </SakugaButton>
                )
              )}
              <button
                type="button"
                disabled={paying}
                onClick={handleCancelPending}
                className="cursor-pointer rounded-md border border-rule-strong px-4 py-3 text-sm text-ink-2 transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
              >
                Hủy giữ ghế
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="enter mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {showtime.movie.title}
          </h1>
          <p className="mt-2 font-mono text-sm text-ink-2">
            {formatTimeVN(showtime.startTime)} · {formatDateVN(showtime.startTime)} · {showtime.format}
          </p>
          <p className="mt-0.5 text-sm text-ink-2">
            {showtime.room.cinema.name} · {showtime.room.name}
          </p>
        </div>

        <ol aria-label="Tiến trình đặt vé" className="flex items-center gap-2 font-mono text-xs">
          <li
            className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 ${
              selectedIds.length > 0
                ? "border-ok/50 bg-ok/10 text-ok"
                : "border-pencil bg-paper-hi text-ink"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${selectedIds.length > 0 ? "bg-ok" : "frame-blink bg-key"}`} />
            1. Chọn ghế
          </li>
          <li
            className={`rounded-md border px-2.5 py-1 ${
              comboTotal > 0
                ? "border-ok/50 bg-ok/10 text-ok"
                : "border-rule text-muted"
            }`}
          >
            2. Bắp nước
          </li>
          <li className="rounded-md border border-rule px-2.5 py-1 text-muted">
            3. Xác nhận
          </li>
        </ol>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          <section aria-labelledby="seat-heading" className="sheet px-3 py-5 sm:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={`frame-blink h-2 w-2 rounded-full ${availableCount <= 10 ? "bg-key" : "bg-ok"}`}
                />
                <h2 id="seat-heading" className="font-mono text-xs text-ink-2">
                  Còn <strong className="text-ink">{availableCount}/{seats.length}</strong> ghế trống
                </h2>
                {selectedIds.length > 0 && (
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-xs ${
                      holdSeconds <= 60
                        ? "border-key/50 bg-key/10 text-key"
                        : "border-rule-strong bg-paper-lo text-ink"
                    }`}
                    title="Thời gian giữ ghế tạm thời"
                  >
                    <Clock className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                    {formatHold(holdSeconds)}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <IconExpandButton
                  label="Gợi ý 2 ghế đẹp"
                  icon={<Crosshair className="h-4 w-4 text-pencil-ink" strokeWidth={1.6} aria-hidden="true" />}
                  fx="none"
                  onClick={(e) => pickBestSeats(2, e.currentTarget)}
                />
                <IconExpandButton
                  label={refreshing ? "Đang cập nhật..." : "Làm mới sơ đồ"}
                  icon={
                    <RefreshCw
                      className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  }
                  fx="none"
                  disabled={refreshing}
                  onClick={(e) => refreshSeats(e.currentTarget)}
                />
                {selectedIds.length > 0 && (
                  <IconExpandButton
                    label="Bỏ chọn tất cả"
                    icon={<Trash2 className="h-4 w-4 text-key" strokeWidth={1.6} aria-hidden="true" />}
                    fx="none"
                    onClick={(e) => clearSelection(e.currentTarget)}
                  />
                )}
              </div>
            </div>

            {notice && (
              <p className="mb-4 rounded-md border border-rule-strong bg-paper-lo/60 px-3 py-2 text-xs text-ink-2">
                {notice}
              </p>
            )}

            {hasSingleSeatGap && (
              <p className="mb-4 flex items-center gap-2 rounded-md border border-pencil/40 bg-pencil/10 px-3 py-2 text-xs text-pencil-ink">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                <span>Lưu ý: vị trí bạn chọn đang để trống 1 ghế đơn lẻ ở cạnh. Bạn có thể dời sang 1 ô để dễ ngồi hơn.</span>
              </p>
            )}
            <div className="mx-auto mb-8 max-w-lg text-center">
              <svg viewBox="0 0 400 24" className="h-5 w-full text-ink-2" aria-hidden="true">
                <path d="M4 20Q200 -6 396 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <p className="mt-1 text-xs text-muted">Màn hình</p>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="mx-auto flex w-max flex-col gap-1.5 sm:gap-2">
                {rows.map(([rowLabel, rowSeats]) => (
                  <div key={rowLabel} className="flex items-center gap-2 sm:gap-3">
                    <span className="w-4 text-center font-mono text-xs text-muted">{rowLabel}</span>
                    <div className="flex items-center gap-1 sm:gap-1.5">
                      {rowSeats.map((seat, idx) => {
                        const occupied = occupiedSet.has(seat.id);
                        const selected = selectedIds.includes(seat.id);
                        const price = calculateSeatPrice(showtime.basePrice, seat.type);
                        const base =
                          "relative flex h-6 w-6 items-center justify-center rounded font-mono text-[11px] transition-colors sm:h-9 sm:w-9 sm:rounded-md sm:text-xs";
                        let look = "cursor-pointer border border-rule-strong bg-paper-hi text-ink-2 hover:border-ink hover:text-ink";
                        if (seat.type === "VIP")
                          look = "cursor-pointer border-[3px] border-double border-pencil bg-pencil/10 text-pencil-ink hover:border-ink hover:text-ink";
                        if (seat.type === "COUPLE")
                          look = "cursor-pointer border border-pencil bg-pencil/20 text-pencil-ink hover:border-ink hover:text-ink";
                        if (selected) look = "cursor-pointer border border-ink bg-ink text-paper-hi";
                        if (occupied)
                          look =
                            "cursor-not-allowed border border-rule bg-[repeating-linear-gradient(135deg,transparent_0_5px,var(--rule-strong)_5px_6px)] text-muted/60";
                        return (
                          <button
                            key={seat.id}
                            type="button"
                            disabled={occupied}
                            aria-pressed={selected}
                            onClick={(e) => toggleSeat(seat, e)}
                            aria-label={`${seatLabel(seat)}, ${typeName[seat.type]}, ${
                              occupied ? "đã có người đặt" : formatVND(price)
                            }`}
                            title={occupied ? `${seatLabel(seat)} · đã đặt` : `${seatLabel(seat)} · ${formatVND(price)}`}
                            className={`${base} ${look} ${idx === 5 ? "ml-3 sm:ml-5" : ""}`}
                          >
                            {selected && <PencilCircle />}
                            {seat.seatNumber}
                          </button>
                        );
                      })}
                    </div>
                    <span className="w-4 text-center font-mono text-xs text-muted">{rowLabel}</span>
                  </div>
                ))}
              </div>
            </div>

            <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-3 border-t border-rule pt-5 text-sm text-ink-2">
              <li className="flex items-center gap-2">
                <span className="h-5 w-5 rounded border border-rule-strong bg-paper-hi" />
                Thường <span className="font-mono text-muted">{formatVND(showtime.basePrice)}</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-5 w-5 rounded border-[3px] border-double border-pencil bg-pencil/10" />
                VIP <span className="font-mono text-muted">{formatVND(calculateSeatPrice(showtime.basePrice, "VIP"))}</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-5 w-5 rounded border border-pencil bg-pencil/20" />
                Đôi <span className="font-mono text-muted">{formatVND(calculateSeatPrice(showtime.basePrice, "COUPLE"))}</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-5 w-5 rounded bg-ink" />
                Đang chọn
              </li>
              <li className="flex items-center gap-2">
                <span className="h-5 w-5 rounded border border-rule bg-[repeating-linear-gradient(135deg,transparent_0_4px,var(--rule-strong)_4px_5px)]" />
                Đã đặt
              </li>
            </ul>
          </section>

          {combos.length > 0 && (
            <section aria-labelledby="combo-heading">
              <h2 id="combo-heading" className="font-display text-xl font-semibold tracking-tight text-ink">
                Bắp nước
              </h2>
              <ul className="mt-3 divide-y divide-rule border-y border-rule">
                {combos.map((c) => {
                  const qty = comboQty[c.id] || 0;
                  return (
                    <li key={c.id} className="flex items-center justify-between gap-4 py-4">
                      <div className="min-w-0">
                        <p className="font-medium text-ink">{c.name}</p>
                        <p className="mt-0.5 text-sm text-ink-2">{c.description}</p>
                        <p className="mt-1 font-mono text-sm text-ink">{formatVND(c.price)}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => updateCombo(c.id, -1, e.currentTarget)}
                          disabled={qty === 0}
                          aria-label={`Bớt một ${c.name}`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-rule-strong text-ink-2 transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                        <span className="w-8 text-center font-mono text-sm text-ink" aria-live="polite">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => updateCombo(c.id, 1, e.currentTarget)}
                          aria-label={`Thêm một ${c.name}`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-rule-strong text-ink-2 transition-colors hover:border-ink hover:text-ink"
                        >
                          <Plus className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>

        <aside className="lg:col-span-4">
          <div className="sheet sticky top-24 p-5">
            <h2 className="font-display text-xl font-semibold tracking-tight text-ink">Vé của bạn</h2>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex flex-col gap-2">
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-2">Ghế ({selectedSeats.length}/8)</dt>
                  {selectedSeats.length === 0 && <dd className="text-right text-muted">Chưa chọn</dd>}
                </div>
                {selectedSeats.length > 0 && (
                  <dd className="flex flex-wrap gap-1.5">
                    {selectedSeats.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={(e) => removeSeatById(s.id, e.currentTarget)}
                        aria-label={`Bỏ chọn ghế ${seatLabel(s)}`}
                        className="group inline-flex cursor-pointer items-center gap-1 rounded border border-rule-strong bg-paper-lo/70 px-2 py-0.5 font-mono text-xs text-ink transition-colors hover:border-key hover:text-key"
                      >
                        <span>{seatLabel(s)}</span>
                        <span className="text-[10px] text-muted">
                          {s.type === "VIP" ? "VIP" : s.type === "COUPLE" ? "Đôi" : ""}
                        </span>
                        <X className="h-3 w-3 opacity-60 group-hover:opacity-100" strokeWidth={1.8} aria-hidden="true" />
                      </button>
                    ))}
                  </dd>
                )}
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-2">Tiền vé</dt>
                <dd className="font-mono text-ink">{formatVND(seatTotal)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-2">Bắp nước</dt>
                <dd className="font-mono text-ink">{formatVND(comboTotal)}</dd>
              </div>
            </dl>

            <div className="mt-5 border-t border-rule pt-4">
            <fieldset>
              <legend className="text-sm text-ink-2">Thanh toán qua</legend>
              <div className={`mt-2 grid gap-2 ${mockPaymentEnabled ? "grid-cols-3" : "grid-cols-2"}`}>
                {[
                  { id: "VNPAY", label: "VNPay" },
                  { id: "MOMO", label: "MoMo" },
                  ...(mockPaymentEnabled ? [{ id: "ATM", label: "Thẻ ATM" }] : []),
                ].map((m) => (
                  <label
                    key={m.id}
                    className={`relative flex cursor-pointer items-center justify-center rounded-md border py-2 text-sm transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-pencil ${
                      paymentMethod === m.id
                        ? "border-ink bg-ink text-paper-hi"
                        : "border-rule-strong text-ink-2 hover:border-ink hover:text-ink"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      value={m.id}
                      checked={paymentMethod === m.id}
                      onChange={() => setPaymentMethod(m.id)}
                      className="sr-only"
                    />
                    {m.label}
                  </label>
                ))}
              </div>
            </fieldset>
            </div>

            <div className="mt-5 flex items-baseline justify-between border-t border-rule-strong pt-4">
              <span className="text-sm text-ink-2">Tổng cộng</span>
              <span className="font-mono text-2xl font-medium text-ink">{formatVND(grandTotal)}</span>
            </div>

            {error && (
              <p role="alert" className="mt-4 flex items-start gap-2 rounded-md border border-key/40 bg-key/5 p-3 text-sm text-ink">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-key" strokeWidth={1.5} />
                <span>{error}</span>
              </p>
            )}

            <SakugaButton
              ref={confirmRef}
              type="button"
              reaction="quiet"
              disabled={submitting}
              onClick={handleCheckout}
              className="mt-5 flex w-full cursor-pointer items-center justify-center rounded-md bg-key py-3.5 text-base font-medium text-white transition-colors hover:bg-key-hover disabled:cursor-wait disabled:opacity-60"
            >
              {submitting
                ? "Đang giữ ghế…"
                : !isLoggedIn
                ? "Đăng nhập để đặt vé"
                : selectedIds.length === 0
                ? "Chọn ghế để tiếp tục"
                : `Tiếp tục thanh toán (${selectedIds.length} ghế)`}
            </SakugaButton>
          </div>
        </aside>
      </div>
    </div>
  );
}
