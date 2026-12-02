# Orion promo site: plan

Working title: **orion.gxdevs-style microsite, "Draw it. Launch it."**
Status: plan only. Nothing is built. Build starts in small, reviewable slices after Shivam approves this and the mood board.

---

## 1. The one idea

Orion's signature is **Scribe**: you draw a shape on the home screen and the app opens. The site is built around that single gesture, not around a feature grid.

> The visitor's own cursor or finger is the first thing that moves on the page. They draw, a stroke inks in, it snaps into an app tile with a spring, and the page answers.

Everything else (page transitions, shapes, clocks, privacy) is shown as the same behaviour: **a stroke becomes a thing, with weight and bounce.** If a section can't be explained by that sentence, it gets cut.

Tone of copy: short, dry, confident. Same voice as the Reddit title ("Draw it. Launch it. Meet Orion, the launcher that makes your phone yours."). No "unleash", no "seamless".

---

## 2. What the two reference sites actually do

Read from their live HTML, CSS and copy on 2 Dec 2026.

### echomusic.fun
- Light, warm: canvas `#fffaf0`, cards `#f5f0e0`, a dark teal-black band `#0a1a1a`, ink `#0a0a0a`.
- Six soft accents (violet `#b8a4ed`, pink `#ff4d8b`, sky, peach, ochre, mint) used as small colour blocks, not gradients.
- Type: Unbounded (display) + Inter (body). 8-point-ish spacing scale, 96px section rhythm, pill radii.
- Motion is light: marquee of 4 app screenshots, floating cards, rotate-gradient border, ripple, canvas-confetti on download. Mostly easing `cubic-bezier(0.22,1,0.36,1)` and a small overshoot `(0.175,0.885,0.32,1.275)`.
- Copy: "Music that moves you. No ads. No limits." plus social proof (2.1k stars, 1M+ downloads) right under the hero. FAQ is blunt and honest.
- Weaknesses to avoid: ad scripts, a screenshot strip that is just a strip, motion that decorates instead of explaining.

### metrolist.cc
- Dark, tonal, Material 3 Expressive. Surfaces step through `#0b0a0c` to `#37323a` (surface-container-lowest to highest), primary `#d9b9ff`, secondary `#e9c661`. One system, many surfaces, almost no borders.
- Type: Google Sans Flex + Material Symbols Rounded.
- Motion is the real lesson: it ships the **M3 Expressive spring tokens as cubic-beziers**: fast spatial `.35s (.42,1.67,.21,.9)`, default spatial `.5s (.38,1.21,.22,1)`, slow spatial `.65s (.39,1.29,.35,.98)`, plus effects curves for colour and opacity. Shapes (not just colours) get bigger corner radii on state change (20px to 36px).
- Device viewer: tabs flip between desktop, Android, iOS with real screenshots. Synced-lyrics demo animates word by word.
- Weakness: very template-like layout, generic hero. Great physics, no story.

### What we take
| From | Take | Leave |
|---|---|---|
| Metrolist | Spring tokens, tonal surface ladder, shape-morph on state | Template section order |
| Echo | Warm blocks of single colour, honest FAQ, proof under hero, download moment with a reward | Pastel rainbow, ads, strip-of-screenshots |
| Orion itself | Monochrome black/white UI, slashed-squircle logo, squircle/teardrop/hexagon icon shapes, 8 page transitions, flip clock | Nothing |

---

## 3. Orion facts the site can state (Play Store listing, checked 2 Dec 2026)

Source: https://play.google.com/store/apps/details?id=com.gxdevs.orion

- Android launcher by GxDevs. Free on Google Play.
- Grids 3x3 to 12x12 for desktop and drawer. Icon size 50% to 200%.
- Icon shapes: Squircle, Circle, Teardrop, Hexagon, Square. Icon packs (Nova, AOSP, ADW), monochrome icons.
- 8 page transitions: Slide, Cube, Flip, Fold, Card Stack, Accordion, Fan, Blur Dissolve.
- Gestures: double-tap, swipe up/down, pinch, long-press. Scribe gestures to open any app or action.
- App lock (fingerprint, face, 4-digit PIN), hidden apps.
- Universal search (apps, settings, contacts, call/text from the bar), Edge Deck shortcuts, search bar top/bottom/floating/hidden.
- Drawer modes: Grid, Categorized List, Minimal Text, A-Z fast scroll. Custom tabs.
- Clocks: analog, binary, minimal rings, flip, digital, fuzzy text. Weather widget.
- Back up and restore layout as a `.orion` file.

Rule: no claim goes on the site that isn't in this list or confirmed by Shivam. No fake download counts, no fake ratings.

---

## 3b. Assets Shivam supplied (2 Dec, evening)

- 30s "Draw it. Launch it." promo: black + orange, glowing stroke drawing a "Y". The hero is this, made interactive.
- Orion Prime giveaway promo: fluid marbled-ink backgrounds, one hue per scene, 30+ clock styles. The fluid background layer comes from here.
- "My Setup" share card: Material You blue glass, wallpaper-themed. Confirms the wallpaper-driven accent.
Details in `design-system.md` section 0.

