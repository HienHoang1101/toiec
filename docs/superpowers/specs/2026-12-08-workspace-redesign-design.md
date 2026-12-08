# TOEIC 2026 — Workspace kiểu VS Code · Thiết kế

Ngày: 2026-12-08
Trạng thái: chờ duyệt
Thay thế hướng cũ: “Exam paper / study desk” trong `docs/UI-UX-RULES.md`

## 1. Mục đích và lý do

Chủ app muốn giao diện trông như một **workspace lập trình** — VS Code hay IDE tương tự — thay cho hướng giấy thi hiện tại. Đã chốt qua mockup:

- Dựng lại app thành workspace: activity bar, sidebar Explorer, tab, vùng editor, status bar.
- Chọn **phương án C**: sidebar + hai vùng editor (danh sách bên trái, chi tiết bên phải; đề thi bên trái, phiếu trả lời bên phải).
- **Không cần mobile.** Thiết kế desktop-first, không làm breakpoint điện thoại.

Lý do: app hiện là một trang dài (hero, dashboard, bảng 1.819 từ, hub Reading) cộng 4 overlay toàn màn hình. Chuyển sang workspace giúp điều hướng theo mục, giữ ngữ cảnh khi học (danh sách + chi tiết), và làm việc với đề Reading (đề + phiếu) trong một khung.

## 2. Mục tiêu

- Toàn bộ app nằm trong một khung workspace thống nhất, mở tab như file.
- Tra từ nhanh: danh sách + chi tiết cạnh nhau; tìm kiếm, lọc, phát âm, đánh dấu.
- Phiên SRS, quiz, flashcard, thi Reading, kết quả, cài đặt đều là tab — không còn overlay che toàn bộ.
- Trạng thái học luôn thấy ở status bar: đến hạn, chuỗi, tiến độ, đồng hồ thi.
- Giữ nguyên dữ liệu, logic SRS, logic chấm Reading và backend hiện có.
- Desktop, màn hình ≥ 1024×700; đẹp ở 1280–1920.

## 3. Không nằm trong phạm vi

- Không làm mobile/tablet. Dưới 1024px (kể cả khi zoom): giữ workspace min-width 1024, cuộn ngang + thông báo; không dựng layout hẹp.
- Không có theme sáng, không đổi theme.
- Không mô phỏng menu File/Edit, nút thu nhỏ/phóng cửa sổ, terminal thật, minimap trang trí.
- Không thêm chức năng học mới (không thêm dạng bài, không đổi thuật toán SRS/chấm điểm).
- Không đổi API backend, schema SQLite, dữ liệu từ vựng/đề.
- Không xem lại chi tiết câu sai của lần làm cũ; kết quả đầy đủ chỉ có ngay sau khi nộp.
- Không tách repo thành framework/build tool; vẫn là HTML/CSS/JS chạy trực tiếp.

## 4. Anti-goals

- Không thành “landing page SaaS đội lốt IDE”: không gradient, glow, blur, emoji, card bo tròn lớn, animation trang trí.
- Không bắt chước VS Code đến mức thêm chrome giả không hoạt động (menu, nút cửa sổ, terminal).
- Không biến việc học thành thao tác file giả tạo; mọi thứ hiển thị phải dùng được.
- Không hy sinh khả năng đọc tiếng Việt để “cho giống code”.

## 5. Ràng buộc

- Single-file `index.html` (offline: mở trực tiếp vẫn học từ vựng được). Giữ nguyên các mảng dữ liệu và phần lớn hàm SRS/READING.
- Font hệ thống: UI dùng Segoe UI; nội dung editor dùng Cascadia Code/Consolas. Bỏ Google Fonts để offline ổn định.
- Backend FastAPI + SQLite giữ nguyên; đồng bộ localStorage như hiện tại.
- Mọi thao tác phải dùng được bằng bàn phím; focus rõ; contrast đạt WCAG AA.
- Không dùng màu làm tín hiệu duy nhất.

## 6. Phương án đã cân nhắc

