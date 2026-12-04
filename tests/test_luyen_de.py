"""
Test tự động cho web Luyện đề N3 (Playwright + pytest).

Chạy:
  1) Terminal 1:  python3 tools/serve.py        (mở web ở http://localhost:8765)
  2) Terminal 2:  python3 -m pytest tests -v    (chạy test, không hiện trình duyệt)
                  python3 -m pytest tests -v --headed --slowmo 500   (xem trình duyệt tự bấm)

Mỗi test có 3 phần (mẫu AAA):
  Arrange - chuẩn bị (mở trang)
  Act     - thao tác (bấm, gõ)
  Assert  - kiểm tra kết quả (expect)
"""
import re

import pytest
from playwright.sync_api import Page, expect

BASE = "http://localhost:8765"


def test_trang_chu_hien_danh_sach_de(page: Page):
    # Arrange + Act: mở trang chủ
    page.goto(BASE)

    # Assert: tiêu đề đúng và có ít nhất 1 thẻ đề thi
    expect(page).to_have_title("Luyện đề JLPT N3")
    expect(page.locator("h1")).to_have_text("Luyện đề JLPT N3")
    expect(page.locator(".ecard").first).to_be_visible()


def test_chon_dap_an_thi_hien_dung_sai(page: Page):
    # Arrange: mở phần Từ vựng của đề 7/2026
    page.goto(f"{BASE}/#/exam/2026-07/moji")
    card = page.locator(".q").first
    qid = card.get_attribute("data-qid")

    # Act: chọn đáp án số 1 của câu đầu tiên
    card.locator(".opt").first.click()

    # Assert: câu được tô đúng/sai, hiện 1 đáp án đúng, các nút bị khoá
    card = page.locator(f'.q[data-qid="{qid}"]')
    expect(card).to_have_class(re.compile(r"\b(ok|bad)\b"))
    expect(card.locator(".opt.right")).to_have_count(1)
    expect(card.locator(".opt").first).to_be_disabled()


def test_lam_sai_thi_cau_do_vao_muc_on_cau_sai(page: Page):
    # Arrange: trình duyệt mới -> chưa có câu sai nào
    page.goto(f"{BASE}/#/exam/2026-07/moji")
    expect(page.locator("#wrongBadge")).to_have_text("0")

    # Act: chọn đáp án 1 lần lượt từng câu cho tới khi gặp câu bị sai
    qids = page.locator(".q").evaluate_all("els => els.map(e => e.dataset.qid)")
    wrong_qid = None
    for qid in qids[:15]:
        card = page.locator(f'.q[data-qid="{qid}"]')
        card.locator(".opt").first.click()
        if "bad" in page.locator(f'.q[data-qid="{qid}"]').get_attribute("class").split():
            wrong_qid = qid
            break
    if wrong_qid is None:
        pytest.fail("15 câu đầu đều có đáp án 1 -> không tạo được câu sai")

    # Assert: huy hiệu tăng lên 1 và câu đó xuất hiện ở trang Ôn câu sai
    expect(page.locator("#wrongBadge")).to_have_text("1")
    page.locator('nav a[data-nav="review"]').click()
    expect(page.locator("h1")).to_have_text("Ôn lại câu sai")
    expect(page.locator(f'.q[data-qid="{wrong_qid}"]')).to_be_visible()
