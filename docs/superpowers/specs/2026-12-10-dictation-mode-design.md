# Nghe & viết — Chế độ luyện tập

Ngày: 2026-12-10
Trạng thái: đã duyệt (2026-12-10)
Liên quan: `docs/superpowers/specs/2026-12-08-workspace-redesign-design.md`, `docs/UI-UX-RULES.md`
Quy mô: thay đổi nhỏ — thêm một tab luyện tập mới theo mẫu Quiz/Flashcard.

## 1. Mục đích

Hiện app có Quiz (nhìn từ → chọn nghĩa) và Flashcard (nhìn từ → lật nghĩa). Cả hai đều cho
nhìn mặt chữ, nên không luyện được phản xạ nghe và chính tả. Chế độ **Nghe & viết** đọc từ
bằng TTS rồi bắt người học gõ lại đúng từ/cụm — buộc phải nghe, nhớ mặt chữ và viết đúng.

Đây là luyện thêm, **không** thay phiên học SRS và **không** ghi điểm vào lịch ôn (giống
Quiz/Flashcard).

## 2. Phạm vi

### Làm

- Tab riêng `dictation` tên **Nghe & viết**, ephemeral như `quiz`/`flashcard`.
- Hai điểm vào: nút trong sidebar Luyện tập và mục trong command palette.
- Nguồn từ dùng chung `practicePoolInfo()`: tab từ vựng đang mở, không có thì từ đến hạn.
- Mỗi lượt tối đa 20 từ (xáo trộn); nguồn ít hơn thì lấy hết.
- Mỗi câu: tự phát âm, có nút **Nghe lại**, ô nhập được focus sẵn, Enter để chấm.
- Chấm ngay tại chỗ; đúng tự sang câu sau, sai hiện đáp án + nghĩa + ví dụ và chờ người học
  đọc xong mới đi tiếp.
- Cuối lượt: tổng kết đúng/sai, danh sách từ sai, **Luyện lại từ sai**, **Làm lại**, **Đóng**.

### Không làm

- Không đổi SRS, schema SQLite, backend, dữ liệu từ vựng.
- Không lưu tiến trình lượt vào `localStorage` (tab ephemeral, đóng là mất lượt).
- Không dùng file audio/thu âm/chấm phát âm; chỉ dùng `speechSynthesis` sẵn có.
- Không gợi ý chữ cái, độ dài hay nghĩa trước khi chấm.
- Không làm mobile/tablet.

## 3. Phương án đã cân nhắc

| | Cách làm | Đánh đổi |
|---|---|---|
| **A** | Lượt cố định 20 câu kiểu Quiz: gõ một lần, chấm ngay, sai xem đáp án rồi đi tiếp; cuối lượt ôn lại từ sai | **Chọn.** Khớp nhịp Quiz/Flashcard, lượt ngắn, có tổng kết; bù việc gõ một lần bằng vòng "Luyện lại từ sai" |
| B | Gõ đến khi đúng mới cho qua câu | Luyện chính tả kỹ hơn nhưng dễ lê thê với cụm dài, không có cảm giác hoàn thành lượt |

Chọn A theo xác nhận của người dùng.

## 4. Hành vi chi tiết

### 4.1. Mở chế độ

- Sidebar Luyện tập thêm nút
  `Nghe & viết · <phrase>` (`data-ws-action="practice-dictation"`,
  `data-testid="practice-dictation"`), cùng chỗ với Quiz/Flashcard.
- Palette thêm action `dictation` — nhãn **Nghe & viết**.
- `tabMeta('dictation')` → `{ type: 'dictation', title: 'Nghe & viết', ephemeral: true }`;
  `ACTIVITY_BY_TYPE.dictation = 'practice'`.
- Trước khi mở: nếu pool rỗng → toast "Không có từ nào trong nguồn hiện tại để mở Nghe & viết.";
  nếu trình duyệt không có `speechSynthesis` → toast "Trình duyệt chưa hỗ trợ phát âm." và
  không mở tab. (Khác Quiz: chỉ cần ≥ 1 từ, không cần 4.)

### 4.2. Trạng thái trong bộ nhớ

