# Orion site: design system

Direction: **Ink on obsidian.** Black base, bone type, one live accent (Orion Orange), fluid ink scenes, strokes with weight and spring.
Rule zero: if a choice would fit any app landing page, change it.

---

## 0. Existing Orion language (from the assets Shivam sent, 2 Dec 2026)

Three artifacts already define the brand. The site extends them, it does not restyle them.

1. **30s promo "Draw it. Launch it."** (640x360 copy): near-black frames, white grotesk headlines with one word in orange ("Customise **everything.**"), the logo turning orange, a glowing orange stroke drawing a "Y" over a lock screen, a flip clock, a flat orange "PRIME" slam. Sampled logo orange: about `#F56A36`. This is the base: black plus orange. The site's hero is this film made interactive.
2. **Orion Prime giveaway promo** (1440x720): **fluid marbled-ink backgrounds**, one colour per scene (rust, purple, teal, ochre, blue), a big white logo, mono micro-labels ("ORION PRIME · GIVEAWAY"), single-line sentences ("App lock.", "Settings search."), a wall of 30+ clock styles. This is the "fluid design" he wants the site to carry. It becomes the **scene background system**: a WebGL domain-warped noise shader, tinted per section.
3. **"My Setup" share card** (1072x1072): cool Material You glass, light-blue accent (about `#6DA0BF` to `#A8CCFF`), Roboto-like type, frosted panel on a blurred wallpaper, pill CTA. This is the **in-app, wallpaper-themed** side, and it validates the live-accent idea: Orion re-themes itself from the wallpaper, so the site does too. (The orange is the brand, the blue is the Material You result.)

Decisions that follow:
- Default accent is Orion Orange. The wallpaper picker swaps it for Material-You-style tones like the blue above.
- Add a **fluid layer**: each scene gets a marbled-ink background in its own hue, dark-biased so text stays AA. Hero stays pure black with the orange stroke (as in the promo); colour floods in as scenes advance.
- Add **frosted panel** (blur 24px, `rgba(255,255,255,.06)` fill, 1px `rgba(255,255,255,.12)` edge) for info cards, copying the setup card, used only over fluid or wallpaper backgrounds.
- Headline voice = the promo's: two-tone lines, one word in accent.
- The "30 clock styles" wall is a ready-made scene 5 (45 styles quoted in the giveaway post, verify the number against the current Prime listing before using it).
- Reuse the real footage: the promo and giveaway clips are the source for site video loops, so request the full-resolution originals.

---

## 1. Principles

1. **One gesture.** The stroke (draw, snap, spring) is the motion signature. Other motion borrows its physics.
2. **One accent at a time.** Black, bone and exactly one accent on screen. The accent can change (wallpaper picker); it never doubles up.
3. **Real beats mock.** Real Orion screenshots and footage. Mockups only as frames.
4. **Type is scenery.** Huge, tight, part of the composition. Never a caption under a picture.
5. **Tell, don't list.** One idea per scene. No grid of six feature cards.
6. **Springs, not eases.** UI state changes use spatial springs with slight overshoot; colour and opacity use effects curves with none.

Banned: Inter or Roboto as display, purple-to-blue gradients, glassmorphism cards stacked in cards, rounded-square icon tile above every heading, centred "Features" grid, stock phone-in-hand photos, confetti as a substitute for design.

---

## 2. Colour

Taken from Orion's own UI (black surfaces, white glyphs) and its 30s promo (black frame, orange logo and strokes).

### Base (fixed)
| Token | Hex | Use |
|---|---|---|
| `--obsidian` | `#0B0B0C` | Page background |
| `--ink-1` | `#121214` | Raised surface (level 1) |
| `--ink-2` | `#1A1A1D` | Cards, phone bezel |
| `--ink-3` | `#242428` | Hover, pressed |
| `--hairline` | `#2E2E33` | 1px dividers, used sparingly |
| `--bone` | `#F2EFE8` | Primary text, logo |
| `--bone-dim` | `#B9B6AE` | Body text (contrast 10.5:1 on obsidian) |
| `--bone-mute` | `#7C7A75` | Labels, captions (4.7:1, labels 14px+ only) |

