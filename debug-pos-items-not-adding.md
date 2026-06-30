[OPEN]

# Session: pos-items-not-adding

## Symptom
- POS – Takeaway (Walk-in counter) screen එකේ menu item click / plus click කරද්දී cart එකට item add වෙන්නේ නැහැ.

## Expected
- Item click/plus click → qty badge update + right-side cart list update වෙන්න ඕන.

## Hypotheses (falsifiable)
1) **H1**: Menu card `onclick` HTML attribute එක broken (quotes/escaping issue) නිසා click handler execute වෙන්නේ නැහැ.
2) **H2**: `taAdd()` run වෙනවා, නමුත් `menuItems.find(...)` match වෙන්නේ නැහැ (id type mismatch / id not set) නිසා item not found.
3) **H3**: Click handler run වෙනවා, cart update වෙනවා, නමුත් `taRenderCart()`/`taRenderMenu()` render error එකක් නිසා UI update stop වෙනවා.
4) **H4**: Runtime JS error/unhandled rejection එකක් click/render path එකේ throw වෙලා subsequent code run වෙන්නේ නැහැ.

## Instrumentation Plan
- Browser-side events → Debug Server `/event` endpoint එකට report කරලා:
  - `taRenderMenu()` output වල first card `onclick` value capture
  - `taAdd()` inputs + match result + cart length capture
  - Global `window.onerror` + `unhandledrejection` capture

