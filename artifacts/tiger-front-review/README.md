# Tiger front artwork approval

## Findings

| Metric | Existing front | Current isometric | Proposed front |
|---|---|---|---|
| Native frame | 24 × 20 | 42 × 34 | 64 × 54 |
| Room raster | 32 × 27 | 42 × 34 | 32 × 27 logical, 64 × 54 backing pixels |
| Source-to-room scale | 1.35× nearest-neighbour | 1× | 0.5 logical units per native pixel |
| Fixed support anchor | (12,17) before scaling | (21,32) | (32,46) native, (16,23) logical |
| Outlines | Hand-painted ink, frequently around individual limbs | One-cell exterior of connected anatomy | One native cell around connected anatomy |
| Walking frame count | 4 | 8 | 8 |

The native front frame has 480 cells versus 1,428 for isometric. The front room uses a 400 × 225 canvas and the isometric room uses 520 × 400. Camera fit magnifies the front room more heavily. At a 1280-pixel-wide desktop room, the front source pixel is nominally 4.32 CSS pixels wide (1.35 × 3.2), while the isometric source pixel is roughly 1.9 CSS pixels wide at the typical height-limited fit. The integer rasterizer additionally causes alternating one- and two-cell runs. Both perspectives use the same ten Tiger colours, including the ink, fur shadows, taupe, cream, olive and pink.

The following bounds are occupied pixels from the first frame of each pose. Padding is the balance of the frame, measured from the top-left. The old standing reference is the existing walking frame because there is no independent front standing pose.

| Pose | Old native bounds (x,y,w,h) | Old room bounds (x,y,w,h) | Isometric native bounds (x,y,w,h) | Proposed native bounds (x,y,w,h) |
|---|---|---|---|---|
| Standing/walk | 1,4,21,13 | 2,6,28,17 | 1,4,40,28 | 3,10,58,37 |
| Sitting | 3,1,16,16 | 5,2,21,21 | 1,5,34,27 | 12,3,44,44 |
| Human sitting | 1,1,20,17 | 2,2,27,23 | 1,2,34,30 | 5,3,51,45 |
| Loaf | 1,5,21,12 | 2,7,28,16 | 1,11,36,21 | 4,13,55,34 |

Proposed occupied widths and heights are rounded to half-room-pixel units. The proposal retains the same 32 × 27 logical sprite envelope. Silhouette bounds differ slightly as anatomy is reconstructed; no extra world-space scale is applied. For the old walking frame, 63 of 186 occupied source cells are ink (34%) compared with 128 of 654 isometric cells (20%). The proposed standing frame uses approximately 15% ink. The native cell density makes finer fur clusters and smoother stepped contours possible without interpolation.

## Character design reference

Use the isometric silhouette and existing shared PALETTE Tiger entries as the canonical design. Maintain broad cheeks, a rounded grey-taupe forehead with broken tabby bars, olive eyes with dark pupils, compact rose nose, a short paired cream muzzle and bright cheek patches. Cream fur should extend through the chest and underside. Use muted dark fur for internal anatomy and occluded limbs, with a continuous exterior outline. Keep shoulder and haunch volumes substantial, paws rounded and connected, and a thick tapered tail with dark bands. In the front camera, seated eyes and paws are more symmetrical, legs are less vertically staggered, and walking faces turn towards the direction of travel.

## Preview

- Open /dev/tiger on the development server for all five poses, a frame slider, gait playback and the three room studies. The review renders the front proposal at twice the normal canvas backing density with nearest-neighbour pixels.
- poses.png is the enlarged comparison at roughly matching apparent sizes.
- room-size.png places the proposed figures at the existing logical scale beside the existing Tiger and approved avatar in a previously captured bedroom screenshot. The isometric panel is an existing screenshot; the front placements are scale mockups.
- This review is isolated from the live bedroom and its navigation, state, collision, interaction and occlusion systems. Integration, the rest of the animation set and the production build await artwork approval.