```
dictation = {
  source,            // pool đầy đủ của lượt
  items,             // tối đa 20 từ đã xáo trộn
  idx,
  correct,           // số câu đúng
  wrong: [],         // các item gõ sai, theo thứ tự
  checked: false,    // câu hiện tại đã chấm chưa
  draft: '',         // chữ đang gõ, giữ khi đổi tab
  finished: false,
  timer,             // auto-advance khi đúng
  token,             // chống timer cũ
  renderSig,         // chống vẽ lại làm mất focus/nuốt chữ đang gõ
  spokenKey,         // token|idx đã phát, tránh đọc lại khi re-render
  focusPending
}
```

`dictationDispose()` xoá timer khi đóng tab; đóng tab xoá luôn object như `quiz`.

### 4.3. Chuẩn hoá và chấm

```
dictationNorm(s):
  lower-case
  chuẩn hoá NFD và bỏ dấu kết hợp        // résumé → resume
  bỏ dấu nháy đơn (' và ’)            // one's → ones
  thay mọi ký tự ngoài a-z0-9 bằng space   // dấu câu, ngoặc, gạch nối
  gộp space liên tiếp, trim
```

Đúng khi `dictationNorm(input) === dictationNorm(item.w)`.

Ví dụ:

- `On behalf of` ← `on  behalf of`, `ON BEHALF OF` ✅; thiếu một từ ❌.
- `Audio-visual (AV)` ← `audio visual av`, `AUDIO-VISUAL (AV)` ✅.
- `At one's earliest convenience` ← `at ones earliest convenience` ✅.
- `résumé` ← `resume`, `RÉSUMÉ` ✅ (dữ liệu có đúng một từ không phải ASCII).

Không tha lỗi chính tả thật (thiếu/thừa/đảo chữ cái vẫn sai).

### 4.4. Vòng luyện

1. Vào câu mới: phát âm tự động một lần, focus vào ô nhập, progress `Câu x / 20`.
2. Người dùng gõ; Enter (hoặc nút **Kiểm tra**) để chấm. Enter lúc đang composition
   (`e.isComposing`) bị bỏ qua để không cắt bộ gõ.
