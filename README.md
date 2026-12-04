# Luyện đề JLPT N3 (12/2020 → 7/2026)

## Cách mở
- **Cách 1 (khuyên dùng):** nhấp đúp `Mo web luyen de.command` → trình duyệt tự mở `http://localhost:8765`. Cửa sổ Terminal phải để mở trong lúc học.
- **Cách 2:** mở thẳng `index.html` bằng Chrome/Safari (vẫn dùng được; nếu nút “▶ Nghe câu này” không tua đúng thì dùng cách 1).

## Tính năng
- 12 đề × 4 phần: 文字・語彙 / 文法 / 読解 / 聴解 (1.211 câu).
- Chế độ **Luyện tập** (chọn là hiện đáp án) và **Thi thử** (nộp bài mới chấm, có đồng hồ).
- Mỗi câu: dịch tiếng Việt, giải thích từng phương án, furigana (bật/tắt ở góc trên).
- Phần nghe: audio từng câu, script tiếng Nhật + bản dịch hiện sau khi trả lời.
- **Ôn câu sai**: câu làm sai tự vào danh sách; làm đúng lại thì được gỡ ra.
- **Thống kê** + xuất/nhập tiến độ (lưu trong trình duyệt).

## Lưu ý
- Đáp án phần Nghe lấy từ file script kèm đề. Đáp án Từ vựng/Ngữ pháp/Đọc hiểu do Claude tự giải (file gốc không có) – nếu thấy nghi ngờ hãy đối chiếu thêm.
- Mốc thời gian “Nghe câu này” được dò tự động theo khoảng lặng, có thể lệch vài giây.

## Sửa / thêm dữ liệu
Dữ liệu gốc ở `src/<đề>.{moji,bunpou,dokkai,choukai}.json`. Sau khi sửa, chạy
`python3 tools/build.py` (cần `pip install fugashi unidic-lite`) để tạo lại `data/`.
