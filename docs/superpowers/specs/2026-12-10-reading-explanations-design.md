# Lời giải Reading — AI sinh, máy kiểm trích dẫn, người duyệt

Ngày: 2026-12-10
Trạng thái: đã duyệt (2026-12-10)
Liên quan: `docs/UI-UX-RULES.md`, `docs/superpowers/specs/2026-12-08-workspace-redesign-design.md`
Quy mô: dự án vừa — thêm lớp dữ liệu lời giải, validator, trang duyệt nội bộ và chỗ hiển thị;
làm thử đề 01 trước khi nhân ra 10 đề.

## 1. Mục đích

Sau khi nộp bài, người học chỉ thấy câu sai và đáp án đúng, không biết vì sao. Mục tiêu: mỗi
câu có lời giải tiếng Việt gồm vì sao đáp án đúng, vì sao từng phương án sai, dịch câu hỏi và
câu dẫn chứng, điểm ngữ pháp/từ vựng. Lời giải do AI soạn, được máy kiểm bằng trích dẫn và đáp
án, rồi người duyệt trước khi app hiển thị.

## 2. Phạm vi

### Làm

- Text layer 28 trang đề 01, có số trang/dòng để đối chiếu trích dẫn.
- Schema lời giải cho 100 câu (101–200), một file JSON/đề.
- Validator CLI kiểm đáp án, trích dẫn, trường bắt buộc; báo lỗi/cảnh báo.
- Trang duyệt nội bộ `/review`: xem ảnh trang, trích dẫn, sửa, duyệt/từ chối.
- API chỉ trả lời giải đã duyệt, sau khi đã nộp bài (theo `attempt_id`).
- App: trang Kết quả mở lời giải từng câu sai; tab Xem lại mở lời giải khi chọn câu.
- Test validator, backend, Playwright; chạy thử và đo chất lượng trên đề 01.

### Không làm

- Không gọi AI runtime trong app; sinh lời giải là bước build-time, ngoài app.
- Không đổi cách chấm điểm, đáp án, SRS, schema SQLite.
- Không làm cả 10 đề trong đợt này; chỉ đề 01, sau khi đo mới quyết định nhân ra.
- Không dịch toàn bộ đoạn văn; chỉ dịch câu hỏi và câu dẫn chứng.
- Không sửa mô hình lưu kết quả: kết quả/lời giải vẫn chỉ sống trong phiên sau khi nộp.
- Không làm mobile/tablet; không thêm framework frontend.

## 3. Phương án đã cân nhắc

| | Cách làm | Đánh đổi |
|---|---|---|
| **A** | Bắt AI trích dẫn nguyên văn; máy đối chiếu trích dẫn với text layer và đáp án với answer key; người duyệt câu lỗi + mẫu | **Chọn.** Kiểm được "AI có bịa không" bằng máy; việc duyệt tay tập trung vào chỗ đáng ngờ |
| B | AI thứ hai phản biện lời giải (đọc ảnh trang + lời giải, bác bỏ chỗ sai) | Tự động hơn nhưng hai model cùng đọc một ảnh có thể cùng sai; tốn gấp đôi; vẫn phải duyệt mẫu |
| C | Chỉ checklist duyệt tay, không xây gì | Đơn giản nhất nhưng 1000 câu rất chậm, dễ mỏi, không có gì chặn lỗi trích dẫn |

Chọn A theo xác nhận của người dùng (2026-12-10). B có thể dùng làm bộ lọc phụ sau, không nằm
trong đợt này.

## 4. Hành vi chi tiết

### 4.1. Quy trình sinh và duyệt

1. **Text layer** (một lần): trích 28 trang đề 01 thành text có số trang/dòng. Kiểm phủ: mỗi
   trang có text; mỗi câu 101–200 tìm thấy số câu trong text.
