# PLAN-write - noda: dọn lại khung app, rồi thêm kĩ năng Viết

Viết ngày 2026-12-25. Trạng thái: **owner đã duyệt 2026-12-25**. B1 xong phần code. Phần A và B1-B3 xong (A4 bỏ). Tiếp theo: dùng thật 2 tuần, rồi quyết định B4 và B5.

Hai phần. **Thứ tự làm: B1, A1, A2, A4, B2, B3, A3**, rồi dùng thật 2 tuần. B1 đi trước vì là phần dễ sai nhất
(AI đánh dấu có đúng không) và chưa cần UI.

- **Phần A (A1-A4):** dọn khung app để có chỗ cho kĩ năng thứ tư.
- **Phần B (B1-B5):** kĩ năng Viết.

Mỗi phase là một commit (hoặc vài commit nhỏ), dùng được ngay và lên web được ngay.

---

## 0. Ý chính

1. **Bạn viết, AI chỉ chỗ, bạn sửa.** AI không viết hộ. Đây là cách chống "mùi AI" tốt nhất,
   và cũng là cách học được nhiều nhất.
2. **Lỗi viết và lỗi nói vào chung một kho.** Sai `a/an/the` khi viết thì mai gặp lại trong
   Today. Đây là phần làm cho mỗi lần viết tốt hơn lần trước.
3. **Một trang Today cho cả app.** Mở app là biết hôm nay làm gì, không phải tự chọn giữa
   bốn kĩ năng.

---

## 1. Review UI hiện tại (đã chụp 12 màn hình, cỡ 1280 và 390)

| # | Thấy gì | Vì sao đáng sửa |
|---|---|---|
| 1 | Mở app ra là danh sách bài nghe. Phần ôn hôm nay nằm trong Review > Today | Việc quan trọng nhất trong ngày bị giấu. Thêm Viết vào thì càng khó biết bắt đầu từ đâu |
| 2 | Review có 4 tab, tab Mistakes có thêm 3 nút lọc | Hai hàng nút trước khi thấy nội dung |
| 3 | Talk có Topics/Drills, Shuffle, + New, Category, Level | 6 nút trước topic đầu tiên. `+ New` mở cùng lúc hai form không liên quan. Chữ "New" vừa là nút, vừa là nhãn của topic |
| 4 | Bốn kiểu tab khác nhau: viên thuốc (Listen/Shadowing/Dictation), ô có viền (Talk, Review), chữ thường (sentence/gaps/paragraph), ô chọn | Cùng một việc mà nhìn như bốn thứ |
| 5 | Class của nút đen chính được chép tay khoảng 27 chỗ, có ít nhất 5 cỡ khác nhau. Khung thẻ chép khoảng 30 chỗ | Sửa một nút phải sửa nhiều nơi, nên các màn hình lệch nhau |
| 6 | 34 chỗ dùng màu đỏ (`red-400`, `red-500`) | Trái `DESIGN.md`: cảnh báo dùng chữ đậm và một từ, không dùng màu |
| 7 | Gần như danh sách nào cũng nằm trong khung | Trái `DESIGN.md`: dùng khoảng trắng trước, khung sau |
| 8 | Điện thoại: nút mở sidebar ở bên phải tại trang đầu, bên trái trong bài học | Tay phải tìm lại |
| 9 | Thu nhỏ cửa sổ từ rộng sang hẹp: sidebar che trang (E2E 17a) | Lỗi có sẵn |
| 10 | "Done for today" chỉ lưu trên từng máy | Xong trên điện thoại, mở máy tính vẫn báo chưa xong |
| 11 | Guide có hơn 40 dòng liền cho Talk | Không ai đọc hết |

**Đang ổn, giữ nguyên:** ba chế độ trong bài học, player, cách gõ Dictation, luồng một cuộc Talk,
rail trái và thanh dưới (nav riêng của noda theo `DESIGN.md`), tông xám.

---

## 2. Khung mới

### 2.1. Nav (owner đổi hướng ngày 2026-12-25: cân bằng các kĩ năng, bớt tab, bỏ sidebar)