| | Mô tả | Đánh đổi |
|---|---|---|
| A | VS Code đầy đủ: menu bar, breadcrumb, minimap, terminal dưới | Sát bản gốc nhưng nhiều chrome, nội dung hẹp, phần lớn là giả lập không dùng được |
| B | Workspace tinh gọn: activity bar + Explorer + tab + editor + status bar, không menu/terminal | Cân bằng, nhưng chưa dùng được lợi thế hai vùng |
| C | Sidebar + hai vùng editor: danh sách/chi tiết, đề/phiếu | **Đã chọn.** Học và thi đều có ngữ cảnh hai bên; ít chrome giả; hợp màn hình rộng |

Chọn C vì tận dụng chiều ngang desktop, đúng kiểu “editor group” của IDE, và không cần mô phỏng những thứ không có chức năng. B và A bị loại: B bỏ mất lợi thế split, A thêm chrome vô dụng.

## 7. Ngôn ngữ thiết kế

### 7.1 Token màu (VS Code Dark+)

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--bg` | `#1e1e1e` | nền editor |
| `--bg-sidebar` | `#252526` | sidebar, palette, toast, dialog |
| `--bg-activity` | `#333333` | activity bar |
| `--bg-title` | `#3c3c3c` | title bar, menu giả lập không dùng |
| `--bg-tab` | `#2d2d2d` | tab không active |
| `--border` | `#3c3c3c` | viền panel, tab |
| `--border-strong` | `#454545` | input, nút viền |
| `--text` | `#cccccc` | chữ chính |
| `--text-strong` | `#e6e6e6` | tiêu đề, từ đang chọn |
| `--muted` | `#858585` | metadata, placeholder |
| `--accent` | `#007acc` | status bar, nút primary, focus |
| `--accent-text` | `#3794ff` | link, chữ nhấn trên nền tối (đạt contrast) |
| `--list-hover` | `#2a2d2e` | hover dòng |
| `--list-active` | `#094771` | dòng đang chọn khi list có focus |
| `--list-inactive` | `#37373d` | dòng đang chọn khi mất focus |
| `--word` | `#9cdcfe` | từ tiếng Anh, nghĩa |
| `--type` | `#c586c0` | loại từ |
| `--success` | `#4ec9b0` | đúng, thuộc, đồng bộ xong |
| `--warning` | `#cca700` | đến hạn, cảnh báo |
| `--error` | `#f48771` | lỗi, câu sai |
| `--star` | `#d7ba7d` | sao đã đánh dấu |

Contrast: chữ thường trên nền `#1e1e1e`/`#252526` phải ≥ 4.5:1; `--muted` chỉ dùng cho metadata ≥ 11px; link dùng `--accent-text`, không dùng `#007acc` làm chữ nhỏ.

### 7.2 Typography

- UI: `"Segoe UI", system-ui, sans-serif`, 13px/1.4. Label nhỏ 11px, tiêu đề view 20px, dashboard h1 24px.
- Editor/nội dung: `"Cascadia Code", Consolas, "Courier New", monospace`, 13px/1.55; từ vựng trong chi tiết 24px.
- Số liệu lớn (điểm, đếm ngược) dùng mono, không dùng font display riêng.
- Không dùng quá 3 cỡ chữ trong một vùng; không chữ nghiêng ngoài ví dụ/trích dẫn.
- Tiếng Việt: Segoe UI và Consolas đều đủ dấu; không cần webfont.

### 7.3 Không gian, viền, chuyển động

- Spacing 4/8/12/16/24. Hàng danh sách 28px; tab 35px; input/nút 28px; nút primary 30px; target tối thiểu 24×24.
- Radius 2px cho control; panel/tab vuông; không shadow, trừ palette (1 shadow nhẹ) và dialog.
- Border 1px `--border`; không dùng shadow/bo tròn để phân tầng.
- Chuyển động: chỉ fade 120ms cho palette/toast, hover 80ms; tôn trọng `prefers-reduced-motion`.
- Icon: SVG line 16px, stroke 1.2, `currentColor`; không emoji.

