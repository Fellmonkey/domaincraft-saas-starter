# Style lock — DomainStarter (SaaS starter frontend)

Established: 2026-12-11. Source: starter scaffolding (generate_palette.py, premium mood, cold start, no references supplied).

Design read: authenticated app shell + public landing for small teams adopting a SaaS starter. Mode: Operate (app) / Persuade (landing). Dials: variance 4, motion 3, density 7, art direction 5. Foundation: existing repo stack (hand-written CSS kit in hand/frontend/react/src/ui.tsx + styles.css, no UI library by design; generated data layer untouched).

## Palette (generated, premium / light, complementary harmony)

- Background: #f6f8ff (page background)
- Surface: #eceef7 (raised panels, table header, skeleton blocks)
- Primary: #606ab3 (primary actions, links, active states)
- On-primary: #ffffff (labels on Primary fills; 4.99:1 vs Primary)
- Secondary: #d6ddf9 (active nav pill fill, soft highlights)
- Accent: #867001 (sparingly: focus rings, badges, logo dot; 4.57:1 vs Background)
- Text primary: #181a23 (16.34:1 vs Background)
- Text muted: #525a70 (6.48:1 vs Background)
- Border: #dbdde6 (decorative hairline only)
- Danger: #b91c1c (6.47:1 vs white; 5.74:1 on DangerBG)
- DangerBG: #fdeeee (danger badge fill)
- Dark mode: not needed (single light mode; the sidebar reuses the Text role as its background, it is not a theme toggle)

## Color contract (from check_contrast.py --matrix, 11 roles)

- Text-safe (>=4.5): text/on-primary, text/bg, text/surface, text/secondary, text/border, text/dangerbg, primary/on-primary, accent/on-primary, bg/primary, bg/accent, bg/muted, surface/muted, on-primary/muted, on-primary/danger, bg/danger, surface/danger, secondary/muted, secondary/danger, border/muted, border/danger, muted/dangerbg, danger/dangerbg
- UI-safe (>=3.0, <4.5): surface/primary, surface/accent, primary/secondary, primary/border, secondary/accent, text/accent, accent/border, text/primary, primary/dangerbg
- Decorative (<3.0): everything else, notably border/*, bg/border, bg/surface, primary/accent. Decorative pairings must never carry text or be the only thing conveying state (hairline card borders are decorative; focus rings use Accent, state borders use Primary/Accent/Danger).

Sidebar hover fill is white at 8% over the sidebar background: the label stays a near-white on near-black pairing (endpoints are text-safe at >12:1), recorded here as an inspected exception rather than a matrix-listed token.

## Typography

- Display/heading: Inter 600/700, letter-spacing -0.02em (premium alt pairing; Unbounded display face rejected as too loud for dense app tables)
- Body/UI: Inter 400/500
- Mono (ids, keys, timestamps only, never body copy): ui-monospace stack
- Scale: app base 14px, headings 20/24px; landing display clamp(2.5rem, 6vw, 4rem)

## Shape language

- Corner radius: 8px controls (--radius), 12px cards (--radius-card), full radius pills for badges/avatars
- Shadow: flat. Cards separate by 1px hairline (Border role), no drop shadows except the landing product mock (0 24px 48px rgba(24,26,35,0.14))
- Borders: 1px hairlines; state conveyed by fills and text color, not border color alone

## Density & spacing

- Base unit: 4px
- Content card padding: 24px (space-6)
- App table cells: 12px vertical / 16px horizontal; sidebar rows ~40px
- Landing section padding: hero 96px desktop (space-24), plans 48px (space-12)
- Internal spacing <= external spacing at both scales
- Section separation: hairline Border divider on landing; fixed padding in app shell

## Structure

- Landing: split hero (copy left, CSS product mock right) -> proof strip (mono facts row) -> plan cards -> footer line. One promise, one visual focus, CTAs: Start free (primary) + Sign in (secondary).
- App: sidebar shell (logo, workspace switcher, nav, session block) + content column max 1080px.
- Build stamp: first line of styles.css; per-build record in .tastemaker/log.json.

## Reference intelligence

- Reference board: .tastemaker/reference-board.md (inferred, not viewed this session)
- Quality bar: Linear (calm dense app shell, restrained motion), GitHub (data tables, status badges), Plausible (quiet marketing page that shows the product)
- Anti-references: indigo-to-purple gradient hero, glassmorphism cards, generic three-feature-card wall, emoji icons (the previous starter landing hit most of these)

## Navigation chrome

- Sidebar background: Text role #181a23; content background: Background role
- Active nav item: Secondary-filled pill, Text label (text/secondary is text-safe)
- Inactive hover: white 8% overlay fill (see exception note in Color contract)
- Shell density: 40px nav rows, 14px labels, 18px icons

## Mood descriptors

quiet, confident, precise

## Assets

- Icons: Heroicons outline set (1.5px stroke), fetched attribution-free via Iconify into src/assets/icons, rendered as currentColor inline SVG
- Logo: CSS geometric mark (Primary rounded square, Accent dot) in src/ui.tsx LogoMark; favicon is the same mark as an inline SVG data URI in index.html
- No photography or illustration: an app shell earns trust from product UI, and the landing visual is a code-native mock of the real screens

## Motion

- Feel: quick and restrained (app shell track; landing gets one staggered entrance, no scroll-jacking)
- Curves: --ease-out: cubic-bezier(0.23, 1, 0.32, 1); --ease-io: cubic-bezier(0.77, 0, 0.175, 1) (token kept short: the motion audit substring-matches the long name; used only for the ambient skeleton pulse)
- Durations: press feedback 120ms, hover/color 150ms, panel and page state 200ms, entrances 220ms. UI motion stays under 300ms.
- Properties: transform and opacity only (plus color/background-color for state). No width/height/margin animation.
- Frequency rules: status selects, workspace switcher and table row actions are instant (repeated daily-use controls); page-level entrance runs once per mount.
- Reduced motion: @media (prefers-reduced-motion: reduce) removes transform movement and skeleton pulse, keeps 100ms opacity fades for state feedback.
- Hover motion gated behind @media (hover: hover) and (pointer: fine).
- Verified by: scripts/audit_motion.py on hand/frontend (see decisions.log)

## Do not

- No gradients as decoration (flat fills only)
- No em dashes in shipped copy, comments included
- No transition: all; no ease-in on UI; no scale(0) entrances
- No emoji-as-icons; no generic feature-card walls on the landing page
- No purple-indigo defaults outside the locked roles