| Trước | Sau | Đường dẫn |
|---|---|---|
| | **Today**, trang mở đầu trên mọi máy | `/today/`; mở `/` mà không có `?lesson=` hay `?view=` thì sang đây |
| Listen | **Listen**: trang thư viện, thay cho sidebar | `/?view=listen`, bài học vẫn ở `/` để link cũ và E2E không hỏng |
| Talk | **Speak** | `/talk/` giữ nguyên (navi đang link tới) |
| | **Write** (từ B2) | `/write/` |
| Review | bỏ, nhập vào Today | `/mistakes/`, `/phrases/`, `/progress/`; `/review/?tab=...` và `/speaking/` tự chuyển về đó |

- **Không còn sidebar.** Tìm kiếm, thư mục, thùng rác, nút `+` nằm ở trang Listen. Trong bài có nút quay lại ở góc trái trên.
- **Speak** không có tab: các bài tập (drills) là một nhóm trong cùng danh sách.
- **Dictation** `sentence / gaps / paragraph` chuyển vào menu của bài.
- Chưa làm tab Reading. Xem lại sau khi Write xong.

### 2.2. Trang Today

1. Bốn dòng ngang nhau: **Listen, Speak, Write, Review** (Write từ B2). Mỗi dòng có một việc gợi ý sẵn và chấm số ngày đã tập
   trong tuần (tối đa 4 chấm). Bấm dòng nào vào việc đó.
2. **Một nút đen** cho việc nên làm tiếp: kĩ năng ít tập nhất tuần này.
3. Một dòng nhỏ: thứ trong tuần và chuỗi ngày.
4. Ba link nhỏ: `Mistakes ›`, `Phrases ›`, `Progress ›`.

Lưu ở Firestore `users/{uid}/days/{YYYY-MM-DD}`, nên máy nào cũng thấy:
- Nội dung: `{ review: n, listen: n, talk: n, write: n }`, ghi bằng `merge` và `increment`, nên hai máy không đè nhau.
- Ngày tính theo giờ Việt Nam (`usageDay` đã làm vậy), không theo giờ của máy.
- **Có tập hôm nay** (tính vào chuỗi ngày) = ít nhất một việc ở bất kì kĩ năng nào.
- Chuỗi cũ không mất: ngày trước khi có `days` lấy từ `talkSessions` như hiện nay.

### 2.3. Bộ thành phần dùng chung (`src/components/ui/`)

| Tên | Thay cho |
|---|---|
| `Button` (`primary`, `quiet`, `word`) | khoảng 27 nút chép tay. Có sẵn một file Button trong `ui/`: mở rộng nó, không làm file thứ hai |
| `Tabs` | hai kiểu tab ô có viền và chữ thường. Tab chế độ bài học giữ dạng viên thuốc vì là dấu riêng của noda |
| `Row`, `RowList` | danh sách topic, bài gần đây, lỗi, bài viết. Chỉ có đường kẻ mảnh, bỏ khung ngoài |
| `Menu` | 5 menu tự viết (sidebar, thùng rác, header, +, settings). Dựa trên `PortalMenu` có sẵn |
| `Notice` | 34 chỗ màu đỏ: chữ đậm + một từ. Chỗ đánh dấu chữ sai (Dictation, Talk) cần dấu khác thay màu, như nền xám và gạch ngang; xem từng chỗ, không thay hàng loạt |

### 2.4. Quy tắc chung

- Mỗi màn hình tối đa **một** nút đen và **một** hàng điều khiển.
- Tên trang, hàng tab, nội dung luôn ở cùng chiều cao trên mọi trang.
- Điện thoại: nút sidebar luôn ở góc trái trên.

---

## 3. Phần A: các phase

### A1. Thành phần chung (không đổi luồng) - xong 2026-12-25
- Làm bộ 2.3, thay từng nhóm file. Bỏ màu đỏ. Sửa 17a và nút sidebar.
- Xong khi: không còn nút đen chép tay ngoài `ui/`, không còn `red-` trong `src`, unit và E2E qua,
  ảnh chụp trước/sau của 12 màn hình không có gì lệch ngoài ý muốn.