## 8. Khung workspace

```
┌──────────────────────────────────────────────────────────────┐
│ Title bar 30px:  [icon] TOEIC-2026            [sync] [..]    │
├───┬──────────────┬───────────────────────────────────────────┤
│ A │ Sidebar      │ Tab strip 35px                            │
│ c │ 260px        ├─────────────────────┬─────────────────────┤
│ t │              │ Editor group trái   │ Editor group phải   │
│ i │  Tree /      │ (danh sách từ,      │ (chi tiết từ,       │
│ v │  danh sách   │  đề Reading, ...)   │  phiếu trả lời, ...)│
│ i │              │                     │                     │
│ t │              │                     │                     │
│ y │              │                     │                     │
├───┴──────────────┴─────────────────────┴─────────────────────┤
│ Status bar 22px:  TOEIC-2026 · Đã đồng bộ   12 đến hạn ...  │
└──────────────────────────────────────────────────────────────┘
```

- Title bar 30px: icon + `TOEIC-2026`; nút toggle sidebar (Ctrl+B); bên phải là trạng thái đồng bộ rút gọn. Không có nút cửa sổ giả.
- Activity bar 48px, 5 mục: Hôm nay, Từ vựng, Luyện tập, Đề thi, Cài đặt. Icon + tooltip; mục active có vạch trái 2px accent.
- Sidebar 260px, nền `--bg-sidebar`, có thể thu gọn; nội dung đổi theo activity. Không kéo giãn trong bản này.
- Tab strip 35px trên cùng vùng editor; một dải tab chung (không phải hai dải độc lập). Tab active nền `--bg` + vạch trên 1px accent; tab thường nền `--bg-tab`; nút × hiện khi hover; tràn thì scroll ngang.
- Vùng editor: tab hiện tại quyết định có split hay không. Split chia 55/45 (từ vựng) hoặc 60/40 (đề thi), có divider 1px. Không có tab nào → màn hình trống với gợi ý `Ctrl+P`.
- Status bar 22px nền accent, chữ trắng 11px; các mục bấm được; cao hơn thì không.
- Kích thước: tối thiểu 1024×700. 1024–1199: sidebar 220px, split 50/50. Dưới 1024 (kể cả khi zoom): workspace giữ min-width 1024 và cuộn ngang, kèm thông báo một dòng có nút ẩn; không chặn, không dựng layout mobile.

## 9. Bản đồ màn hình

| Activity | Sidebar | Tab mặc định / mở từ sidebar |
|---|---|---|
| Hôm nay | Mục tiêu hôm nay: đến hạn, từ mới, đã trả lời, chuỗi, còn N ngày; nút Bắt đầu phiên | Tab `Hôm nay` |
| Từ vựng | Explorer: LISTENING (10 test), READING (10 test), BỔ SUNG (30 chủ đề), bộ lọc Đã đánh dấu / Đến hạn / Chưa học | Tab danh sách từ của test/chủ đề/bộ lọc |
| Luyện tập | Phiên hôm nay (đến hạn x · mới y), Sàng lọc nhanh, Quiz, Flashcard, thống kê ngắn | Tab phiên học / quiz / flashcard |
| Đề thi | 10 đề ETS (điểm cao nhất nếu có), Lịch sử làm bài (tóm tắt, không mở lại chi tiết) | Tab đề (sẵn sàng / đang làm) |
| Cài đặt | Nhóm: Kỳ thi, Phiên học, Nhắc học, Dữ liệu | Tab Cài đặt (cuộn tới nhóm) |

Tab là duy nhất theo khóa: `today`, `vocab:<section>:<test|topic|filter>`, `session`, `triage`, `quiz`, `flashcard`, `exam:<testId>` (một đề đang làm tại một thời điểm), `result:<attemptId>` và `review:<testId>` (chỉ sống trong phiên hiện tại), `settings`. Mở lại tab đã có thì kích hoạt, không tạo trùng.

