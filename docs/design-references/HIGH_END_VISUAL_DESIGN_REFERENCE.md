---
name: high-end-visual-design
description: Reference skill for high-end digital design, typography, layout, micro-interactions and motion. Treat prescriptive values as inspiration, not universal requirements.
---

# High-End Visual Design Reference

**Status:** external design reference; not an approved KEY brand system. Apply selectively and test against accessibility, performance, usability and the actual audience.

## 1. Design direction
Choose a visual language based on the product and audience:
- Editorial luxury: warm neutrals, restrained materials, expressive serif typography.
- Ethereal glass: dark surfaces and restrained translucent layers for technology contexts.
- Soft structuralism: light backgrounds, clear typography and subtle depth.

Do not force visual variety for its own sake. Consistency and recognizability matter.

## 2. Layout patterns
- Asymmetric bento: varied card sizes with a clear information hierarchy.
- Z-axis cascade: layered elements, only where overlap does not harm clarity or touch targets.
- Editorial split: strong typography paired with visual content.

On mobile, collapse complex layouts into a readable vertical flow. Avoid fixed viewport-height assumptions that break on mobile browsers.

## 3. Component craft
Use layered surfaces selectively: an outer frame and inner content surface can create depth, but avoid decorative nesting when it adds no meaning.
Primary actions should have clear hit areas and visible states. Icons should be consistent and recognizable.

## 4. Motion
Use motion to explain state changes and hierarchy:
- Prefer transform and opacity for animation.
- Use IntersectionObserver or an animation library for scroll reveals.
- Provide reduced-motion behavior.
- Avoid animating layout properties and avoid excessive blur or continuous effects.

## 5. Performance and accessibility
- Keep effects GPU-friendly and use will-change sparingly.
- Restrict backdrop blur to small fixed/sticky surfaces.
- Maintain contrast, keyboard access, focus states and meaningful labels.
- Do not make essential content depend on animation.
- Respect prefers-reduced-motion.

## 6. Project adaptation
These examples are design prompts, not hard requirements. Do not enforce specific fonts, spacing values, shadows, colors, button shapes or motion curves without a project-specific reason. For a premium real-estate agency, clarity, trust, imagery quality and effortless contact are more important than visual spectacle.