### A2. Today, nav mới, bỏ sidebar - xong 2026-12-25
- Owner: **không dùng icon**. Nav, Today, Listen, Speak và các menu chỉ có chữ. Còn icon ở player, nút mic, nút loa: hỏi owner.
- Trang con của Today là `/mistakes/`, `/phrases/`, `/progress/`.
- **A2a:** `days/{date}` + rules, trang Today, nav Today / Listen / Speak, bỏ Review, chuyển link cũ, `start_url`.
- **A2b:** trang Listen là thư viện, bỏ sidebar, nút quay lại trong bài, chế độ dictation vào menu của bài.
- Chuỗi ngày tính cho cả app. Giữ luật cũ: nghỉ 2 ngày trong 7 ngày không mất chuỗi.

### A3. Gọn Speak - xong 2026-12-25
- Không có tab, drills nằm dưới danh sách chủ đề. Hai nút chữ `Random` và `New` thay cho menu `+` (owner: không dùng icon).
- Bỏ nhãn "New" ở mỗi chủ đề, chỉ ghi `Opened` ở chủ đề đã mở.
- Owner giữ tên `noda` và icon app hiện tại.

### A4. Export đủ dữ liệu - bỏ (owner, 2026-12-25)

---

## 4. Viết: luồng một bài (5-10 phút)

```
Chọn đề -> Viết (AI tắt) -> Check -> Tự sửa theo dấu -> Xem đáp án -> Bản cuối
```

1. **Chọn đề.** Ba nhóm, đề có sẵn trong app nên không tốn AI:
   - **Daily:** 3-5 câu. Ví dụ: "Something small that annoyed you today".
   - **Work:** Slack, email, mô tả PR, ticket, cập nhật sự cố, từ chối khéo. Mỗi đề có tình huống
     và 3-4 dữ kiện, giống Talk, để không phải bịa chuyện.
   - **My text:** dán thứ bạn thật sự sắp gửi.
2. **Viết.** Chỉ có ô viết và số từ. Không gợi ý chữ. Trên đầu có một dòng nhắc về **lỗi hay gặp nhất**
   của bạn, ví dụ `Watch: a / an / the`. Bí từ thì gõ tiếng Việt trong ngoặc vuông: `[bị kẹt]`. Không phải dừng lại
   tra từ điển, AI trả lời các ngoặc này ở bước sau.
3. **Check.** Bấm được khi có từ 25 từ trở lên. AI đánh dấu tối đa **6 chỗ**, chỗ quan trọng nhất trước.
   Mỗi chỗ chỉ có loại lỗi và một gợi ý ngắn, **chưa có đáp án**.
4. **Tự sửa từng câu.** Mỗi thẻ là một câu của bạn, chỗ có lỗi được tô nền, bên dưới là ô sửa đúng câu đó.
   Một câu có hai lỗi thì chung một thẻ. Bí thì bấm `Show`. App ghép câu đã sửa vào bài và ghi lại: tự sửa hay phải xem.
   Ngoặc `[bị kẹt]` cũng là một thẻ, có sẵn cụm tiếng Anh để bạn tự viết lại câu.
   Không có dấu nào thì bỏ qua bước này: hiện `good`, câu hỏi, rồi tới bản cuối.
5. **Xem đáp án:** cách sửa, lý do (dưới 15 từ), và tối đa 2 câu "tự nhiên hơn".
   **Câu sửa rồi vẫn sai:** xem đáp án xong thì đáp án ẩn đi, viết lại đúng câu đó theo trí nhớ, một lần. Vẫn sai thì đi tiếp,
   lỗi vào kho và gặp lại ở Today. Code chỉ kiểm tra chỗ sai, không tốn AI.
6. **Bản cuối** là chữ của bạn. Có `Copy`. Dưới cùng là một dòng kết quả: `4 of 6 fixed by yourself`.

**Viết lại từ đầu** (`Write it again`): bài dưới 80 từ mà phải xem đáp án từ nửa số lỗi trở lên thì app mời viết lại với ô trống,
chỉ thấy đề và mục tiêu. Bài dài chỉ viết lại đoạn nhiều lỗi nhất. Luôn bỏ qua được, `My text` không mời. Đó là một bài mới có `redoOf`,
tốn thêm một lần chấm; xong thì đặt hai bản cạnh nhau (`6 → 2`). Các ngưỡng là phỏng đoán, chỉnh sau 2 tuần.

**7 ngày sau**, Today mời viết **cùng loại bài với tình huống khác** (ví dụ lại báo trễ, nhưng là chuyện khác), rồi đặt hai bài
cạnh nhau. Lý do ở mục 4b: lặp lại loại bài có tác dụng rõ hơn lặp lại đúng một đề.

