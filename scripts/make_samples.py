#!/usr/bin/env python3
"""Generate <id>-sample.pdf (first 15 pages) for every paid PDF book in books.json.

Run from the repo root: python3 scripts/make_samples.py
"""
import json
import os
import sys

from pypdf import PdfReader, PdfWriter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAMPLE_PAGES = 15


def main():
    books_path = os.path.join(ROOT, "books.json")
    with open(books_path, "r", encoding="utf-8") as f:
        books = json.load(f)

    changed = False
    results = []
    for book in books:
        file_name = book.get("file", "")
        if book.get("free") or not file_name.lower().endswith(".pdf"):
            continue
        src_path = os.path.join(ROOT, file_name)
        if not os.path.isfile(src_path):
            results.append((book["id"], "MISSING SOURCE", None))
            continue

        sample_name = f"{book['id']}-sample.pdf"
        sample_path = os.path.join(ROOT, sample_name)

        try:
            reader = PdfReader(src_path)
            n = min(SAMPLE_PAGES, len(reader.pages))
            writer = PdfWriter()
            for i in range(n):
                writer.add_page(reader.pages[i])
            # Strip anything that could carry the full document (e.g. outlines
            # pointing past page n) — a fresh writer with only these pages has
            # none, but be defensive if a future pypdf version changes that.
            with open(sample_path, "wb") as out:
                writer.write(out)
            size_kb = os.path.getsize(sample_path) / 1024
            results.append((book["id"], f"{n} pages, {size_kb:.0f} KB", sample_name))
            book["samplePdf"] = sample_name
            changed = True
        except Exception as e:  # noqa: BLE001
            results.append((book["id"], f"ERROR: {e}", None))

    if changed:
        with open(books_path, "w", encoding="utf-8") as f:
            json.dump(books, f, ensure_ascii=False, indent=2)
            f.write("\n")

    for bid, status, sample in results:
        print(f"{bid}: {status}")
    print(f"\nDone. {sum(1 for _, _, s in results if s)} samples written.")


if __name__ == "__main__":
    sys.exit(main())
