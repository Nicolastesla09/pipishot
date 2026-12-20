# Pipi Shot · Kế hoạch nâng cấp 3.0

## Lối chơi

1. Mở góc từ 0° đến 180°. Rút đường chấm vàng xuống đoạn đầu quỹ đạo. Bỏ dấu dự báo điểm hứng của bồn di động. Người chơi quan sát gió, tập bắn từng nhịp và học từ điểm rơi.
2. Gắn các vùng va chạm vào bộ khớp của người que. Kiểm tra trúng đầu, thân và chân, sau đó trở về tư thế ngắm. Tách phản ứng nhân vật khỏi logic ghi điểm.
3. Tách nước trong lượt và sức thận. Sức thấp làm giảm tốc độ phóng. Nhả nút để hồi sức. Cho ba bình mỗi lượt và hỗ trợ dùng bình bằng phím B hoặc ngón tay thứ hai.
4. Tính giao điểm của đường bay với đường bao bồn, tường, bệ và sàn. Cho giọt bám theo bồn, trượt, rơi, nảy, lăn và tụ thành vũng. Chỉ tính điểm cho hạt gốc đi xuống qua mặt nước.
5. Đổi cảnh qua mỗi màn. Tăng dần yêu cầu vào bồn, rút ngắn đường ngắm và phối hợp gió, độ cao, chướng ngại và chuyển động. Tạo tham số từ số màn để lượt chơi lại có cùng điều kiện ban đầu.
6. Mở màn kế tiếp khi đủ sao. Hiển thị những màn đã mở, phân trang khi cần. Lưu điểm tốt nhất của mỗi màn, tính hạng tổng và chuyển sao cũ sang bản mới trên cùng thiết bị.

## Kiểm tra và bàn giao

- Chạy `npm test` để so sánh với phương trình ném xiên, kiểm tra va chạm, sức thận, trạng thái nhân vật, điểm và khả năng vượt các màn đại diện. Kiểm tra lượt giữ nút mặc định không tự thắng.
- Dùng `npm run build`, `npm start` và `node tests/browser.cjs` để thử màn hình ngang và dọc, chuột, bàn phím, cảm ứng đa điểm, lưu tiến độ, chuyển cảnh, xem bảng hạng và chơi ngoại tuyến.
- Đóng gói HTML độc lập, mã nguồn, dữ liệu hình ảnh, kịch bản kiểm tra và hướng dẫn. Cài lại gói từ tệp khóa trong thư mục sạch, dựng lại game rồi đối chiếu từng byte với bản tải xuống và bản phục vụ trên cổng 3000.