### Vì sao luồng này (và mức chắc chắn)

- **Viết trước, AI sau:** một nghiên cứu của MIT (54 người, bản chưa qua bình duyệt) thấy người tự viết trước
  rồi mới dùng AI có mức hoạt động não cao hơn người dùng AI từ đầu; người dùng AI khó nhớ lại chữ
  của mình hơn. Cách làm nghiên cứu này còn bị tranh cãi, nên coi là gợi ý, không phải bằng chứng chắc.
- **Tự sửa trước, đáp án sau:** các nghiên cứu về sửa lỗi viết chưa thống nhất. Có nghiên cứu thấy đưa đáp án
  rồi viết lại là tốt nhất; có nghiên cứu thấy chỉ gợi ý thì hợp với người đã biết ngữ pháp. Luồng trên dùng
  cả hai: gợi ý trước, đáp án sau, và luôn có bước viết lại.
- **Tối đa 6 dấu:** đây là phán đoán khi thiết kế, sẽ chỉnh sau khi bạn dùng thật.

---

## 4b. Đối chiếu với phương pháp đã được kiểm chứng

Số trong ngoặc là mức tác dụng trong *Writing Next* (2007): 0,2 nhỏ, 0,5 vừa, 0,8 lớn. Nghiên cứu đó làm trên học sinh lớp 4-12,
phần lớn viết tiếng mẹ đẻ, nên chỉ dùng để xếp ưu tiên, không phải lời hứa.

| Phương pháp | Plan cũ | Thay đổi |
|---|---|---|
| Chiến lược: lên ý, xem lại, sửa (0,82) | Một phần: chỉ có sửa sau khi AI chấm | **B2:** một dòng ý chính trước khi viết; tự đọc lại một lượt trước khi Check |
| Tóm tắt (0,82, đo trên chính bài tóm tắt) | Có, ở B5 | Đưa lên **B4** |
| Viết cùng người khác (0,75) | Không | Bỏ qua: app một người dùng |
| Mục tiêu cụ thể cho bài (0,70) | Không | **B2:** mỗi đề có 2-3 mục tiêu, tự đánh dấu trước khi Check |
| Ghép câu (0,50) | Không | **B4:** bài 2 phút, ghép 2-3 câu ngắn thành một câu |
| Lên ý trước (0,32) | Không | Chung với dòng ý chính ở trên |
| Học từ bài mẫu (0,25) | Không | **B4, tuỳ chọn:** xem mẫu **sau** khi viết xong. Dẫn link bài của người thật (thông báo sự cố, PR công khai), không dùng mẫu AI |
| Sửa lỗi ngôn ngữ thứ hai (nhỏ tới vừa) | Có | Sửa có trọng tâm có thể tốt hơn (chưa chắc chắn). **B3:** lỗi ở dòng `Watch:` được chấm trước |
| Lặp lại bài | Cùng đề sau 7 ngày | **B4:** cùng loại, khác tình huống. Một nghiên cứu 1.300 bài thấy cách này có tác dụng rõ hơn |
| Viết tự do có bấm giờ | Không | Chưa tìm được bằng chứng đủ tốt. Không làm |

## 4c. Mức độ

`level` sẵn có (dùng chung với Talk) chỉnh **độ khó của tiếng Anh**. Thêm một trục khác: **mức trợ giúp**, giảm dần khi bạn khá lên.

**Owner (2026-12-25): viết từng phần nhỏ, ngắn trước, không viết nguyên một đoạn.** Bốn mức thay cho ba mức cũ:

| Mức | Viết thế nào | Khi tự sửa |
|---|---|---|
| **1 Small steps** (bắt đầu ở đây) | Đề chia 3 phần, mỗi phần 1-2 câu. Chấm và sửa xong một phần mới sang phần sau | Tô đúng chỗ sai và có gợi ý |
| **2 Three parts** | 3 ô nhỏ, chấm một lần | Như trên |
| **3 Whole text** | Một ô, có dữ kiện và mục tiêu | Như trên |
| **4 Free** | Một ô, chỉ có tình huống | Chỉ biết câu nào có lỗi, bấm mới thấy gợi ý |

