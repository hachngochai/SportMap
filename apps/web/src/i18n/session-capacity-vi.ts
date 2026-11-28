export const sessionCapacityVi = {
  heading: "Số người trong buổi",
  participantLimit: "Tổng số người tối đa",
  simultaneous: "Số người chơi cùng lúc",
  hostPlays: "Tôi cũng tham gia chơi",
  guests: "Số người đã có ngoài app",
  goalkeepers: "Thủ môn đã có ngoài app",
  outfield: "Cầu thủ sân đã có ngoài app",
  summary: (total: number, simultaneous: number) => "Tối đa " + total + " người · " + simultaneous + " chơi cùng lúc",
  allocated: (occupied: number, openings: number) => "Đang giữ " + occupied + " chỗ · đang tuyển " + openings + " chỗ",
  invalid: "Tổng số người phải đủ cho chủ buổi, người đã giữ chỗ và các chỗ đang tuyển.",
  confirm: "Người đã có suất sẽ được thông báo để xác nhận lại khi thay đổi.",
  save: "Lưu số người",
};