Tonal ladder idea comes from Metrolist's surface-container steps; here it is neutral, not tinted.

### Accent (live)
| Token | Default | Notes |
|---|---|---|
| `--accent` | `#F56A36` "Orion Orange" | Strokes, CTA, current-state marks |
| `--accent-ink` | `#0B0B0C` | Text on accent |
| `--accent-soft` | accent at 14% over obsidian | Glows, selected backgrounds |

Presets for the wallpaper picker (each checked for AA against `--accent-ink` text, re-verify when real wallpapers are chosen):
- Orion Orange `#F56A36` (default, sampled from the orange logo in the 30s promo)
- Lime `#C8F560`
- Ice `#8FD3FF`
- Orchid `#D9A8FF`
- Amber `#FFC247`
- Seasonal (December): Velvet `#C21E3A`, matching the Reddit Christmas button.

Accent is derived from a wallpaper by taking its most saturated mid-luminance cluster, then clamping L to 62 to 78 and C to a floor, so it never goes muddy or neon-glaring.

Usage ratio on any viewport: about 92% neutral, 7% bone type, under 1% accent.

---

## 3. Typography

| Role | Face | Settings |
|---|---|---|
| Display | **Bricolage Grotesque** (variable: opsz, wdth, wght) | wght 700 to 800, wdth 75 to 90 (condensed), tracking -0.03em, line-height 0.9 |
| Body | **Geist** | 400/500, 17px base mobile, 18px desktop, line-height 1.55 |
| Labels, numbers, code | **Geist Mono** | 12 to 13px, uppercase, tracking +0.08em |
| Scribe annotations | A single hand stroke drawn as SVG (not a handwriting font) | Same orange accent |

All self-hosted, `font-display: swap`, subset to Latin. Fallback stack: `system-ui`.

Scale (fluid, `clamp`): 
- `--t-mega`: clamp(64px, 17vw, 280px) (scene titles, e.g. "CUBE", "FAN")
- `--t-h1`: clamp(44px, 9vw, 128px)
- `--t-h2`: clamp(32px, 5vw, 64px)
- `--t-lead`: clamp(20px, 2.2vw, 28px)
- `--t-body`: 17 to 18px
- `--t-label`: 12 to 13px mono

Rules: one display weight per screen, max two line breaks in a headline, never centre-align paragraphs.

---

## 4. Space, grid, shape

- Base unit 4px. Scale: 4, 8, 12, 16, 24, 32, 48, 72, 112, 160.
- Section padding: 112px desktop, 72px mobile. Scenes that pin have zero padding and own the viewport.
- Grid: 12 columns desktop, 4 mobile, 24px gutter (16px mobile). Type is allowed to break the grid; the phone is not.
- **Shape language comes from Orion's icon shapes.** Corners are squircles (superellipse), not plain rounded rects.

| Token | Value | Use |
|---|---|---|
| `--r-s` | 12px | Chips, inputs |
| `--r-m` | 20px | Cards |
| `--r-l` | 36px | Phone screen, large panels |
| `--r-pill` | 9999px | Buttons, tabs |

Squircle via `corner-shape: squircle` where supported, else `border-radius` + SVG clip fallback. **Shape morphs on state:** buttons and cards go `--r-m` to `--r-l` (Metrolist does 20px to 36px) when pressed or active.

Elevation: no drop shadows on dark. Use surface steps (`--ink-1` to `--ink-3`) plus a 1px inner highlight `rgba(242,239,232,.06)` on top edges.

---

## 5. Motion

### 5.1 Tokens (from the Material 3 Expressive spec, https://m3.material.io/styles/motion/overview/specs)

