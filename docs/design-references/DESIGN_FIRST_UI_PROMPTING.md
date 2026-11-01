---
name: design-first-ui-prompting
description: Use when you need design-first, spec-driven prompts for UI generation. Covers prompt structure, constraints, variations, typography/spacing rules, and iteration workflow.
---

# Design-First UI Prompting Skill

## Core principle
Prompt like a design system, not a wish.

## Prompt structure
```text
GOAL
- What are we making?
- Who is it for?
- What is the success criterion?

FORMAT
- Size/aspect
- Safe margins

LAYOUT
- Grid
- Placement
- Hierarchy

TYPE SYSTEM
- Font direction, weights, leading, tracking

COLOR + MATERIAL
- Background, text, one accent, texture

IMAGERY / UI STYLE
- Visual language and image treatment

COPY
- Exact text to render

CONSTRAINTS
- Change only the specified variables

NEGATIVE PROMPT
- No logos/watermarks unless supplied
- No extra text
- No gibberish typography
```

## Consistency rules
1. Lock layout, hierarchy and copy before generating variants.
2. Change one variable at a time: crop, accent, card arrangement or background.
3. If text rendering is unreliable, generate a text-free composition and typeset in Figma.
4. Use a small constraints card as a style anchor.
5. Keep local reference packs and cite the references used.

## Iteration checklist
- Spacing and baseline rhythm
- Contrast and legibility
- Clear hierarchy
- Restrained accent palette
- Image texture and crop