2. **Sinh nháp**: AI đọc ảnh trang + text layer, **tự trả lời từng câu trước khi xem key**; ghi
   `ai_answer`. Nếu `ai_answer` khớp key, viết lời giải đầy đủ cho đáp án đó. Nếu lệch, ghi
   `status: "draft"`, `notes` "AI chọn X, key Y", để trống phần giải thích và đưa vào hàng đợi
   duyệt. Không đưa key vào prompt trả lời; chỉ dùng key ở bước đối chiếu.
3. **Máy kiểm**: chạy validator; sửa/regenerate đến khi hết lỗi. Cảnh báo vẫn được duyệt tay.
4. **Người duyệt**: mở `/review`, lọc câu lỗi trước, đối chiếu ảnh trang, sửa và duyệt. Câu sạch
   có thể duyệt theo mẫu (xem §6).
5. **App phục vụ**: chỉ câu `approved` mới được trả về sau khi nộp bài.

Sinh nháp là việc build-time do agent (mình) thực hiện ngoài app, không thêm API key/dependency
vào runtime. Người dùng duyệt qua `/review`.

### 4.2. Text layer

File: `data/reading_text/test-01.json`.

```json
{
  "test": 1,
  "pages": {
    "1": {
      "width": 1200,
      "height": 1697,
      "lines": [
        { "id": "1-001", "text": "Questions 101-105 refer to the following notice.", "bbox": [90, 120, 1110, 148] }
      ]
    }
  }
}
```

- `width`/`height` khớp ảnh JPEG trong `data/page_cache/` (rộng 1200).
- `bbox` là toạ độ trên ảnh gốc; có thì trang duyệt tô sáng, không có thì chỉ hiện trích dẫn.
- Nguồn: OCR/vision một lần. Chọn công cụ nào để builder quyết; điều kiện là text đủ tốt để
  validator tìm thấy trích dẫn.
- Chuẩn hoá trước khi so khớp: lower-case, gộp khoảng trắng, đổi ngoặc cong thành ngoặc thẳng,
  đổi mọi cụm `---`/`___` thành một token `{blank}`.
- Text layer không gửi cho client; chỉ server và trang duyệt dùng.

### 4.3. Schema lời giải

File: `data/explanations/test-01.json`. Một record/câu, key là số câu.

```json
{
  "test": 1,
  "version": 1,
  "questions": {
    "147": {
      "status": "approved",
      "answer": "C",
      "ai_answer": "C",
      "question": { "page": 10, "quote": "What is the purpose of the notice?" },
      "evidence": [
        { "page": 10, "quote": "The notice informs employees that the parking lot will close for repairs." }
      ],
      "why_correct": "Đoạn văn nêu mục đích thông báo: bãi đỗ xe đóng để sửa chữa, tương ứng phương án C.",
      "why_wrong": {
        "A": "Sai: thông báo không nói về giờ làm việc.",
        "B": "Sai: không có thông tin về tuyển dụng.",
        "D": "Sai: không nhắc đến giá vé."
      },
      "translation": {
        "question": "Mục đích của thông báo là gì?",
        "evidence": "Thông báo cho nhân viên biết bãi đỗ xe sẽ đóng để sửa chữa."
      },
      "grammar": [],
      "vocab": [
        { "word": "parking lot", "meaning": "bãi đỗ xe" }
      ],
      "notes": ""
    }
  }
}
```

Quy tắc:

- Đủ 100 key `101`–`200`; không thừa câu.
- `status`: `draft` | `approved` | `rejected`. App chỉ trả `approved`.
- `answer` phải khớp `data/reading_answers.json` (lỗi nếu lệch). `ai_answer` là đáp án AI tự
  chọn trước khi xem key; nếu khác `answer` thì cảnh báo để người duyệt đối chiếu ảnh. Nếu
  answer key sai, sửa `reading_answers.json` ở một thay đổi riêng; validator chặn tới khi hai
  file khớp. Không tự sửa key trong lúc duyệt.
