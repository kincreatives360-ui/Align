# MOVO Step 0: profile and motion evidence

Captured 2026-12-04 from `https://movo.video/editor?variant=perspective-01` in the live MOVO editor. Browser viewport: 1366 × 720; dark theme; signed out; the reference's built-in Media 01–18 set was active. These are observed captures made in the live browser during this session. The editor state was inspected at start, midpoint, and endpoint for each listed clip. The captures are visible in the task conversation; this log records their timestamp and observable content so implementation can resume without inventing motion.

## Profile inventory

| Check | Result | Evidence |
|---|---|---|
| Catalog entries | 147 across 11 MOVO families | `app/src/templates/catalog/movo.ts` and `app/src/templates/movoRegistry.test.ts` |
| Profile coverage | 147/147 marked `profiled`; no variants marked `pending` in the current registry tests | `app/src/templates/movoRegistry.test.ts` checks that every `movo.*` entry has `evidence === 'profiled'` |
| Layout/render coverage | Each registered MOVO entry receives a family layout function | `app/src/templates/catalog/movo.ts` and `app/src/templates/catalog/movoLayout.ts` |
| Motion evidence | Five representatives captured below; six families still need live motion audit | Directly observed in the MOVO editor in this session |

The registry's `profiled` status means the variant has a parameter profile. It does not imply that its animation has been fully audited. Profiles and motion evidence are tracked separately here.

## Representative motion checkpoints

| Family / template | Clip | Captured checkpoints | Observed behavior |
|---|---:|---|---|
| Frames / Perspective 01 | 45.00 s | 0.05 s, 22.48 s, 44.90 s | 18 rectangular cards fill an oblique perspective plane. Image crops and card positions change through the clip; a tiled orange mark, portrait, typography, and monochrome cards are visible at different points. The terminal arrangement differs from the opening arrangement. Inspector profile observed: size 505, count 18, gap 62, columns 9, X -38, Y -19, Z 17, zoom 102.5%, perspective 164, ratio 4:5.
| Orbit / Pure 01 | 20.00 s | 0.00 s, 9.98 s, 19.92 s | 18 image cards occupy a tilted 3D orbit with mixed scales and visible front/back turns. Their order, visible faces, and orientation change at the midpoint and endpoint. Inspector profile observed: count 18, contrast 0%, corner 10%, flat surface, cover face, rotation 0°, gap 35%, diameter 0, fade 30%, X -10, Y -10, Z 50, zoom 100%, perspective 300.
| Paper / Paper Ball 01 | 18.00 s | 0.00 s, 8.98 s, 17.90 s | A flat black typography card reading “WORKING” is visible at the start. Near the midpoint it deforms into a purple, irregular paper relief with a clock face. Near the endpoint it has returned to the flat typography card. Inspector profile observed: count 9, crumple 0.9, memory 0, density 16, sharpness 1, texture 0.35, variants 6, tilt 0.4, rotation 0°.
| Showcase / Showcase 01 | 9.45 s | 0.00 s, 4.62 s, 9.22 s | Seven large cards with deep spacing and a strong diagonal angle form a staggered cascade. The cards travel along the diagonal, bringing different media forward; the endpoint continues the same cascade. Inspector profile observed: count 7, size 702, gap 134%, angle -51°, X 30, Y 0, Z 0, zoom 100%, perspective 139; shadow controls are present.
| Spinner / Spinner 01 | 12.00 s | 0.00 s, 5.83 s, 11.75 s | Six cards orbit around a horizontal spin axis, producing a vertical stack at 5.83 s. At the midpoint a blue YÄ card is centered, with a purple clock card and black typography card overlapping below and a white card above. By 11.75 s, the black WORKING face is above the portrait, orange mark, and white sign cards. Inspector profile observed: count 6, contrast 0%, corner 10%, squircle, axis Horizontal, diameter 70, hinge 0, fade 0%, frontface/backface Show, zoom 85%, perspective 125, X/Y/Z and offsets 0. Clicking Vertical at 5.83 s changes the stack into a horizontal row; restoring Horizontal returns the original stack.

## Step 0 gate decision

**Ready to continue implementation/audit:** all 147 catalog variants have parameter profiles and five independent families now have live start/mid/end motion evidence. The motion log is deliberately scoped to those five families; it does not claim complete motion coverage for every variant.

The remaining families—Sliders, Sphere, Stack, Stickers, Twist, and Wheel—must be captured from MOVO before their motion behavior is treated as confirmed. At the matched Spinner 01 midpoint, local cards occupy substantially less of the 4:5 frame and overlap differently than MOVO; card content also differs because local preview media is not MOVO's Media 01–18 set. The per-template visual and motion parity gate remains open until all 147 variants are compared against the reference.