## 4. Direction chosen

**"Ink on obsidian."** A black page, bone-white type, one orange accent (Orion Orange, taken from the logo in the 30s promo), and a stroke that is always the lead character.

Why not the alternatives:
- Echo's cream + pastel: friendly, but it is not Orion. Orion's UI is monochrome black.
- Metrolist's purple tonal: very Material You, but purple is the default "AI/Android" look.
- Telegram style (cream, ink, red) that Shivam likes for his own pages: we borrow its **discipline** (one ink, one red, wire-style short copy) but flip it onto black so the page matches the launcher.

Wallpaper-driven accent: one signature feature. A "Wallpaper" strip lets the visitor pick a wallpaper; the accent colour of the whole page shifts to that wallpaper's key colour, the way Orion/Material You themes the phone. Default is Orion Orange, the same hue as the promo. See `design-system.md`.

---

## 5. Page structure (one long pinned-scroll story, ~8 beats)

1. **Load.** The slashed-squircle logo is drawn as a stroke (SVG path draw, 900ms), then fills with a spring. Under 1.2s, skippable, only on first visit.
2. **Hero: "Draw it. Launch it."** Full-screen canvas. Visitor draws anything; a shape recogniser ($1 recogniser, ~2KB) matches circle, "S", triangle, zigzag, and the matching app tile springs out of the stroke. If they do nothing for 2.5s, a ghost hand draws it for them. Phone mock to the right with real Orion screenshots. Primary CTA: Get it on Google Play. Secondary: Watch the 20-second tour.
3. **Transitions (pinned, scroll-scrubbed).** One phone. Scrolling flips through all 8 page transitions in real CSS 3D, with the name in huge type. Clicking a name jumps to it. Reduced-motion: static cross-fade.
4. **Shape.** Icon grid morphs squircle, circle, teardrop, hexagon, square with spring (CSS `clip-path` or SVG path morph). A grid slider takes the grid from 3x3 to 12x12 live.
5. **Time.** Flip clock, analog, binary, rings, fuzzy text, all live, in cards that tilt toward the cursor. (Fuzzy text reads "quarter past nine-ish".)
6. **Private.** Drag across a blurred strip to reveal hidden apps; a PIN pad springs in. One-line promise, no jargon.
7. **Yours.** The wallpaper picker, accent re-theme, plus a short "Back up as .orion" line.
8. **Get it.** Big download moment. Play badge, a small "Free, no account needed" only if verified, honest FAQ (Android version, permissions incl. the Accessibility Service for App Lock, privacy). Footer: Reddit community link, built by GxDevs.

Mobile layout is the primary layout (most visitors come from Android phones). Desktop gets the pinned phone; mobile gets the phone full-width with the same scrub.

---

## 6. Assets needed

- Real Orion screenshots at high resolution (Play Store thumbnails are only ~166px wide). **Ask Shivam for the originals**, including the flip-clock + Spider-Man setup he sent tonight (checked: we have them in chat, need originals, no mockups).
- A 20 to 30 second screen recording of: Scribe gesture, each page transition, grid change, app lock. Real footage over mockups, per his stated preference.
- Vector logo (the slashed-squircle "O"). Needs a 1:1 SVG trace, as with the MS logo on the Mahalaxmi site.
- Wallpapers: 5 to 6 that he has rights to use. Avoid Spider-Man or other licensed art in public marketing; use his own or CC0 images.
- Play Store badge from Google's official brand assets.

---

## 7. Tech

- **Astro** (static, fast, islands) + **TypeScript**. Hosting: Cloudflare Pages or Vercel, custom domain later.
- **GSAP + ScrollTrigger** (free) for pinned scenes, **Lenis** for smooth scroll, native CSS `linear()` springs for UI state, `view-transition` API where supported for page-to-page.
- Fluid backgrounds: one small WebGL fragment shader (domain-warped noise, about 60 lines, OGL or raw WebGL), per-scene tint uniform, paused off-screen, static image fallback on low-end devices or reduced motion.
- Hero canvas: plain 2D canvas + ~2KB $1 recogniser. No Three.js unless a scene truly needs it (budget: total JS under 180KB gzip, LCP under 2s on a mid-range Android on 4G).
- Phone mock: pure CSS device frame with real screenshots, WebP/AVIF, `<video>` with poster for recordings.
- Accessibility: `prefers-reduced-motion` has a real alternative for every scene, keyboard operable picker, contrast AA on the black base.
- Analytics: none at first. UTM on the Play link so we can see which share (Reddit, WhatsApp, YouTube) drives installs.

---

## 8. Skills and references found on GitHub

All fetched 2 Dec 2026. Pick one design skill and one animation skill to keep context lean, not all.