- `question.quote` là nguyên văn câu hỏi/câu chứa chỗ trống trên trang tương ứng; với Part 5/6
  chỗ trống giữ nguyên dấu gạch/underscore như trên trang.
- `evidence` bắt buộc với Part 7 (147–200): 1–3 câu nguyên văn trong bài. Part 5/6 không có câu
  dẫn chứng hoàn chỉnh trên trang (chỗ trống chưa điền), nên `evidence` được rỗng; khi đó
  `grammar` hoặc `vocab` phải có.
- `why_wrong` đúng 3 chữ cái còn lại (A–D trừ `answer`).
- `translation` là tiếng Việt; `question` dịch câu hỏi/câu chứa chỗ trống, `evidence` dịch các
  câu dẫn chứng theo thứ tự.
- `grammar`/`vocab` có thể rỗng một trong hai, nhưng không được rỗng cả hai.
- `review` (người duyệt, thời điểm) do server ghi khi duyệt; có thể bỏ trống trong file nháp.

Ví dụ trên là minh hoạ định dạng, không phải nội dung đề thật.

### 4.4. Validator

File mới: `verify_explanations.py`. Chạy:

```bash
python verify_explanations.py --test 1        # một đề
python verify_explanations.py                 # tất cả file có trong data/explanations
python verify_explanations.py --test 1 --json # cho trang duyệt/CI
```

Kiểm cho từng câu:

| Kiểm | Mức |
|---|---|
| File đọc được; `test` khớp tên file; đủ 100 key 101–200 | lỗi |
| `answer` khớp `data/reading_answers.json` | lỗi |
| `ai_answer` có và khác `answer` | cảnh báo |
| `status` thuộc `draft/approved/rejected` | lỗi |
| `question.page`, `evidence[].page` trong 1–28 | lỗi |
| `question.quote` tìm thấy trong text layer của `question.page` (sau chuẩn hoá) | lỗi |
| Part 7: `evidence` không rỗng; mỗi quote tìm thấy trên đúng trang | lỗi |
| Part 5/6: nếu có `evidence` thì mỗi quote vẫn phải tìm thấy trên đúng trang | lỗi |
| Quote ngắn hơn 8 ký tự hoặc chỉ gồm đáp án A–D | lỗi |
| `why_correct` không rỗng | lỗi |
| `why_wrong` đúng 3 chữ cái còn lại, mỗi mục không rỗng | lỗi |
| `translation.question`, `translation.evidence` không rỗng | lỗi |
| Có ít nhất một mục `grammar` hoặc `vocab` | lỗi |
| Placeholder `TODO`, `...`, `(?)`, `lorem` trong text | lỗi |
| `vocab[].word` không xuất hiện trong `question.quote`/`evidence` (chỉ kiểm khi có evidence) | cảnh báo |
| Bản dịch trùng y nguyên tiếng Anh | cảnh báo |
| Mở đầu bằng cụm đệm ("Dưới đây", "Điều quan trọng là", "Trong bài đọc này") | cảnh báo |
| Câu quá dài (> 3 câu) ở `why_correct`/mỗi `why_wrong` | cảnh báo |

- Lỗi → exit 1; cảnh báo → exit 0.
- In bảng `câu | mức | trường | thông điệp`; `--json` trả cùng dữ liệu cho trang duyệt.
- Không tự sửa file; chỉ đọc.
- Unit test bằng `unittest` (stdlib), fixture pass/fail, không thêm pytest.

### 4.5. Trang duyệt nội bộ

Route `GET /review` trả `review.html` (file mới, HTML/CSS/JS thuần, token Dark+ theo
`docs/UI-UX-RULES.md`). Chỉ dùng nội bộ; trên VM nằm sau basic auth của Caddy.

API:

| Route | Việc |
|---|---|
| `GET /api/explanations/review/summary?test=1` | đếm draft/approved/rejected/lỗi/cảnh báo; danh sách 100 câu kèm trạng thái |
| `GET /api/explanations/review/{test}/{q}` | record + kết quả validate + bbox của trích dẫn (nếu có) |
| `PUT /api/explanations/review/{test}/{q}` | lưu các trường sửa được, đổi status, validate lại, ghi file |

