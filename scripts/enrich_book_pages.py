#!/usr/bin/env python3
"""Pre-render each book's detail page with the SAME richer content that
app.js's initBookPage() builds client-side (preview text, buy/read actions,
related-books cross-links) — instead of the old one-line title+description
only. Mirrors prerender.py's reasoning for index.html: search engines and
anyone with JS disabled should see the real page content immediately, not
a near-empty template that just swaps a title and one sentence across 50+
otherwise-identical pages.

This only replaces the <div class="book-detail" id="bookDetail">...</div>
block inside each <book-id>.html file. Everything else (head/meta/JSON-LD/
header/footer/scripts) is left untouched. app.js still re-renders this div
once JS loads (for interactivity: buy/trial/wishlist/share), exactly as
before — this script only changes what's there before JS runs.

Run from the repo root: python3 scripts/enrich_book_pages.py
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


def e(s):
    return html.escape(s or "", quote=True)


def actions_html(book, all_by_id):
    t = book_type(book)
    if t == "free" and book.get("file"):
        return (
            '<div class="btn-row">'
            '<button class="buy-btn" id="readBtn">📖 Online Padhein</button>'
            '<button class="buy-btn secondary" id="dlBtn">⬇ Download Karein</button>'
            '</div>'
            '<p class="login-note" id="loginNote">🔒 Padhne ya download karne ke liye Google se login zaroori hai.</p>'
        )
    if t == "free":
        return '<p class="login-note">Is ebook ki file abhi upload nahi hui. Jald hi aayegi.</p>'
    if t == "combo":
        items = book.get("comboItems") or []
        rows = "".join(
            f'<li data-combo-item="{e(cid)}">{e((all_by_id.get(cid) or {}).get("title", cid))}</li>'
            for cid in items
        )
        return (
            f'<div class="btn-row"><button class="buy-btn" id="buyBtn">🎁 Combo Khareedein — ₹{book["price"]}</button></div>'
            f'<p class="login-note" id="loginNote">🔒 Khareedne ke liye Google se login zaroori hai.</p>'
            f'<div class="combo-items" id="comboItemsBox">'
            f'<p class="combo-items-label">Is combo mein shaamil {len(items)} PDF ebooks:</p>'
            f'<ul>{rows}</ul>'
            f'<p class="combo-items-note">Format: PDF. Khareedne ke turant baad (payment confirm hote hi) har volume yahin neeche "📖 Padhein" button se khulega — login ke saath, bina dobara payment kiye.</p>'
            f'</div>'
        )
    if book.get("file"):
        return (
            f'<div class="btn-row">'
            f'<button class="buy-btn" id="buyBtn">Khareedein — ₹{book["price"]}</button>'
            f'<button class="buy-btn secondary" id="readBtn">📖 Padhein</button>'
            f'</div>'
            f'<p class="login-note" id="loginNote">🔒 Padhne ya khareedne ke liye Google se login zaroori hai.</p>'
            f'<p class="trial-note">🎁 Ya <button type="button" class="link-btn" id="trialBtn">3-Din Free Trial</button> lekar '
            f'<strong>sabhi ebooks</strong> padhein — abhi sirf ₹2 (verify ke liye), 3 din free, chauthe din se ₹49/mahina (jab chahen upar se cancel karein)</p>'
        )
    link = e(book.get("razorpayLink") or "#")
    return f'<a class="buy-btn" href="{link}" target="_blank" rel="noopener">Khareedein — ₹{book["price"]}</a>'


def related_books_html(book, all_books):
    related = [b for b in all_books if b["id"] != book["id"] and b.get("category") == book.get("category")][:6]
    if not related:
        return ""
    cards = []
    for b in related:
        t = book_type(b)
        price_text = "Free" if t == "free" else f'₹{b["price"]}'
        href = urllib.parse.quote(b["id"]) + ".html"
        cards.append(
            f'<a class="recent-card" href="{href}">'
            f'<img src="{e(b.get("cover",""))}" alt="{e(b.get("title",""))}" loading="lazy">'
            f'<span>{e(b.get("title",""))}</span>'
            f'<span style="color:var(--accent-dark);font-weight:700">{price_text}</span>'
            f'</a>'
        )
    return (
        f'<div style="flex:1 1 100%; margin-top:28px">'
        f'<h3 class="section-label">📚 {e(book.get("category",""))} ki aur ebooks</h3>'
        f'<div class="recent-strip">{"".join(cards)}</div>'
        f'</div>'
    )


def render_detail(book, all_books, all_by_id):
    t = book_type(book)
    is_free = t == "free"
    price_tag = "Free" if is_free else f'₹{book["price"]}'
    preview = (book.get("preview") or "").strip()
    preview_html = (
        f'<p class="preview-label">📖 Namuna (koi login zaroori nahi, pehle 15 pages):</p>'
        f'<div class="preview-box" id="previewBox"><p class="login-note">{e(preview)}</p></div>'
        if preview else ""
    )
    return (
        f'<img src="{e(book.get("cover",""))}" alt="{e(book.get("title",""))}">'
        f'<div class="meta">'
        f'<span class="category-pill">{e(book.get("category",""))}</span>'
        f'<h2>{e(book.get("title",""))}</h2>'
        f'<p>{e(book.get("description",""))}</p>'
        f'<div class="price-tag {"free" if is_free else ""}">{price_tag} '
        f'<button type="button" class="wishlist-heart" data-wishlist-id="{e(book["id"])}" title="Pasandida mein jodein" aria-label="Wishlist">🤍</button></div>'
        f'{actions_html(book, all_by_id)}'
        f'<div class="share-wrap" id="shareWrap"></div>'
        f'{preview_html}'
        f'</div>'
        f'{related_books_html(book, all_books)}'
    )


def main():
    with open(os.path.join(ROOT, "books.json"), encoding="utf-8") as f:
        data = json.load(f)
    books = data if isinstance(data, list) else data.get("books", [])
    by_id = {b["id"]: b for b in books}

    updated = 0
    for b in books:
        path = os.path.join(ROOT, b["id"] + ".html")
        if not os.path.exists(path):
            continue
        with open(path, encoding="utf-8") as f:
            page = f.read()
        detail_html = render_detail(b, books, by_id)
        new_block = f'<div class="book-detail" id="bookDetail">{detail_html}</div>'
        new_page, n = re.subn(
            r'<div class="book-detail" id="bookDetail">.*(?=\s*</main>)',
            new_block,
            page,
            count=1,
            flags=re.S,
        )
        if n == 0:
            print("WARN: bookDetail block not matched in", path)
            continue
        if new_page != page:
            with open(path, "w", encoding="utf-8") as f:
                f.write(new_page)
            updated += 1
    print(f"Updated {updated}/{len(books)} book pages.")


if __name__ == "__main__":
    main()