```css
:root {
  /* spatial: moves, scale, shape. Overshoot allowed. */
  --spring-fast:    350ms cubic-bezier(.42, 1.67, .21, .90);
  --spring-default: 500ms cubic-bezier(.38, 1.21, .22, 1.00);
  --spring-slow:    650ms cubic-bezier(.39, 1.29, .35, .98);
  /* effects: colour, opacity. No overshoot. */
  --fx-fast:    150ms cubic-bezier(.31, .94, .34, 1);
  --fx-default: 200ms cubic-bezier(.34, .80, .34, 1);
  --fx-slow:    300ms cubic-bezier(.34, .88, .34, 1);
  /* editorial: scroll reveals, big type */
  --ease-out-expo: cubic-bezier(.22, 1, .36, 1);
}
```

For true springs (stroke snap, tile pop) use the CSS `linear()` easing generated from a spring (stiffness 380, damping 24, mass 1) or GSAP `CustomEase`.

### 5.2 Choreography rules
- Entry: elements translate 24px and fade; stagger 40ms; max 8 staggered items.
- Hero stroke: 900ms draw with `--ease-out-expo`, then tile `--spring-default` scale 0.6 to 1.
- Pinned scenes: scrub with `scrub: 0.6`, never lock scroll longer than 300vh per scene.
- Page transitions in scene 3 (Slide, Cube, Flip, Fold, Card Stack, Accordion, Fan, Blur Dissolve) are real CSS 3D (`perspective: 1200px`), each tuned to feel like its Orion namesake, 600 to 900ms.
- Cursor: a small ring that becomes a **stroke trail** (last 18 points, tapering width) over the hero canvas only. Elsewhere, no custom cursor.
- Touch: all interactions have a touch equivalent. Drawing uses pointer events with `touch-action: none` only on the canvas.
- Reduced motion: no scrubbing, no trail; scenes become stacked static frames with 200ms cross-fades.
- Budget: animate only `transform`, `opacity`, `filter` (blur capped at 24px), `clip-path`. 60fps on a mid-range Android; if the hero drops under 50fps, auto-lower particle and blur quality.

### 5.3 Sound
Off by default. No autoplay audio. (Optional later: a soft "tick" on Scribe snap behind a toggle.)

---

## 6. Components

**Button, primary:** pill, `--accent` fill, `--accent-ink` text, Geist 600 16px, 56px tall (48px min touch). Hover/press: radius to `--r-m`, scale .98, `--spring-fast`. Content: "Get it on Google Play" with the official badge adjacent, not recreated.

**Button, quiet:** pill, 1px `--hairline`, bone text. Hover fills `--ink-2`.

**Phone frame:** 19.5:9 screen, `--r-l` screen radius, `--ink-2` bezel 10px, no brand logo, no notch drawn. Real screenshots only. Idle tilt follows pointer up to 6 degrees.

**Scene title:** `--t-mega` display, bone, cropping behind the phone (phone overlaps type by 12 to 20%). Mono label above ("03 / TRANSITIONS").

**Scribe canvas:** full-bleed, stroke width 10px at start tapering to 3px, stroke colour `--accent`, drying fade 1.2s. Recognised shapes: circle, S, triangle, zigzag, check. Unrecognised: stroke dissolves with a soft blur.

**Chip / segmented control:** for shape and clock pickers; the selected chip's background is a single moving pill that springs between options (shared element).

**Wallpaper picker:** row of 5 to 6 rounded thumbnails (squircle), selected one has a 2px accent ring; changing it animates `--accent` via `@property` registered colour over `--fx-slow`.

**FAQ:** plain disclosure rows, mono numbering, honest answers, one line each.

**Footer:** bone wordmark huge and cropped at the bottom edge; links: Google Play, Reddit community, GxDevs.

---

## 7. Imagery and content rules

- Real screenshots, real recordings. Show flip clock cards over a wallpaper, the A-Z drawer rail, the app-lock sheet.
- Wallpapers: the user's own or CC0 only. No licensed characters (the Spider-Man wallpaper stays in his personal screenshots, not on the public site).
- Photography of people: none. This product is about a screen.
- Iconography: Material Symbols Rounded, weight 400, only where an action needs one.
- Copy voice: wire-style, short, dry. Examples: "Draw an S. Spotify opens." / "Eight ways to turn a page." / "Hidden means hidden." / "One file holds your whole setup."
- No unverifiable numbers. Ratings, install counts and "free forever" are added only after checking the Play listing the day of launch.