| Repo | What it is | Use |
|---|---|---|
| https://github.com/pbakaus/impeccable (about 120k stars, Apache-2.0, `npx impeccable install`) | Design vocabulary for coding agents: `shape`, `critique`, `audit`, `polish`, `bolder`, plus 62 deterministic anti-slop rules (flags Inter-everywhere, purple-blue gradients, nested cards) | **Primary.** Run `init`, then `critique` and `audit` after every slice. The slop detector is the quality gate. |
| https://github.com/anthropics/skills (frontend-design) | Anthropic's frontend-design skill: commit to a bold aesthetic direction, distinctive type, no generic AI look | Baseline brief, overlaps with Impeccable |
| https://github.com/DevMartinese/awwwards-animations-skill | Patterns for GSAP + ScrollTrigger, Lenis, Motion, Anime.js, Matter.js, Three. React-first | **Animation reference.** Our stack is Astro, so port the GSAP/Lenis parts, skip the React hooks. Small repo (15 stars), so read before trusting. |
| https://github.com/Masalale/awwwards-designer, https://github.com/tponscr-debug/claude-skill-awwwards, https://github.com/CybertronianKelvin/gsap-frontend-skill, https://github.com/Eskapeum/animation-forge | More awwwards/GSAP skills | Not yet read. Skim only if Impeccable plus the one above leave a gap |
| https://m3.material.io/styles/motion/overview/specs | Official M3 Expressive spring to cubic-bezier table | Source of our motion tokens (already in `design-system.md`) |
| https://www.awwwards.com/websites/sites_of_the_day/ and https://dokle.design/awards | Current award winners | Mood-board sourcing |

Caveat: I have not installed or run any of these. Third-party skills are code-adjacent instructions; read each `SKILL.md` before installing.

---

## 9. Inspiration (Pinterest and awwwards)

Pinterest boards are login-walled for my tools, so I did not see boards pixel by pixel. I pulled the public "Fluid website design" idea page (https://uk.pinterest.com/ideas/fluid-website-design/912895767828/) and Awwwards/Dokle winners instead (Blob Mixer SOTD, Butter SOTD, Grail app landing page, Aardvark blob). The usable patterns:
- One living shape that reacts to scroll and cursor (Blob Mixer, Aardvark).
- A phone that stays still while the world changes around it (Grail), which suits pinned scenes 3 to 7.
- Oversized type that is part of the scene, not a caption.

Step 1 of the build is therefore a **mood board** (below). If Shivam has a Pinterest board or saved pins, he sends the link or screenshots and it overrides mine.

---

## 10. Milestones (small doses, approval at each)

| # | Slice | Output | Review gate |
|---|---|---|---|
| 0 | **DONE (v1)** Mood board: 12 to 16 refs in a single image, annotated with "take / leave" | 1 PNG | Shivam approves direction |
| 1 | Tokens + type specimen + a static hero frame | 1 PNG + CSS file | Looks like Orion, not a template |
| 2 | Hero with live Scribe canvas | Short screen recording | Does drawing feel good on a real phone? |
| 3 | Pinned transitions scene | Recording | 8 transitions all smooth at 60fps |
| 4 | Shape, Time, Private, Yours | Recordings | One at a time or together |
| 5 | Get-it section, FAQ, SEO, OG image | Staging URL | Impeccable `audit` P0/P1 clear |
| 6 | Performance + a11y pass, ship | Live URL | Lighthouse mobile 90+ |

Because boards are on, build slices stay small and never block study time. Slices 0 and 1 are one evening each.

---

## 10b. Decisions from Shivam (2 Dec, 8:41 PM)

- **Light theme: yes**, alongside dark. Dark stays the default; light is a "bone" mode (see design-system section 10). Cost: every scene needs both treatments, so each build slice is reviewed in both.
- **GxDevs is credited** on the site: nav byline "by GxDevs", footer credit with link, and `<meta name="author">`.
- **Christmas-red skin: yes, optional.** A toggle, off by default, Velvet `#C21E3A` replaces the accent. Not forced on in December.
- **Assets:** full-res clips will be recreated from screenshots. He wants https://github.com/ParthJadhav/app-store-screenshots (MIT, about 8k stars). I read its README: it is a Next.js **static** screenshot editor that exports PNGs at store sizes, with Android phone frames, 18 visual styles, a Scene Playground (aurora, spotlight, grid backdrops) and a Style Lab. It does **not** produce animation. So the split is:
  - app-store-screenshots: device-framed stills (Play Store set, OG image, hero fallback, social posts), plus the phone-frame look.
  - Our site code (GSAP + CSS 3D): the animated phone, from those same frames and the real screenshots, like Echo's moving phone.
  - Clips: a phone-frame component plays recordings or screenshot sequences; to fake motion from stills, animate screenshot-to-screenshot with springs (page transitions need real screen recording though, so ask him for a 10 to 20s screen recording of the 8 transitions if he can).
- **Domain: still open.**
- Clock count: the 30s promo frame says "25 clock styles", the giveaway clip said 30, his note said 45. Pick one number from the live Prime listing before using it.

## 11. Open questions for Shivam (remaining)

1. ~~Audience and GxDevs credit~~ answered: credited.
2. Screenshots in full res (his own phone, 1080x2400) and a screen recording of the transitions.
3. Domain: do you have one in mind, or do we start on a free subdomain?
4. ~~Dark-only?~~ answered: dark + light.
5. ~~Christmas skin~~ answered: yes, optional toggle.
