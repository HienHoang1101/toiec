# UI/UX Rules — TOEIC 2026 Study App

Hướng thiết kế: **Exam paper / study desk** — giấy ấm, mực đậm, sans hiện đại, phẳng, một màu nhấn. Không dùng ngôn ngữ “AI SaaS”. Áp dụng cho `index.html` và mọi màn mới.

## 1. “AI look” là gì — và bị cấm

Các dấu hiệu làm giao diện trông như template AI:

- Gradient tím/xanh ở hero, nút, card; gradient text.
- Glow orb, noise overlay, glassmorphism, backdrop blur.
- Neon nhiều màu (xanh, tím, hồng, vàng) cùng lúc.
- Emoji làm icon (🎧 📖 📌 🎯 🃏 ⚡ 📝).
- Card bo tròn 20–28px, pill cho mọi thứ, shadow lớn.
- Label uppercase giãn chữ 2px ở khắp nơi.
- Mọi section đều fade-in; dashboard toàn “stat cards”.
- Nút primary dạng gradient nổi, hover nhảy lên.

Quy tắc: **một màu nhấn, bề mặt phẳng, typography làm chủ đạo**. Trang phải giống một cuốn sổ/đề thi được thiết kế, không giống landing page SaaS.

## 2. Design tokens

### Màu giấy

| Token | Giá trị | Dùng cho | Contrast trên card |
|---|---|---|---|
| `--bg` | `#F4EFE5` | nền giấy | — |
| `--surface` | `#ECE5D8` | nền phụ | — |
| `--card` | `#FFFDF8` | card, bảng, modal | — |
| `--border` / `--border2` | `#DCD3C3` / `#C9BEAA` | viền mảnh / viền nhấn | — |
| `--text` | `#211C16` | mực chính | 16.63 |
| `--muted` | `#6D6456` | chữ phụ, metadata | 5.73 |
| `--muted2` | `#4E463C` | chữ phụ quan trọng | 9.12 |
| `--accent` | `#1F5A45` | xanh rêu: CTA, nghĩa từ, tiến độ | 7.92 |
| `--accent2` | `#A23B2A` | gạch đỏ: lỗi, “Quên”, cảnh báo | 6.46 |
| `--accent3` | `#2F6B4F` | xanh lá: đúng, “Dễ”, hoàn thành | 6.19 |
| `--gold` | `#8A5A1B` | hổ phách: streak, “Khó”, nhấn | 5.80 |
| `--purple` | `#6B4E71` | mận: phiên âm, chủ đề | 6.99 |

- Chữ thường ≥ **4.5:1**; chữ lớn ≥ 3:1.
- Không dùng màu làm tín hiệu duy nhất; luôn kèm nhãn/icon chữ.

### Typography

- **Manrope** (sans, geometric/neo-grotesque): h1/h2/h3, từ vựng, điểm số, số liệu lớn, tên đề.
- **Be Vietnam Pro** (sans): body, label, button, bảng, đáp án — tối ưu cho tiếng Việt.
- Body 14px, line-height 1.5; metadata 11–12px.
- Chỉ dùng 2 family: Manrope (display) + Be Vietnam Pro (body). Không dùng Arial, Inter, Lexend.

### Type scale (8 bước)

| Token | Size | Dùng cho |
|---|---|---|
| `--fs-caption` | 11px | label, metadata nhỏ, tag, số câu, trạng thái SRS |
| `--fs-meta` | 12px | ghi chú, pager, tab test, đáp án A–D, thông tin phụ |
| `--fs-body` | 14px | body, bảng, chip, button, input, nghĩa từ |
| `--fs-emphasis` | 16px | từ vựng, tiêu đề nhỏ trong card, tên đề |
| `--fs-h3` | 20px | modal title, kết quả Part, timer |
| `--fs-h2` | 26px | dashboard/section/reading heading |
| `--fs-num` | 32px | test number, summary score, từ trên flashcard |
| `--fs-display` | 56px | hero, từ đang học, điểm Reading |

Mọi font-size trong UI phải lấy từ 8 token này (trừ icon/symbol và clamp responsive của hero). Không thêm cỡ lẻ 9.5/10.5/13.5.

### Quyết định font (đã kiểm tra)

- **Manrope** cho display: khung geometric/neo-grotesque cổ điển, chi tiết hiện đại, x-height cao, lên heading lớn rất gọn; có subset tiếng Việt.
- **Be Vietnam Pro** cho body: thiết kế cho tiếng Việt, dấu rõ, đọc lâu tốt; giữ toàn bộ UI/body.
- Đã mở file `.woff2` subset Vietnamese và kiểm tra `cmap`: `ắ ằ ẳ ẵ ặ ế ề ể ễ ệ ố ồ ổ ỗ ộ ớ ờ ở ỡ ợ ứ ừ ử ữ ự ỳ ỵ ỷ ỹ đ ₫` đều có glyph ở cả hai font.
- Fallback stack là family còn lại (`Manrope → Be Vietnam Pro` và ngược lại), **không đặt Arial** trong stack.
- Đã loại: Plus Jakarta Sans (ấm/startup hơn), Work Sans (bớt trend), Archivo (lạnh/editorial), DM Sans, Figtree, Instrument Sans (không có subset Vietnamese trên Google Fonts tại thời điểm kiểm tra).
- Heading không gradient; nhấn bằng italic + màu accent.