- Ghi file: load JSON → sửa record → ghi file tạm cùng thư mục → `replace` (atomic), có lock.
- Hợp đồng lưu:
  - `status: draft`: lưu mọi sửa đổi kể cả còn lỗi; trả danh sách lỗi/cảnh báo.
  - `status: approved`: validate record sau khi merge. Nếu còn lỗi → vẫn lưu sửa đổi nhưng hạ
    `status` về `draft`, trả 422 + lỗi; app lập tức không phục vụ câu này. Nếu sạch → lưu
    `approved`.
  - `status: rejected`: lưu, không cần sạch.
  - Không có cập nhật một phần: hoặc ghi cả record, hoặc không ghi.
- Trang: cột trái danh sách câu + filter (Tất cả / Cần duyệt / Có lỗi / Đã duyệt); cột phải ảnh
  trang (tô sáng vùng trích dẫn nếu có bbox), trích dẫn, form sửa, banner lỗi/cảnh báo, nút
  **Lưu nháp**, **Duyệt**, **Từ chối**.
- Sửa được: `answer` (chỉ khi người duyệt xác nhận), `question.page`, `question.quote`,
  `evidence[].page`, `evidence[].quote`, `why_correct`, `why_wrong`, `translation`, `grammar`,
  `vocab`, `notes`, `status`.
- Phím: ↑/↓ chuyển câu, Ctrl+S lưu, Esc đóng filter/focus về list. Không cần phím tắt duyệt.
- Sau khi lưu/duyệt, cập nhật badge và chuyển câu kế tiếp theo filter.
- Nếu ảnh trang lỗi: hiện nút thử lại + nhắc chạy server; không chặn sửa text.
- Không hiển thị lời giải chưa duyệt ở bất kỳ đâu trong app chính.

### 4.6. API phục vụ app

`GET /api/explanations/{test}?attempt_id=N`

- `test` 1–10; `attempt_id` bắt buộc, phải tồn tại trong `reading_attempts` và đúng `test`.
- Sai/thiếu `attempt_id` → 403; không có file → 404; chưa có câu approved → 200 với
  `questions: {}`.
- Trả `{ "test": 1, "questions": { "101": { ... } } }`, chỉ các trường cần hiển thị; bỏ `review`,
  `notes` nội bộ nếu muốn.
- Không cache ở client; fetch một lần sau khi nộp, giữ trong bộ nhớ phiên.

### 4.7. Hiển thị trong app

**Trang Kết quả** (`readingResultShellHtml`):

- Mỗi dòng câu sai/chưa trả lời có nút **Giải thích** (`aria-expanded`), mở vùng ngay dưới dòng.
- Vùng lời giải dùng chung một renderer: đáp án, "Vì sao đúng", "Vì sao sai" (3 phương án),
  "Dịch" (câu hỏi + dẫn chứng), "Ngữ pháp", "Từ vựng", "Dẫn chứng" (quote + số trang, chỉ hiện
  khi Part 7 có evidence).
- Chưa tải xong: "Đang tải giải thích…". Không có bản approved: "Chưa có giải thích cho câu này."
  Lỗi tải: câu ngắn + nút **Thử lại**.
- Không đổi bố cục trang kết quả khi chưa mở lời giải; danh sách câu sai vẫn gọn.

**Tab Xem lại** (`readingReviewShellHtml`):

- Số câu trong phiếu trả lời thành nút (chỉ ở mode review); bấm mở drawer lời giải dưới hai pane.
- Drawer: tiêu đề `Câu 137 · Đáp án C · Bạn chọn B`, nút đóng, nội dung như trên, mỗi dẫn chứng
  có nút **Trang N** để nhảy viewer tới đúng trang (giữ drawer mở).
