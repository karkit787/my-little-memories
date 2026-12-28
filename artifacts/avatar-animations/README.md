# Approved Concept A animations

## Review and replay

The development-only `/dev/avatar/animations` workshop plays the approved 30% character in synchronised front and isometric room views. It includes native 1x and enlarged 3x artwork, a timeline, frame stepping, speed and repeat controls, and the complete timed keyframe strip for the selected activity. Motion-sensitive preferences start playback paused.

The left figure in each exported `gif/` preview is front 2.5D, and the right figure is the corresponding isometric camera direction. The 29 GIFs cover all 22 activities and each of the eight walking directions. GIF timings are rounded to the format's 10 ms resolution. The TypeScript clips retain their exact timings.

## Native frame preparation

The approved standing front (47 × 128) and three-quarter (39 × 108) art remain the original native grids. Thirteen original generated source sheets in `sources/` supplied distinct whole-body drawings, including opposite near/far arm and leg phases for walking. The offline converter `artifacts/render-avatar-animations.cjs` uniformly rasterizes each pose to its intended native size using the existing avatar palette. It removes exterior sampling specks and retouches the teaser string so the toy remains attached to the hand. The output is 100 editable native frames with per-frame contact anchors. Mirroring supplies the corresponding left-facing directions. The original Tiger sprites supply the loaf on the lap preview, including the existing loaf frame timing.

The idle cycle has a native eyelid redraw and tiny coherent fabric-fold breathing edits. Gesture sequences have entry, action and return poses. Walking has four distinct contact and passing poses per direction. Desk and floor actions preserve support throughout the action; the sitting sequence uses the same seat datum and is reversible. One-shot clips hold the final frame when they complete. Native sprites are cached and browser paint runs on one preview clock without per-frame React updates.

The desk review positions the original ergonomic chair relative to the existing keyboard or mouse attachment center using the native hand offsets and inverse isometric projection. Furniture dimensions remain unchanged. The lower-body seated layer is painted before the desktop's opaque artwork; hands and torso follow the desk, with chair back and armrest foreground occlusion. The movement path in the workshop is a short artwork demonstration, independent of unfinished live navigation and autonomous behaviour.

## Source prompts

Built-in image generation was used with the approved `avatar-proportions/sources/30.png` standing artwork, plus `seat.png` for the seated groups. All prompts preserve the adult chibi face, centre-parted dark straight hair, round silver wire-frame glasses, cream oversized T-shirt, dark charcoal relaxed trousers, cream socks, warm palette, and coherent pixel clusters. Each sheet requests a transparent background, isolated full-body cells, uniform physical scale, no floor, shadow, captions or other characters. Source sheets are retained for further manual pixel refinement.

| Source | Grid and action request |
| --- | --- |
| `turn.png` | Three standing poses: right profile, rear-right three-quarter and rear. |
| `walk-front-rear.png` | Four contact/passing phases facing front, four facing rear. Alternating heel contact, passing foot and arm swing. |
| `walk-profile-rear.png` | Four walking phases in side profile and four in rear-right three-quarter. |
| `walk-diagonal.png` | Four front-right walking phases with consistent head and floor baseline. |
| `walk-opposite.png` | Opposite contact and passing key poses for profile, front-right and rear-right. Near arm behind, far arm forward, alternate leg leading. |
| `wave.png` | Front and three-quarter, hand raising, open palm beside face, outward wrist wave. |
| `glasses.png` | Front and three-quarter, hand approaching temple, touching frame, withdrawing. |
| `stretch.png` | Front and three-quarter, elbows raised, arms overhead, arms lowering. |
| `sit-transition.png` | Rear and desk-facing three-quarter, two intermediate knee bends between standing and the approved seated pose. |
| `desk.png` | Rear and desk-facing three-quarter, typing reach, alternate typing wrist, right-hand mouse reach and upright monitor gaze. |
| `leisure.png` | Front and three-quarter, cross-legged idle, holding an open memory album, page turn and headphones. |
| `tiger-reach.png` | Front and three-quarter, comfortable crouch, downward reach, gentle lower petting pose. No cat artwork. |
| `tiger-play-lap.png` | Front and three-quarter, two connected teaser-wand sweep poses and a cross-legged supported empty-lap pose. No cat artwork. |

## Verification

`artifacts/verify-avatar-animations.cjs` checks native dimensions, connected anatomy and props, alpha masks, distinct timed frames, all directions, shared camera timing, reduced-motion fallback, and shifted chair anchors. `artifacts/verify-avatar-animations-browser.cjs` exercises actual browser playback, frame stepping, action selection and room rendering, and captures representative poses. `artifacts/export-avatar-animation-gifs.cjs` exports every activity as a standalone GIF and verifies its frame count.