### Spacing / radius / shadow

- Spacing: 4 / 8 / 12 / 16 / 20 / 24 / 32 / 48.
- Radius: 3–6px cho control/table, 8–10px cho card/modal. Không dùng 20–28px cho card.
- Shadow: chỉ modal/overlay; card dùng border 1px.
- Nội dung max-width 1180px; gutter 16px.

## 3. Layout & breakpoints

| Breakpoint | Quy tắc |
|---|---|
| ≥ 901px | Reading: viewer + answer sheet 2 cột; dashboard 2 cột |
| ≤ 900px | Reading xếp dọc: viewer 56% / sheet 44%; hub xếp dọc |
| ≤ 820px | Dashboard xếp dọc; ring căn giữa |
| ≤ 700px | Stats thành lưới 3×2; section tabs wrap, ẩn icon/số đếm |
| ≤ 600px | Bảng ẩn cột “Loại từ”; nút full-width khi cần |
| ≤ 520px | Answer sheet 1 cột; nút đáp án 36px; ẩn tên đề, giữ đồng hồ |

- Hơn 10 tab (30 chủ đề) → scroll ngang một hàng.
- Bảng dài → phân trang 50 dòng; pager ở cuối.
- Overlay: `role="dialog"`, `aria-modal="true"`, khóa scroll, Esc đóng.

## 4. Component rules

### Button

- **Primary**: một per view, nền `--accent`, chữ giấy, radius 4, height ≥ 44px.
- **Ghost**: viền `--border2`, nền trong suốt.
- **Text link**: màu accent + mũi tên `→`, **không gạch chân**; dùng cho hành động phụ (“Học ngay →”).
- Icon button: 32–40px, luôn có `title` + `aria-label`; trên overlay tối dùng icon giấy, hover nền accent3.
- Disabled: opacity 0.35; loading: đổi chữ (“Đang chấm…”).
- Focus-visible: outline 2px accent, offset 2px.

### Tabs / chip

- Section tabs: text + underline; active là border-bottom accent, **không** nền gradient.
- Chip lọc: hình chữ nhật radius 4; **mọi chip active dùng cùng nền mực, chữ giấy** — không có màu active riêng cho “Đã đánh dấu”.
- Hành động luyện thêm (Quiz/Flashcard) là **text link** trong nhóm có label “Luyện thêm”, không dùng chip/filter để tránh bị hiểu là trạng thái đang chọn.
- Test tabs: text nhỏ, active underline; không pill.

### Table

- Header nền giấy đậm hơn, chữ uppercase 10px.
- Row border mảnh; hover nền `#F8F3E8`; không animation.
- Word: mực đậm; meaning: xanh rêu; example: nâu nhạt italic.
- Nút nghe là icon tròn nhỏ; sao là ký tự `★/☆`, không emoji.
- Empty state có câu giải thích, không icon emoji.

### Overlay / modal

- Nền phủ nâu mực `#211C16`, **không blur**, cho màn học/quiz/flashcard.
- Modal/card giấy, radius 10, shadow nhẹ.
- Nút đóng trên overlay tối: icon giấy `#F4EFE5`, border `#8A7E6C`; hover nền `accent3` + icon giấy; focus outline giấy.
- Esc đóng; đóng giữa bài thi → confirm; đang chấm → chặn đóng.

### Form

- Label trên, input nền giấy, border 1px, radius 5.
- Lỗi nói cách sửa; focus viền accent.

### Feedback

- Toast giấy, viền trái accent, `role="status"`, `aria-live="polite"`, 3.4s.
- Loading có chữ trạng thái; error có bước tiếp theo.

### Phát âm / audio

- Nút loa có 3 trạng thái: **play** (idle) → **pause** (đang đọc) → **play + paused** (tạm dừng).
- Đang đọc: icon pause bằng 2 thanh CSS (không dùng emoji), border accent3.
- Tạm dừng: icon play, border gold, `aria-label="Tiếp tục phát âm"`.
- Đọc xong/lỗi: tự về play, `aria-label="Phát âm ..."`.
- Chỉ một audio tại một thời điểm: bấm từ khác sẽ dừng từ cũ; chuyển thẻ/đổi filter cũng dừng.
- Mọi nút loa (bảng từ vựng, thẻ học) dùng chung cơ chế này; `aria-label` và `title` đổi theo trạng thái.

## 5. Quy tắc riêng cho màn thi Reading