## 10. Chi tiết từng view

### 10.1 Hôm nay

- Tiêu đề `Hôm nay` + ngày; dòng “Còn N ngày tới kỳ thi”.
- Khối kế hoạch: Đến hạn, Từ mới, Đã trả lời, Chuỗi; thanh tiến độ mục tiêu ngày (thay vòng tròn cũ).
- Nút primary `Bắt đầu phiên học`; ghost `Sàng lọc nhanh`.
- Bảng “Đề gần đây”: tên đề, điểm, thời gian — chỉ tóm tắt, không bấm mở (chi tiết chỉ xem ngay sau khi nộp).
- Trình bày kiểu markdown preview: heading, bảng 1px, số dùng mono; không card lớn.

### 10.2 Từ vựng (split)

- Sidebar Explorer dạng cây, có đếm từ; nhóm mở/đóng; mục active tô `--list-inactive`.
- Toolbar trên danh sách (trái): ô tìm kiếm (Anh/Việt), select “Loại từ”, select “Trạng thái”, số kết quả. Không dùng dải chip dài.
- Danh sách trái: header 24px (Từ vựng · Nghĩa · Loại · ★), hàng 28px, virtual scroll, giữ selection khi lọc lại nếu còn.
- Cột: từ (mono, `--text-strong`), nghĩa (cắt ellipsis, `--word`), loại (3 ký tự, `--type`), trạng thái bằng chấm 6px + `title`/aria (mới, đến hạn, thuộc), loa, sao.
- Click hàng → cập nhật pane phải; ↑/↓ di chuyển; Enter mở/focus chi tiết; `/` focus tìm kiếm; `S` đánh dấu; `P` phát âm (khi không ở input).
- Pane phải: header 35px kiểu tab `word · Chi tiết` + nút đóng (làm trống pane); nội dung: từ 24px mono, nút phát âm, loại, nghĩa 16px, câu ví dụ (nếu có), chủ đề; khối SRS: trạng thái, lần ôn, khoảng cách, ngày đến hạn; nút Nghe, Đánh dấu, “Mở phiên học”. Dữ liệu không có IPA — “phiên âm” ở đây là audio, không hiện ký hiệu IPA.
- Không cho chấm SRS trực tiếp ở chế độ duyệt; chỉ chấm trong phiên học.
- Bộ lọc “Đã đánh dấu / Đến hạn / Chưa học” từ sidebar mở tab danh sách ảo tương ứng.
- Tổng 1.819 từ: virtual scroll, không phân trang; hiển thị “x / y từ” trong toolbar.
- Mỗi tab danh sách giữ riêng `query/type/status/selectedWord`; chuyển tab không reset bộ lọc của tab kia. Khôi phục sau reload lấy đúng state của từng tab.
- Chọn từ từ palette: mở/kích hoạt tab chứa từ đó, xoá bộ lọc nếu từ đang bị ẩn, chọn từ và cuộn tới; pane chi tiết không hiển thị từ “lệch” khỏi danh sách.

### 10.3 Phiên học / Sàng lọc / Quiz / Flashcard

- Mở thành tab toàn vùng editor (không split) để tập trung.
- Phiên học: thanh tiến độ 2px trên cùng; `12 / 25`; chuỗi; thẻ giữa (tối đa 640px): từ 32px mono, nút phát âm; Space lật nghĩa + ví dụ + loại; hàng nút Quên/Khó/Được/Dễ (phím 1–4); chú thích phím.
- Đang có phiên dở mà mở phiên/quiz khác → dialog xác nhận bỏ phiên hiện tại; chuyển tab thì phiên vẫn sống, status bar hiện `Phiên 12/25`.
- Sàng lọc: giữ luồng hiện tại (đánh dấu từ đã biết), giao diện cùng khung thẻ; kết quả trong tab.
- Quiz: câu hỏi 4 lựa chọn, phản hồi ngay, kết quả cuối tab; Flashcard: lật thẻ, nút điều hướng, kết quả cuối tab.
- Nguồn từ của Quiz/Flashcard: bộ lọc của tab Từ vựng đang mở; nếu tab đang mở không phải Từ vựng thì dùng tập “đến hạn”. Sidebar hiện rõ nguồn và số từ (ví dụ “Quiz · 80 từ của Test 01”).
- “Học test/chủ đề này” giữ trong toolbar tab Từ vựng, dùng đúng tập của tab đó.
- Âm thanh dùng chung một audio manager; đổi tab/thẻ dừng audio cũ; trạng thái play/pause/resume giữ như luật cũ.

