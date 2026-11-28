import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SportMap — Tìm kèo & sân chơi thể thao",
    short_name: "SportMap",
    description: "Tìm kèo, sân chơi và bạn chơi thể thao quanh khu vực bạn chọn.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f8f6",
    theme_color: "#006b50",
    icons: [
      { src: "/v6/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/v6/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