## Second artwork review — identity adaptation

The initial 64 × 54 study above was rejected and remains available only for comparison. The new studies both use the approved 42 × 34 isometric grid and the exact existing palette. Option A directly edits the three approved sprite grids, including the projected torso width, tail placement and visible paw contacts. Option B uses the eyes, ears, nose and cheek pixels extracted from the approved human-sitting frame, with hand-edited orthographic body clusters and the same one-cell outline.

Both options use 0.75 front room units per native artwork cell at the original Tiger support position. The 42 × 34 grid projects to 31.5 × 25.5 room units, within the existing 32 × 27 envelope. The standing pose in option A occupies 28.5 × 19.5 room units and option B 26.25 × 17.25; sitting occupies 21.75 × 20.25 and 20.25 × 20.25 respectively. Human sitting occupies 25.5 × 22.5 and 22.5 × 22.5 respectively. These silhouette differences reflect the perspective studies, not a change to the live physical scale or navigation geometry.

- identity-comparison.png shows the three poses, equalized to 132 pixels on the longest occupied axis, with all standing sprites facing left.
- identity-room-scale.png is a scale mockup on the previously captured bedroom with its existing avatar and Tiger; options A and B are placed beside them at the same floor depth.
- /dev/tiger displays the five-column comparison and renders the two proposed options in the actual front room with the approved avatar. The route is development-only. It uses a four-times backing canvas and a fixed three backing pixels per artwork cell, with the support point projected from the existing Tiger state.
- Six proposed silhouettes passed the four-connected pixel check, the isometric regression test passed, and TypeScript and ESLint checks passed. The local review route returned HTTP 200. Browser screenshots of the live canvas were not captured.

The six poses are approval studies. The isometric source file, live front sprite set, renderer, scene, geometry, avatar and simulation are unchanged.

## Approved Option B implementation

Option B is integrated into the front room, with all 13 existing simulation poses and standing recovery artwork drawn on the 42 × 34 native grid. The approved foundation comparison was regenerated and its SHA-256 was identical to the approved image. The production implementation uses the same palette and facial pixels, native connected limb clusters, eight walking phases, blink and tail motion, and a 180-degree rotated face in belly-up frames. All grounded frames end at native row 31, directly above the fixed support boundary at row 32; airborne poses use the same anchor while the existing simulation supplies their trajectory.

The live front room retains its 400 × 225 logical dimensions, former 32 × 27 Tiger interaction envelope, and original camera and support coordinates. The 1600 × 900 backing canvas permits each native Tiger cell to occupy three exact backing pixels. The isometric room retains its 520 × 400 native canvas. The lap compositor uses the same native artwork, retaining its original hand overlap and logical support point.

- approved-animation-frames.png contains the full approved animation set.
- approved-live-front.png, approved-live-chair.png, approved-live-desk.png, approved-live-jump.png, approved-live-petting.png and approved-live-lap.png are captured from the actual running bedroom.
- approved-live-isometric.png and approved-live-lap-isometric.png show perspective continuity. approved-live-mobile.png shows the mobile viewport.
- verify-approved.cjs checks connected silhouettes, fixed support contacts, native dimensions, eight distinct gait phases, exact approved foundation stills and traversal timing.
- verify-live.mjs checks the actual backing dimensions, pet hitbox, monitor click coordinates, perspective transitions, mobile layout and the coordinated lap interaction, including a perspective switch. No browser exceptions occurred.
- Existing anatomy, avatar navigation and animation, pixel raster, environment traversal and isometric assets regressions passed.
- Production build passed. An existing React effect lint error in src/app/page.tsx was reported by the targeted lint run; the new artwork and rendering code passed its lint checks.

No changes were made to the isometric sprites or renderer, Tiger simulation/navigation, avatar source artwork or bedroom geometry. No push or deployment was performed.