### 10.4 Đề thi Reading (split)

- Sidebar: 10 đề + điểm cao nhất; mục Lịch sử liệt kê lần làm (ngày, điểm, thời gian) — chỉ đọc, không mở lại chi tiết.
- Mở đề từ sidebar/palette: tab `exam:<testId>` ở trạng thái **sẵn sàng** — thông tin đề, số câu, 75 phút, nút `Bắt đầu (75 phút)`. Đồng hồ chỉ chạy sau khi bấm.
- Chỉ một đề đang làm tại một thời điểm. Đang làm mà mở đề khác → dialog `Quay lại đề đang làm` / `Bỏ và mở đề mới`. Không có hai đồng hồ song song.
- Tab đang làm: toolbar 35px: tên đề, đồng hồ, `Nộp bài`; split 60/40.
- Trái: viewer ảnh đề — prev/next, `Trang x / 28`, zoom −/+, vừa khung; giữ khung ảnh tránh nhảy; lỗi tải có nút thử lại + nhắc chạy `run-server.bat`.
- Phải: phiếu 101–200, 2 cột, nút 28px, nhóm Part 5/6/7 có nhãn; đầu phiếu: `0 / 100` (aria-live) + `Nộp bài`.
- Timer chạy tiếp khi đổi tab; hiện ở tab và status bar (`ETS 01 · 74:12`); ≤5 phút đổi `--error`; hết giờ tự nộp.
- Nộp khi còn câu trống → dialog liệt kê số câu trống, `Nộp` / `Quay lại`; đóng tab giữa bài → dialog mất bài (kể cả khi mở đề khác).
- Kết quả: tab mới `result:<attemptId>` (đóng tab đề sau khi nộp): điểm lớn, breakdown Part 5/6/7, thời gian, danh sách câu sai (câu, đã chọn, đáp án đúng), nút `Làm lại` / `Xem lại đề`.
  - Kết quả chỉ tồn tại ngay sau khi nộp; đóng tab là mất, reload cũng mất (Lịch sử chỉ có tóm tắt). `Làm lại` mở tab đề sẵn sàng mới.
  - `Xem lại đề` mở `review:<testId>` chỉ đọc: cùng viewer + phiếu đã chọn, không đồng hồ, không sửa, không nộp.
- Hết giờ khi đang ở tab khác: tự nộp ở nền, mở tab kết quả **không giật focus**, toast `Hết giờ · đã nộp · X điểm` + action `Xem kết quả`; tab đề được thay bằng kết quả, status bar cập nhật. Nếu nộp lỗi (offline): giữ đáp án, khoá sửa, tab ghi `Hết giờ · chưa nộp được` + nút `Thử nộp lại`; toast lỗi; focus giữ nguyên.
- Ảnh/cache/API giữ nguyên.

### 10.5 Cài đặt

- Tab với các nhóm: Kỳ thi (ngày thi), Phiên học (từ mới/ngày, thứ tự), Nhắc học (bật, giờ, trạng thái quyền), Dữ liệu (trạng thái backend, lần đồng bộ cuối, Xuất/Nhập/Xoá).
- Hàng kiểu VS Code settings: label trái, control phải, hint dưới; control 28px.
- Thay đổi áp dụng ngay, hiện “Đã lưu” ở status bar; Xoá tiến độ và Nhập tệp có dialog xác nhận.

### 10.6 Command palette (Ctrl+P)