- Mỗi phần nhỏ là một `Writing` riêng (`step`, `prior`). Số từ tối thiểu để chấm giảm từ 25 xuống 6.
- Ở mức 1, cần 6 phần (2 đề) dễ thì app mới đề nghị lên mức.
- App **đề nghị** lên mức khi 3 bài liền tự sửa được từ 70%, và xuống mức khi 2 bài liền dưới 40%. Bạn quyết định, app không tự đổi.
  Các ngưỡng này là phỏng đoán, chỉnh sau 2 tuần dùng thật.
- **`Your topic`** (2026-12-25): gõ một dòng, viết theo cùng bốn mức, dàn ý chung, không tốn AI. Đề có sẵn: 128 đề, 12 nhóm (3 nhóm đời sống, 9 nhóm công việc IT/DevOps/SRE), ở `forms-life.ts` và `forms-work.ts`.
- `My text` không có mức: dữ kiện là của bạn.
- Không gọi là A2/B1/B2, vì AI chấm trình độ mỗi lần một khác.
- Chỉ làm ở app, không đổi `writeCheck`. Trường `help: 1 | 2 | 3 | 4` trong `Writing`.

---

## 5. Làm sao để không có "mùi AI"

Mùi AI đến từ ba chỗ: AI viết hộ, câu chữ chung chung, và các mẫu câu quen của máy.
Cách chặn, theo thứ tự quan trọng:

1. **AI không bao giờ trả về cả bài viết lại.** Schema không có trường nào như vậy. Đơn vị lớn nhất là một câu.
2. **Sửa ít nhất có thể.** Bản "tự nhiên hơn" phải giữ phần lớn từ của bạn (ngưỡng thử đầu tiên: 60%) và
   không dài hơn 1,3 lần. Code kiểm tra, câu nào vượt thì bỏ, không tin lời AI. Câu dưới 8 từ không áp dụng ngưỡng này.
3. **Hỏi chi tiết thật.** Mỗi lần Check, AI hỏi đúng một câu về chỗ còn chung chung: "Which test failed?".
   Chi tiết chỉ bạn biết là thứ AI không bịa được.
4. **Bộ lọc mùi AI bằng code** (`src/lib/write/smell.ts`, không tốn AI). Nó soi cả gợi ý của AI (dính thì bỏ)
   và bài của bạn (dính thì nhắc nhẹ):
   - từ và cụm quen của máy: *delve, crucial, seamless, leverage, Furthermore, I hope this message finds you well*
   - mẫu "not just X, but Y"
   - liệt kê bộ ba liên tục
   - đuôi câu `, ensuring...`, `, highlighting...`: máy dùng nhiều gấp 2-5 lần người (PNAS 2025)
   - gạch ngang dài
   - các câu dài gần bằng nhau, đoạn nào cũng có câu tổng kết
   - không dùng dạng rút gọn (*don't, it's*) trong Slack
5. **Đúng giọng của kênh.** Slack được viết câu cụt, chữ thường, không chào hỏi dài. Prompt có luật riêng cho từng kênh.
6. **Giọng của bạn.** Từ B4, prompt kèm 2-3 đoạn cuối bạn đã viết, để gợi ý giống bạn thay vì giống máy.
   Không bao giờ lấy bài từ nhóm `My text`.
7. **Không có nút "dùng câu này".** Câu "tự nhiên hơn" chỉ để đọc, muốn dùng thì tự gõ. Một thí nghiệm của Cornell
   (118 người) thấy gợi ý AI trong lúc viết làm bài của người Ấn Độ mất nét riêng và giống giọng Mỹ hơn.
8. **Đo chữ của bạn.** Cuối bài có một dòng: `94% your own words` (từ trong bản cuối không đến từ đáp án hay gợi ý của AI,
   tính bằng code). Đây là số đo "mùi AI" thật nhất: chữ là của bạn thì không có gì để lộ.
9. **Chữ có sẵn trong app cũng phải sạch.** Đề, dàn ý và cụm gợi ý đều chạy qua `findSmells` trong unit test.

Danh sách ở mục 4 dựa một phần vào hướng dẫn "Signs of AI writing" của Wikipedia. Hướng dẫn đó cũng nói:
người thật vẫn viết như vậy, nên app chỉ **nhắc**, không kết luận. Mục tiêu là viết giống bạn,
không phải để qua mặt công cụ dò AI.

---

