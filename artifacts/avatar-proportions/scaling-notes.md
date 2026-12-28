# Concept A proportion review

## Scaling investigation

The previous front and isometric sprite grids each measured 25 × 64 pixels, with occupied bounds covering every outer edge. There was no transparent inset that could explain the apparent narrowing. The original generated concept artwork had occupied bounds of 353 × 955 pixels (front, aspect 0.370) and 365 × 954 pixels (three-quarter, aspect 0.383). The 25 × 64 conversion was already a small aspect-ratio adjustment, but the main visible distortion came from the destination dimensions.

| View | Source grid | Destination | Horizontal factor | Vertical factor | Destination aspect |
| --- | --- | --- | --- | --- | --- |
| Front | 25 × 64 | 36 × 128 | 1.44 | 2.00 | 0.281 |
| Isometric | 25 × 64 | 30 × 108 | 1.20 | 1.6875 | 0.278 |

In both cases the horizontal factor was about 71–72% of the vertical factor. This made the avatar appear vertically stretched and made individual source pixels uneven in the room. The room and Tiger use native integer-pixel rendering, so scaling the old 64-pixel avatar also created larger and uneven pixel clusters. The front room uses the approved 128-pixel visual height. The isometric world projects a 104-unit standing height at its existing 1.04 scale, approximately 108 room pixels.

## Revised native artwork

| Study | Front occupied size | Three-quarter occupied size | Front width increase | Isometric width increase |
| --- | --- | --- | --- | --- |
| Current baseline | 36 × 128 | 30 × 108 | — | — |
| 20% | 43 × 128 | 36 × 108 | 19.4% | 20% |
| 30% | 47 × 128 | 39 × 108 | 30.6% | 30% |
| 40% | 50 × 128 | 42 × 108 | 38.9% | 40% |

The paired artwork was generated from the selected Concept A as a reference, uniformly rasterized to the intended standing height, then edited at the pixel level. The slimmer source's exterior contour was redrawn, preserving its face and internal details, and the wider source's sleeve contour was extended by native pixels. The wire-frame glasses were individually retouched. Every study occupies its exact target width and height, uses the same warm palette, has a connected silhouette and draws directly at 1:1 in its room. The 3x enlarged previews use integer nearest-neighbour scaling. The baseline alone reproduces the previous squeezed image.

## Chair geometry and occlusion

Standing artwork width is independent of the 40-pixel front chair seat. The floor footprint is 18 × 12 world units, with a separate 12-unit navigation clearance. The dedicated static seated study uses a 24 × 28 world-unit seated footprint and separate front and isometric hip pixel anchors, placed on the existing seat centre. The rear-facing front sprite is behind the chair back. In isometric view the seat and far armrest render first, then the seated avatar, then the chair back and near armrest. Existing opaque-pixel furniture masks and the avatar's native alpha spans determine occlusion. The chair and desk geometry are unchanged. These are static review placements; navigation, collision resolution and animated seated transitions remain pending approval.

## Source prompts

Generated with the built-in image generation tool. The standing studies used the selected Concept A reference image, and the selected seated study used the 30% standing model and the initial seated drawing as its references.

### Standing common prompt

Create NEW original pixel-art standing model illustrations for Little Memories, based closely on the provided selected Concept A two-view reference. Same young adult man: straight dark near-center-parted curtain hair, oval face, naturally spaced relaxed eyes, clear thin round silver wire glasses with visible bridge, muted warm beige skin, soft cream oversized tee with intentional dropped sleeves, naturally draping charcoal trousers and indoor cream socks. Calm miniature adult proportions, modestly oversized head with oval face, normal neck, rounded shoulders and torso, gently articulated slim arms with hands, appropriately spaced short relaxed legs and distinct feet. Preserve the source identity and artistic character, but REDRAW anatomy with natural width, not a resized or stretched copy. Single native pixel grid at room scale, deliberate coherent clusters and selective single-pixel warm charcoal contours, no antialiasing or smooth gradients, limited warm palette, high quality cozy handcrafted game art. Two matched views of the SAME character, left straight front-facing, right matching three-quarter facing screen right, same height, pose and anatomy. Each drawing occupies one half of a wide transparent sheet, full body and hair visible, no props, shadow, text or floor, no other figures. The target in-room standing height is 128 front pixels and 108 isometric pixels, width ratio specified below. Pixel art enlarged to clear visible uniform pixel squares, actual useful detail proportional to about 128 pixels tall. Deliberately keep the head moderately oversized but not too round or voluminous, and the relaxed shirt broad at shoulders with realistic flow.

- 20%: Slender but natural miniature adult. Maximum occupied width of the front view approximately 34% of height, or 43 pixels / 128. Slightly narrow shoulders, well-defined natural head width, relaxed torso and trousers without exaggeration.
- 30%: Balanced miniature adult. Maximum occupied width around 37% of standing height, or 47 pixels / 128. More relaxed shoulder and torso volume, proportional oval head, clear round lenses, easy stance and comfortable draping trousers.
- 40%: Fuller relaxed chibi silhouette. Maximum occupied width around 39% of standing height, or 50 pixels / 128. Slightly larger soft oval head with clearly recognisable glasses, relaxed oversized tee, wider naturally balanced leg spacing, cozy rounded silhouette.

### Selected seated source prompt

Redraw the seated model sheet in the second reference, matching the exact miniature adult character in the first standing model sheet. The current sitting art has a head too small for the standing character. Critical proportions: for the seated model, preserve the standing character's moderately oversized oval head at exactly the same physical size, roughly 40 pixels wide and 40 pixels high when drawn at room scale. Seating makes the total visible height around 95-105 pixels, so the head occupies about 40 percent of total height. Short natural neck, compact torso in the same relaxed cream dropped-shoulder T-shirt about 34 pixels wide. Dark charcoal relaxed pants, naturally folded thighs on invisible seat, short lowered shins, cream socks. Same dark straight curtain hair, round wire-frame silver glasses when face visible. Warm cozy pixel art with deliberate pixel clusters. Left: rear-facing seated pose seen directly behind as facing monitor, knees forward away from viewer, visible back of head, cream back of shirt, bent legs in perspective. Right: three-quarter left-facing seated pose facing a desk, side/back of head, hands resting on thighs, knees bend toward screen-left, feet close beneath knees. Same person and same proportions, no objects, chair, desk, cast shadow or text. Make hips clearly supported on an invisible low seat, thighs supported and feet flat on the floor. Two figures only, separate on transparent background. Real crisp chunky pixel grid with a warm dark 1 pixel contour. Reference standing model's head and clothes should match precisely.
