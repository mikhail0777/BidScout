"""Expand locally installed English and French OCR data during setup only."""
import gzip
from pathlib import Path

base = Path(".local/ocr")
for lang in ("eng", "fra"):
    data = base / "node_modules/@tesseract.js-data" / lang / "4.0.0_best_int" / (lang + ".traineddata.gz")
    (base / (lang + ".traineddata")).write_bytes(gzip.decompress(data.read_bytes()))