1. Đồng hồ luôn hiện (kể cả mobile); ≤ 5 phút đổi đỏ, không cần pulse.
2. Số câu đã làm luôn hiện; `aria-live="polite"`.
3. Chọn đáp án phản hồi ngay; cho phép bỏ chọn; `aria-pressed`.
4. Nộp khi còn câu trống → cảnh báo; hết giờ tự nộp.
5. Đóng giữa bài → cảnh báo mất bài.
6. Kết quả: điểm lớn, breakdown Part 5/6/7, danh sách câu sai, thời gian.
7. Ảnh đề có alt động; cache 1 năm; preload trang kế.
8. Answer sheet dày 100 câu: nút 30px desktop / 36px mobile là **ngoại lệ có chủ đích**; nút chính vẫn ≥ 44px.

## 6. Accessibility checklist

- [ ] Contrast chữ ≥ 4.5:1 (đã đo token giấy).
- [ ] Focus-visible rõ trên mọi control.
- [ ] Keyboard: Tab, Enter/Space, Esc; ← → chuyển trang Reading.
- [ ] Touch target chính ≥ 44px; dày đặc ≥ 30–36px.
- [ ] `aria-label` cho icon, sao, phát âm, đáp án.
- [ ] `role="dialog"` + `aria-modal` cho overlay.
- [ ] `aria-live` cho số câu đã làm và toast.
- [ ] `prefers-reduced-motion` tắt animation.
- [ ] Ảnh có alt; không dùng màu làm tín hiệu duy nhất.
- [ ] `lang="vi"`, favicon và theme-color có.

## 7. Microcopy

- Động từ, xưng “bạn”: “Bắt đầu phiên học”, “Nộp bài”, “Học chủ đề này”.
- Lỗi actionable: “Không tải được trang đề. Chạy run-server.bat và thử lại.”
- Số liệu có đơn vị: “25 từ”, “75 phút”, “101–200”.
- Không dùng emoji trong UI; ký hiệu chỉ dùng khi thật cần (`★`, `▶`, `×`).

## 8. Performance

- Ảnh đề 1200px JPEG q82, cache; không render lại mỗi lần mở.
- Preload trang kế; giữ khung ảnh để tránh layout shift.
- Bảng chỉ render 50 dòng.
- Sync SRS debounce 1.2s; payload ~200KB tối đa.

## 9. Chuẩn tham chiếu

Đây là các chuẩn/nguồn chính thức dùng để đối chiếu, không phải rule of thumb cá nhân:

- **WCAG 2.2 (W3C, ISO/IEC 40500:2025)** — accessibility: contrast, keyboard, focus, target size, labels. Quickref: `https://www.w3.org/WAI/WCAG22/quickref/`
- **ISO 9241-210** — quy trình human-centred design: research → design → evaluate → iterate.
- **Material Design 3** (Google), **Human Interface Guidelines** (Apple), **Fluent 2** (Microsoft), **Carbon** (IBM), **Ant Design** — tham chiếu component states, spacing, typography, motion.
- **Nielsen Norman Group — 10 Usability Heuristics** — visibility, match real world, control, consistency, error prevention, recognition, flexibility, minimalism, error recovery, help.
- **Laws of UX** — Fitts's Law (target size), Hick's Law (số lựa chọn), Jakob's Law (quen thuộc), Miller's Law (chunking).

Khi có xung đột: **WCAG 2.2 thắng**; sau đó đến design system đang dùng; cuối cùng là thẩm mỹ.

## 10. Heuristic → app

| Heuristic | Cách app đáp ứng |
|---|---|
| Visibility of status | Đồng hồ, số câu đã làm, toast, loading “Đang chấm…”, ring tiến độ |
| Match real world | Đề scan + phiếu 101–200 giống bài thi giấy; Part 5/6/7 |
| User control & freedom | Đóng bằng Esc, confirm khi thoát bài, bỏ chọn đáp án, làm lại đề |
| Consistency | Token giấy, 2 font, button/tab/chip cùng hệ |
| Error prevention | Cảnh báo câu trống, confirm thoát, validate ngày/giờ |
| Recognition over recall | Nhãn Part + khoảng câu, trạng thái “Mới/Đến hạn/Thuộc”, lịch sử |
| Flexibility | Phím Space/1–4, ← →, zoom, đổi thứ tự học, sàng lọc |
| Minimalist | Một màu nhấn, không gradient/emoji, 1 primary CTA |
| Error recovery | Danh sách câu sai + đáp án, thử lại, khôi phục tiến độ từ server |
| Help | Hint trong settings, README, thông báo lỗi actionable |

## 11. Checklist review một màn hình

1. Có gradient/glow/emoji trang trí nào không? Nếu có, bỏ.
2. Chỉ có một primary action rõ ràng?
3. Chữ phụ có đọc được trên giấy không?
4. Tab focus có thấy không?
5. Mobile 390px có tràn/che nút không?
6. Icon có nhãn cho screen reader chưa?
7. Đồng hồ / số câu / tiến độ có luôn hiện không?
8. Có hành động nào chỉ dựa vào màu không?
9. Đóng giữa luồng có confirm không?
10. Animation có tắt được bằng reduced motion không?