## 6. Tốt lên sau mỗi lần viết

- **Kho lỗi chung.** Dùng lại `talkMistakes` (12 loại lỗi sẵn có) và thêm 3 loại chỉ có khi viết: `punctuation`,
  `run_on` (câu dính nhau), `register` (sai giọng). Mỗi ví dụ ghi nguồn là nói hay viết.
  Khởi động trước Talk bỏ qua 3 loại này. Kho và cờ `banked` ghi trong một transaction, để không cộng hai lần.
  Trước khi thêm loại mới, kiểm tra mọi chỗ đang đọc `talkMistakes`. Nhãn "Talk mistakes" đổi thành "Your mistakes".
- **Một trọng tâm mỗi lần.** Lấy loại lỗi mở, gặp nhiều nhất, từ kho chung. Hiện ở dòng `Watch:`.
- **Tiến bộ đo bằng số thật:** số lỗi trên 100 từ của **bản nháp đầu**, và tỉ lệ tự sửa được. Chỉ vẽ xu hướng khi có từ
  4 bài, vì AI đếm mỗi lần hơi khác nhau. Không có điểm 0-100, cùng lý do như Talk.
- **Cụm từ đã học.** Trước khi viết, hiện 3 cụm đã gắn sao trong Talk. Dùng được trong bài thì cụm đó lên bậc.
- **Từ tiếng Việt trong ngoặc** thành danh sách "từ mình thiếu" ở Today > Phrases, và xuất được sang Anki như cụm Talk.

---

## 7. Ranh giới với app khác

| App | Việc |
|---|---|
| **noda Write** | Tập viết: bạn tự sửa, lỗi được ôn lại |
| **navi Explain** | Cần gửi gấp cho người ngoài DevOps: AI viết lại và lọc thuật ngữ. Không chép tính năng này sang noda |
| **hodi** | Nhật ký. Noda không đọc và không lưu nhật ký |

Trong Write có thể thêm một link chữ `Explain to non-DevOps ›` sang navi. Không dùng chung dữ liệu.

---

## 8. Kĩ thuật

### Dữ liệu: `users/{uid}/writings/{id}`

```ts
type Writing = {
  id: string;
  kind: 'daily' | 'work' | 'own' | 'lesson';
  channel?: 'slack' | 'email' | 'pr' | 'ticket' | 'incident';
  promptId?: string;        // de co san; bai tu dan thi trong
  promptText: string;       // chep lai, de doi bo de khong lam hong bai cu
  level: TalkLevel;         // do kho cua tieng Anh
  help?: 1 | 2 | 3;         // muc tro giup, muc 4c; 'own' khong co
  first: string;            // ban nhap luc bam Check, khong sua nua
  text: string;             // ban dang viet
  check?: WriteCheck;       // server ghi
  outcomes?: ('self' | 'shown' | 'skipped')[];  // theo tung the
  status: 'draft' | 'checked' | 'done';
  banked?: boolean;         // loi da vao kho, tranh cong hai lan
  redoOf?: string;
  createdAt: number; updatedAt: number; doneAt?: number;
};
```

- Chữ đang gõ lưu ngay vào `localStorage`, sau 2 giây ngừng gõ thì lưu Firestore bằng `updateDoc` từng trường.
- **Trước mỗi lần lưu lên Firestore đều chạy `findInternalData`.** Dính thì chỉ giữ trên máy và báo loại dữ liệu.
- Nhóm `My text` chỉ nằm trên máy cho tới khi bấm Check. Sau khi xong có `Delete text, keep the mistakes`.
- Mở lại: trạng thái đi xa hơn thắng (`done` > `checked` > `draft`), bằng nhau thì bản mới hơn thắng.
- Rules: chủ tài khoản đọc và ghi, nhưng không sửa được `first`, `check`, `checkedAt`, `checkingUntil`, `claimId` (chỉ server ghi). Thêm luôn `days`.

### Cloud Function `writeCheck` (một lần gọi cho mỗi bài)

- Thứ tự: đăng nhập và đúng chủ, chặn dữ liệu nội bộ (`findInternalData`), giới hạn 3000 ký tự, giới hạn lượt trong ngày
  (`takeAiCall`), Gemini, kiểm tra hình dạng, ghi vào bài, trả về. Ghi ở server để đóng tab giữa chừng không mất kết quả.