3. **Nghe lại**: nhấn một mình phím **Ctrl** (tap: nhấn rồi nhả, không kèm phím khác), hoặc
   bấm nút **Nghe lại**. Mỗi lần nghe lại phát lại từ đầu (không phải pause/resume), kể cả
   khi đang ở màn đáp án; chỉ tắt khi đã hết lượt. Nếu câu vừa chấm đúng đang chờ 900 ms,
   nghe lại huỷ timer tự chuyển — màn đáp án ở lại chờ Enter/**Tiếp tục**.
   - Nhận diện tap Ctrl: keydown `Control` đặt cờ; keydown của bất kỳ phím nào khác xoá cờ;
     keyup `Control` chỉ phát lại nếu cờ còn. Nhờ vậy Ctrl+C, Ctrl+V, Ctrl+P… không kích hoạt
     nghe lại. Không xử lý khi `e.isComposing`, khi đang mở dialog, hoặc khi đã hết lượt.
4. **Đúng**: feedback xanh "Chính xác", hiện từ đầy đủ + nghĩa + ví dụ; sau 900 ms tự sang
   câu sau. Enter trước đó thì sang ngay; nghe lại trong cửa sổ 900 ms cũng huỷ timer và giữ
   màn đáp án (Enter/**Tiếp tục** mới sang). Từ được tính vào `correct`.
5. **Sai**: feedback đỏ "Sai — đáp án: …", hiện từ đúng + nghĩa + ví dụ; **không** tự chuyển.
   Enter hoặc nút **Tiếp tục** mới sang câu sau. Item vào `wrong`.
6. Ô nhập rỗng: bỏ qua, không chấm, giữ focus.
7. Hết 20 câu (hoặc hết nguồn): sang màn tổng kết.

Đổi tab giữa câu: chữ đang gõ nằm trong `draft`; quay lại tab thì khôi phục vào ô nhập, focus
lại ô nhập, không tự phát lại (audio đã dừng khi rời view theo quy tắc "một audio tại một thời
điểm"). Sang câu mới thì `draft` reset. Sau khi chấm, ô nhập chuyển `readOnly` để không sửa
đáp án.

### 4.5. Tổng kết

- Tiêu đề theo % đúng (≥80% / ≥60% / còn lại), điểm `đúng / tổng`.
- Lưới Đúng / Sai; ghi chú `% chính xác · N câu`.
- Nếu có từ sai: danh sách `từ — nghĩa` dưới nhãn **Từ cần ôn lại**.
- Nút: **Luyện lại từ sai (n)** (chỉ khi n có), **Làm lại** (chạy lại toàn bộ `source`),
  **Đóng**.
- Focus vào tiêu đề tổng kết.

### 4.6. Giao diện

- Dùng lại khung `.ws-view`, `.ws-session-head`, thanh progress, card, summary của Quiz;
  thêm style cho ô nhập và hàng nút.
- Token màu/kích thước theo `docs/UI-UX-RULES.md`; đúng dùng `--success`, sai dùng `--error`
  nhưng luôn kèm chữ "Chính xác"/"Sai", không chỉ dựa vào màu.
- Ô nhập: `autocomplete="off" autocapitalize="off" spellcheck="false"`,
  `aria-label="Nghe và gõ lại từ"`, `aria-describedby` trỏ tới feedback; `readOnly` sau khi
  chấm, mở lại ở câu kế tiếp.
- Dưới ô nhập có dòng gợi ý: `Ctrl: nghe lại · Enter: kiểm tra`.
- Nút **Kiểm tra** đổi thành **Tiếp tục** sau khi chấm (nhất là khi câu đúng bị huỷ
  auto-advance do nghe lại).
- Feedback và progress có `aria-live="polite"`; nút Nghe lại có `aria-label`,
  `title="Nghe lại (Ctrl)"`.
- Test ID dự kiến: `dictation-view`, `dictation-input`, `dictation-check`, `dictation-next`,
  `dictation-replay`, `dictation-feedback`, `dictation-answer`, `dictation-progress`,
  `dictation-result`, `dictation-score`, `dictation-wrong-only`, `dictation-again`.

## 5. Điểm chạm trong code

- `ACTIVITY_BY_TYPE`, `tabMeta()` (case `dictation`), `ACTIVITY.practice.note`.
- State bộ nhớ cạnh `quiz`/`flash` (có `draft`); hằng `DICTATION_MAX = 20`.
- `renderSidebar()` khối practice; `PALETTE_ACTIONS`.
- `closeTab()` dọn state; `focusActiveTabOrView()` thêm type (focus ô nhập khi chưa xong);
  `renderView()` shell + paint khôi phục `draft`.
- Handler action (`onRootClick`/`onRootKeyDown`) cho check/replay/next/again/wrong-only/close;
  thêm keydown/keyup cho tap Ctrl (đặt cờ, xoá cờ khi có phím khác, phát lại khi keyup).
- CSS khối mới cạnh Quiz/Flashcard.
- Test: `tests/06-practice.spec.mjs` hoặc spec mới `tests/13-dictation.spec.mjs`.

## 6. Kiểm thử

- **Đúng**: seed SRS một từ đến hạn duy nhất → mở Nghe & viết → ô nhập focused → gõ đúng
  → "Chính xác" → tổng kết 1/1.
- **Nghe lại bằng Ctrl**: tap Ctrl gọi phát lại; Ctrl+C trong ô nhập không gọi phát lại;
  tap Ctrl ở màn đáp án vẫn phát lại; hết lượt thì không. Tap Ctrl khi câu đúng đang chờ
  900 ms phải huỷ auto-advance và giữ màn đáp án.
- **Giữ chữ**: gõ dở, đổi sang tab khác rồi quay lại → chữ còn, ô nhập focused, không tự
  phát lại; sang câu mới thì ô nhập trống.
- **Chuẩn hoá**: seed từ `Audio-visual (AV)` → gõ `AUDIO VISUAL AV` → tính đúng; seed từ
  `résumé` → gõ `resume` → tính đúng.
- **Sai**: gõ sai → thấy "Sai" + đáp án + nghĩa, chưa sang câu; Enter mới sang; tổng kết
  0/1 và có nút Luyện lại từ sai.
- **Nguồn**: mở từ tab `vocab:lc:1` → nút hiển thị đúng số từ; không có tab → nhãn
  "đến hạn".
- **A11y**: input có tên, feedback được announce, focus vào input mỗi câu và summary khi xong.
- Chạy `npx playwright test` — toàn bộ suite cũ vẫn xanh.
- Kiểm tra tay trên Chrome/Edge: nghe thật, nghe lại, cụm nhiều từ, đóng tab giữa lượt.

## 7. Việc để builder tự quyết

- Câu chữ Việt trong feedback/summary và thứ tự nút.
- Tên class CSS, bố cục hàng nút, có dùng icon loa hay chỉ chữ **Nghe lại**.
- Có thêm test riêng cho chuẩn hoá dấu nháy đơn hay chỉ kiểm tra tay.
