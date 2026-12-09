# UI/UX Rules — TOEIC 2026 Workspace

Hướng thiết kế: **workspace kiểu VS Code / IDE** — Dark+ làm bảng màu, chrome tối giản, nội dung đọc được. Áp dụng cho `index.html` và mọi view mới. Tài liệu này thay hướng “exam paper / study desk” cũ.

## 1. Nguyên tắc gốc

- Mọi thứ hiển thị phải dùng được: không menu File/Edit giả, không nút thu nhỏ/phóng cửa sổ, không terminal/minimap trang trí.
- Chrome tối giản, nội dung là trung tâm; điều hướng bằng activity bar, sidebar, tab và command palette.
- Một ngôn ngữ thị giác: token Dark+, font hệ thống, viền 1px, không trang trí thừa.
- **Desktop-only.** Không làm breakpoint điện thoại; dưới 1024px giữ min-width và cuộn ngang (xem §7).

### 1.1. Cấm “AI SaaS look”

- Gradient (nền, nút, chữ, viền), glow orb, neon nhiều màu.
- Glassmorphism, backdrop blur, noise overlay.
- Emoji làm icon (🎧 📖 🎯 🃏 ⚡). Icon là SVG line 16px hoặc ký tự đơn sắc (`★`, `▶`, `×`).
- Card bo tròn lớn 20–28px, pill cho mọi thứ, shadow lớn.
- Animation trang trí: fade-in toàn trang, hover nhảy lên, pulse liên tục.
- Dashboard toàn “stat cards”; label uppercase giãn chữ ở khắp nơi.
- Gradient text, font display lạ, quá 3 cỡ chữ trong một vùng.

Quy tắc: **một màu nhấn, bề mặt phẳng, typography và khoảng trắng làm chủ đạo.** Trang phải giống một công cụ làm việc, không giống landing page.

## 2. Token màu (Dark+)

Token khai báo trong `#ws`, `#ws-toast`, `#ws-dialog-root` để mọi lớp phủ dùng chung.

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--bg` | `#1e1e1e` | nền editor |
| `--bg-sidebar` | `#252526` | sidebar, palette, toast, dialog |
| `--bg-activity` | `#333333` | activity bar |
| `--bg-title` | `#3c3c3c` | title bar, input nền tối |
| `--bg-tab` | `#2d2d2d` | tab không active, track tiến độ |
| `--border` | `#3c3c3c` | viền panel, tab, bảng |
| `--border-strong` | `#454545` | input, nút viền |
| `--text` | `#cccccc` | chữ chính |
| `--text-strong` | `#e6e6e6` | tiêu đề, từ đang chọn |
| `--muted` | `#858585` | metadata trên `--bg`; placeholder |
| `--muted-strong` / `--muted-title` | `#9a9a9a` / `#bdbdbd` | metadata nhỏ trên surface sáng hơn |
| `--muted-selected` | `#bdbdbd` | metadata/icon trên dòng đang chọn |
| `--type-selected` | `#d7a3d2` | loại từ trên dòng đang chọn |
| `--accent` | `#007acc` | status bar, nút primary, focus |
| `--accent-text` | `#3794ff` | link, chữ nhấn trên nền tối |
| `--list-hover` | `#2a2d2e` | hover dòng |
| `--list-active` | `#094771` | dòng chọn khi list có focus |
| `--list-inactive` | `#37373d` | dòng chọn khi list mất focus |
| `--word` | `#9cdcfe` | từ tiếng Anh, nghĩa |
| `--type` | `#c586c0` | loại từ |
| `--success` | `#4ec9b0` | đúng, thuộc, đồng bộ xong |
| `--warning` | `#cca700` | đến hạn, cảnh báo, banner hẹp |
| `--error` | `#f48771` | lỗi, câu sai, nút phá huỷ |
| `--star` | `#d7ba7d` | sao đã đánh dấu |

Quy tắc contrast:

- Chữ thường ≥ **4.5:1**; chữ lớn ≥ 3:1. Không dùng `--muted` cho body copy.
- Trên `--bg-sidebar`/`--bg-title`, metadata 11px dùng `--muted-strong` hoặc `--muted-title`; `--muted` chỉ đặt trên `--bg`.
- Link và chữ nhấn dùng `--accent-text`; không dùng `#007acc` làm chữ nhỏ.
- Không dùng màu làm tín hiệu duy nhất: trạng thái luôn kèm chữ hoặc `title`/`aria-label`.
- Màu chọn dòng đổi theo focus (`--list-active` / `--list-inactive`), không chỉ đổi độ đậm.

## 3. Typography

- **UI/chrome:** `"Segoe UI", system-ui, sans-serif`, 13px / 1.4. Label nhỏ 11px, tiêu đề view 20–24px, dashboard h1 24px.
- **Editor/nội dung:** `"Cascadia Code", Consolas, "Courier New", monospace`, 13px / 1.55; từ vựng trong pane chi tiết 24px; từ trên thẻ phiên 32px.
- Số liệu lớn (điểm, đếm ngược, đếm từ) dùng mono; không thêm font display.
- Tối đa 3 cỡ chữ trong một vùng. Không chữ nghiêng ngoài ví dụ/trích dẫn.
- Không load webfont. Segoe UI và Consolas đủ dấu tiếng Việt.
- Tiêu đề dùng `--text-strong`, weight 600; không gradient, không letter-spacing giả.

