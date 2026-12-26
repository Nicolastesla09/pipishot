# HANDOFF: PipiShot, việc còn dở (26/12/2026)

File này thay cho `STATE.md` ở chỗ nào hai bên nói khác nhau. Cấu trúc code xem `README.md`.

## Đang ở đâu
- `main` = bản đang chạy ở https://pipishot.pages.dev. Cloudflare Pages tự đưa lên sau mỗi lần đẩy vào `main`, khoảng 1 phút, đôi khi trang trả bản cũ thêm 30 giây.

Đã xong, có trên `main`: 14 map xưa (phòng 55-68) với bồn cầu đúng thời, chống trùng map giữa các lượt (`src/fresh.js`), font Plus Jakarta Sans, khung điểm không đè logo/nút, 13 cảnh ma (`src/haunt.js`, `src/scares.js`), 10 map công sở (phòng 69-78) với đồng nghiệp nói xấu và sếp rắn (`src/office.js`, `src/officeart.js`, `src/officelines.js`).

## Luật phải giữ
1. **Không đưa bất cứ thứ gì về Việt Nam vào game**: địa danh, tên, đồ vật, câu thoại, hình (kể cả nón lá).
2. Không địa danh, nhãn hiệu, nhân vật có bản quyền. Không máu me, không khiêu dâm.
3. Vật lý là hàm thuần của (màn, thời gian): chơi thật, `predict()` và replay phải ra y hệt. Không dùng `Math.random` hay giờ máy trong mô phỏng.
4. Thứ tự màn phiên bản 1-6 đã phát hành: **không sửa các hash trong `tests/places.test.js`**. Muốn đổi cách chia màn thì thêm phiên bản 7.
5. Cảnh ma chỉ là hình và tiếng, không đổi đường nước. Tối đa 3 lần đổi sáng toàn màn hình mỗi giây, tôn trọng chế độ giảm chuyển động.
6. Chữ trong game có đủ 6 thứ tiếng: en, es, zh, ja, pt, id.
7. Màn hình chính để kiểm tra: điện thoại dọc 360x634.

Địa chỉ thử (chỉ chạy ở localhost): `#room=70` vào thẳng phòng 70, `#snake` gọi rắn, `#scare=doll` gọi cảnh ma (`woman crawler doll tall hands arm rocker dummies door shadow eyes other words smile`; thêm `!` để có cú hù).

## Việc 1: hình công sở nên làm lại (không gấp)

Phòng công sở: 69 pantry, 70 góc máy in, 71 phòng họp, 72 dãy bàn làm việc, 73 cầu thang thoát hiểm, 74 sảnh thang máy, 75 hầm xe, 76 căng tin, 77 phòng máy chủ, 78 phòng sếp. Phòng 69 là bản đầu, còn phẳng, nên dựng lại. Phòng 71: biểu đồ nằm ngoài khung điện thoại, nên kéo vào giữa.

Cách dựng (Blender dạng thư viện Python):
```sh
pip install bpy==5.3.1 pillow numpy        # Python 3.13
export REAL_TEX=/thu/muc/texture           # texture Poly Haven (CC0), tự tải lần đầu
python tools/office.py 77 --preview /tmp   # bản nháp
python tools/office.py 77 --samples 32 --threads 3   # bản chính, 7-15 phút
# nhân vật: cần dữ liệu MakeHuman (gói makehuman-data của Ubuntu)
SPP=32 THREADS=3 python tools/people.py /usr/share/makehuman/data art/scenes 15 sheet   # man-15.webp + .json
THREADS=3 python tools/people.py /usr/share/makehuman/data art/scenes 15 peek            # snake-peek.webp
```
Khung 2160x1200, điện thoại dọc chỉ thấy cột 735-1425: vật làm người ta nhận ra căn phòng phải nằm trong đó.

## Việc 2: dựng lại các phòng vẽ cũ cho thật hơn
Phòng 0-42 còn là tranh vẽ, trừ 5, 6, 8, 12, 16, 19, 37, 40 (0-3 nhìn đã khá thật). `tools/redo1.py` có sẵn cảnh cho 5, 6, 8, 14, 16, 19, 37, 40 (phòng 37 đã sửa cành cây cắm xuống bồn đất).
- Nhóm A: đã xong trên `main`: 5 núi sương, 6 phòng băng, 8 sân thượng gió, 16 boong tàu bão, 19 trạm mặt trăng, 37 nhà kính, 40 nhà sàn trên đầm biển (không nón lá, không ruộng lúa). Còn lại: 14 hang băng (đang dựng tách 3 dải).
- Nhóm B: 31, 39, 28, 21, 24, 36, 34. Sau đó: 4, 7, 9, 10, 11, 13, 15, 17, 18, 20, 22, 23, 25, 26, 27, 29, 30, 32, 33, 35, 38, 41.
- Mỗi phòng xong: thêm số vào `PHOTO_ROOMS` trong `src/scenes.js`, thêm vào biểu thức đường dẫn trong `server.js`, build, chạy `tests/scenes.test.js`.

## Kiểm tra
```sh
npm ci && npm run build
node --test --test-concurrency=2 tests/*.test.js     # khoảng 650 bài, lâu nhất là các bài bot chơi hết lượt
PORT=3400 npm start                                  # rồi, ở cửa sổ khác:
GAME_URL=http://localhost:3400/ node tests/browser.cjs            # hoặc thêm tên phần: scenes hazards visitor ...
GAME_URL=http://localhost:3400/ node tests/silent-browser.cjs     # tương tự với các tests/*-browser.cjs khác
# riêng auth cần bản build có đăng nhập:
AUTH_REQUIRED=true OUT_DIR=/tmp/authdist node build.js && DIST=/tmp/authdist PORT=3104 node server.js
node tests/auth-browser.cjs
```
`dist/` nằm trong git: sửa `src/` xong phải build lại rồi commit cả hai. Xung đột ở `dist/index.html` thì build lại, đừng gỡ tay. Các bài `*-browser.cjs` có thể thoát mã 0 dù trượt: luôn tìm `not ok` trong log. Máy quá tải làm vài bài trình duyệt hết giờ: chạy lại riêng bài đó.

## Chưa ai kiểm chứng
- Âm thanh cảnh ma, tiếng rắn, tiếng xì xào: mới đo độ to, chưa ai nghe.
- Điện thoại thật và Safari.
- Câu chữ es, zh, ja, pt, id chưa có người bản xứ đọc.
- Trên máy 360 px, búp bê và ma-nơ-canh lúc đứng xa khá nhỏ; đầu người cao lúc cúi bị nhãn thời tiết che một phần.
- Người chơi 16 màn mỗi lượt vẫn gặp lại khoảng 56% số map trong 5 lượt gần nhất: thuật toán không cứu được, chỉ thêm map mới giảm.

## Ý tưởng đã đề xuất, chưa được yêu cầu
Trang quyền riêng tư (cần email liên hệ công khai).
