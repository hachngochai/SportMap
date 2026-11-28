import "server-only";
import type { Game, Sport, Venue } from "./contracts";

export const sampleSports: Sport[] = [
  { id: "billiards", name: { vi: "Bi-a", en: "Billiards" }, icon: "🎱", color: "green" },
  { id: "football", name: { vi: "Bóng đá", en: "Football" }, icon: "⚽", color: "green" },
  { id: "badminton", name: { vi: "Cầu lông", en: "Badminton" }, icon: "🏸", color: "orange" },
  { id: "pickleball", name: { vi: "Pickleball", en: "Pickleball" }, icon: "🏓", color: "blue" },
  { id: "basketball", name: { vi: "Bóng rổ", en: "Basketball" }, icon: "🏀", color: "orange" },
  { id: "tennis", name: { vi: "Tennis", en: "Tennis" }, icon: "🎾", color: "green" },
  { id: "running", name: { vi: "Chạy bộ", en: "Running" }, icon: "🏃", color: "blue" },
  { id: "cycling", name: { vi: "Đạp xe", en: "Cycling" }, icon: "🚲", color: "blue" },
  { id: "swimming", name: { vi: "Bơi", en: "Swimming" }, icon: "🏊", color: "blue" },
];

const venues = {
  thaoDien: { city: "TP. Hồ Chí Minh", id: "thao-dien", name: "Sân Thảo Điền", area: "Thảo Điền", point: { lng: 106.735, lat: 10.805 } },
  anPhu: { city: "TP. Hồ Chí Minh", id: "an-phu", name: "Sân An Phú", area: "An Phú", point: { lng: 106.750, lat: 10.802 } },
  binhThanh: { city: "TP. Hồ Chí Minh", id: "binh-thanh", name: "Sân Bình Thạnh", area: "Bình Thạnh", point: { lng: 106.715, lat: 10.809 } },
  central: { city: "TP. Hồ Chí Minh", id: "central", name: "Sân Bến Thành", area: "Bến Thành", point: { lng: 106.694, lat: 10.774 } },
  south: { city: "TP. Hồ Chí Minh", id: "south", name: "Sân Tân Phong", area: "Quận 7", point: { lng: 106.705, lat: 10.731 } },
} satisfies Record<string, Venue>;

const sessions: (Omit<Game, "startsAt"> & { hoursAway: number })[] = [
  { id: "ha-noi-football", sportId: "football", title: { vi: "Bóng đá sân 5 giao lưu", en: "Social five-a-side" },
    venue: { id: "ha-noi-venue", name: "Sân mẫu", city: "Hà Nội", area: "Hà Nội", point: { lng: 105.824, lat: 21.031 } },
    hoursAway: 4, openSlots: 2, level: "all" },
  { id: "da-nang-badminton", sportId: "badminton", title: { vi: "Cầu lông đôi giao lưu", en: "Social badminton doubles" },
    venue: { id: "da-nang-venue", name: "Sân mẫu", city: "Đà Nẵng", area: "Đà Nẵng", point: { lng: 108.223, lat: 16.058 } },
    hoursAway: 6, openSlots: 2, level: "all" },
  { id: "can-tho-pickleball", sportId: "pickleball", title: { vi: "Pickleball đổi cặp", en: "Rotating pickleball doubles" },
    venue: { id: "can-tho-venue", name: "Sân mẫu", city: "Cần Thơ", area: "Cần Thơ", point: { lng: 105.783, lat: 10.034 } },
    hoursAway: 8, openSlots: 3, level: "all" },
  { id: "badminton-doubles", sportId: "badminton", title: { vi: "Cầu lông đôi giao lưu", en: "Social badminton doubles" }, venue: venues.thaoDien, hoursAway: 1, openSlots: 2, level: "intermediate" },
  { id: "football-five", sportId: "football", title: { vi: "Bóng đá sân 5 · thiếu 1 người", en: "Five-a-side · one spot open" }, venue: venues.binhThanh, hoursAway: 2, openSlots: 1, level: "all" },
  { id: "pickleball-newbies", sportId: "pickleball", title: { vi: "Pickleball social cho người mới", en: "Beginner pickleball social" }, venue: venues.anPhu, hoursAway: 3, openSlots: 4, level: "beginner" },
  { id: "pickleball-open", sportId: "pickleball", title: { vi: "Pickleball giao lưu đổi cặp", en: "Rotating pickleball doubles" }, venue: venues.thaoDien, hoursAway: 19, openSlots: 3, level: "all" },
  { id: "badminton-practice", sportId: "badminton", title: { vi: "Cầu lông tập nhẹ cuối buổi", en: "Casual badminton practice" }, venue: venues.central, hoursAway: 22, openSlots: 3, level: "beginner" },
  { id: "football-seven", sportId: "football", title: { vi: "Bóng đá sân 7 giao hữu", en: "Seven-a-side friendly" }, venue: venues.south, hoursAway: 26, openSlots: 2, level: "intermediate" },
];

export function getSampleGames(now: Date): Game[] {
  const nextHour = Math.floor(now.getTime() / 3_600_000) * 3_600_000;
  return sessions.map(({ hoursAway, ...game }) => ({
    ...game,
    startsAt: new Date(nextHour + hoursAway * 3_600_000).toISOString(),
  }));
}