- Bấm hai lần hay gửi lại không tốn thêm lượt: bài đã có `check` thì trả lại bản đó. `first`, `check`, `status` ghi
  trong một transaction. App huỷ lần lưu đang chờ trước khi gọi.
- Trả về một lần cả gợi ý và đáp án; app giấu đáp án cho tới khi cần.

```ts
// Ban dung: functions/src/lib/writeCheck.ts. Span = { start, end } tren ban `first`.
type WriteCheck = {
  marks: { sentence: Span; at: Span; pattern: string; hint: string; right: string; why: string }[]; // toi da 6
  polish: { sentence: Span; better: string; why: string }[];   // toi da 2, da qua bo loc
  gaps: { sentence: Span; vi: string; en: string; example: string }[];  // cac ngoac [..]
  order: string;      // y chinh den qua muon: nen dua gi len dau
  question: string;   // mot chi tiet con thieu
  good: string;       // mot cho viet tot, chep dung tu bai
};
```

- Server cắt bài thành câu có đánh số, AI chỉ trả về số câu. `quote` phải có đúng một lần trong câu đó. Không khớp thì
  bỏ dấu đó, không đoán vị trí. Số dấu bị bỏ nhiều hơn số dấu giữ được thì gọi lại một lần.
- Gợi ý (`hint`) không được chứa đáp án (`right`): code kiểm tra. Đáp án là một từ nhỏ (`a`, `the`, `in`) thì bỏ qua
  luật này, vì gợi ý "a or the?" là gợi ý tốt.
- Chữ trong `[...]` chỉ vào `gaps`, không vào `marks`.
- Bước tự sửa so bằng code, không gọi AI. Khác đáp án của AI thì hiện đáp án kèm câu "Yours may be fine too",
  không báo sai.
- Model: `gemini-3.8-flash`, suy nghĩ thấp (2-8 giây; mức mặc định 7-25 giây mà không tốt hơn). Task `write-check` nằm ở
  `upkeep/ai-evals/tasks/noda-write.ts`. `helium:low` tốt ngang, nhanh hơn chút (2-5 giây), giá mỗi lần cao hơn chút. Phần này chỉ có chữ, nên lý do bỏ argon (nghe sai âm thanh) không áp dụng.
- Chi phí: một lần gọi chữ cho mỗi bài. Một cuộc Talk có 8 lần gọi kèm âm thanh.

### Dữ liệu ngân hàng
Chặn ở cả trình duyệt và server như Talk. Bộ lọc chỉ bắt được IP, tên máy, số thẻ, số tài khoản, email, điện thoại.
Nó **không** bắt được tên khách hàng hay tên dự án. Ở nhóm `My text` cần một dòng nhắc bạn tự bỏ tên.

### File (đều dưới 500 dòng)
- `src/lib/write/`: `types`, `prompts`, `marks` (cắt câu, đặt dấu, ghép câu đã sửa), `smell`, `progress`, đều có test
- `src/lib/db/writings.ts`, `src/hooks/useWriting.ts`
- `src/components/write/`: `WriteView`, `WriteEditor`, `WriteMarks`, `WriteResult`
- `functions/src/writeCheck.ts`, `functions/src/lib/writeCheck.ts`

Ô viết là `textarea` thường. Sửa theo thẻ từng câu nên dấu không bị lệch khi chữ thay đổi. Không dùng thư viện soạn thảo:
nặng, và hay lỗi bàn phím trên iPhone.

---

## 9. Phần B: các phase

| Phase | Làm gì | Xong khi |
|---|---|---|
| **B1** (xong 2026-12-25) | `writeCheck`, bộ lọc mùi AI, task ai-evals. Chưa có UI | 10 bài mẫu (tự soạn, có lỗi kiểu người Việt): mọi dấu đặt đúng chỗ, không gợi ý nào lộ đáp án, không gợi ý nào dính bộ lọc |
| **B2** (xong 2026-12-25) | Trang Write: 3 nhóm, khoảng 40 đề có mục tiêu, 3 mức trợ giúp, dòng ý chính, tự đọc lại, viết, Check, tự sửa, bản cuối, lưu, tiếp tục bài dở | Viết trọn một bài trên điện thoại và máy tính; tắt tab ở mỗi bước rồi mở lại vẫn còn |
| **B3** (xong 2026-12-25) | Lỗi vào kho chung, dòng `Watch:`, Today có bài viết dở | Sai mạo từ khi viết thì gặp lại trong Today |
| **B4** | Tóm tắt bài nghe, viết lại cùng loại sau 7 ngày, ghép câu, link bài mẫu, xu hướng, cụm từ gắn sao, từ tiếng Việt thiếu, giọng của bạn | Sau 4 bài thấy được xu hướng |
| **B5** | Viết rồi nói lại trong Talk | Từ một bài viết đi được tới nói |