- Overlay giữa trên, rộng 560px, nền `--bg-sidebar`, input 32px, danh sách tối đa 8 dòng.
- Nguồn: từ vựng (từ + nghĩa), đề thi, view/hành động (Bắt đầu phiên, Sàng lọc, Cài đặt, Hôm nay, Từ vựng…), tab đang mở.
- Fuzzy, ↑/↓, Enter mở, Esc đóng; click cũng được; không phân biệt dấu tiếng Việt khi tìm nghĩa.
- Là cách điều hướng chính khi không muốn dùng chuột; gợi ý trong màn hình trống và tooltip nút tìm kiếm.

### 10.7 Status bar

- Trái: `TOEIC-2026` (→ Hôm nay), đồng bộ (`Đã đồng bộ` / `Offline` / `Đang đồng bộ…`), phiên đang chạy (`Phiên 12/25`), đồng hồ đề (`ETS 01 · 74:12`).
- Phải: đến hạn (→ phiên), chuỗi, đã thuộc/tổng, còn N ngày thi.
- Mọi mục có `title`, bấm được, focus-visible; không màu-only (kèm icon/chữ).

### 10.8 Toast, dialog, empty state

- Toast góc phải dưới (trên status bar), rộng 360px, border-left 3px accent/error, tiêu đề + mô tả + action + ×; tự ẩn 4s; `role="status"`.
- Nhắc học trong tab dùng toast, có nút `Bắt đầu phiên`.
- Dialog giữa màn hình 420px, nền `--bg-sidebar`, viền, không blur; Esc huỷ; focus trap; nút huỷ thường, nút phá huỷ `--error`.
- Empty list: “Không có từ nào khớp” + nút `Xoá bộ lọc`; editor trống: “Chưa mở mục nào” + gợi ý Ctrl+P.

## 11. Hành vi và trạng thái

- State trung tâm: `{ tabs, activeTab, activity, sidebarCollapsed, vocabTabs:{key:{query,type,status,selectedWord}}, session:{queue,index,revealed}, reading:{testId,status:'ready'|'active'|'submitted',answers,startedAt,page,zoom}, settings }`. Tối đa một đề active và một phiên SRS.
- Mở tab từ sidebar/palette; tab trùng khóa thì kích hoạt. Đóng tab: nếu là phiên/đề đang dở → xác nhận; kết quả/review/cài đặt đóng tự do.
- Persist localStorage: tabs (trừ `result`/`review`), tab active, activity, sidebar thu gọn, state từng tab từ vựng, state phiên SRS, state đề (answers/startedAt/page/zoom/status). Khôi phục khi tải lại; timer tính lại từ `startedAt` để không “đứng” khi tab đóng. Nếu tab active không khôi phục được → mở Hôm nay.
- Phiên và đề đang làm sống qua reload; kết quả đã nộp thì không (chỉ tóm tắt ở Lịch sử).
- Timer đề và phiên SRS chạy theo thời gian thực, không phụ thuộc tab hiển thị; khi tab bị đóng có xác nhận.
- Đồng bộ backend: giữ debounce 1.2s; trạng thái trong status bar; lỗi → toast có `Thử lại`; offline vẫn học được, ghi “Offline · lưu trên máy này”.
- Nhắc học: giữ hành vi hiện tại (chỉ khi tab mở), hiển thị bằng toast.
- Phát âm: một audio tại một thời điểm; dừng khi đổi từ/tab/view.
- Không có “dirty state”: mọi thay đổi lưu ngay như VS Code settings.

## 12. Bàn phím

| Phím | Hành động |
|---|---|
| `Ctrl+P` | Mở palette (từ vựng, đề, view, hành động) |
| `Ctrl+B` | Ẩn/hiện sidebar |
| `Esc` | Đóng palette/dialog; bỏ focus khỏi ô tìm kiếm |
| `↑` `↓` | Di chuyển trong danh sách / palette / tree |
| `Enter` | Mở mục đang chọn |
| `/` | Focus ô tìm kiếm từ vựng |
| `Space` | Lật thẻ trong phiên học |
| `1`–`4` | Chấm Quên/Khó/Được/Dễ trong phiên |
| `←` `→` | Chuyển trang đề khi tab đề đang active và focus không ở input/phiếu |
| `S` | Đánh dấu/bỏ đánh dấu từ đang chọn (khi không ở input) |
| `P` | Phát âm từ đang chọn (khi không ở input) |

