# TOEIC 2026 · Workspace

Ứng dụng học từ vựng TOEIC + làm đề Reading trên đề scan ETS 2026, dựng như một workspace kiểu VS Code (Dark+).

## Chạy nhanh

- **Chỉ học từ vựng (offline):** mở `index.html` — các view từ vựng, phiên học, quiz, flashcard, cài đặt và palette vẫn chạy; **mục Reading cần server** (danh sách đề, ảnh trang, nộp bài, đáp án).
- **Đầy đủ (Reading + đồng bộ SRS + thông báo):** chạy `run-server.bat`, mở `http://127.0.0.1:8123`.

Backend FastAPI + SQLite, bind `127.0.0.1` nên chỉ máy này truy cập được. Cài dependency lần đầu:

```bash
pip install -r requirements.txt
```

## GitHub Pages

- `https://hienhoang1101.github.io/toiec/` — workspace tĩnh (Từ vựng, phiên SRS, quiz, flashcard, cài đặt, palette).
- Reading và đồng bộ cần server; trên Pages API trả 404 nên status là Offline và mục Reading báo chạy `run-server.bat`.
- Tiến độ trên Pages nằm trong localStorage của origin Pages, tách khỏi bản local/server; dùng Xuất/Nhập để chuyển.
- Site Pages là public (repo public), gồm cả `data/reading_answers.json` và `data/explanations/`; không dùng nếu bạn muốn nội dung riêng tư.
- Lời giải là dữ liệu tĩnh trong `data/explanations/` nên cũng public giống đáp án; Pages không có API nên tab Giải thích vẫn cần server.

## Giao diện workspace

- **Activity bar + sidebar:** Hôm nay, Từ vựng, Luyện tập, Đề thi, Cài đặt; sidebar thu gọn bằng Ctrl+B.
- **Tab:** mọi view mở thành tab (Hôm nay, danh sách từ, phiên học, quiz, flashcard, đề, kết quả, cài đặt). Mở lại tab cũ thì kích hoạt, không tạo trùng.
- **Split editor:** danh sách từ + chi tiết từ; đề Reading + phiếu trả lời 101–200.
- **Command palette (Ctrl+P):** tìm từ vựng (bỏ dấu tiếng Việt), đề thi, view/hành động và tab đang mở.
- **Reload restore:** tab, bộ lọc từng tab từ vựng, phiên SRS và bài Reading đang làm (đáp án, trang, zoom, đồng hồ) được khôi phục từ `localStorage`.
- **Status bar:** trạng thái đồng bộ, phiên đang chạy, đồng hồ đề, đến hạn, chuỗi, tiến độ, ngày thi.
- **Desktop-only:** tối thiểu 1024×700; dưới ngưỡng giữ min-width và cuộn ngang kèm banner, không có layout mobile.

## Tính năng

- 1.819 từ vựng (LC/RC + 30 chủ đề bổ sung kèm ví dụ), danh sách virtual scroll, tìm/lọc/sao.
- SRS tự xếp phiên học, streak, đếm ngược ngày thi, sàng lọc từ đã biết; quiz và flashcard lấy theo bộ lọc đang mở.
- Phát âm play/pause/tạm dừng dùng chung một audio manager.
- Thi Reading: 10 đề ETS, 28 trang/đề, phiếu 101–200, 75 phút, chấm điểm Part 5/6/7, xem lại đề sau khi nộp.
- Tiến độ lưu `localStorage` và tự đồng bộ lên `data/toeic.db` khi backend chạy.

## Dữ liệu

- `data/reading_answers.json` — đáp án RC 101–200 của 10 đề.
- `data/reading_text/` — text layer 28 trang/đề (một file mỗi đề), dùng để đối chiếu trích dẫn và mở đúng trang.
- `data/explanations/` — lời giải tiếng Việt 101–200 (một file mỗi đề); chỉ bản đã duyệt mới được trả về.
- `data/toeic.db` — tiến độ SRS và lịch sử làm bài (tự tạo, không commit).
- `data/page_cache/` — cache ảnh trang đề (tự tạo, không commit).

## Duyệt lời giải

Lời giải mới soạn ở trạng thái `draft` và phải duyệt trước khi hiện cho người học. Chạy `python server.py` rồi mở `http://127.0.0.1:8123/review?test=1`.

1. Lọc **Có lỗi** để xử lý các câu validator báo trước, đối chiếu với ảnh trang đề bên phải.
2. Sửa `answer`, `evidence`, `why_correct`, `why_wrong`, `translation`, `grammar`, `vocab`, `notes`, kể cả `question.page` và `question.quote` nếu cần.
3. **Lưu nháp** giữ nguyên chỉnh sửa kể cả khi câu còn lỗi. **Duyệt** chỉ thành công khi không còn lỗi; duyệt câu còn lỗi sẽ bị hạ về nháp.
4. Sau khi duyệt, chỉ bản `approved` mới được `/api/explanations/{test}` trả về sau khi nộp bài.

Mỗi lần lưu ghi thẳng vào `data/explanations/test-01.json` (không có bản nháp riêng). Duyệt xong cả 100 câu thì commit file dữ liệu đã duyệt.

**Bảo mật:** `/review` và API review không có xác thực ở tầng ứng dụng. Chỉ chạy ở máy local, hoặc đặt sau Caddy/basic auth (xem `Caddyfile.example`); không mở cổng 8123 trực tiếp ra Internet. Image Docker chạy uvicorn với `--host 0.0.0.0`, nên bắt buộc phải nằm sau proxy có xác thực. `/review` trong Docker chỉ hiện được ảnh trang đề khi mount `READING ETS 2026.pdf`; bản local có sẵn PDF nên xem được bình thường.

## Kiểm thử / tái tạo

```bash
# E2E (Playwright; tự khởi động server nếu cổng 8123 trống)
npx playwright test

# Backend (cần cổng 8123 trống)
python verify_backend.py

# Tái tạo đáp án từ ĐÁP ÁN.pdf
python build_reading_answers.py

# Kiểm tra text layer + lời giải (read-only)
python verify_explanations.py --test 1
```

## Ghi chú

- Reading dùng chính trang scan trong `READING ETS 2026.pdf`, không OCR lại nội dung.
- Thông báo nhắc học chỉ hoạt động khi tab còn mở; muốn nhắc khi đã đóng trình duyệt cần PWA + push server.
- Đáp án chỉ trả về sau khi nộp bài; route công khai `/api/reading/answers/...` đã được bỏ.
- Quy ước thiết kế: `docs/UI-UX-RULES.md`.
