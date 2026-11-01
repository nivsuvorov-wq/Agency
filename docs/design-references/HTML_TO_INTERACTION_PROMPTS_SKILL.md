---
name: html-to-interaction-prompts
description: Convert an HTML page or generated HTML reference into a screenshot-backed article with reusable interaction prompts, evidence and verification.
---

# HTML To Interaction Prompts

## Goal
Inspect an HTML reference, identify meaningful interactions, capture visual evidence, write portable prompts, add screenshots beneath the matching prompt sections, verify the article and commit only intended files.

## Daily UI inspiration contract
- Exactly 5 inspirations per daily article.
- Each item includes a representative still, an embedded local MP4, multiple screenshots or motion frames, interaction notes, source metadata and one detailed AI-builder prompt.
- For live sites and Framer previews, capture the actual page URL while scrolling the site. Marketplace covers, thumbnails and static image slideshows are not valid live-motion evidence.
- For Framer, inspect the detail page for Full Live Preview or previewUrl and record it as pageUrl.
- Capture one full-page scroll image, then contiguous section crops from that image. Include hero, meaningful middle sections and footer.
- Article structure: `### Full-Page And Section Evidence`, full-page Markdown image, `#### Section Crops`, then normal Markdown images in page order. Keep crop coordinates in manifest.json, not captions.
- Extract motion frames from the actual website video; show distinct scroll/page states.
- If live capture is blocked, prefer another live candidate. Use a still-based fallback only if replacement is impossible or the source is image-only, and disclose this in content.md and manifest.json.
- Manifest itemCount must equal 5 and items must contain exactly 5 entries.
- Keep media under `articles/YYYY-MM-DD-ui-inspiration-capture/`.

## Workflow
1. Inspect source HTML, CSS and scripts. Search for pointer, hover, scroll, canvas, WebGL, animation and sticky/pin behavior. Source behavior is truth; do not infer exact behavior from screenshots if source is available.
2. Check git status and keep changes narrowly scoped.
3. Split prompts by reusable interaction idea, not implementation line count. Give each a descriptive interaction-focused title.
4. Write portable prompts that describe core idea, technology, implementation, interaction, success criteria and (for landing pages) section anatomy.
5. Capture evidence:
   - Use the real page URL for live website capture.
   - Wait 2 seconds after scrolling before capture so lazy media and transitions settle.
   - Save a full-page scroll screenshot and contiguous section crops from that image.
   - For general prompt packs, capture at least one screenshot per prompt.
   - Actuate hover/cursor/scroll interactions before capturing.
   - Use descriptive local filenames and insert each screenshot under its matching prompt heading.
6. Capture videos only when requested. Record real live-site scrolling, embed the local MP4, and extract representative frames. Never present a cover-image pan/zoom as website motion.
7. Create/update the existing article when specified; otherwise create `articles/YYYY-MM-DD-.../content.md`. Use relative media paths.
8. Verify:
   - `git diff --check`;
   - every referenced image/video exists and is non-empty;
   - for daily capture, exactly 5 items, videos or documented fallbacks, and at least 4 frame images per item;
   - section crops are contiguous and ordered;
   - full-page/section Markdown image structure is correct;
   - live-site items have pageUrl and actual-page video evidence;
   - use ffprobe for MP4 integrity and spot-check that videos show the real site scrolling;
   - if the content app is available, verify rendered article and lazy-loaded media.
   - If verification is blocked, state what was checked locally.
9. Commit only article Markdown and required assets. Avoid unrelated dirty files.

## Prompt style
- Use adaptive language rather than arbitrary fixed colors, sizes or particle counts.
- Describe interaction feel, trigger, measured state and settling behavior.
- Prefer the existing project stack; do not add libraries for generic polish.
- Include performance, accessibility, touch, keyboard/focus and reduced-motion behavior.

## Library guidance
- CSS transitions/keyframes for simple hover, focus, opacity, transform and color states.
- IntersectionObserver or Web Animations API for lightweight scroll reveals.
- Framer Motion or Motion One for React entrances, layout transitions, modals, drawers and state-driven motion.
- GSAP + ScrollTrigger for pinned/scrubbed timelines, parallax, image sequences and section handoffs.
- Lenis only when smooth scrolling materially supports the experience.
- CSS scroll-snap for simple strips; Embla/Keen/Swiper for controlled carousels.
- Rive/Lottie for authored vector animations; pause or simplify offscreen.
- Three.js/WebGL only for real 3D, shader, particle or canvas work; cap pixel ratio, pause offscreen, reduce mobile density and provide static fallbacks.
- CSS sticky for simple sticky panels; GSAP pinning only when timeline control is needed.
- Every animation plan includes prefers-reduced-motion, touch-device, keyboard/focus and performance constraints.