Không cam kết `Ctrl+W`/`Ctrl+Tab` (trình duyệt chiếm dụng); nếu muốn đóng tab dùng × hoặc palette.

## 13. Accessibility

- Cấu trúc: `role="tablist"/"tab"/"tabpanel"` cho tab; `role="tree"/"treeitem"` cho Explorer; `role="listbox"/"option"` hoặc bảng có header cho danh sách từ; `aria-selected`, `aria-expanded`, `aria-controls`.
- Focus-visible 2px `--accent`, offset 1px trên mọi control; focus không bị mất khi đổi pane.
- Palette và dialog: focus trap, Esc, trả focus về nơi mở.
- Đồng hồ, số câu, tiến độ phiên có `aria-live="polite"` (không đọc mỗi giây; đồng hồ cập nhật mỗi phút cho screen reader).
- Contrast theo mục 7.1; không dùng màu đơn thuần cho trạng thái (chấm có title/aria + cột lọc).
- Ảnh đề có alt động; icon có `aria-label`/`title`.
- `prefers-reduced-motion` tắt fade; `lang="vi"`.
- Zoom/màn hẹp: workspace giữ min-width và cuộn ngang thay vì reflow. Đây là ngoại lệ có chủ đích của WCAG 1.4.10 (desktop-only), ghi rõ trong rules; không chặn người dùng zoom.

## 14. Hiệu năng

- Danh sách 1.819 từ: virtual scroll (render ~60–80 hàng quanh viewport), không render toàn bộ.
- Tìm kiếm debounce 120ms; lọc tính một lần trên mảng đã chuẩn hoá.
- Không load webfont; ảnh đề giữ cache 1 năm + preload trang kế như hiện tại.
- Chỉ render lại pane bị ảnh hưởng khi chọn từ (không re-render cả workspace).
- Đồng bộ payload giữ nguyên; debounce 1.2s.

## 15. Cấu trúc kỹ thuật

- Vẫn `index.html` một file: thay `<style>` cũ bằng token + component mới; thay `<body>` bằng khung workspace + template các view + palette/toast/dialog; giữ các mảng dữ liệu và hàm SRS/READING, sửa điểm gắn DOM.
- Bỏ `glow-orb`, Google Fonts, theme giấy; favicon và `theme-color` đổi sang `#1e1e1e`.
- Thêm lớp `Workspace` (router tab/activity/state) mỏng, không dùng framework.
- Các khối cũ (hero, global-stats, section-toggle, test-tabs, table-section) được thay bằng view tương ứng; xoá CSS không còn dùng để tránh xung đột.
- Reading/Study không còn gọi overlay; hàm `openStudy`, `openReading`, `openSettings` chuyển thành mở tab. Logic chấm điểm, SRS, sync giữ nguyên.

## 16. Tài liệu cần cập nhật

- `docs/UI-UX-RULES.md`: viết lại theo hướng Workspace Dark+; giữ danh sách cấm “AI SaaS” (gradient/glow/blur/emoji), thêm token, density, quy tắc tab/split/status bar, a11y; bỏ breakpoint mobile.
- `README.md`: mô tả giao diện workspace, tính năng mới (palette, tab), giữ hướng dẫn chạy.

## 17. QA / nghiệm thu

