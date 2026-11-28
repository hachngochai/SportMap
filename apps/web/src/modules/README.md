# Module SportMap

Tạo module khi bắt đầu triển khai nghiệp vụ tương ứng. Mỗi module sở hữu route nghiệp vụ, schema và service. Next.js App Router trong src/app gọi vào module. Các module đọc dữ liệu qua hợp đồng công khai và dùng sự kiện nghiệp vụ để nối các tác vụ phụ.

- auth — tài khoản, phiên, quyền và hồ sơ người chơi.
- map — sân, quét theo vùng và theo bán kính quanh điểm ghim.
- games — đăng kèo, xin suất, hủy và danh sách chờ.
- matching — lời rủ, tìm bạn chơi và lời mời hai chiều.
- chat — quyền truy cập và nhắn tin theo kết nối hoặc kèo.
- trust — báo cáo, chặn, tham dự và uy tín.
- booking — giữ chỗ cho đặt sân khi đến giai đoạn triển khai.
