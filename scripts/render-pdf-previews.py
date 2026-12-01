"""Refresh the in-page preview of the approved PDFs. Requires Poppler and Pillow."""

from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

from PIL import Image

root = Path(__file__).resolve().parents[1]
pdfs = {
    "dokumentacja": "ICMS_dokument_techniczny_A4.pdf",
    "schemat": "ICMS_schemat_techniczny_A3.pdf",
}
previews = root / "src" / "assets" / "pdf-preview"
previews.mkdir(parents=True, exist_ok=True)

for section, filename in pdfs.items():
    with TemporaryDirectory() as work:
        prefix = Path(work) / "page"
        run(["pdftoppm", "-scale-to", "1800", "-png",
             str(root / "output" / "pdf" / filename), str(prefix)], check=True)
        pages = sorted(Path(work).glob("page-*.png"), key=lambda page: int(page.stem.split("-")[-1]))
        for index, page in enumerate(pages, start=1):
            with Image.open(page) as rendered:
                rendered.save(previews / f"{section}-{index:02}.webp", quality=86)
        for preview in previews.glob(f"{section}-*.webp"):
            if int(preview.stem.split("-")[-1]) > len(pages):
                preview.unlink()