## 4. Spacing, radius, motion, icon

- Spacing: ưu tiên 4 / 8 / 12 / 16 / 24; một số control hiện có dùng 5/10px (nợ kỹ thuật đã chấp nhận, không thêm giá trị lẻ mới).
- Hàng danh sách 28px; tab 35px; input/select/nút 28px; nút primary 30px; target tối thiểu 24×24.
- Radius 2px cho control; panel, tab, bảng **vuông**. Không shadow, trừ palette (1 shadow nhẹ) và dialog.
- Phân tầng bằng viền 1px `--border`, không bằng shadow/bo tròn.
- Motion: fade 120ms cho palette/toast; hover 80ms; không animation trang trí. `prefers-reduced-motion: reduce` tắt toàn bộ transition/animation.
- Icon: SVG line 16px, `stroke-width: 1.2`, `currentColor`; mọi icon có `aria-label` hoặc `title`.

## 5. Khung workspace

```
Title bar 30px   [icon] TOEIC-2026                    [sync]
Activity 48px | Sidebar 260px | Tab strip 35px
              |               | Editor group trái | Editor group phải
Status bar 22px  TOEIC-2026 · Đã đồng bộ   Đến hạn · Chuỗi · ...
```

- **Title bar 30px:** icon + `TOEIC-2026`; nút toggle sidebar (Ctrl+B) và palette (Ctrl+P); bên phải là trạng thái đồng bộ rút gọn. Không có nút cửa sổ giả.
- **Activity bar 48px:** 5 mục Hôm nay, Từ vựng, Luyện tập, Đề thi, Cài đặt. Icon + tooltip + `aria-label`; mục active có vạch trái 2px `--accent` và `aria-current="page"`.
- **Sidebar 260px** (220px ở 1024–1199): nền `--bg-sidebar`, nội dung đổi theo activity; thu gọn được, không kéo giãn trong bản này.
- **Tab strip 35px:** một dải tab chung, không phải hai dải độc lập. Tab active nền `--bg` + vạch trên 1px `--accent`; tab thường nền `--bg-tab`; nút × hiện khi hover/focus; tràn thì scroll ngang. Tab là duy nhất theo khóa, mở lại tab đã có thì kích hoạt.
- **Editor:** tab hiện tại quyết định split. Từ vựng 55/45, đề thi 60/40, divider 1px. Không có tab → empty state “Chưa mở mục nào” + gợi ý Ctrl+P. Không dựng hai editor group độc lập.
- **Status bar 22px:** nền `--accent`, chữ trắng 11px; trái là app/sync/phiên/đồng hồ đề, phải là đến hạn/chuỗi/tiến độ/ngày thi. Các mục chính bấm được có `title` và focus-visible; sync là text trạng thái (retry qua toast); không màu-only.
- **Palette:** giữa trên, rộng 560px, nền `--bg-sidebar`, input 32px, tối đa 8 dòng; fuzzy, ↑/↓, Enter, Esc, click; focus trap và trả focus về nơi mở.
- **Toast:** góc phải dưới (trên status bar), rộng 360px, border-left 3px accent/error, `role="status"`, tự ẩn 4s.
- **Dialog:** giữa màn hình 420px, nền `--bg-sidebar`, viền 1px, không blur; Esc huỷ, focus trap; nút huỷ thường, nút phá huỷ `--error`.
- **Empty state:** “Không có từ nào khớp” + nút `Xoá bộ lọc`; editor trống có gợi ý Ctrl+P.

## 6. Component & density

- **Button primary:** một per view, nền `--accent`, chữ trắng, cao 30px, radius 2. Ghost: viền `--border-strong`, nền trong suốt. Nguy hiểm: `--error`. Disabled: opacity 0.4, không đổi layout.
- **Input/select:** cao 28px, nền `--bg-title`, viền 1px `--border-strong`, radius 2, `color-scheme: dark`; focus outline 2px `--accent-text`, offset 1px.
- **Danh sách từ:** header 24px (Từ vựng · Nghĩa · Loại · ★), hàng 28px, virtual scroll, không phân trang. Cột từ mono `--text-strong`; nghĩa `--word` cắt ellipsis; loại 3 ký tự `--type`; trạng thái = chấm 6px + `title`/aria; loa và sao là nút 24×24.
- **Bảng (markdown preview):** header 11px màu muted, viền 1px, không zebra, hover `--list-hover`; số dùng mono. Không card lớn cho từng dòng.
- **Settings:** hàng label trái / control phải / hint 11px dưới; control 28px; nhóm có tiêu đề 13px và divider; thay đổi áp dụng ngay, toast “Đã lưu”.
- **Reading:** viewer ảnh trái, phiếu 101–200 hai cột phải (nút 28px); toolbar 35px có tên đề, đồng hồ, `Nộp bài`; nhóm Part 5/6/7 có nhãn; ảnh có alt động, lỗi tải có nút thử lại + nhắc `run-server.bat`.
- **Phiên học:** thanh tiến độ 2px trên cùng, `12 / 25`, thẻ tối đa 640px, từ 32px mono, hàng nút Quên/Khó/Được/Dễ với phím 1–4.
- **Audio:** một audio tại một thời điểm; play → pause → resume giữ nguyên trạng thái; đổi từ/tab/view dừng audio cũ; `aria-label`/`title` đổi theo trạng thái.
- **Mật độ:** ưu tiên hàng 28px và khoảng 8px giữa control; không thêm padding trang trí. Vùng nội dung rộng tối đa ~980–1180px; bảng và danh sách được phép full chiều rộng editor.