- Esc đóng drawer, focus trả về nút số câu. Chọn câu khác thì thay nội dung drawer.
- Câu đúng cũng xem được lời giải trong tab này.

**Nạp dữ liệu**:

- State mới `readingExplain: Map<testId, { state: 'loading'|'ready'|'missing'|'error', data }>`.
- Gọi sau `readingSubmitDone` (không chặn mở tab Kết quả); `refresh()` khi xong.
- Nếu mở tab Xem lại mà chưa có cache, gọi lại với `attempt_id` của snapshot.
- Sau reload, result/review vẫn mất như hiện tại; không thêm persistence.

### 4.8. Nội dung lời giải

Viết cho người học, không phải bài luận:

- Tiếng Việt, câu ngắn, đi thẳng vào lý do; không mở bài, không kết bài, không khen.
- `why_correct` ≤ 3 câu; mỗi `why_wrong` ≤ 2 câu; nêu đúng lỗi (thì, dạng từ, nghĩa, vị trí,
  logic) chứ không viết "không phù hợp".
- Dẫn chứng phải là câu thật trong bài, đủ để tự kiểm tra; không suy diễn ngoài bài.
- Part 5: câu hỏi là câu chứa chỗ trống; không bịa câu hoàn chỉnh làm evidence; giải thích bằng
  ngữ pháp/từ vựng, bản dịch dùng câu đã điền.
- Part 6: câu hỏi là câu/cụm chứa chỗ trống; chú ý liên kết câu, đại từ, thì; evidence để rỗng.
- Part 7: evidence 1–3 câu trong bài; giải thích bẫy (paraphrase, suy luận, vị trí thông tin).
- Không dịch cả đoạn; chỉ dịch câu hỏi + evidence.
- Danh sách style (rút từ Humanizer, bản tiếng Việt): bỏ "Dưới đây là", "Điều quan trọng là",
  "Không chỉ X mà còn Y" khi không cần, câu kết một dòng, tính từ tâng bốc, lặp mở câu.
- Nếu không chắc: để `draft` + `notes`, không đoán.

### 4.9. Lỗi và trạng thái

| Tình huống | Hành vi |
|---|---|
| Chưa có file lời giải | App vẫn chấm điểm bình thường; nút Giải thích báo "Chưa có giải thích cho đề này." |
| Câu chưa approved | "Chưa có giải thích cho câu này." |
| Fetch lỗi | Dòng lỗi + **Thử lại**; không ảnh hưởng kết quả |
| `attempt_id` sai | 403; app coi như không có lời giải |
| Validator lỗi khi lưu ở `/review` | Vẫn lưu sửa đổi ở dạng nháp; không cho duyệt; hiện danh sách lỗi |
| Ảnh trang lỗi | Như exam hiện tại: thử lại + nhắc `run-server.bat` |

### 4.10. Dữ liệu, quyền riêng tư, deploy

- `data/reading_text/`, `data/explanations/` được commit như `data/reading_answers.json`; trên
  GitHub Pages cũng công khai như đáp án hiện tại. Không đặt thông tin cá nhân trong đó.
- Trang `/review` và API ghi file chỉ dành cho nội bộ; trên VM đã có basic auth. Không mở route
  này qua kênh không xác thực.
- Dockerfile hiện chỉ copy `index.html`, `server.py`, `data/reading_answers.json`; cần copy thêm
  `review.html` và hai thư mục dữ liệu mới (volume `./data` vẫn là nguồn chính trên VM).
- `README.md` mục Dữ liệu bổ sung hai đường dẫn mới.

## 5. Điểm chạm trong code

- `server.py`: loader + lock cho text/explanations; route `/review`; API `/api/explanations/...`;
  kiểm `attempt_id`; ghi atomic; thứ tự route review trước route `{test}`.
- `index.html`: state `readingExplain`; gọi sau submit; sửa `readingResultShellHtml`,
  `readingReviewShellHtml`/`readingSheetHtml`; action handlers; CSS drawer/nút; test ID.
