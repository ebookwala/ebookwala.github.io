#!/usr/bin/env python3
"""Pre-render the homepage book grid into static HTML inside index.html.

The grid still gets replaced by app.js's own renderGrid() once JS runs (for
search/filter/wishlist interactivity), but search engines and anyone with
JS disabled now see the real book catalog immediately in the page source,
instead of an empty <div id="bookGrid"></div> that only ever fills in via
JavaScript. Mirrors app.js's cardActionsHtml()/renderGrid() markup exactly
so the pre-JS and post-JS DOM match.

Run from the repo root: python3 scripts/prerender.py
Re-run automatically by .github/workflows/prerender.yml whenever
books.json changes.
"""
import html
import json
import os
import re
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def book_type(b):
    if b.get("comboItems"):
        return "combo"
    if b.get("free") or b.get("price") == 0:
        return "free"
    return "paid"


def short_desc(b, length=78):
    d = (b.get("description") or "").strip()
    return d if len(d) <= length else d[:length].strip() + "…"


def card_actions_html(b):
    t = book_type(b)
    href = urllib.parse.quote(b["id"]) + ".html"
    if t == "free":
        if not b.get("file"):
            return f'<a class="mini-btn" href="{href}">Vivaran Dekhein</a>'
        return f'<button type="button" class="mini-btn" data-action="free-read" data-id="{b["id"]}">📖 Free Padhein</button>'
    buy_label = ("🎁 " if t == "combo" else "") + f'₹{b["price"]} Khareedein'
    title_enc = urllib.parse.quote(b.get("title", ""))
    return (
        f'\n        <a class="mini-btn ghost" href="{href}#previewBox">Namuna Padhein</a>\n'
        f'        <button type="button" class="mini-btn" data-action="buy" data-id="{b["id"]}" '
        f'data-price="{b["price"]}" data-title="{title_enc}">{buy_label}</button>'
    )


def wishlist_heart_html(book_id):
    # Static render always starts "not wishlisted" — app.js's renderGrid()
    # corrects this per-browser from localStorage the moment JS runs.
    return (
        f'<button type="button" class="wishlist-heart" data-wishlist-id="{book_id}" '
        f'title="Pasandida mein jodein" aria-label="Wishlist">🤍</button>'
    )


def render_card(b):
    href = urllib.parse.quote(b["id"]) + ".html"
    t = book_type(b)
    price_text = "Free" if t == "free" else f'₹{b["price"]}' + (" · Combo" if t == "combo" else "")
    title = html.escape(b.get("title", ""), quote=True)
    return f'''
        <div class="card{" is-combo" if t == "combo" else ""}">
            <a class="card-media" href="{href}">
                <img src="{b.get("cover","")}" alt="{title}" loading="lazy">
                <span class="category-badge">{b.get("category","")}</span>
            </a>
            {wishlist_heart_html(b["id"])}
            <div class="info">
                <a class="title" href="{href}">{title}</a>
                <p class="desc">{html.escape(short_desc(b), quote=True)}</p>
                <p class="price {"free" if t == "free" else ""}">{price_text}</p>
                <div class="card-actions">{card_actions_html(b)}</div>
            </div>
        </div>'''


def main():
    with open(os.path.join(ROOT, "books.json"), "r", encoding="utf-8") as f:
        books = json.load(f)

    grid_html = "".join(render_card(b) for b in books)

    index_path = os.path.join(ROOT, "index.html")
    with open(index_path, "r", encoding="utf-8") as f:
        content = f.read()

    start_marker = "<!--PRERENDER:START-->"
    end_marker = "<!--PRERENDER:END-->"
    if start_marker not in content or end_marker not in content:
        print("WARNING: PRERENDER markers not found in index.html — no changes written.")
        return

    pattern = re.compile(re.escape(start_marker) + r".*?" + re.escape(end_marker), re.DOTALL)
    replacement = start_marker + grid_html + "\n    " + end_marker
    updated, count = pattern.subn(replacement, content, count=1)

    if count == 0:
        print("WARNING: could not replace content between PRERENDER markers.")
        return

    with open(index_path, "w", encoding="utf-8") as f:
        f.write(updated)
    print(f"Pre-rendered {len(books)} book cards into index.html")


if __name__ == "__main__":
    main()
