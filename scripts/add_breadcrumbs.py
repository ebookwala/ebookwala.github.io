#!/usr/bin/env python3
"""Inject BreadcrumbList JSON-LD (Home > Book) into every per-book HTML page."""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE_URL = "https://ebookwala.github.io"


def main():
    with open(os.path.join(ROOT, "books.json"), "r", encoding="utf-8") as f:
        books = json.load(f)

    updated, skipped = 0, 0
    for book in books:
        fn = f"{book['id']}.html"
        path = os.path.join(ROOT, fn)
        if not os.path.isfile(path):
            skipped += 1
            continue
        with open(path, "r", encoding="utf-8") as f:
            html = f.read()
        if "BreadcrumbList" in html:
            continue

        breadcrumb = {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{BASE_URL}/"},
                {
                    "@type": "ListItem",
                    "position": 2,
                    "name": book.get("title", book["id"]),
                    "item": f"{BASE_URL}/{fn}",
                },
            ],
        }
        tag = f'<script type="application/ld+json">{json.dumps(breadcrumb, ensure_ascii=False)}</script>\n'

        if "</head>" not in html:
            skipped += 1
            continue
        html = html.replace("</head>", tag + "</head>", 1)
        with open(path, "w", encoding="utf-8") as f:
            f.write(html)
        updated += 1

    print(f"Updated {updated} book pages, skipped {skipped}")


if __name__ == "__main__":
    main()
