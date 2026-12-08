# TOEIC 2026 · Study App

Ứng dụng học từ vựng TOEIC + làm đề Reading trên đề scan ETS 2026.

## Chạy nhanh

- **Chỉ học từ vựng (offline):** mở `index.html`.
- **Đầy đủ (Reading + đồng bộ SRS + thông báo):** chạy `run-server.bat`, mở `http://127.0.0.1:8123`.

Backend dùng FastAPI + SQLite, bind `127.0.0.1` nên chỉ máy này truy cập được.

Cài dependency (lần đầu):

```bash
pip install -r requirements.txt
```

## Tính năng

- Giao diện **giấy thi / bàn học**: Manrope + Be Vietnam Pro, một màu nhấn xanh rêu, không gradient/glow/emoji.
- 1.819 thẻ từ vựng (LC/RC + 30 chủ đề bổ sung kèm ví dụ).
- Phát âm play/pause/tạm dừng, dùng chung cho mọi nút loa (bảng từ vựng và thẻ học).
- SRS tự xếp phiên học, streak, đếm ngược ngày thi, sàng lọc từ đã biết.
- Thi Reading: 10 đề ETS, 28 trang đề/đề, phiếu trả lời 101–200, 75 phút, chấm điểm Part 5/6/7 và lưu lịch sử.
- Tiến độ lưu `localStorage` và tự đồng bộ lên `data/toeic.db` khi backend chạy.

## Dữ liệu

- `data/reading_answers.json` — đáp án RC 101–200 của 10 đề.
- `data/toeic.db` — tiến độ SRS và lịch sử làm bài (tự tạo, không commit).
- `data/page_cache/` — cache ảnh trang đề (tự tạo, không commit).

## Kiểm thử / tái tạo

```bash
# Tắt server trước khi chạy verify
python verify_backend.py

# Tái tạo đáp án từ ĐÁP ÁN.pdf
python build_reading_answers.py
```

## Ghi chú

- Phần Reading dùng chính trang scan trong `READING ETS 2026.pdf`, không OCR lại nội dung.
- Thông báo nhắc học chỉ hoạt động khi tab còn mở; muốn nhắc khi đã đóng trình duyệt cần PWA + push server.
- Đáp án chỉ trả về sau khi nộp bài; route công khai `/api/reading/answers/...` đã được bỏ.
