"""Pure-Python ONNX OCR fallback when the Tesseract binary is not installed."""

from functools import lru_cache
from statistics import median
from typing import Any

from app.infra.extractors.image import Image
from app.infra.extractors.ocr import OcrLine, OcrPage, OcrWord


@lru_cache(maxsize=1)
def _engine() -> Any:
    from rapidocr_onnxruntime import RapidOCR

    return RapidOCR()


def rapidocr_available() -> bool:
    try:
        import rapidocr_onnxruntime  # noqa: F401

        return True
    except ImportError:
        return False


def ocr_image(image: Image) -> OcrPage:
    """Runs RapidOCR on a prepared image and groups detections into table-aware lines."""
    detections, _ = _engine()(image)
    if not detections:
        return OcrPage(())

    boxes: list[tuple[float, float, int, int, str, float]] = []
    heights: list[float] = []
    for box, text, score in detections:
        cleaned = str(text).strip()
        if not cleaned:
            continue
        xs = [float(pt[0]) for pt in box]
        ys = [float(pt[1]) for pt in box]
        x0, x1 = min(xs), max(xs)
        y0, y1 = min(ys), max(ys)
        y_mid = (y0 + y1) / 2.0
        heights.append(max(1.0, y1 - y0))
        conf = max(0.0, min(1.0, float(score)))
        left = max(0, round(x0))
        width = max(1, round(x1 - x0))
        boxes.append((y_mid, x0, left, width, cleaned, conf))

    if not boxes:
        return OcrPage(())

    line_tolerance = max(12.0, median(heights) * 0.65)
    boxes.sort(key=lambda item: (item[0], item[1]))

    lines: list[list[tuple[int, OcrWord]]] = []
    line_y_anchors: list[float] = []
    for y_mid, _x0_f, left, width, text, conf in boxes:
        word = OcrWord(text, conf, left, width)
        if lines and abs(y_mid - line_y_anchors[-1]) <= line_tolerance:
            lines[-1].append((left, word))
        else:
            lines.append([(left, word)])
            line_y_anchors.append(y_mid)

    return OcrPage(
        tuple(
            OcrLine(tuple(word for _, word in sorted(group, key=lambda item: item[0])))
            for group in lines
        )
    )