---

## 8. Accessibility and performance gates

- Text contrast AA minimum on every accent preset; large display text may be AAA.
- Focus ring: 2px accent, 3px offset, always visible.
- All scenes work with keyboard (arrow keys step transitions) and screen readers (live region announces the current transition and shape).
- Hit targets 48px minimum.
- Perf: LCP under 2s on 4G mid-range Android, JS under 180KB gzip, CLS 0, images AVIF/WebP with explicit sizes, video under 2MB per clip with poster.
- Quality gate per slice: run Impeccable `critique` and `audit` (https://github.com/pbakaus/impeccable); no P0 or P1 open before moving on.

---

## 9. Naming and file structure (when the build starts)

```
orion-site/
  src/styles/tokens.css      (colour, type, space, motion tokens above)
  src/styles/base.css
  src/components/            Phone.astro, Scribe.ts, Transitions.ts, ShapeMorph.ts, ...
  src/scenes/                01-hero ... 08-get
  public/shots/              real screenshots (AVIF, WebP)
  public/video/              clips + posters
```

---

## 10. Light theme, Christmas skin, credit (decided 2 Dec)

**Theme tokens.** Everything references semantic tokens, so a theme is a swap of values on `[data-theme]`.

| Token | Dark (default) | Light "bone" |
|---|---|---|
| `--bg` | `#0B0B0C` | `#F2EFE8` |
| `--surface-1` | `#121214` | `#EAE6DD` |
| `--surface-2` | `#1A1A1D` | `#E0DBD0` |
| `--hairline` | `#2E2E33` | `#CFC9BC` |
| `--text` | `#F2EFE8` | `#0B0B0C` |
| `--text-dim` | `#B9B6AE` | `#45433F` (9:1 on bg) |
| `--text-mute` | `#7C7A75` | `#6A675F` (4.9:1, labels 14px+) |
| `--accent` | `#F56A36` | `#E5501A` (darker for contrast on bone, 3.4:1 as large text/graphics, never body text) |

Light-theme rules: not a white page. It is warm paper, the same family as Shivam's telegram style (bone, one ink, one red-orange). The fluid layer inverts: marbled ink becomes pale pigment washes with the same shader, tint lightened, text stays ink. Phone frames stay dark in both themes so screenshots read the same. Default follows `prefers-color-scheme`; a toggle in the nav (sun/moon, springs between states with a radial `clip-path` wipe from the toggle, 500ms) overrides and persists.

**Christmas skin (optional toggle, off by default).** Accent becomes Velvet `#C21E3A` (dark theme) / `#A8152F` (light). Adds a quiet extra only: the hero stroke can draw a small star, and the Orion logo gets a thin red ring. No snow, no confetti. It sits in a small "Festive" switch in the footer, not the nav. Nothing else changes, because the accent token carries it.

**Combos to review each slice:** dark, light, dark+Velvet, light+Velvet. A wallpaper-picked accent overrides Velvet until reset.

**GxDevs credit.** Nav: Orion wordmark, then small mono "by GxDevs" linking to the developer. Footer: "Built by GxDevs" plus link, same weight as the Play link. About line in the FAQ ("Who makes Orion?"). `<meta name="author" content="GxDevs">` and Play Store developer name kept exactly as listed.

**Assets pipeline.**
1. Real 1080x2400 screenshots from the device, named `home.png`, `drawer.png`, `clocks.png`, `lock.png`, `settings.png`.
2. https://github.com/ParthJadhav/app-store-screenshots to produce framed stills (hero fallback, OG image 1200x630, Play Store set, Reddit/socials). Use its Android phone frame and its Scene Playground backdrops tuned to our tokens (obsidian, orange, fluid tint). It is a static editor, so it never drives the site's motion.
3. On the site, the same screenshots sit inside our own CSS phone frame and are animated with GSAP (tilt, springs between screens, 3D page transitions). Screen recordings, when available, replace screenshot sequences.
4. Keep the frame radius, bezel colour and camera hole identical between the stills and the live component so they never look like two products.