## 7. Desktop-only, min-width và zoom

- Kích thước tối thiểu 1024×700; đẹp ở 1280–1920.
- 1024–1199: sidebar 220px; split giữ 55/45 (Từ vựng) / 60/40 (Đề thi).
- Dưới 1024px (kể cả khi zoom): workspace giữ `min-width: 1024px` và cuộn ngang; hiện banner một dòng “Màn hình hẹp hơn 1024px — cuộn ngang để xem workspace.” có nút ẩn. Không chặn, không reflow thành layout mobile.
- **Ngoại lệ WCAG 1.4.10 (reflow):** đây là ngoại lệ có chủ đích cho app desktop-only. Không chặn zoom; ở zoom 200% người dùng cuộn ngang thay vì nhận layout hẹp. Ngoại lệ này chỉ áp dụng cho khung workspace, không áp dụng cho nội dung văn bản trong editor (vẫn phải đọc được khi cuộn ngang).

## 8. Accessibility

- Cấu trúc: `role="tablist"/"tab"/"tabpanel"` cho tab; `role="tree"/"treeitem"` cho Explorer; `role="listbox"/"option"` hoặc bảng có header cho danh sách từ; `aria-selected`, `aria-expanded`, `aria-controls`, `aria-activedescendant` khi cần.
- Focus-visible 2px `--accent-text`, offset 1px trên mọi control; focus không mất khi đổi pane/tab.
- Palette và dialog: focus trap, Esc đóng, trả focus về nơi mở.
- Đồng hồ, số câu, tiến độ phiên có `aria-live="polite"`; đồng hồ cập nhật mỗi phút cho screen reader để không đọc từng giây.
- `prefers-reduced-motion` tắt fade; `lang="vi"`; favicon và `theme-color` `#1e1e1e`.
- Ảnh đề có alt động; icon có `aria-label`/`title`; không dùng màu đơn thuần cho trạng thái.
- Kiểm tra tối thiểu: Tab/Shift+Tab, Enter/Space, Esc, ↑/↓, Ctrl+P, Ctrl+B, phím 1–4, `S`/`P` khi không ở input.

## 9. Microcopy

- Động từ, xưng “bạn”: “Bắt đầu phiên học”, “Nộp bài”, “Xem lại đề”, “Xoá bộ lọc”.
- Lỗi actionable: “Không tải được trang đề. Chạy run-server.bat và thử lại.”
- Số liệu có đơn vị: “25 từ”, “75 phút”, “101–200”, “0 / 100”.
- Không emoji; ký hiệu chỉ khi thật cần (`★`, `▶`, `×`).
- Nhãn trạng thái ngắn, nhất quán: Mới / Đến hạn / Thuộc / Đã đồng bộ / Offline.

## 10. Checklist review một màn hình

1. Có gradient/glow/blur/emoji/card bo lớn nào không? Nếu có, bỏ.
2. Đúng token Dark+ và font hệ thống chưa?
3. Chỉ một primary action rõ ràng?
4. Tab/sidebar/status bar có đúng kích thước và trạng thái focus?
5. Text phụ trên `--bg-sidebar` có đạt 4.5:1?
6. Keyboard đi hết luồng được không? Focus có thấy không?
7. Đồng hồ / số câu / tiến độ có luôn hiện không?
8. Có hành động nào chỉ dựa vào màu không?
9. Đóng tab giữa phiên/đề có confirm không?
10. Reduced motion và zoom 200% có ổn không (cuộn ngang, không chặn)?

## 11. Chuẩn tham chiếu

- **WCAG 2.2 (W3C, ISO/IEC 40500:2025)** — contrast, keyboard, focus, target size, labels, reflow (1.4.10).
- **Nielsen Norman Group — 10 Usability Heuristics** — visibility of status, user control, consistency, error prevention/recovery.
- **VS Code Dark+ / Fluent 2** — tham chiếu token, mật độ, tab, status bar, command palette.
- **Laws of UX** — Fitts (target), Hick (số lựa chọn), Jakob (quen thuộc), Miller (chunking).

Khi xung đột: **WCAG 2.2 thắng** (trừ ngoại lệ desktop-only đã ghi ở §7); sau đó đến token/pattern của workspace; cuối cùng là thẩm mỹ.
