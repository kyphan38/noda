# PLAN-words - noda: ôn từ bằng cách hiểu và dùng, không học vẹt

Viết ngày 2026-12-25. Trạng thái: **owner đã duyệt 2026-12-25**, làm W1 đến W4.

## 0. Ý chính

1. **Không có thẻ lật "từ - nghĩa".** Mỗi lần gặp lại là một câu hỏi khác, trong một câu khác, và phải suy nghĩ mới trả lời được.
2. **Ít từ, chọn kĩ.** Chỉ ôn từ bạn chọn giữ. Mỗi ngày tối đa 4 từ, khoảng 4 phút.
3. **Đích là dùng được.** Một từ chỉ là `Yours` khi bạn tự dùng nó đúng, không phải khi bạn nhớ nghĩa.

## 1. Hiện tại

| Có gì | Thiếu gì |
|---|---|
| Từ đã tra lưu ở `users/{uid}/words`, có câu gốc và nghĩa | Không bao giờ quay lại. Chỉ được dùng khi tạo Talk từ bài nghe |
| Cụm gắn sao trong Speak, có 5 mức tới `Yours` | Không có lịch ôn |
| Từ thiếu khi viết `[bị kẹt]` | Dùng xong là mất |
| Lịch 1, 3, 7, 21 ngày cho câu dictation (`miss-schedule.ts`) | Dùng lại được cho từ |

## 2. Từ nào vào danh sách

- **Từ tra trong bài nghe:** thẻ nghĩa có thêm nút `Keep`. Tra xong không bấm thì không ôn: nhiều từ chỉ cần hiểu lúc nghe.
- **Từ thiếu khi viết:** tự vào, vì bạn đã thật sự cần nó.
- **Cụm gắn sao:** tự vào, vì bạn đã chọn.
- **Từ đã tra từ trước:** một danh sách để bạn chọn, không tự thêm.
- Tối đa **30 từ đang học**. Đầy thì app mời bỏ bớt. Không để nợ chồng lên.

## 3. Bốn bước, mỗi bước một kiểu nghĩ

Ví dụ với từ `flaky`, từ câu trong bài nghe: *"We spent a week on a flaky test."*

| Bước | Khi nào | Bạn làm gì | Vì sao không vẹt |
|---|---|---|---|
| **1 Remember** | Sau 1 ngày | Đọc câu gốc bị che từ: `We spent a week on a ____ test.` Tự gõ. Xong thì nghe lại đoạn gốc | Nhớ lại từ tình huống thật, không chọn đáp án |
| **2 Decide** | Sau 3 ngày | 3 câu mới có chỗ trống: `flaky` hợp với câu nào? Có thể 1 hoặc 2 câu đúng | Phải hiểu ranh giới của từ. Đoán bừa chỉ đúng khoảng 1/6 |
| **3 Use** | Sau 7 ngày | Một tình huống, viết một câu có `flaky`: `The login test failed twice, then passed. Nobody changed the code. Tell your team.` | Tự tạo câu, có người đọc và mục đích |
| **4 Bring back** | Sau 21 ngày | Tình huống khác. App **không nói từ nào**, chỉ cho nghĩa ngắn. Tự nhớ và viết một câu | Đây là lúc giống đời thật nhất |

**Ví dụ bước 2:**
- `The test is ____. It passed three times and failed once.` hợp
- `The test is ____. It has failed every time since Monday.` không hợp: đó là `broken`
- `Our wifi is ____ today, the call dropped twice.` hợp

Sau khi trả lời, app nói **ranh giới** trong một dòng: `flaky = sometimes works. broken = never works.`

### Khi sai
- Hiện lý do, không chỉ hiện đáp án. Mai gặp lại **cùng bước nhưng câu hỏi khác**.
- Sai 2 lần ở một bước: lùi một bước.
- Sai 4 lần tổng cộng: app hỏi `Drop it?`. Có từ không đáng giữ.

### Chấm câu của bạn (bước 3 và 4)
- AI chỉ trả lời: từ có **đúng nghĩa** không, có **đi với từ bên cạnh** không, một câu vì sao. Không viết lại câu của bạn.
- Lỗi ngữ pháp khác: tối đa một, để không lạc khỏi mục tiêu.
- Sai thì tự sửa một lần trước khi thấy ví dụ, giống Write.

### Dùng thật thì được tính
Nếu bạn tự dùng từ đó trong Write hoặc Speak, từ được **lên một bước**, tối đa một lần mỗi ngày. Code tìm bằng danh sách dạng từ, không tốn AI.
Riêng trong Speak, cụm đang hiện trong gợi ý không được tính.

## 4. Đơn vị học là cụm, không phải từ lẻ

Mỗi từ được giữ có thêm, do AI tạo **một lần**:
- 2-3 cụm hay đi cùng: `flaky test`, `flaky connection`
- 1 từ gần nghĩa dễ nhầm và khác nhau ở đâu
- các dạng từ, để nhận ra khi bạn dùng
- câu hỏi cho bước 2 (2 bộ), tình huống cho bước 3 và 4 (mỗi bước 2 cái)

Vì có 2 bộ, lần sai đầu không gặp lại câu cũ. Hết bộ thì tạo thêm.

