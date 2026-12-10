"""Extracts embedded text directly from searchable PDFs without running OCR."""

import pymupdf

from app.infra.extractors.ocr import OcrLine, OcrPage, OcrWord

_MAX_PDF_PAGES = 15
_PDF_TEXT_CONFIDENCE = 0.98
_LINE_Y_TOLERANCE_PT = 4.0


def extract_pdf_text_pages(content: bytes) -> list[OcrPage] | None:
    """Returns OcrPages for a text-bearing PDF, or None if the PDF is image-only."""
    try:
        with pymupdf.open(stream=content, filetype="pdf") as doc:
            if len(doc) == 0:
                return None
            pages: list[OcrPage] = []
            total_words = 0
            for page in doc[:_MAX_PDF_PAGES]:
                raw_words = page.get_text("words")
                boxes: list[tuple[float, float, int, int, str]] = []
                for item in raw_words:
                    x0, y0, x1, y1, word, _block_no, _line_no, _word_no = item
                    text = str(word).strip()
                    if not text:
                        continue
                    total_words += 1
                    y_mid = (float(y0) + float(y1)) / 2.0
                    left = max(0, round(float(x0)))
                    width = max(1, round(float(x1) - float(x0)))
                    boxes.append((y_mid, float(x0), left, width, text))

                boxes.sort(key=lambda b: (b[0], b[1]))
                grouped: list[list[tuple[int, OcrWord]]] = []
                y_anchors: list[float] = []
                for y_mid, _x0_f, left, width, text in boxes:
                    ocr_word = OcrWord(text, _PDF_TEXT_CONFIDENCE, left, width)
                    if grouped and abs(y_mid - y_anchors[-1]) <= _LINE_Y_TOLERANCE_PT:
                        grouped[-1].append((left, ocr_word))
                    else:
                        grouped.append([(left, ocr_word)])
                        y_anchors.append(y_mid)

                lines = tuple(
                    OcrLine(tuple(w for _, w in sorted(group, key=lambda pair: pair[0])))
                    for group in grouped
                )
                pages.append(OcrPage(lines))
            return pages if total_words > 0 else None
    except Exception:
        return None