- `review.html` (mới): danh sách + form + ảnh + overlay bbox.
- `verify_explanations.py` (mới): validator + `--json`.
- `tests/test_verify_explanations.py` (mới, unittest).
- `data/reading_text/test-01.json`, `data/explanations/test-01.json` (mới).
- `tests/helpers.mjs`: mock endpoint lời giải; spec mới `tests/14-explanations.spec.mjs`.
- `verify_backend.py`: check API mới.
- `Dockerfile`, `README.md`.

Test ID dự kiến: `result-explain`, `result-explain-body`, `review-explain`,
`review-explain-close`, `review-explain-page`, `review-q` (nút số câu).

## 6. Kiểm thử

- **Validator**: fixture đủ/thiếu câu, sai answer key, quote không có trên trang, thiếu
  why_wrong, quote rỗng, vocab bịa; lỗi → exit 1, cảnh báo → exit 0.
- **Backend**: submit tạo attempt → GET explanations đúng 200 + chỉ approved; thiếu/sai
  `attempt_id` → 403; test lệch → 403; chưa có file → 404; PUT review lưu rồi đọc lại đúng;
  PUT làm hỏng quote khi đang approved → 422, record thành draft, sửa đổi vẫn còn, GET app
  không trả câu đó nữa; PUT draft còn lỗi → lưu được; PUT approved sạch → 200.
- **Playwright**:
  - Nộp bài → Kết quả → mở "Giải thích" câu sai → thấy "Vì sao đúng", trích dẫn, bản dịch;
    đóng/mở lại giữ `aria-expanded` đúng.
  - Chỉ approved hiện; draft → "Chưa có giải thích cho câu này."
  - Fetch lỗi → kết quả vẫn hiện, có nút thử lại.
  - Xem lại → bấm số câu → drawer mở, có trích dẫn; bấm **Trang N** → viewer đổi trang; Esc
    đóng, focus về nút.
  - Suite cũ vẫn xanh.
- **Tay trên đề 01**: duyệt 100 câu; ghi thời gian/câu, loại lỗi gặp; kiểm ảnh trang với trích
  dẫn; đo tỷ lệ phải sửa.

Tiêu chí đợt 01: 100/100 nháp; validator 0 lỗi sau khi sửa; người duyệt duyệt được phần lớn
sau khi sửa; mỗi câu duyệt trung bình ≤ 2 phút; mở lời giải từ kết quả ≤ 2 cú bấm.

## 7. Việc để builder tự quyết

- Công cụ OCR/vision và cách tạo bbox; có thể bỏ bbox ở đợt đầu nếu chất lượng kém.
- Bố cục chi tiết trang `/review`, cách hiển thị grammar/vocab (form hay JSON).
- Có thêm file index câu→trang hay không (chỉ cần cho sinh nháp).
- Tỷ lệ mẫu duyệt tay cho câu sạch; mức tối thiểu trước khi mở rộng 10 đề.
- Câu chữ thông báo lỗi/trạng thái trong app.

## 8. Quyết định của người viết (đề xuất, bạn có thể đổi)

- Đợt 01 chỉ đề 01; đo thời gian/lỗi rồi mới nhân ra 10 đề.
- AI tự trả lời trước khi xem key (`ai_answer`), lệch key thì vào hàng đợi duyệt thay vì tự sửa.
- Khi duyệt mà còn lỗi: lưu sửa đổi ở dạng nháp và hạ khỏi trạng thái approved, không mất bài sửa.
- Số trang của câu hỏi và từng dẫn chứng sửa được trong `/review`.
- Trang Kết quả chỉ mở lời giải câu sai/chưa trả lời; câu đúng xem trong tab Xem lại.

## 9. Đã chốt với người dùng

- Người dùng chốt 2026-12-10: agent (mình) sinh 100 bản nháp đề 01, người dùng duyệt qua
  `/review`. Không cần kịch bản "người dùng tự chạy AI bên ngoài".
