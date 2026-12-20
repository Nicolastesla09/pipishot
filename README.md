# Pipi Shot

Game ngắm bắn bằng tiếng Việt với nhân vật người que. Phiên bản 3.0 tạo màn nối tiếp và thay đổi khung cảnh sau mỗi lần qua màn. Mở `dist/index.html` trong trình duyệt để chơi. Tệp này chứa sẵn mã game, phông chữ và hình nền. Âm thanh được tạo bằng Web Audio sau thao tác đầu tiên.

## Cách chơi

- Kéo dọc để chỉnh góc từ 0° đến 180°, kéo ngang để chỉnh áp lực. Có thể dùng hai thanh trượt hoặc các phím mũi tên. Chấm vàng chỉ gợi ý đoạn đầu quỹ đạo. Gió làm tia nước lệch, đặc biệt khi bắn cao.
- Giữ nút bắn hoặc phím cách để bắn, nhả để ngắt. Chỉnh góc và lực được cả khi đang bắn. Mặt, thân và chân phản ứng riêng nếu bị trúng nước.
- Thanh vàng là lượng nước còn lại trong lượt. Thanh hồng có hình hai quả thận là sức bắn. Bắn mạnh hao sức nhanh hơn. Khi sức giảm, tia nước ngắn dần. Nhả nút để hồi sức tự nhiên.
- Mỗi lượt có ba bình dự phòng. Nhấn B hoặc chạm vào nhóm bình để hồi tối đa 35 điểm phần trăm sức. Không mất bình nếu đã đầy sức. Bình chỉ hồi sức, lượng nước bắn không tăng.
- Biểu tượng bia ngắm cho biết phần trăm nước đã vào bồn và mốc một sao. Bắn hết nước và chờ giọt cuối cùng rơi để chốt điểm. Một sao là đủ qua màn. Bấm tạm dừng để xem mốc hai và ba sao.
- Nhấn Esc hoặc P để tạm dừng, R để chơi lại và M để đổi âm thanh. Bấm tên màn để xem các màn đã mở. Game tiếp tục từ màn xa nhất sau khi tải lại.
- Nút cúp mở bảng thành tích trên thiết bị. Hạng tính theo tổng điểm tốt nhất của từng màn. Điểm phụ thuộc số giọt trúng, số sao, độ khó, thời gian từ khi bắt đầu bắn và số bình còn lại. Khi chơi lại, chỉ phần vượt kỷ lục được cộng thêm.
- Trình duyệt giữ sao và âm thanh từ phiên bản trước nếu dùng cùng địa chỉ. Các chiến thắng cũ được quy đổi theo số sao. Bản ngoại tuyến và bản trên web có thể dùng vùng lưu trữ khác nhau. Nếu trình duyệt chặn lưu trữ, thành tích chỉ tồn tại trong phiên hiện tại.

## Phát triển

Dùng Node.js 22 trở lên và npm. Chạy từ thư mục chứa `package.json`.

```sh
npm ci
npm test
npm run build
npm start
```

Mở `http://localhost:3000`. Máy chủ chỉ trả về bản build. Sau khi sửa mã, chạy lại `npm run build` rồi tải lại trang.

Để chạy bộ kiểm tra trình duyệt, dùng một môi trường có Playwright và Chromium. Trong môi trường thiếu Playwright, có thể cài riêng bằng `npm install --no-save playwright`. Mặc định dùng `/usr/bin/chromium`, có thể đặt `CHROME_BIN` thành đường dẫn đến tệp Chromium tương ứng. Trong khi máy chủ chạy, mở terminal khác và chạy `node tests/browser.cjs`. Các nhóm kiểm tra độc lập gồm `layout`, `touch`, `desktop`, `offline` và `savedLevels`.

## Thiết kế và vật lý

- `src/levels.js` tạo bố cục, chọn cảnh và tăng dần mục tiêu. Cùng một số màn có cùng tham số mỗi khi chơi lại. Độ khó tăng dần rồi tiến sát một giới hạn để các màn vẫn có thể vượt qua. `src/ranking.js` tính điểm và lưu kỷ lục.
- `src/physics.js` dùng hệ tọa độ mét, trọng lực 9,81 m/s², lực cản tỉ lệ với vận tốc tương đối so với gió và bước tính 1/120 giây. Va chạm được tính trên đoạn đường đi tương đối giữa giọt và mục tiêu. Chỉ các giọt đi từ trên xuống qua miệng bồn mới được tính.
- `src/game.js` quản lý 200 phần nước bằng nhau, độ phân tán nhỏ của tia và hạt bắn tóe. Sức thận hồi 15 điểm phần trăm mỗi giây sau 0,26 giây nghỉ. Mô hình mô phỏng hạt trong mặt phẳng 2D. `src/liquid.js` xử lý độ bám trên sứ, giọt tụ lại khi tiếp xúc, lực cản và độ nảy trên sàn. Giọt thứ cấp không ghi điểm. Thanh áp lực sử dụng thang điều khiển của game từ 10% đến 100%.
- `src/rig.js` giải vị trí khuỷu tay và đầu gối từ chiều dài các đoạn chi, giữ chiều dài của từng đoạn chi khi đổi tư thế. Vùng va chạm di chuyển cùng các khớp. Khi giữ nút bắn, phản lực phụ thuộc áp lực và sức thận. Khi nhả nút, thân trên trở về tư thế nghỉ theo chuyển động lò xo có giảm chấn.
- `src/runner.js`, `src/room.js`, `src/stage.js` và `src/paint.js` vẽ người que và căn chỉnh cảnh theo tỉ lệ màn hình. Nguồn sáng từ bên trái tạo bóng đổ và hình phản chiếu trên sàn. Góc nhìn tự điều chỉnh để thấy cả các đường bắn cao.
- `src/water.js` dựng bề mặt tia nước theo vận tốc của từng hạt, vẽ gợn nước, nước bắn tóe và vũng nước trên sàn.
- `src/main.js`, `src/dialogs.js`, `src/audio.js`, `src/icons.js`, `src/index.html` và `src/ui.css` xử lý nhập liệu, giao diện, âm thanh và điểm.
- `tests/physics.test.js` so sánh với phương trình ném xiên và chạy thử các màn đại diện bằng giá trị áp lực nguyên. `tests/mechanics.test.js` kiểm tra ba phản ứng, nước trên bề mặt, sức thận, chuyển dữ liệu cũ và điểm hạng. `tests/motion.test.js` kiểm tra các khớp, phản lực và lượng nước khi bắn trượt.

## Hình ảnh và âm thanh

Ảnh phòng tắm dùng `art/bath.webp` và `art/portrait.webp` cho hai hướng màn hình. Tệp `art/rooms.webp` chứa ba cảnh Tokyo, lá đỏ và thủy cung. Ảnh nền được tạo riêng bằng công cụ tạo ảnh. Người que, giọt nước, logo và biểu tượng được vẽ bằng mã. Bản build có phông Be Vietnam Pro từ Fontsource và giấy phép của phông ở cuối HTML.

Bồn sứ được dựng bằng Blender 4.3 và kết xuất trước thành `art/porcelain.png`. Có thể dựng lại bằng `blender -b -t 2 -P tools/porcelain.py`, sau đó chạy `npm run build`. Khi thay đổi hình chiếu hoặc kích thước của mô hình, cập nhật tọa độ miệng bồn và chân đế trong `src/stage.js`. Người chơi chỉ cần trình duyệt.

Toàn bộ âm thanh, gồm tiếng tia nước, giọt chạm sứ và tiếng nước trong bồn, được tổng hợp trong trình duyệt. Không cần kết nối máy chủ âm thanh.
