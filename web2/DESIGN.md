# g4f Studio — Design

Built with the [Awwwards](https://github.com/juliobsz/skills) skill methodology.
Stack: **Next.js 16 (App Router, TypeScript) + GSAP + Lenis**, plain CSS with
design tokens. No WebGL; the concept is editorial, not cinematic.

## The concept

**Idea.** g4f Studio is a type specimen book. Each AI model is a specimen:
catalogued, set in its own type, with a number, a foundry (provider), and a
short character note. Browsing models is flipping through a specimen book.

**Metaphor.** A type foundry's specimen catalog. Models = typefaces.
Providers = foundries. The chat = a proof, set in the chosen specimen.

**Signature.** The model picker on `/chat` is a vertical specimen index. On
desktop, hovering a model name lifts a floating specimen card that follows the
cursor (the Obys index-list-with-cursor-preview recipe, restyled as a printed
specimen card with the model's name set large, foundry in mono, and a
one-line character note). On touch it collapses to inline cards.

**Emotion.** The first 3 seconds should feel like opening a fresh specimen
book on a printer's bench: paper, ink, red specimen numbers, quiet confidence.

**Motion verb.** "Settle like ink on paper." Reveals are line masks that lift.
Hovers are ink-spread fills. The loader is a specimen number ticking up. Page
transitions are a sheet of paper sliding off the press (a vertical wipe with
a soft leading edge).

**Screenshot.** The model index with one specimen card floating next to the
cursor, set against the paper field, red specimen number in the corner.

**Anchor.** The concept depends on the real fact that g4f serves 184+ models
from many providers through one interface, the same structural relationship a
type specimen book has to many typefaces from many foundries. The swap test:
this concept does not move to a non-AI-catalogue subject.

**Concept Card (the spec the build follows).**
```
Idea:        g4f Studio is a type specimen book; each AI model is a specimen.
Metaphor:    a type foundry's specimen catalog.
Signature:   model picker as a flip-through specimen index with cursor preview.
Emotion:     opening a fresh specimen book on a printer's bench.
Motion verb: settle like ink on paper.
Screenshot:  model index with a floating specimen card following the cursor.
```

## Stack

Next.js 16 App Router + TypeScript. Plain CSS with design tokens (no
Tailwind). GSAP + Lenis through one ticker. No WebGL (the concept is
editorial). Models and providers come from the g4f API at 127.0.0.1:8080,
proxied through a Next.js route handler at `/v1/*` so the page only ever
calls same-origin relative URLs.

## Art direction

**Palette (4 to 6 named roles):**

| Role | Hex | Use |
|---|---|---|
| `--ground` | `#f3efe6` | paper field; the printer's sheet |
| `--ink` | `#1a1a1a` | body, headlines, specimen names |
| `--muted` | `#6b6760` | secondary text, captions, must pass AA on ground (4.71:1) |
| `--line` | `#d8d2c4` | hairlines, specimen frames |
| `--accent` | `#b34a2a` | printer's red, used for specimen numbers, key labels, the focus ring; rare |
| `--curtain` | `#1a1a1a` | page-transition curtain |

The skill lists "warm cream + terracotta serif editorial" as an AI default to
avoid. The concept here is genuinely a printer's specimen catalog, where warm
paper, ink black, and a printer's red specimen number are the real material,
not a style choice. Committing to it with that reason.

**Type (2 families + 1 accent):**

| Role | Family | Source |
|---|---|---|
| Display | **Clash Grotesk** (variable, 200–700) | Fontshare, `clash-grotesk` |
| Text + UI | **Switzer** (variable, 400–700) | Fontshare, `switzer` |
| Data accent | **JetBrains Mono** (400, 500) | Google, `JetBrains Mono` |

Why: a specimen book is one grotesk carrying everything (Switzer) with one
display voice for specimen names (Clash Grotesk, characterful at large sizes)
and mono for the technical labels that specimens actually carry
(foundry, weight, optical size). The skill's "Tech precise" archetype is
mutated toward editorial: paper field instead of dark.

**Fluid scale:**
```css
--t-mega:  clamp(4rem, 1.2rem + 14vw, 16rem);
--t-xl:    clamp(2.5rem, 1.4rem + 4.8vw, 6rem);
--t-l:     clamp(1.75rem, 1.3rem + 1.9vw, 3rem);
--t-m:     clamp(1.25rem, 1.1rem + 0.6vw, 1.625rem);
--t-body:  clamp(1rem, 0.95rem + 0.2vw, 1.125rem);
--t-s:     0.875rem;
--t-xs:    0.75rem;
```
Display tracking `-0.04em` at mega, `-0.025em` at xl; leading `0.88` for
display, `1.55` for body. Tabular figures for all specimen numbers and counts.

**Grid.** 12 columns, fluid gutter `clamp(1rem, 4vw, 3rem)`, outer margin =
gutter. Hang everything from columns 1, 5, 9. Four-corner frame: name top-left,
nav top-right, specimen number bottom-left, action bottom-right.

**Radius.** One rule: zero. Specimen books are sharp. Cards are framed with
1px `--line`, not rounded.

**Motion language.** One ease family, the engine's `expo.out` for reveals and
`expo.inOut` for transitions. Big things move slower than small things.
Stagger 60 to 80 ms. Loader ≤ 2.6 s. Page transition 0.9 s each way.

**Genericness test.** A generic model given "build a chat site for g4f" would
land on a dark dashboard with a sidebar and purple accents. This lands on a
specimen book with paper, ink and a printer's red, with models as specimens
and a flip-through index. Pass.

## Composition plan (ASCII wireframes)

### Home `/`
```
+--[ name ]----------------------------[ nav: Models · Studio · About ]+
|                                                                    |
|         g4f                                                         |
|         STUDIO                                                      |
|         ─── a specimen book of 184+ models                          |
|                                                                    |
|                                              [ Open the Studio → ] |
+--[ no. 184 ]---------------------------------------[ MIT · 2026 ]----+
```
Statement section, then a featured-models index list (8 rows, hover preview),
then a providers index as a foundry list, then a footer with a giant
"g4f STUDIO" line and the colophon.

### Studio `/chat`
```
+--[ name ]----------------------------[ nav: Models · Studio · About ]+
|  ╭─ no. 042 ────────────╮    │  proof (chat)                        |
|  │ gemini-3.5-flash    │    │  ─────────────────────────────────   |
|  │ foundry: Google     │    │  user: hello                         |
|  │ 1M context window   │    │  assistant: hi, what should we set   |
|  ╰─────────────────────╯    │  in the proof today?                 |
|  [ model index list   →]    │                                      |
|                              │  ┌─────────────────────────────┐    |
|                              │  │ type a proof...        [send]│   |
|                              │  └─────────────────────────────┘    |
+--[ no. 042 ]---------------------------------------[ MIT · 2026 ]----+
```
The model picker is the floating specimen card; the chat is the proof being
set in it.

### Catalog `/models`
A specimen grid: each card is a "specimen sheet" with the model name set
large in Clash Grotesk, foundry and notes in mono, a 1px frame.

### 404
"Specimen not found": one empty specimen slot, framed in `--line`, with the
specimen number crossed out in `--accent`.

## Idle state

The corner specimen number (`no. 184`) is the driver: it counts up at a
slow, idle rhythm while the visitor reads, paused off screen and held at
zero under reduced motion. The hover preview on the model index is the
signature. No decorative wobble.

## Hard rules this build follows

- Everything aligns to the 12-column grid; display type optically aligned
  with `margin-left: -0.06em` and `text-wrap: balance`.
- Body text 16-18px, leading 1.55, measure 38rem.
- Every interactive element has hover, focus-visible, active. Primary
  targets use ink-spread fills (the motion verb); utility links only
  change color.
- One ease family; big things slower than small; stagger 60-80ms.
- Reduced motion: no Lenis, no scrub, no loader theatrics; all content
  visible. `prefers-reduced-motion` is checked before any motion runs.
- One `<h1>` per page, ordered headings, landmarks, `lang`, AA contrast,
  visible focus, a skip link, unique titles and descriptions per page.
- Real content: real model names, real provider names, real g4f facts.
  No invented credentials, no fake metrics.
- No em or en dashes in visible text; no banned verbs; sentence case;
  numbers only when they're true (184 models is real, from the live API).

## Reference map (from the Awwwards skill)

- `references/concepts.md` — Phase 1
- `references/art-direction.md` — Phase 2
- `references/typography.md` — Phase 2
- `references/layout.md` — Phase 2/3
- `references/motion.md` — Phase 3 (choreography, recipes)
- `references/patterns.md` — Phase 3 (driver module, sticky stage, static
  fallbacks)
- `references/content.md` — Phase 0/3
- `references/quality.md` — Phase 4
