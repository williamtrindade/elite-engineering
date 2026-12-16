# Teaching "reads inside the site" through motion

## Why

Posts from embeddable blogs (`Feed.embeddable`) open in `ArticleViewer`; the rest open in a new tab. A first attempt marked them with a green dot on the company logos and a book icon / "Read here" badge on cards. Nobody could tell what those meant without a tooltip, and phones have no tooltips. The reader should learn the difference without a legend.

## Goals

- The way a post opens shows where it opens: inside the site grows out of its card, outside flies off to a new tab.
- A hint before the click on desktop that uses the same symbols as the motion.

## Non-goals

- Reels keeps opening the blog in a new tab, unchanged.
- No filter or legend for embeddable posts.

## Anti-goals

- A new tab that waits for an animation (popup blockers drop `window.open` outside the click).
- A post shown stretched or blurred while it grows.

## Approaches

- **A. Self-explaining card button:** "Read here ⤢" vs "Read on blog ↗" in the card footer. Clear at the click, but only text.
- **B. "Read without leaving" toggle** in the filter row, as legend and filter.
- **C. Motion (picked):** the card grows into the viewer; outbound posts fly an ↗ off the card. The owner picked C as the more distinctive one. It teaches only after the first click, which the hover hint partly covers on desktop.

## Design

- **Opening inside:** the viewer starts at the clicked card's rect and expands to full screen in about 350 ms, animating `clip-path: inset(... round 1rem)` on `#viewerOverlay` with the Web Animations API (no scaling, so the iframe is never distorted). The loader stays as is.
- **Closing:** the reverse, back to the same card's current rect; if the card is gone or off screen, a fade.
- **Opening outside:** the new tab opens synchronously in the click handler; at the same time an ↗ flies out of the card's top-right corner (short, on the card, no layout change). Applies to grid and Featured cards.
- **Hover hint (desktop, `@media (hover: hover)`):** the card's corner shows ⤢ for embeddable posts and ↗ for the rest.
- **`prefers-reduced-motion: reduce`:** a fade instead of the grow, no fly-out.
- **Removed:** the green dot in the filter row (`.company-filter-wrap`, `.embed-dot`), the card badges (`.embed-badge`), `Company.embeddable` and its test.
- Both themes; check in iOS Safari (clip-path animation, no nested CSS `filter`).

## Left to the builder

Exact easing and durations, the icon sizes and placement of the corner hint, and how the viewer receives the card (for example `viewer.open(article, event, cardElement)`).
