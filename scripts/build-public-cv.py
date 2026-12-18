"""Build the phone-free CV for the site from the private CV source.

Reads ~/phd-tracker/documents/cv/main.tex, drops the header line that holds the
phone number (with its icon), compiles a copy in a temporary folder, checks that
no phone number survives, and writes public/Naren_Karthik_BM_CV.pdf.

Run from the repo root:  python3 -I scripts/build-public-cv.py
"""
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = Path.home() / "phd-tracker/documents/cv/main.tex"
OUT = ROOT / "public/Naren_Karthik_BM_CV.pdf"
PHONE = re.compile(r"\+91[\d ]{8,}")


def strip_phone(tex: str) -> str:
    lines = tex.split("\n")
    hits = [i for i, line in enumerate(lines) if PHONE.search(line)]
    if len(hits) != 1:
        sys.exit(f"expected one phone line in {SRC}, found {len(hits)}")
    i = hits[0]
    del lines[i]
    nxt = lines[i].lstrip()
    # The separator after the phone moves to the start of the next item; drop it.
    if nxt.startswith(r"\,\textperiodcentered\,"):
        del lines[i]
    elif nxt.startswith(r"\quad"):
        lines[i] = lines[i].replace(r"\quad", "", 1)
    return "\n".join(lines)


def main() -> None:
    tex = strip_phone(SRC.read_text())
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / "main.tex").write_text(tex)
        run = subprocess.run(
            ["latexmk", "-pdf", "-interaction=nonstopmode", "-quiet", "main.tex"],
            cwd=tmp, capture_output=True, text=True,
        )
        pdf = Path(tmp) / "main.pdf"
        if run.returncode != 0 or not pdf.exists():
            sys.exit("latexmk failed:\n" + run.stdout[-2000:])
        text = subprocess.run(["pdftotext", str(pdf), "-"], capture_output=True, text=True).stdout
        if PHONE.search(text) or "+91" in text:
            sys.exit("phone number still in the PDF; not copied")
        pages = subprocess.run(["pdfinfo", str(pdf)], capture_output=True, text=True).stdout
        shutil.copy(pdf, OUT)
    n = re.search(r"Pages:\s+(\d+)", pages)
    print(f"wrote {OUT.relative_to(ROOT)} ({n.group(1) if n else '?'} pages, no phone number)")


if __name__ == "__main__":
    main()
