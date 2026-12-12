import cv2
import numpy as np
import pytest

from app.domain.models import DocumentKind
from app.infra.extractors.base import UnreadableDocument
from app.infra.extractors.image import (
    decode,
    decode_all,
    estimate_skew,
    prepare,
    prepare_pages,
    resize,
)
from app.infra.extractors.mock import MockExtractor
from app.infra.extractors.ocr import OcrPage
from app.infra.extractors.pipeline import interpret
from app.infra.extractors.tesseract import TesseractExtractor
from app.schemas.document import PassbookFields

from .helpers import SAMPLE_NAMES, expected, sample_bytes


def test_samples_exist() -> None:
    assert len(SAMPLE_NAMES) >= 6


def test_garbage_bytes_are_unreadable() -> None:
    with pytest.raises(UnreadableDocument):
        decode(b"not an image", "image/jpeg")


def test_skew_of_sample_photo_is_found() -> None:
    gray = resize(decode(sample_bytes("sunita_passbook"), "image/png"))
    # The samples are tilted 2 degrees counter-clockwise, so the fix is about -2.
    assert abs(estimate_skew(gray) + 2.0) <= 0.5


def test_prepare_returns_binary_image() -> None:
    image = prepare(sample_bytes("sunita_passbook"), "image/png")
    assert set(np.unique(image)) <= {0, 255}
    assert image.shape[1] == 2000


def test_pdf_first_page_is_rendered() -> None:
    import pymupdf

    doc = pymupdf.open()
    doc.new_page().insert_text((72, 72), "Name: RAMESH KUMAR")
    pdf = doc.tobytes()
    gray = decode(pdf, "application/pdf")
    assert gray.ndim == 2 and gray.min() < 128


def test_interpret_rejects_pages_with_nothing_useful() -> None:
    with pytest.raises(UnreadableDocument):
        interpret(OcrPage.from_text("lorem ipsum"), DocumentKind.PASSBOOK, 0.35)


def test_interpret_scales_confidence_by_completeness() -> None:
    page = OcrPage.from_text("Name: RAMESH KUMAR", confidence=0.9)
    result = interpret(page, DocumentKind.PASSBOOK, 0.1)
    assert result.confidence == pytest.approx(0.9 * (0.5 + 0.5 * 0.25), abs=1e-3)


async def test_mock_returns_sample_fields() -> None:
    result = await MockExtractor().extract(
        sample_bytes("sunita_passbook"), "image/png", DocumentKind.PASSBOOK
    )
    assert result.fields == PassbookFields.model_validate(expected("sunita_passbook")["fields"])
    assert result.confidence > 0.9


async def test_mock_is_lenient_with_unknown_or_mismatched_files() -> None:
    unknown = await MockExtractor().extract(b"x", "image/png", DocumentKind.FIR)
    assert unknown.confidence == 0
    wrong_kind = await MockExtractor().extract(
        sample_bytes("sunita_passbook"), "image/png", DocumentKind.FIR
    )
    assert wrong_kind.confidence == 0


def test_blank_white_image_has_no_skew() -> None:
    blank = np.full((400, 800), 255, dtype=np.uint8)
    ok, png = cv2.imencode(".png", blank)
    assert ok
    assert estimate_skew(resize(decode(png.tobytes(), "image/png"))) == pytest.approx(0.0, abs=10.0)


def test_multipage_image_pdf_is_prepared() -> None:
    import pymupdf

    doc = pymupdf.open()
    for sample_name in ("sunita_passbook", "meena_passbook"):
        img_bytes = sample_bytes(sample_name)
        page = doc.new_page(width=620, height=320)
        page.insert_image(page.rect, stream=img_bytes)
    pdf = doc.tobytes()

    raw_pages = decode_all(pdf, "application/pdf")
    assert len(raw_pages) == 2

    cleaned = prepare_pages(pdf, "application/pdf")
    assert len(cleaned) == 2
    assert all(set(np.unique(img)) <= {0, 255} and img.shape[1] == 2000 for img in cleaned)


def test_tesseract_merges_multipage_pdf(monkeypatch: pytest.MonkeyPatch) -> None:
    import pymupdf

    doc = pymupdf.open()
    for sample_name in ("sunita_passbook", "meena_passbook"):
        page = doc.new_page(width=620, height=320)
        page.insert_image(page.rect, stream=sample_bytes(sample_name))
    pdf = doc.tobytes()

    extractor = TesseractExtractor(passes="eng", min_confidence=0.35)
    extractor.__dict__["_passes"] = ["eng"]

    page_outputs = iter(
        [
            OcrPage.from_text("STATE BANK OF INDIA\nName: RAMESH KUMAR\nA/c No: 000031234564417"),
            OcrPage.from_text("28-05-2026 PMJJBY PREMIUM 436.00 Dr"),
        ]
    )
    monkeypatch.setattr(extractor, "_ocr", lambda image, kind, languages: next(page_outputs))

    result = extractor._run(pdf, "application/pdf", DocumentKind.PASSBOOK)
    assert isinstance(result.fields, PassbookFields)
    assert result.fields.account_holder == "Ramesh Kumar"
    assert result.fields.account_last4 == "4417"
    assert len(result.fields.transactions) == 1
    assert result.fields.transactions[0].amount == 436


def test_text_bearing_multipage_pdf_extracts_without_tesseract() -> None:
    import pymupdf

    doc = pymupdf.open()
    p1 = doc.new_page()
    p1.insert_text((40, 60), "STATE BANK OF INDIA")
    p1.insert_text((40, 80), "Branch: SEELAMPUR   IFSC: SBIN0001234")
    p1.insert_text((40, 100), "Name: RAMESH KUMAR")
    p1.insert_text((40, 120), "A/c No: 00000031234564417")
    p1.insert_text((40, 140), "Nominee: SUNITA DEVI")

    p2 = doc.new_page()
    p2.insert_text((40, 60), "28-05-2026   PMJJBY PREMIUM   436.00   Dr")
    p2.insert_text((40, 80), "30-05-2026   PMSBY PREMIUM    20.00    Dr")
    pdf = doc.tobytes()

    extractor = TesseractExtractor(passes="eng", min_confidence=0.35)
    result = extractor._run(pdf, "application/pdf", DocumentKind.PASSBOOK)
    assert isinstance(result.fields, PassbookFields)
    assert result.fields.account_holder == "Ramesh Kumar"
    assert result.fields.ifsc == "SBIN0001234"
    assert result.fields.account_last4 == "4417"
    assert len(result.fields.transactions) == 2
