import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "F.o.X — Đặt vé xem phim",
    short_name: "F.o.X",
    description: "Chọn suất, chọn ghế trên sơ đồ phòng chiếu, nhận vé QR để quét tại rạp.",
    lang: "vi",
    start_url: "/",
    display: "standalone",
    background_color: "#eef0ea",
    theme_color: "#232428",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