## 5. Màn hình

- **Review** (trong Today): thêm từ vào hàng đợi có sẵn. Để tổng thời gian không phình: 6 câu nghe (đang là 8), 4 lỗi, 4 từ.
- **Trang `Phrases` đổi thành `Words`.** Mỗi dòng: từ, bước đang ở, và **câu gần nhất của chính bạn**. Bấm vào thấy câu gốc, cụm đi cùng, từ dễ nhầm.
- Chỉ dùng chữ, không icon mới. Nút loa giữ như đã thống nhất.
- Không có số "đang nợ", không có chuỗi riêng, không có điểm.

## 6. Vì sao thiết kế này (và mức chắc chắn)

- **Ôn cách quãng:** tổng hợp 48 thí nghiệm, tác dụng vừa tới lớn (Kim và Webb, 2022). Chắc nhất trong bốn ý.
- **Phải cân nhắc từ có hợp không:** tổng hợp 42 nghiên cứu (Yanagisawa và Webb, 2021) thấy phần "đánh giá" góp nhiều nhất, sau đó là "có nhu cầu". Đó là lý do có bước 2, 3 và nút `Keep`. Một bài tổng quan năm 2022 cho biết các kết quả về lý thuyết này còn trái nhau.
- **Gặp trong nhiều câu khác nhau:** kết quả lẫn lộn, tùy cách kiểm tra. Tôi vẫn chọn vì nó chặn việc nhớ hình dạng câu hỏi thay vì nhớ từ.
- Các số 4 từ, 30 từ, 2 lần, 4 lần là phỏng đoán. Chỉnh sau khi dùng thật.
- Tôi mới đọc tóm tắt của các bài này, chưa đọc toàn văn.

## 7. Kĩ thuật

- Dữ liệu mới `users/{uid}/vocab/{id}`: từ, câu gốc, nguồn (`lesson`, `write`, `speak`), bộ câu hỏi, bước, ngày tới hạn, số lần sai, các câu của bạn. Cần thêm rules.
- Hàm `wordSet`: tạo bộ câu hỏi, một lần cho mỗi từ. Sau đó một lần gọi thứ hai **làm thử bước 2 mà không biết đáp án**. Hai bên khác nhau thì bỏ câu đó, vì câu hỏi mập mờ còn hại hơn không có.
- Hàm `wordUse`: chấm câu của bạn. Bước 1 và 2 chấm bằng code, không tốn AI.
- Câu do AI tạo phải qua `findSmells`. Câu của bạn qua `findInternalData` trước khi gửi.
- Model `gemini-3.8-flash`, suy nghĩ thấp. Bài thử nằm ở `upkeep/ai-evals`.
- Luật chọn từ, lên bước, lùi bước là hàm thuần trong `src/lib/vocab/`, có test.

## 8. Các phase

| Phase | Làm gì | Xong khi |
|---|---|---|
| **W1** | `wordSet`, `wordUse`, bài thử AI. Chưa có UI | 20 từ mẫu: câu hỏi bước 2 không mập mờ, tình huống không để lộ từ, chấm đúng câu dùng sai |
| **W2** | Nút `Keep`, bước 1 và 2 trong Review, trang `Words` | Giữ một từ, hôm sau gặp lại, trên điện thoại và máy tính |
| **W3** | Bước 3 và 4, tự sửa một lần, lưu câu của bạn | Một từ đi hết 4 bước |
| **W4** | Từ thiếu khi viết, cụm gắn sao, nhận ra từ khi dùng trong Write và Speak | Dùng từ trong một bài viết thì từ lên bước |

## 9. Không làm

- Thẻ lật, trắc nghiệm nghĩa, bài ghép cặp cho từ. (Bài ghép cặp trong Speak giữ nguyên: đó là lần gặp đầu.)
- Danh sách từ có sẵn kiểu "3000 từ thông dụng".
- Tự thêm mọi từ đã tra.
- Xuất sang Anki: ôn ở hai nơi thì trùng. Cụm trong Speak vẫn xuất được như cũ.

## Nguồn
- Kim và Webb, 2022: https://www.bohrium.com/paper-details/the-effects-of-spaced-practice-on-second-language-learning-a-meta-analysis/813033326355939328-6763
- Yanagisawa và Webb, 2021: https://zendy.io/title/10.1111/lang.12444
- Tổng quan về lý thuyết đó, 2022: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9598591/
- Câu giống nhau hay khác nhau (Mizugaki, 2024): https://www.jstage.jst.go.jp/article/let/61/0/61_125/_article/-char/ja

## Đã làm khác plan (2026-12-25)

- Bộ câu hỏi tạo sẵn cho mỗi từ (4 câu đúng, 4 câu sai, 4 tình huống), rồi xoay vòng. Từ vẫn đang học sau 4 lần ôn thì tự có bộ mới, không lặp câu cũ; tạo lỗi thì giữ bộ cũ.
- Trang `Words` vẫn giữ danh sách cụm đã đã giữ (Keep) của Speak ở cuối trang.
- Từ đến từ `[tiếng Việt]` và từ cụm giữ trong Speak không được thêm khi danh sách đã đủ 30.