- Chạy `python verify_backend.py`; thử cả `file://` (offline) và `http://127.0.0.1:8123`.
- Luồng: mở app → Hôm nay → phiên SRS (lật, chấm, hoàn tất, streak) → sàng lọc → quiz → flashcard → tìm/lọc/sao/phát âm → mở đề (trạng thái sẵn sàng) → Bắt đầu → làm 5 câu → đổi tab giữa giờ → nộp → kết quả → Xem lại đề → cài đặt (đổi ngày thi, xuất/nhập) → palette.
- Persistence: reload giữa phiên và giữa bài thi → tab + đáp án + trang + đồng hồ khôi phục đúng; reload sau khi nộp → không có tab kết quả, về Hôm nay; localStorage hỏng/không hợp lệ → về Hôm nay.
- Đề: chỉ một đề active; mở đề thứ hai khi đang làm → dialog đúng; hết giờ khi ở tab khác → nộp nền, không giật focus, toast đúng; nộp lỗi → khoá sửa + `Thử nộp lại`.
- Kiểm tra: đóng tab giữa phiên/đề có xác nhận; timer đúng khi đổi tab; audio dừng đúng; sync off/on; lỗi ảnh đề; reduced motion; focus/contrast; 1024/1280/1440/1920; zoom 200% (cuộn ngang, không chặn).
- Không regression: số từ 1.819, đáp án 101–200, điểm Part 5/6/7, dữ liệu SRS cũ khôi phục được.

## 18. Việc để builder tự quyết

- Cấu trúc DOM/ID cụ thể, cách tách hàm render, thuật toán virtual scroll.
- Thời lượng/chi tiết animation, kích thước chính xác trong khoảng đã nêu.
- Cách nhóm tab khi quá nhiều tab (scroll ngang là mặc định).
- Chi tiết test tự động/thủ công ngoài checklist mục 17.

## 19. Rủi ro

- **Regression logic**: file lớn, nhiều logic SRS/Reading. Giảm thiểu: thay tầng hiển thị theo từng mốc, test sau mỗi mốc, giữ nguyên hàm thuần.
- **Timer/state khi đổi tab**: dễ sai. Giảm thiểu: state trung tâm, đồng hồ theo timestamp, test chuyển tab.
- **Hiệu năng danh sách**: virtual scroll bắt buộc; test với 1.819 từ và bộ lọc rộng.
- **Quá “giả VS Code”**: chỉ giữ chrome có chức năng; không menu/nút cửa sổ giả.
- **Khả năng đọc tiếng Việt**: cỡ chữ 13px mono có thể mỏi; kiểm tra thực tế, cho phép tăng lên 14px trong editor nếu cần.

## 20. Quyết định đã chốt

- **Kết quả đề cũ:** không đổi backend. Kết quả đầy đủ chỉ có ngay sau khi nộp; Lịch sử và “Đề gần đây” chỉ tóm tắt, không mở lại chi tiết.
- **Reload:** khôi phục tab, đáp án bài thi, `startedAt`, trang/zoom và queue phiên SRS từ localStorage; đồng hồ chạy tiếp. Tab kết quả/review không khôi phục.
- **Đề thi:** mở ở trạng thái sẵn sàng, chỉ chạy đồng hồ khi bấm Bắt đầu; tối đa một đề active.
- Desktop-only; dưới 1024px giữ min-width + cuộn ngang, không chặn.
- Một dải tab chung; split theo từng view, không phải hai editor group độc lập.
- Study/quiz/flashcard/cài đặt thành tab, bỏ overlay.
- Dark+ làm bảng màu; Segoe UI cho chrome, Cascadia/Consolas cho nội dung.
- Không chấm SRS ở chế độ duyệt từ; chỉ chấm trong phiên.
- Dashboard trình bày kiểu markdown preview, thay vòng tròn tiến độ bằng thanh tiến độ.
- Mỗi tab từ vựng giữ bộ lọc riêng; palette mở đúng tab chứa từ và chọn từ đó.
- Quiz/Flashcard lấy bộ lọc của tab Từ vựng đang mở, fallback tập đến hạn.
- Hết giờ ở tab khác: nộp nền, không giật focus; nộp lỗi thì khoá sửa và cho thử lại.
- Palette Ctrl+P nằm trong phạm vi bản này.
