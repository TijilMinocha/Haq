import asyncio
import logging
import shutil
from functools import cached_property
from typing import Any

import pytesseract

from app.domain.models import DocumentKind
from app.infra.extractors.base import ExtractionResult, ExtractorUnavailable
from app.infra.extractors.image import Image, prepare_pages
from app.infra.extractors.ocr import OcrLine, OcrPage, OcrWord
from app.infra.extractors.pdf_text import extract_pdf_text_pages
from app.infra.extractors.pipeline import Reading, accept, mask_page, read
from app.infra.extractors.rapidocr import ocr_image as rapidocr_image
from app.infra.extractors.rapidocr import rapidocr_available

logger = logging.getLogger(__name__)

# Passbooks are uniform tables; certificates and cards have mixed blocks of text.
_PSM = {DocumentKind.PASSBOOK: 6}
_DEFAULT_PSM = 4


def page_from_tesseract(data: dict[str, list[Any]]) -> OcrPage:
    grouped: dict[tuple[int, int, int], list[OcrWord]] = {}
    for i, text in enumerate(data["text"]):
        confidence = float(data["conf"][i])
        if not str(text).strip() or confidence < 0:
            continue
        key = (int(data["block_num"][i]), int(data["par_num"][i]), int(data["line_num"][i]))
        grouped.setdefault(key, []).append(
            OcrWord(
                str(text).strip(), confidence / 100, int(data["left"][i]), int(data["width"][i])
            )
        )
    return OcrPage(
        tuple(
            OcrLine(tuple(sorted(words, key=lambda w: w.left)))
            for _, words in sorted(grouped.items())
        )
    )


class TesseractExtractor:
    """Runs OCR passes in order, e.g. "eng,hin+eng", until one parses fully.

    English goes first: the combined Hindi model misreads the digit 1 (as the danda),
    which breaks dates and amounts. Hindi is only worth its cost when English fails.
    """

    def __init__(self, passes: str, min_confidence: float, cmd: str | None = None) -> None:
        self._wanted = [p.strip() for p in passes.split(",") if p.strip()]
        self._min_confidence = min_confidence
        if cmd:
            pytesseract.pytesseract.tesseract_cmd = cmd

    @cached_property
    def _passes(self) -> list[str]:
        try:
            installed = set(pytesseract.get_languages(config=""))
        except (pytesseract.TesseractNotFoundError, OSError) as exc:
            raise ExtractorUnavailable("tesseract is not installed") from exc
        usable = []
        for wanted in self._wanted:
            langs = "+".join(lang for lang in wanted.split("+") if lang in installed)
            if langs and langs not in usable:
                usable.append(langs)
        if not usable:
            raise ExtractorUnavailable(f"none of {self._wanted} installed")
        return usable

    def ready(self) -> bool:
        try:
            return bool(self._passes)
        except ExtractorUnavailable:
            return rapidocr_available()

    def _ocr(self, image: Image, kind: DocumentKind, languages: str) -> OcrPage:
        try:
            data = pytesseract.image_to_data(
                image,
                lang=languages,
                config=f"--oem 1 --psm {_PSM.get(kind, _DEFAULT_PSM)}",
                output_type=pytesseract.Output.DICT,
            )
        except (pytesseract.TesseractError, pytesseract.TesseractNotFoundError, OSError) as exc:
            raise ExtractorUnavailable("tesseract failed") from exc
        return page_from_tesseract(data)

    @staticmethod
    def _log_extracted_page(
        method: str, kind: DocumentKind, page: OcrPage, reading: Reading
    ) -> None:
        masked_lines = [line.text for line in mask_page(page).lines if line.text.strip()]
        logger.info(
            "OCR extracted (%s) kind=%s lines=%d confidence=%.3f completeness=%.2f\n"
            "--- EXTRACTED TEXT ---\n%s\n----------------------",
            method,
            kind.value,
            len(masked_lines),
            reading.confidence,
            reading.parsed.completeness,
            "\n".join(masked_lines[:80]),
        )

    def _run_tesseract(self, images: list[Image], kind: DocumentKind) -> tuple[OcrPage, Reading]:
        best_page: OcrPage | None = None
        best: Reading | None = None
        for languages in self._passes:
            pages = [self._ocr(image, kind, languages) for image in images]
            combined = OcrPage(tuple(line for page in pages for line in page.lines))
            reading = read(combined, kind)
            if best is None or (reading.parsed.completeness, reading.confidence) > (
                best.parsed.completeness,
                best.confidence,
            ):
                best = reading
                best_page = combined
            if best.parsed.completeness == 1.0:
                break
        assert best is not None and best_page is not None
        return best_page, best

    def _run(self, content: bytes, content_type: str, kind: DocumentKind) -> ExtractionResult:
        if content_type == "application/pdf":
            pdf_pages = extract_pdf_text_pages(content)
            if pdf_pages:
                combined = OcrPage(tuple(line for page in pdf_pages for line in page.lines))
                reading = read(combined, kind)
                self._log_extracted_page("pdf_text", kind, combined, reading)
                return accept(reading, self._min_confidence)

        images = prepare_pages(content, content_type)
        try:
            combined, best = self._run_tesseract(images, kind)
            self._log_extracted_page("tesseract", kind, combined, best)
            return accept(best, self._min_confidence)
        except ExtractorUnavailable:
            if not rapidocr_available():
                raise
            pages = [rapidocr_image(image) for image in images]
            combined = OcrPage(tuple(line for page in pages for line in page.lines))
            reading = read(combined, kind)
            self._log_extracted_page("rapidocr", kind, combined, reading)
            return accept(reading, self._min_confidence)

    async def extract(
        self, content: bytes, content_type: str, kind: DocumentKind
    ) -> ExtractionResult:
        # OCR is CPU-bound and slow; keep it off the event loop.
        return await asyncio.to_thread(self._run, content, content_type, kind)


def tesseract_available() -> bool:
    return shutil.which(pytesseract.pytesseract.tesseract_cmd) is not None
