export function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(amount) + "\u00a0đ";
}

export function calculateSeatPrice(basePrice: number, seatType: string): number {
  switch (seatType) {
    case "VIP":
      return basePrice + 25000;
    case "COUPLE":
      return basePrice + 45000;
    default:
      return basePrice;
  }
}

/**
 * Cinemas are in Vietnam, so dates and times are always shown in Vietnam time, whatever timezone the
 * server or the visitor's browser runs in. This also keeps server and client markup identical.
 */
export const VN_TZ = "Asia/Ho_Chi_Minh";

/** Calendar day in Vietnam time, as "YYYY-MM-DD" (for grouping and comparing days). */
export function dayKeyVN(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("en-CA", { timeZone: VN_TZ }).format(date);
}

export function formatTimeVN(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: VN_TZ,
  });
}

export function formatDateVN(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return date.toLocaleDateString("vi-VN", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    timeZone: VN_TZ,
  });
}

export function formatFullDateVN(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: VN_TZ,
  });
}
