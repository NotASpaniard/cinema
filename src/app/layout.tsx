import type { Metadata } from "next";
import Script from "next/script";
import { Be_Vietnam_Pro, Bricolage_Grotesque, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { getSession } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { themeInitScript } from "@/lib/theme";

const ui = Be_Vietnam_Pro({
  variable: "--font-ui",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
});

const display = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin", "vietnamese"],
});

const figures = JetBrains_Mono({
  variable: "--font-figures",
  subsets: ["latin", "vietnamese"],
});

export const metadata: Metadata = {
  title: "F.o.X — Đặt vé xem phim",
  description:
    "Chọn phim, chọn suất, chọn ghế trên sơ đồ phòng chiếu và nhận vé QR ngay.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSession();

  return (
    <html
      lang="vi"
      data-theme="light"
      suppressHydrationWarning
      className={`${ui.variable} ${display.variable} ${figures.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <Navbar session={session} />
        <main className="flex-1">{children}</main>
        <Footer />
        <Script src="/sakuga/core.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
