import type { Bounds, Point } from "./search";

export type Country = {
  name: { vi: string; en: string };
  timeZone: string;
  currency: string;
  bounds: Bounds;
  anchors: { id: string; label: string; point: Point }[];
};

export const previewCountry: Country = {
  name: { vi: "Việt Nam", en: "Vietnam" },
  timeZone: "Asia/Ho_Chi_Minh",
  currency: "VND",
  bounds: { west: 101.8, south: 7.8, east: 116, north: 23.5 },
  anchors: [
    { id: "ha-noi", label: "Hà Nội", point: { lng: 105.824, lat: 21.031 } },
    { id: "da-nang", label: "Đà Nẵng", point: { lng: 108.223, lat: 16.058 } },
    { id: "can-tho", label: "Cần Thơ", point: { lng: 105.783, lat: 10.034 } },
    { id: "ho-chi-minh-city", label: "TP. Hồ Chí Minh", point: { lng: 106.719, lat: 10.785 } },
    { id: "thao-dien", label: "Thảo Điền", point: { lng: 106.735, lat: 10.805 } },
    { id: "binh-thanh", label: "Bình Thạnh", point: { lng: 106.715, lat: 10.809 } },
    { id: "ben-thanh", label: "Bến Thành", point: { lng: 106.694, lat: 10.774 } },
    { id: "quan-7", label: "Quận 7", point: { lng: 106.705, lat: 10.731 } },
  ],
};