**Chấm nội dung (xong 2026-12-25).** `writeCheck` nhận thêm `goals`, `prior`, `watch` và trả thêm `goals` (`Done` / `Missing` kèm câu hỏi)
và `facts` (chỗ viết khác dữ kiện của đề). Thêm loại lỗi `spelling`, `linking`. Lỗi ở `Watch:` được tìm trước. Ở Small steps, lần chấm phần 3
xem luôn cả bài (gửi kèm `prior`), nên không tốn thêm lượt AI, và sửa được cả hai phần trước. Vẫn không có điểm số.

Sau B3 nên **dừng, dùng thật khoảng 2 tuần**, rồi mới quyết định B4 và B5.

---

## 10. Không làm

- Nút "viết hộ" hay "viết lại cả bài".
- Gợi ý chữ trong lúc đang gõ.
- Điểm 0-100, band IELTS, huy hiệu.
- Công cụ chấm "bài này bao nhiêu % là AI": kết quả không đáng tin.
- Đề do AI tạo mỗi ngày: 40 đề có sẵn đủ cho khoảng 2 tháng nếu viết 5 bài mỗi tuần.

## 11. Owner đã chốt (2026-12-25)

1. Nhập Review vào Today. Mọi máy mở vào Today. Bỏ sidebar, đổi Talk thành Speak, bỏ tab Drills. Các kĩ năng ngang nhau.
   Câu sai thì viết lại, bài ngắn sai nhiều thì mời viết lại từ đầu.
2. Giấu đáp án cho tới khi tự sửa, có nút `Show`.
3. Đề có sẵn chia đều cho: Slack và email, PR/ticket/sự cố, chuyện hằng ngày. Có `My text` cho tin nhắn thật.
4. Làm theo thứ tự ở đầu file. Lỗi viết và lỗi nói chung một kho (theo đề xuất của plan, owner không phản đối).

## Nguồn
- Writing Next (Graham và Perin, 2007): https://www.readingrockets.org/sites/default/files/guide/writing-next-2007_0.pdf
- Sửa lỗi viết L2 (Kang và Han, 2015; đọc qua bài khác dẫn lại): https://zendy.io/title/10.1111/modl.12189
- Lặp loại bài và lặp đúng đề (Nitta và Baba, 2014; chỉ đọc tóm tắt): https://www.jbe-platform.com/content/books/9789027269713-tblt.7.05nit
- So bài mình với bài mẫu (Wu và cộng sự, 2023): https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10344447/
- AI làm mất nét riêng (Cornell, 2025): https://arxiv.org/abs/2409.11360
- Dấu hiệu ngữ pháp của chữ máy (CMU, PNAS 2025): https://www.cmu.edu/dietrich/news/news-stories/2025/large-language-models-writing-text
- Your Brain on ChatGPT: https://arxiv.org/abs/2506.08872
- Phản biện nghiên cứu đó: https://www.sciencealert.com/does-using-artificial-intelligence-ruin-your-actual-intelligence-scientists-investigated
- Sửa lỗi viết, trực tiếp và gián tiếp: https://nau.edu/wp-content/uploads/sites/117/Metalinguistic_Knowledge_Corrective_Feedback.pdf
- Signs of AI writing: https://techcrunch.com/2025/11/20/the-best-guide-to-spotting-ai-writing-comes-from-wikipedia/

## Review chéo
Gemini đọc bản đầu ngày 2026-12-25 (CHANGES_REQUESTED). Bản này đã sửa theo: sửa theo thẻ từng câu, chặn dữ liệu trước khi
lưu, ghi bằng transaction, B1 làm trước, chuỗi ngày, và ngưỡng cho câu ngắn. Chưa gửi review lại lần hai.
