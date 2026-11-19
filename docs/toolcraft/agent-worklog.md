# Toolcraft App Agent Worklog

## Status

Mode: product

Ferrofluid Lab: a WebGL (Three.js r185) designer for a glossy black ferrofluid object for the Spotify "Strange Attraction" concept. Calm morphing blob, Pool puddle, rhythmic magnetic spikes, audio reactivity, orbit, transparent PNG and seamless video loops.

Active change: ferro-033

## Decision Trail

### ferro-033 — Loop downloads move to the footer, plus MP4 for Flora

- Change ID: ferro-033
- Entry type: focused
- Request: "move the export webm to the bottom and also add a option to export to flora, that is basically mp4 4k lime yellow as the background".
- Changed owner: `ferro-alpha-export.ts` renamed to `ferro-loop-export.ts` with fixed recipes: Transparent WebM (VP9 alpha, Video Export resolution, no background) and MP4 for Flora (H.264 MP4, 4K, `#D7FB41` Lime Yellow fill, ignores Background). Both are outline `panelActions` in a new `ferroLoopExportSection` (body section is empty after the runtime split), so they render in the sticky footer above Export PNG / Export MP4; Backdrop keeps only the colour presets.
- Contract note: the runtime merges every footer `panelActions` control into one control that takes the first control's target (`look.loopExports`); `actions.output` is reserved, so the image/video export acceptance rows now target `T.loopExports` and every footer row covers all four footer actions (`FERRO_FOOTER_ACTIONS`). Same rule bend as ferro-032 (product-owned encode).
- User-visible result: in the :3002 preview the footer shows Transparent WebM | MP4 for Flora over Export PNG | Export MP4. MP4 for Flora downloaded a 3840x2160, 4 s, 1 MB MP4 in ~6 s; decoded at 1 s the corner is (217,250,63) Lime Yellow and the blob black, with Background off in the panel.
- Verification: `tsc` clean; `npx vitest run src` 771 passed / 9 skipped. Playwright not run (laptop resources).
- Risks: Risk: footer order is fixed by the runtime (product footer actions first). Risk: "4K" fits the artboard inside 3840x2160, so a square artboard exports 2160x2160.

### ferro-032 — Transparent WebM loop export

- Change ID: ferro-032
- Entry type: focused
- Request: "can we have with transparent background? any way that we can do that?" (video loop); user chose "WebM with alpha" over a PNG sequence.
- Contract note (rule bend, user-requested): the runtime video export always composites the Background colour (`includeBackground: true` in `video-artifact-export.ts`; MP4/AVC has no alpha) and `src/toolcraft` is immutable. Transparent video is therefore a product body action in Backdrop (`look.transparentLoop`, "Export transparent WebM") handled via `actions.onPanelAction`, which renders with the same product export renderer and encodes with mediabunny itself. The proper fix is an upstream runtime option (alpha WebM in Video Export).
- Changed owner: `ferro-export.ts` (frame drawing extracted to `renderFerroExportFrame` with an optional `view`; `ferroExportRenderer` delegates unchanged), new `ferro-alpha-export.ts` (30 fps over [0, duration) like Export Video so the seam has no duplicate frame; full artboard framing; Video Export resolution Current/4K; VP9 `alpha: "keep"` in WebM; 2.5-16 Mbps; 96 MB cap; busy guard; errors reported as panel feedback), `ferro-sections.ts`, `ferro-params.ts`, `app-composition.tsx`, inventory/pipeline/acceptance row `ferro.transparent-loop`, product checks, e2e download test (asserts `V_VP9` + BlockAdditions).
- User-visible result: in the :3002 preview a 4 s loop downloaded as a 1.7 MB 1920x1080 WebM; decoded in Chrome at 1 s: corners alpha 0, blob opaque, 3.4k anti-aliased edge pixels, duration 4 s.
- Verification: `tsc` clean; `npx vitest run src` 771 passed / 9 skipped. Playwright not run (laptop resources).
- Risks: Risk: VP9 alpha plays in Chrome/Edge/Firefox and imports in tools that read WebM alpha; After Effects and Safari do not show the alpha. Risk: no cancel button; the export runs to completion (about 10 s at 1080p).

### ferro-031 — Crop covers the whole loop while playing

- Change ID: ferro-031
- Entry type: focused
- Request: "sometimes there's these new shapes and they have droplets and when they are animating it gets cut out ... out of the frame" (screenshot: an orbiting droplet clipped at the top edge).
- Root cause: during playback the runtime keeps live time as an overlay and computes the product scene frame from the committed state (`useToolcraftCommittedSelector`), whose time stays where playback started. The crop therefore froze at the start frame while the canvas rendered live time; slow lobe motion stayed inside the 4% margin, orbiting droplets (now common via Randomize) did not. Pre-existing since ferro-026, exposed by droplets.
- Changed owner: `ferro-frame.ts` (when `timeline.isPlaying`, the product frame is `getFerroLoopRect`: union of exact per-time extents at 32-96 evenly spaced loop times (12 per morph cycle, 16 per auto-rotate turn), cached on values/media/duration/size/envelope since committed state does not change during playback; paused keeps the exact tight crop for PNG), `ferro-bounds.ts` (`unionFerroBounds`, `getFerroRectFromBounds`), product test "crop while playing" (6 seeded rolls with 5 droplets at spread 2.4: all 120 per-frame crops sit inside the loop crop; the frozen start-frame crop is escaped in every roll).
- User-visible result: in the :3002 preview the scene box was 492x468 paused, 648x588 playing, and tight again when paused.
- Verification: `tsc` clean; `npx vitest run src` 769 passed / 9 skipped. Loop crop costs 53-112 ms once per settings change while playing. Playback frames not sampled in the browser (pane hidden, so animation frames do not run). Playwright not run.
- Risks: Risk: changing a slider while playing recomputes the loop crop (~50-110 ms) per committed change. Risk: Export PNG while playing uses the looser loop crop; pause first for the tightest still.

### ferro-030 — Tight crop reaches sharp corners of base shapes

- Change ID: ferro-030
- Entry type: focused
- Request: "i think we have the shape in a frame that is cutting out sometimes ... i think its the new shapes".
- Root cause: the CPU silhouette samples 900 Fibonacci directions (~7 degrees apart). That was enough for round blobs but misses sharp pyramid/diamond vertices, cube edges and star tips; measured against a 40,000-direction outline at Roundness 0 from an oblique angle the crop fell short by pyramid 4.3%, diamond 3.5%, cube 1.1%, star 0.8%, eating the whole 4% margin (spikes and other angles push it past).
- Changed owner: `ferro-bounds.ts` (new `measureFerroObject` returns the raw extent; after the lattice, a per-edge hill climb (4 to 0.25 degree steps, 8 directions) moves from the best sample toward each frame edge and includes the true outline point; `getFerroObjectRect` applies margin/grid to it; `getFerroSilhouetteSamples` takes an optional direction set), product test "tight crop on base shapes" (6 sharp shapes + 24 seeded random rolls must reach the dense outline within 0.4%; it also asserts the old lattice-only path misses by more than 4%).
- User-visible result: after: 0.00% miss for every shape; 16 Randomize rolls in the :3002 preview never touch the canvas edge. Cost about 2 ms per crop evaluation.
- Verification: `tsc` clean; `npx vitest run src` 768 passed / 9 skipped. Playwright not run (laptop resources).
- Risks: Risk: the hill climb finds the nearest local extreme; a narrow feature far from every lattice sample could still be missed, but the dense-outline test covers all shapes and random rolls.

### ferro-029 — Randomize button

- Change ID: ferro-029
- Entry type: focused
- Request: "can we add a randomizer".
- Changed owner: new `ferro-randomize.ts` (`getFerroRandomValues(rng)`: curated ranges over base shape, blend, roundness, size, wobble, noise scale, lobes, droplets (30% of rolls), spikes (70% of rolls: amount, density, height, sharpness, softness, coverage, magnet, jitter) and a gentle orbit angle (azimuth ±35°, elevation -20..30°, Distance 1); shaped rolls keep wobble/lobes low so the shape reads), `ferro-sections.ts` (full-width Randomize action under the Ferrofluid presets), `app-composition.tsx` (one `controls.apply` labelled "Randomize", so Undo steps back), `ferro-params.ts` (`fluid.randomize`), inventory, pipeline target, acceptance row, product test (40 seeded rolls stay in range, vary shapes, never touch colour/background), browser case.
- Decision: Curated ranges instead of full slider ranges so every roll is a usable composition. Colour, finish, gloss, lights, background and audio are left alone, like the presets.
- User-visible result: two clicks in the :3002 preview gave a lumpy smooth form and then a spiky one from a new angle; no console errors.
- Verification: `tsc` clean; `npx vitest run src` 767 passed / 9 skipped. Playwright not run (laptop resources).
- Risks: Risk: a roll can land the spiky side facing away from the camera; roll again or orbit.

### ferro-028 — Base shapes for the Blob

- Change ID: ferro-028
- Entry type: focused
- Request: "instead of just relying on the sphere as the main shape i would like to add like maybe like a cube or triangle or some more weird shapes ... more variety to my outputs"; agreed list: Sphere, Cube, Pyramid, Diamond, Pill, Star plus Shape blend and Roundness.
- Changed owner: new `ferro-base-shape.ts` (one radial factor per shape: rounded polyhedra as 1/smooth-max over scaled face planes for cube, centroid-centred tetrahedron and a 1.25x tall octahedron; analytic capsule; puffy 5-point star in the camera-facing XY plane; CPU function, cached max factor and the matching GLSL), `ferro-shader.ts` (3 uniforms; the 0.8 core radius is multiplied by `ferroBaseShapeFactor(u)`; normals stay finite-difference), `ferro-scene.js` (uniforms), `ferro-bounds.ts` (silhouette uses the same factor; extent radius adds the shape's largest direction so the camera fit never crops), `ferro-params.ts` (`shape.base`, `shape.blend`, `shape.roundness`), `ferro-sections.ts` (Shape › Base select, Shape blend and Roundness; blend hidden for Sphere, roundness hidden for Sphere and Pill), pipeline targets, inventory (branch selector), acceptance rows, product test, browser cases.
- Decision: Only shapes every point of which can be reached in a straight line from the centre are possible on the radial blob (no torus/knot; those need their own mesh). Presets do not set the base shape, so Calm Blob / Half Spikes / Full Spikes combine with any shape; Pool ignores it.
- User-visible result: in the :3002 preview (Lobes 0, Wobble 0.1) each shape reads clearly (rounded cube, pyramid, diamond, pill, starfish star); Cube + Half Spikes shows spikes rising from the cube; no console errors.
- Verification: `tsc` clean; `npx vitest run src` 766 passed / 9 skipped (new `ferro.base-shape` check: options, fallback, cube corner > face, blend 0 = sphere, roundness pulls corners in, extent radius never below the sphere's). Playwright not run (laptop resources).
- Risks: Risk: with the default 5 lobes and 0.55 wobble the base shape is partly hidden; lower Lobes/Wobble for crisp shapes. Risk: very sharp corners (Roundness 0) can look faceted at Draft quality.

### ferro-027 — Flux V2 backdrop colour presets

- Change ID: ferro-027
- Entry type: focused
- Request: "I want to add these colors into like background presets that I can just click in" (Flux V2 palette: Lime Yellow D7FB41, Crayola Blue 3772FF, Brilliant Rose F037A4, Icy Aqua C5FFFD, Crimson Carrot FF4401, Periwinkle ADBDFF, Ink Black 01161E, White FFFFFF).
- Changed owner: `ferro-presets.ts` (`FERRO_BACKDROP_ACTIONS` replaced: White/Grey/Green/Black became the 8 Flux V2 colours), `ferro-sections.ts` (the backdrop `actions` control moved out of Look into a new `ferroBackdropSection`, "Backdrop › Presets"), `app-schema.ts` (Backdrop is the first product section, directly under runtime Settings where Background and Background color live), `app-composition.tsx` (a backdrop action now dispatches one `controls.apply` with the colour and `includeBackground: true`, one undo step), inventory (new `backdrop` section; Look no longer lists it), acceptance row (`actionCoverage` follows the action list), product test, browser case (clicks Crayola Blue).
- Decision: Its own section, not inside the product Background section, because the runtime folds that section into Setup only while it holds just the switch and colour (adding actions fails the "no separate Background section" export-layout rule). Exactly 8 actions because the actions control turns more than 4 rows of 2 into a dropdown. Clicking turns Background on because the default is off since ferro-024, so a colour alone would show nothing.
- User-visible result: 8 one-click colour buttons under Settings; clicking Crayola Blue switched Background on and set #3772FF in the live preview.
- Verification: `tsc` clean; `npx vitest run src` 104 files, 763 passed / 9 skipped; live check in the :3002 preview. Playwright not run (laptop resources).
- Risks: Risk: the old Grey/Spotify Green/near-black swatches are gone; Ink Black and White replace the neutrals.

### ferro-026 — Crop PNG export to the object

- Change ID: ferro-026
- Entry type: focused
- Request: "when i export png, the size its small in the 4k frame, can we have it big and cropped to the edges already" (Infinity, 16:9, 4K: a 4096x2304 transparent PNG with the spiky blob ~1/4 of the height).
- Changed owner: new `ferro-bounds.ts` (CPU twin of the blob/pool vertex displacement: simplex fbm, lobes, spike-tip heights, pool surface, droplet orbits; shared extent/fit/camera maths; projection to a tight rect with a 4% even margin, outward-rounded to a 1/160-frame grid), new `ferro-frame.ts` (exact-state product frame: tight crop when Crop to object is on in Blob/Pool, otherwise the full camera frame; the same function serves the provider, live canvas and export), `app-composition.tsx` (`scene.sceneBoundsProvider` returns that rect in both modes), `ferro-scene.js` (lobes, droplets and Blob/Pool camera now come from `ferro-bounds` so the crop cannot drift from what is drawn; `render(w, h, view)` frames the camera for the full frame and crops it with `setViewOffset`, so the object keeps its place and scale; the canvas follows the drawing buffer the browser actually grants), `ferro-export.ts` (renders the same window; supersample capped by a 30 MP drawing-buffer budget), `ferro-canvas.tsx` (renders the product rect as a window of the full frame), `ferro-params.ts` / `ferro-sections.ts` (Camera › Crop to object switch, default on), inventory, pipeline, acceptance row, product test, browser cases (`ferro.crop-to-object`; Infinity mode/export cases now expect the tight rect).
- Decision: The Toolcraft contract gives Infinity still export the union of product-frame and content bounds, and content bounds can only grow it, so the product rect itself is the crop (no post-processing of encoded bytes). The rect is the same in finite and Infinity modes: finite export still uses the saved artboard and looks unchanged, Infinity PNG becomes the tight crop at the selected long edge, and video keeps the saved artboard. The bounds are exact-state for the current time, camera and audio; the per-spike jitter and motion phase use their upper bound because they come from a GPU-side hash the CPU cannot reproduce exactly, and the live microphone uses its worst case. Melt/Thorns/Wrap (not reachable from the panel) keep the full frame.
- Root cause found on the way: very large WebGL drawing buffers are silently clamped by the browser (6070x6219 became 5690x5830) while the renderer keeps the requested viewport, which scaled and shifted the cropped export. Fixed by the 30 MP supersample budget plus matching the canvas to the granted buffer.
- User-visible result: with Background off in Infinity at 4K, Export PNG gives the object filling the image: `docs/screenshots/export-crop-full-spikes.png` and `export-crop-calm-blob.png` (dimensions and fill in Verification).
- Verification: `tsc` clean; focused Vitest (product checks incl. crop rect/supersample budget, schema, section inventory/selectors/cohesion, base coverage, performance gates) passed; focused Playwright with one worker 8/8 (`ferro.crop-to-object`, presets, `stage.orbit`, `canvas.infinity` with the tight rect in both modes, Infinity PNG export with separate finite 2048x1152 / Infinity crop sizes, Infinity video export unchanged, `export.includeBackground`). Real 4K exports, Infinity, Background off, decoded: Full Spikes 3400x4096, transparent corners, object bbox 2761x2936 = 81% x 72% of the frame (margins 297/517/342/643 px); Calm Blob 3998x4096, object 3671x3664 = 92% x 90% (margins 178/232/149/200 px); previously 4096x2304 with the object ~25% of the height. Also fixed two pre-existing e2e breakages: `product-ferro.spec.ts` threw on cases for rows removed in ferro-020/021 (now skipped), and the background-inclusion case assumed Background starts on (default off since ferro-024). Dev server :3002 reused, not stopped. No measured performance, no full suites.
- Risks: Risk: Full Spikes keeps a slightly larger margin than Calm Blob because spike jitter/motion are bounded, not exact. Risk: during playback in Infinity the product rect changes in grid steps as lobes/spikes move, resizing the preview canvas occasionally. Risk: code-health false positives on untyped JS unchanged; `verify:delivery` stays blocked.

### ferro-025 — Fix specks and seam lines on spiky surfaces

- Change ID: ferro-025
- Entry type: focused
- Request: "i see some imprefections on the fluid like this can u check and fix it" (small specks and a thin line on spiky blobs).
- Changed owner: `ferro-shader.ts` (`ferroBlobSpikes`: exact loop over every spike for counts up to 160; otherwise a symmetric 5x5 Fibonacci neighbourhood instead of the lopsided -1..+2 window, plus extra lookups across the atan seam and adjacent latitude bands with de-duplication; new `ferroSFCell` helper).
- Root cause: the spherical-Fibonacci inverse lookup missed neighbouring spikes (asymmetric neighbourhood, seam and band edges), so a spike skirt switched on/off abruptly, producing specks and a meridian seam. With spikes at 0 the surface was clean; with an exact brute-force loop the seam disappeared.
- User-visible result: spiky surfaces render without specks or seam lines; shapes unchanged otherwise.
- Verification: `tsc` clean; Vitest `src/app` passed; dev-server close-up checks of Full Spikes at density 40 and 250.
- Risks: Risk: the larger neighbourhood costs more vertex work at high spike counts (preview quality slider still applies).

### ferro-024 — Background off by default

- Change ID: ferro-024
- Entry type: focused
- Request: "also make the default with the background toggle off."
- Changed owner: `ferro-params.ts` (default `includeBackground` true → false).
- User-visible result: the app opens and resets with Background off, so PNG export is transparent by default.
- Verification: `tsc` clean; Vitest `src/app` 762 passed; dev-server check after Reset controls shows Background off.
- Risks: None.

### ferro-023 — Default look from the user's tuned settings

- Change ID: ferro-023
- Entry type: focused
- Request: "Yes, make default" (Gloss 0.35 and Softbox 0.44 from the user's exported settings).
- Changed owner: `ferro-params.ts` (defaults: gloss 0.55 → 0.35, keyLight 1 → 0.44).
- User-visible result: the app opens and resets to the softer, dimmer look the user tuned.
- Verification: `tsc` clean; Vitest `src/app` 762 passed, 9 skipped.
- Risks: None.

### ferro-022 — User-tuned Half Spikes and Full Spikes presets

- Change ID: ferro-022
- Entry type: focused
- Request: "About these two let's replace what we have on the on the app presets for the full spikes and half spikes" (exported settings `halfspikes.json` and `full spikes.json`).
- Changed owner: `ferro-presets.ts` (half and full presets now use the exported shape, spike and camera values), product test expectation.
- User-visible result: Half Spikes and Full Spikes reproduce the user's saved shapes. Look values (gloss 0.35, softbox 0.44) are not part of presets, matching the rule that presets change shape only.
- Verification: `tsc` clean; Vitest `src/app` passed.
- Risks: None.

### ferro-021 — Hide the Form dropdown

- Change ID: ferro-021
- Entry type: focused
- Request: "I want to hide that drop down because we have the presets down below so it's fine"
- Changed owner: `ferro-sections.ts` (Form select removed; blob/pool-only controls now always shown), `app-schema.ts` (Melt, Thorns, Wrap, Subject and Composite sections removed from the panel; `fluid.mode` declared as product-owned persistence/settings-transfer value so presets can still switch Blob/Pool), `app-control-inventory.ts`, `app-acceptance-data.ts` (rows for Form, melt/thorn/wrap sliders, subject and layer removed).
- User-visible result: Ferrofluid section shows only the presets (Calm Blob, Droplets, Half Spikes, Full Spikes, Spiky Pool), which still switch Blob/Pool. Melt, Thorns and Wrap code stays but is no longer reachable from the panel.
- Verification: `tsc` clean; Vitest `src/app` 762 passed, 9 skipped; dev-server check that Spiky Pool switches to the pool and Calm Blob back to the blob.
- Risks: Risk: Reset controls does not reset Form (it is no longer a control); applying a preset sets it. e2e steps for the removed rows remain in `product-ferro.spec.ts` but are no longer referenced by acceptance rows.

### ferro-020 — Hide Finish and Shape presets from the panel

- Change ID: ferro-020
- Entry type: focused
- Request: "the drop-down where we can select Chrome, irirdecent and Ferrofluid. I would like to remove that. Keep the functionality in the app, but the default is Ferrofluid and that's it. Same for the shape presets let's hide it"
- Changed owner: `ferro-sections.ts` (Finish and Shape presets controls removed from the panel; Fluid colour now always applicable), `app-control-inventory.ts`, `app-acceptance-data.ts` (rows ferro.finish / ferro.shape-presets removed), `ferro-pipeline.ts`, `ferro-product.test.ts` (standalone check that Finish defaults to Ferrofluid and shape presets stay in code), `e2e/product-ferro.spec.ts` (finish/shape-preset steps removed; scribble prepare uses Form › Thorns + Wrap slider).
- User-visible result: no Finish dropdown and no Shape presets row; everything renders as Ferrofluid. Chrome/Iridescent and the shape preset values remain in code for later.
- Verification: `tsc` clean; Vitest `src/app` 796 passed, 9 skipped. Browser suite not run.
- Risks: None.

### ferro-019 — Global finish switch; chrome Wrap preset removed

- Change ID: ferro-019
- Entry type: focused
- Request: "I don't want the normal Chrome wrap" then "can we have an option that is global on the whole app that we can switch from Chrome to Ferrofluid?"
- Changed owner: `ferro-presets.ts` (chrome `wrap` preset removed, ferrofluid wrap preset labelled "Wrap", no preset sets Finish any more), `app-schema.ts` (Look section moved directly under Ferrofluid so Finish sits at the top), acceptance action coverage, product test.
- User-visible result: Finish (Ferrofluid / Chrome / Iridescent) is one global switch near the top of the panel; presets change shape only and keep the chosen finish.
- Verification: `tsc` clean; focused Vitest product, schema, control-order and section tests passed.
- Risks: None.

### ferro-018 — Subject image kept showing the previous upload

- Change ID: ferro-018
- Entry type: focused
- Request: "I'm trying to add an image here but as you see it's probably caching the other image and not sure why."
- Changed owner: `ferro-subject.ts` (decode cache keyed by asset + transform + presentation URL; `getFerroSubjectLoadKey`), `ferro-canvas.tsx` (load/ready check use the URL-aware key), `ferro-media.ts` (newest matching subject asset wins).
- User-visible result: replacing the Wrap subject image shows the new image instead of the previously uploaded one.
- Verification: `tsc` clean; focused Vitest `src/app/ferro/ferro-product.test.ts` 88 passed. Not reproduced with a real two-file upload in the agent browser.
- Risks: Risk: if the runtime reuses the same presentation URL for a replaced asset, the stale decode could persist; a page refresh clears it.

### ferro-001 — First product delivery

- Change ID: ferro-001
- Request: Build a standalone Toolcraft app "Ferrofluid Lab": a 3D black ferrofluid object with sliders; calm smooth morphing blob (refs 5, 7, 8, 9) and reactive rhythmic spikes optionally on one magnet side (refs 6, 10); Blob and Pool forms; shape, droplets, spikes, audio (file, mic, beat), 3D orbit, look, presets, PNG and video export. Follow-up from the user: no frame around the view and never crop the object; be gentle with laptop CPU/RAM.
- Task type: first product delivery (new multi-capability product, custom renderer).
- User-visible result: a frameless (Infinity by default) canvas with an auto-fitted 3D ferrofluid; Ferrofluid, Shape, Droplets, Spikes, Audio, Camera and Look sections; five presets; Export PNG (transparent when Background is off) and Export MP4/WebM.
- Source/reference checked: user reference stills 5, 6, 7, 8, 9, 10 (static images, composition and material only); the 21st.dev component was explicitly rejected; robert-leitl/ferrofluid noted as audio-reactive inspiration only (no code reused).
- Reference inputs: None (no video, GIF or frame-sequence motion references were supplied; the six stills are visual references only).
- Docs/contracts read: AGENTS.md, workflow.md, core/runtime-boundary.md, assembly-workflow.md, core/development-files.md, core/control-selection.md, core/layout.md, core/performance.md, core/timeline-animation.md, core/setup-export.md, core/media-upload.md, decision-contract.md, schema-reference.md, component-rules.md, renderer-technique.md, performance.md, acceptance-testing.md.
- Contract rules applied: runtime-shell-required, canvas-no-app-ui, canvas-surface-preserved, infinity-canvas-scene-bounds, interaction-surface-ownership, controls-section-inventory-required, output-export-required, renderer-technique-inventory, renderer-gpu-provider (Three.js WebGL provider), renderer-view-interaction (orbit), timeline-mode-choice (playback), acceptance-product-observable, performance-coverage-levels, persistence-policy-explicit.
- View interaction intent: orbit. Target `view.orbit` (orientationGizmo pose = camera position/up looking at the object). Source: the user asked for "3d control". Direct drag on the fluid and the runtime gizmo write the same pose; wheel zoom stays canvas zoom.
- Interaction ownership: canvas owns orbit (`fluid-orbit`), viewport pan and zoom; the panel owns every numeric/selector property (`fluid-properties`, global scope). No operation is mirrored.
- Decision: Three.js MeshPhysicalMaterial (clearcoat) with vertex displacement injected through onBeforeCompile: loop-periodic simplex fbm + wandering metaball lobes + spikes on an inverse-spherical-Fibonacci lattice (blob) or hex lattice (pool), finite-difference normals, PMREM studio environment (softbox key, top strip, fill, coloured rim cards). Satellite droplets are an InstancedMesh. Audio file is decoded and FFT-analysed offline into a 60 fps band envelope so preview and every exported frame agree; mic is live preview only; Beat is a deterministic pulse with whole beats per loop. Camera auto-fits the worst-case extent (incl. audio growth, spikes and droplet orbits) so nothing is clipped at any aspect. Canvas defaults to Infinity (frameless). Preview quality (Draft/Balanced/High, default Balanced) scales preview pixels and mesh density; export always renders at full quality (2x supersampled up to 4K).
- Alternatives rejected: SDF raymarching (spikes are not Lipschitz, too costly at retina sizes on a laptop); runtime Resolution scale (defaults to 2x backing, too heavy for the user's laptop, replaced by the product Preview quality control); a separate object-rotation slider pair (forbidden substitute for the orientation gizmo; drag-to-rotate covers it); depth of field (cost and alpha compositing issues; out of scope for this delivery); productMode for Blob/Pool (the user never asked for application modes explicitly; Form is an ordinary branch selector).
- State/output mapping: all `shape.*`, `spikes.*`, `droplets.*`, `audio.*`, `view.*`, `look.*` values → `readFerroParams` → shader uniforms/material/environment in `FerroScene.update`; timeline time → `getFerroLoopClock` (runtime loop progress) → uPhase; uploaded `audio.file` media → envelope → bass/mids/level drive; presets/backdrop actions → `controls.apply` / `controls.setValue` via `onPanelAction`; `export.includeBackground` + `appearance.background` → runtime background; export → `ferroExportRenderer` (offscreen retained FerroScene → drawImage into runtime context).
- Implementation notes: the Three.js scene lives in `ferro-scene.js` + typed `ferro-scene.d.ts`, importing Three through `three-untyped.js/.d.ts`, because the protected code-health/product-boundary type walker recurses forever on Three's `Object3D.children: Object3D[]` graph and crashes with "Maximum call stack size exceeded". Export renders into an `OffscreenCanvas`; the uploaded track plays through Web Audio (`FerroTrackPlayer`) instead of an `<audio>` element; audio analysis uses plain `number[]` arrays (typed arrays exhausted the boundary walker).
- Verification: see Verification section below for actual results.
- Risks: see Risks section.

### ferro-017 — Remove dark "+" reflections from chrome

- Change ID: ferro-017
- Entry type: focused
- Request: Coordinator: chrome Wrap bodies in `wrap.png` / `wrap-45.png` show small dark "+" / cross marks; find the cause systematically and make the reflections smooth continuous bands.
- Root cause: reproduced by zooming the middle front crossing of `wrap.png`: the mark is a mirror image of two thin dark band cards in the bright Chrome/Iridescent studio (`buildChromeStudioScene`) that cross each other in front of the subject (horizontal 34x2.2 at y -1.5, vertical 2.6x22 at x -5). Convex chrome reflects the crossing as a small "+". Not a mesh normal/seam issue (the ferrofluid studio render of the same mesh has no mark).
- Changed owner: `ferro-scene.js` (chrome studio dark bands no longer cross: front and back bands are horizontal only and wider/softer; the vertical bands moved to the sides, outside the horizontal bands' angular span).
- User-visible result: re-exported `docs/screenshots/wrap.png`, `wrap-45.png` and, because the studio changed, `chrome-melt-scatter.png` and `iridescent-melt-scatter.png` (+ `ui-*`); zoomed check of the same region shows continuous bands.
- Verification: `tsc` clean; focused Vitest (product checks, schema) 91 passed; focused Playwright (Finish, shape presets) 2/2 with one worker; visual before/after crop via the coordinator's dev server on :3002 (left running). No measured performance, no full suites.
- Risks: Risk: chrome highlights are distributed slightly differently than in ferro-016 (bands moved); other chrome screenshots taken earlier are not re-exported except the two melt-scatter ones. Risk: code-health false positives on untyped JS unchanged; `verify:delivery` stays blocked.

### ferro-016 — Bolder Wrap toward ref 16

- Change ID: ferro-016
- Entry type: focused
- Request: Coordinator review of ferro-015: mechanics good; visually too thin and sparse (five small separate S-squiggles mostly hidden behind the subject). Wider and bolder (radius ~1.6–2x the subject half-width, tails to the frame edges, ~85–90% of the 4:5 height), 2–3x thicker bodies with big swells narrowing into whip tails, fewer tiny spikes and more large flame hooks (some ending in drops), tiers connected into one climbing structure, 2–3+ big front crossings; add a 4:5 export.
- Changed owner: `ferro-shapes.js` (`buildWrapGeometry` rewritten: one continuous helix split into overlapping strokes (28% overlap) so each tail flows past the next tier; fat bodies (`sin^1.25` profile with 2–3 big swells) narrowing into whip tails that flick out of the column, 40% ending in drops; 2–4 large flame hooks per stroke sweeping outward and upward, curling back at the tip, 35% ending in drops; teardrop drips via shared `withDrop`), `ferro-scene.js` (Wrap fit: 92% height / 98% width with a shallow depth box so tails may reach the frame edges; smaller tip droplets), `ferro-params.ts` / `ferro-presets.ts` (defaults Height 5.4, Width 1.25, Turns 1.05, Thickness 0.3 (range 0.08–0.55), Gap 0.75, Barbs 0.75).
- User-visible result: re-exported `docs/screenshots/wrap.png`, `wrap-ferro.png`, `wrap-front.png`, `wrap-back.png`, `wrap-subject.png` and new 4:5 `wrap-45.png` (+ `ui-*`); in 4:5 the column fills ~88% of the height with tails reaching the side edges; Front now holds four large crossings.
- Verification: `tsc` clean; focused Vitest (product checks, schema, section inventory/cohesion/selectors, base coverage, performance gates, media upload) 152 passed; focused Playwright with one worker 7/7 (wrap height/turns/barbs/thickness, Layer, subject upload/rotate/flip/remove, shape presets); visual checks via the coordinator's dev server on :3002 (left running), no console or shader errors. No measured performance, no full suites.
- Risks: Risk: with tails allowed to reach the frame edges, extreme Width/Barbs values can touch the side edges. Risk: code-health false positives on untyped JS unchanged; `verify:delivery` stays blocked.

### ferro-015 — Wrap form: tribal column around a subject, front/back layers

- Change ID: ferro-015
- Entry type: focused
- Request: User (via coordinator): "I would like to develop one effect that is similar to this. Like the shape, it's kind of... we can place something in the middle, for example, and we have the things going around, you know?" (ref 16 = ref 12; shape effect only, not the person/brand). Build a Wrap effect: tall column of tribal tendrils around an empty centre; an uploaded subject at the centre with correct 3D occlusion; front/back transparent layers for compositing.
- Reference inputs: ref 16 (static still, shape/composition only).
- Changed owner: `ferro-shapes.js` (`buildWrapGeometry`: one long S-curved ribbon per tier sweeping around the vertical axis, radius swinging between the open centre (Gap) and full Width, flattened ribbon cross-section via `appendTube` flatten, short swells, needle tips with outward hooked tails, swept-back barbs, teardrop drips; recentred vertically only so the axis stays on the subject), `ferro-scene.js` (Wrap mode, tip droplets, symmetric column fit incl. subject, camera-facing transparent subject plane drawn after the opaque strokes so front strokes occlude it and it hides the back strokes, Layer = one clipping plane through the centre facing the camera on stroke/droplet materials, subject hidden in Front/Back), new `ferro-subject.ts` (decode once, bake the runtime rotate/flip transform into a capped 2048px canvas, shared by preview and export, only latest kept), `ferro-media.ts` (subject asset reader), `ferro-canvas.tsx` / `ferro-export.ts` (subject wiring, `data-ferro-subject` / `data-ferro-layer`), `ferro-params.ts`, `ferro-sections.ts` (Form becomes a select — five options exceed the segmented budget; new Wrap section: Height, Width, Tiers, Turns, Barbs, Drips, Droplets, Thickness, Gap, Seed; Subject section: image fileDrop; Composite section: Subject size, Layer All/Front/Back), `ferro-presets.ts` (Wrap = Chrome, Wrap Ferro = ferrofluid), `app-schema.ts`, inventory, pipeline targets, acceptance rows (incl. media-lifecycle with rotate/flip/transform-output), product tests, browser cases.
- Decision: Layer is a selector that preview and PNG/video export both follow (the export contract has one PNG action); empty subject shows nothing (no placeholder).
- User-visible result: `docs/screenshots/wrap.png`, `wrap-ferro.png`, `wrap-front.png`, `wrap-back.png`, `wrap-subject.png` (neutral test cut-out drawn for the screenshot only) + `ui-*`.
- Verification: `tsc` clean; focused Vitest (product checks incl. subject transform/layer, schema, section inventory/cohesion/selectors/applicability, media upload, labels, order, base coverage, performance gates) 167 passed; focused Playwright with one worker 12/12 (Form select, wrap height/tiers/barbs/droplets/seed/subject size, Layer, subject upload + 90° + Flip H + remove, melt pieces, thorn wrap, shape presets; subject test fixed for the runtime's accessible button names and re-run). Visual checks through the coordinator's dev server on :3002 (left running); no shader or console errors in any export. No measured performance, no full suites.
- Risks: Risk: the Front/Back split is a plane cut through the centre, so strokes crossing it are cut open at the seam (they line up exactly when the layers are stacked). Risk: the column is about 1.3x taller than wide at the defaults including tails and barbs; Height/Width adjust it. Risk: the subject plane is a flat billboard, so orbiting far off-axis shows it as a card. Risk: code-health false positives on untyped JS unchanged; `verify:delivery` stays blocked.

### ferro-014 — Thorn Swirl restored; ferro-013 swirl kept as Thorn Scribble

- Change ID: ferro-014
- Entry type: focused
- Request: User (via coordinator): "Yeah, I feel like the thorn swirl that we had before, that it was better, I guess." Restore the ferro-012 Thorn Swirl (thick strokes looping 1–1.5 turns around the open centre); keep the rest of ferro-013; keep the ferro-013 swirl as an extra "Thorn Scribble" preset if cheap.
- Changed owner: `ferro-shapes.js` (new `scribble` input: 0 reproduces the ferro-012 loops exactly, 1 gives the ferro-013 thin, tilted, drifting strokes with short swells and more barbs; swell randoms moved to a per-stroke side stream so Burst and Swirl keep their shapes), `ferro-params.ts` / `ferro-sections.ts` (Thorns › Scribble slider 0–1, default 0, Thorns only), `ferro-scene.js` (shape key and builder input), `ferro-presets.ts` (Thorn Swirl and Thorn Burst set Scribble 0; new Thorn Scribble = Thorn Swirl with Scribble 1), inventory, pipeline target, acceptance row and preset coverage, product test, browser case.
- User-visible result: Thorn Swirl looks as in ferro-012 again; new Thorn Scribble preset and Scribble slider. Re-exported `docs/screenshots/thorn-swirl.png`, new `thorn-scribble.png` (+ `ui-*`). Thorn Burst verified pixel-identical to `thorns.png`.
- Verification: `tsc` clean; focused Vitest (product checks, schema, section inventory/cohesion/selectors/applicability, worklog, base coverage, performance gates) 216 passed; focused Playwright (thorn wrap, thorn scribble, shape presets) 3/3 passed with one worker; visual check via the coordinator's dev server on :3002 (left running). No measured performance, no full suites.
- Risks: Risk: Scribble only changes wrapped strokes, so at Wrap 0 (Thorn Burst) it has no visible effect. Risk: code-health false positives on untyped JS unchanged; `verify:delivery` stays blocked.

### ferro-013 — Bright chrome studio, visible iridescence, thin Thorn Swirl, smooth Melt

- Change ID: ferro-013
- Entry type: focused
- Request: Coordinator review of ferro-012: Chrome/Iridescent read dark grey (want bright product-chrome banding and a clear thin-film rainbow, refs 11/13/14/15); Thorn Swirl reads as thick uniform rings (want thin strokes with short swells, more barbs, less circular looping, ref 12); Melt Piece/Drip show facets/creases on the top surface.
- Changed owner: `ferro-scene.js` (separate bright PMREM studio for Chrome/Iridescent: light sweep, big soft white cards, dark bands, environment key includes the finish group; Iridescent base #B2AEBE, IOR 2.0, film 200–640 nm), `ferro-shader.ts` (`ferroFragmentFilm` varies the film thickness with the view-space normal so curved forms show blue/purple/orange bands; compiled only with iridescence; applied to body, droplet and shape materials), `ferro-shapes.js` (Melt: the dome term is gaussian-blurred on the grid and normals come from the smoothed height grid, finer cells; Thorn Swirl: thin base radius with 2–3 short swells per stroke, ~1.8x barbs, elliptical tilted loops with per-stroke centre offset and vertical drift, drawn from a side random stream so Thorn Burst is unchanged — verified pixel-identical).
- User-visible result: re-exported `docs/screenshots/melt.png`, `melt-scatter.png`, `drip.png`, `thorn-swirl.png`, `chrome-melt-scatter.png`, `iridescent-melt-scatter.png` (+ `ui-*`). `thorns.png` unchanged.
- Verification: `tsc` clean; focused Vitest (product checks, schema, section inventory/cohesion/selectors/applicability, worklog, base coverage, performance gates) 215 passed; focused Playwright (melt drips/pieces, thorn side thorns/wrap, Finish, shape presets) 6/6 passed with one worker; no shader errors in any export; visual checks via the coordinator's dev server on :3002 (left running). No measured performance, no full suites.
- Risks: Risk: Iridescent uses a darker metal base so the film colours read; it is less bright than Chrome. Risk: Thorn Swirl is compact (about 70% of frame height) and its strokes overlap densely near the core. Risk: code-health false positives on untyped JS unchanged; `verify:delivery` stays blocked.

### ferro-012 — Puffy abstract Melt, Iridescent finish, longer Thorns

- Change ID: ferro-012
- Entry type: focused
- Request: "the melt shapes are weird i wanted something more in line with this, more like abstract shapes" (refs 13, 14, 15: Y2K puffy liquid-chrome stickers: beans, commas, boomerangs, pebbles, drips with round ends, branching splats with bulbs, squiggles, tiny droplets; mostly no holes). Coordinator follow-up on Thorns: strokes 3–4x longer with more bends, thicker, overlapping/crossing; Thorn Swirl as continuous loops of 1–1.5 turns around an open centre.
- Changed owner: `ferro-shapes.js` (Melt rewritten: 2D signed-distance field from a smooth union of tapered capsules per shape type, inflated into a pillowy front/back mesh with snapped contours, a smooth rim-plus-dome height profile and wide finite-difference normals; MarchingCubes removed; scatter places 1–12 size-varied pieces with the smallest as a droplet. Thorns: burst strokes ~4–6x the old length with 1.6–2.8 large S-bends, bodies scaled up with stroke length, more and longer swept-back barbs; swirl strokes loop 1–1.5 turns in a camera-facing ring while depth and radius undulate so strokes cross in front of and behind each other), `ferro-shader.ts` (satin clearcoat tweak guarded by `USE_CLEARCOAT`; it failed to compile when Chrome/Iridescent drop the clearcoat layer), `ferro-scene.js` (Iridescent finish = chrome + thin-film iridescence; melt shape key includes arms/arm length/bulbiness/drips), `ferro-params.ts`, `ferro-sections.ts` (Melt: Arms, Arm length, Bulbiness, Drips, Puffiness, Irregularity, Holes (default 0), Hole size, Pieces 1–12, Seed; Finish: Ferrofluid/Chrome/Iridescent), `ferro-presets.ts` (Melt Piece, Melt Scatter 12 pieces, new Drip; Thorn Burst 5 strokes, thicker), inventory, acceptance rows, pipeline targets, product tests and browser cases. Deleted `three-addons-untyped.js/.d.ts`.
- User-visible result: re-exported `docs/screenshots/melt.png`, `melt-scatter.png`, `drip.png`, `thorns.png`, `thorn-swirl.png`, `chrome-melt-scatter.png`, `iridescent-melt-scatter.png` (+ `ui-*`).
- Verification: `tsc` clean; focused Vitest (product checks, schema, section inventory/cohesion/selectors/applicability, worklog, base coverage, performance gates) 215 passed; focused Playwright (Form, melt arms/arm length/bulbiness/drips/pieces, thorn strokes/curl/side thorns/wrap, Finish, shape presets) 12/12 passed with one worker; no shader errors in the Chrome/Iridescent exports after the clearcoat guard; visual checks via the coordinator's dev server on :3002 (left running). No measured performance, no full suites.
- Risks: Risk: Chrome and Iridescent read dark because the studio environment is dark (ferro-003/004), so the iridescent tint is subtle. Risk: Melt rebuilds on the CPU per slider value (a 12-piece scatter takes roughly 100 ms). Risk: code-health false positives on untyped JS remain (`ferro-shapes.js`, orbit spread, `ferro-scene.js` DataTexture); `verify:delivery` stays blocked.

### ferro-011 — Melt and Thorns refinement toward refs 11 and 12

- Change ID: ferro-011
- Entry type: focused
- Request: Coordinator review of the Melt/Thorns screenshots: thorn presets fill ~75–85% of the frame with long sweeping strokes, needle tips at both ends, hooked tips, curved swept-back barbs; Thorn Swirl as loose wrapping strokes with an open centre; Thorn Burst as an asymmetric splash; Melt Piece ~70% fill; Melt Scatter with strongly varied sizes, mostly 0–1 holes, lopsided outlines, softer arms and more space; plus a Chrome Melt Scatter screenshot.
- Changed owner: `ferro-shapes.js` (strokes integrate a continuously varying curvature with hooks at both ends; Burst radiates from an off-centre origin; Swirl wraps the same sweeping strokes onto vertical cylinders of different radii; concave needle taper at both ends; rose-thorn barbs swept back along the stroke at 30–55°; melt outlines with random harmonics and aspect, soft multi-ball arms, size-varied rejection-sampled scatter with large pieces toward the edges and 40/40/20 hole mix), `ferro-scene.js` (thorn fill 1.3 / melt fill 1.16 of the frame-fill target, smaller tip droplets, less droplet padding), `ferro-presets.ts` (Thorn Burst 6 strokes; Thorn Swirl 4 strokes, lower camera; Melt Scatter thicker, more irregular, Distance 0.85 so the large pieces can bleed off the edges).
- User-visible result: re-exported `docs/screenshots/melt.png`, `melt-scatter.png`, `thorns.png`, `thorn-swirl.png` (+ `ui-*`) and new `chrome-melt-scatter.png`.
- Verification: `tsc` clean; focused Vitest (product checks, schema, base coverage, performance gates) 91 passed; focused Playwright (shape presets, Finish, melt pieces/irregularity, thorn strokes/wrap/side thorns/curl) 8/8 passed; visual checks through the coordinator's dev server on :3002 (left running). No measured performance, no full suites.
- Risks: Risk: Thorn Swirl reads as loose sweeping strokes around the column but not yet as many strokes crossing in front of and behind a figure as densely as ref 12. Risk: Chrome looks dark because the studio environment is dark (ferro-003/004). Risk: code-health now reports 36 findings in `ferro-shapes.js` (same untyped-JS false-positive class as before; `verify:delivery` was already blocked).

### ferro-010 — Melt and Thorns shape families

- Change ID: ferro-010
- Entry type: focused
- Request: "Can we have some presets or something in the app that can do this kind of stuff? i mean the shapes only" (refs 11: melted liquid-metal pieces with holes; 12: swirling tribal thorn tendrils).
- Changed owner: new `ferro-shapes.js` (seeded CPU geometry: Melt = MarchingCubes metaball ring/figure-eight/cluster per piece, flattened, 1-8 scattered pieces; Thorns = parallel-transport tapered tubes along blended free S-curve / vertical swirl paths, side thorns, tip list), `three-addons-untyped.js/.d.ts` (MarchingCubes shim), `ferro-scene.js` (shape mesh + "shape" material that wobbles along normals with the loop and pulses with audio, rebuild only on shape-key change, thorn droplets near tips, Chrome finish, projected bounding-box auto-fit for the new forms, rotation-safe box when Auto-rotate is on), `ferro-shader.ts` (`ferroShapeBeginVertex`), `ferro-params.ts`, `ferro-sections.ts` (Form adds Melt/Thorns; Melt and Thorns sections; spike controls now apply to Blob/Pool only; Look gets Finish select, Fluid colour only for Ferrofluid), `ferro-presets.ts` (Shape presets: Melt Piece, Melt Scatter, Thorn Burst, Thorn Swirl — labels avoid clashing with the Form buttons), inventory (Melt/Thorns are workflow stages of the Ferrofluid form entity), acceptance rows, pipeline targets, product tests, browser cases.
- User-visible result: four new shape presets and two new forms with their own controls; screenshots `docs/screenshots/melt.png`, `melt-scatter.png`, `thorns.png`, `thorn-swirl.png` (+ `ui-*.png`).
- Verification: `tsc` clean; focused Vitest (product checks, schema, base coverage, performance gates, section cohesion/workflow, labels, segmented fit, applicability) 115 passed; focused Playwright (Form incl. Melt/Thorns, shape presets, Finish, melt holes/pieces/thickness, thorn strokes/wrap/droplets, spike amount) 11/11 passed against Playwright's own test server; visual checks via the coordinator's dev server on :3002 (not stopped). No measured performance, no full suites.
- Risks: Risk: the code-health boundary walker now also flags `ferro-shapes.js` (values from untyped Three/MarchingCubes objects and typed arrays read as unknown DOM capability) and `ferro-scene.js:162` (DataTexture shadow from ferro-004); like the orbit-handler finding these are checker false positives on untyped JS and keep `verify:delivery` blocked. Risk: Melt pieces are built on the CPU, so dragging Holes/Pieces/Irregularity/Seed rebuilds the mesh per value (tens of ms each).

### ferro-009 — Spike finish on the Softness slider

- Change ID: ferro-009
- Entry type: focused
- Request: "let's add the spike gloss slider. Or instead of that, is there any slider on the app already that can make that instead of creating a new slider?"
- Changed owner: `ferro-shader.ts` (satin strength scales with `uSpikeSoft`: clearcoat roughness +0.14 and clearcoat down to 40% at Softness 1, none at 0), `ferro-sections.ts` (Softness description).
- User-visible result: the existing Spikes › Softness slider now also sets the spike finish: 0 gives sharp glossy spikes, 1 gives soft rounded satin spikes. No new control.
- Verification: `tsc` clean; focused Vitest (product checks, schema); visual check of Full Spikes at Softness 0 and 1 in the dev server.
- Risks: Risk: shape softness and finish are now coupled; a separate Spike gloss control would be needed to decouple them.

### ferro-008 — Satin spikes

- Change ID: ferro-008
- Entry type: focused
- Request: "spcially on the spikes" (spikes still read too glossy compared with the Flora renders).
- Changed owner: `ferro-shader.ts` (vertex passes normalised spike height as `vFerroSpike`; new `ferroFragmentSatin` raises clearcoat roughness by 0.08 and scales clearcoat to 60% on spike surfaces), `ferro-scene.js` (hooks the satin pass after `lights_physical_fragment`, droplets get `vFerroSpike = 0`, program cache keys v2).
- User-visible result: spikes read as dark satin liquid instead of glittering facets; the smooth body keeps its gloss, so Half Spikes shows a glossy side and a softer spiky side.
- Verification: `tsc` clean; focused Vitest `src/app/ferro/ferro-product.test.ts`; visual check of Full Spikes and Half Spikes in the dev server. Console showed only HMR unmount errors from hot reloads, not from the shader.
- Risks: None.

### ferro-007 — Less glossy default

- Change ID: ferro-007
- Entry type: focused
- Request: "it feels too much glossy ... in my app than it is on the Flora generation"
- Changed owner: `ferro-params.ts` (default Gloss 0.85 → 0.55).
- User-visible result: softer, satin-like highlights with broad gradients instead of mirror-sharp softbox reflections; presets keep the user's Gloss.
- Verification: focused Vitest `src/app/ferro/ferro-product.test.ts`; visual check after Reset controls in the dev server.
- Risks: None.

### ferro-006 — Default blob shape closer to the Flora calm blob

- Change ID: ferro-006
- Entry type: focused
- Request: The default/reset blob did not look like the Flora generations (too round and too big in frame).
- Changed owner: `ferro-scene.js` (lobes arranged around the view plane with less wander, `FERRO_LOBE_AMPLITUDE` 0.72, `FERRO_FRAME_FILL` 0.66), `ferro-shader.ts` (base radius 0.8, narrower lobe falloff 0.16), `ferro-presets.ts` (Droplets: spread 2.1, size 0.13).
- User-visible result: the default blob is a lumpy sculptural form with rounded arms and a pinched dent, framed with breathing room; Droplets shows separate drops floating clear of the body.
- Verification: `tsc` clean; focused Vitest `src/app/ferro/ferro-product.test.ts`; visual check of default, Calm Blob and Droplets in the dev server.
- Risks: Risk: the extent estimate is conservative, so lobed shapes sit a little smaller than the fill target.

### ferro-005 — Remove floor shadow

- Change ID: ferro-005
- Entry type: focused
- Request: "I don't want that like shadow thing under the shape"
- Changed owner: `ferro-scene.js` (floor shadow always hidden).
- User-visible result: no shadow under the blob; the rest of the ferro-004 look is unchanged.
- Verification: visual check in the dev server.
- Risks: None.

### ferro-004 — Product-shot look matched to the Flora renders

- Change ID: ferro-004
- Entry type: focused
- Request: Make the app's default look match the ferrofluid images generated in Flora (soft studio product shot).
- Changed owner: `ferro-scene.js` (studio environment: bright ceiling + large diffused overhead and front-left softboxes, wider PMREM blur, softer clearcoat mapping; new camera-facing soft floor shadow in Blob mode that hides when Background is off), `three-untyped.d.ts` (DataTexture, RGBAFormat), `ferro-params.ts` (`includeBackground` passed to the renderer; defaults: warm off-white background #F2EEEA, rim intensity 0.35), `ferro-presets.ts` (White backdrop #F2EEEA), product test, acceptance fixture label and e2e expected background updated.
- User-visible result: deep black liquid with broad soft highlights and a thin light edge, on a warm off-white backdrop with a soft shadow below, close to the Flora reference renders.
- Verification: `tsc` clean; focused Vitest `src/app/ferro/ferro-product.test.ts` 53 passed; visual check on Calm Blob and Half Spikes in the dev server. No browser suite, no measured performance.
- Risks: Risk: the floor shadow uses an estimated body radius, so very lumpy or droplet-heavy settings may place it a little high or low.

### ferro-003 — Deeper black, crisper highlights

- Change ID: ferro-003
- Entry type: focused
- Request: Compared with the Flora AI renders, the tool's ferrofluid looked washed with too much white/grey reflection; make it read as deep black with crisp softbox highlights.
- Changed owner: `ferro-scene.js` (dark studio sweep for the PMREM environment, brighter softbox cards, base layer specular 0.12 / roughness 0.35 / metalness 0, gloss mapping retuned so the clearcoat carries the highlights).
- User-visible result: Calm Blob and Full Spikes render jet black with a few bright white softbox highlights instead of a silvery grey sheen.
- Verification: focused Vitest `src/app/ferro/ferro-product.test.ts` 53 passed; visual check in the dev server on Calm Blob and Full Spikes. No browser suite, no measured performance.
- Risks: Risk: Studio light now has a stronger effect on highlight brightness; very low Gloss looks darker than before.

### ferro-002 — Framing, liquid spikes and calm shape refinement

- Change ID: ferro-002
- Entry type: focused
- Request: Fit the object tighter (~70–75% of the shorter frame side, no crop, audio headroom only when Audio is on, Distance still moves closer/further); make spikes read as liquid (smooth concave fillets merging into neighbours, slightly rounded tips, shrinking to nothing at the coverage edge) with a new Softness slider and fewer/fatter spikes in Full Spikes and Spiky Pool; make Calm Blob a smooth sculptural form with big lobes and dents, and Droplets show merging bumps plus a few floating droplets.
- Changed owner: `ferro-scene.js` (extent estimate, `FERRO_FRAME_FILL` 0.82, Distance is now a framing multiplier 0.5–2.5 with 1 = auto-fit, dent lobes), `ferro-shader.ts` (rounded-tip exponential spike profile, polynomial smooth-max over a 4x4 Fibonacci / 2x3x3 hex neighbourhood, wider lobes), `ferro-params.ts`/`ferro-sections.ts` (Softness `spikes.softness`, calmer defaults: noise scale 0.55, detail 1, wobble 0.55, 5 lobes, density 240), `ferro-presets.ts`, inventory, acceptance row, pipeline drag targets, product tests.
- User-visible result: objects fill roughly two thirds of the frame height by default (droplet orbits and spikes included, never cropped at Distance 1); spikes rise from smooth merged bases; Calm Blob is a smooth lumpy form with a dent; Spiky Pool shows fat liquid spikes over the whole puddle. Screenshots in `docs/screenshots/` and the cover were re-exported.
- Verification: `tsc` clean; focused Vitest (product checks, schema, base coverage, performance gates, worklog) 76 passed; focused Playwright (softness, sharpness, density, amount, distance, field of view, size, lobes, noise scale, presets, form, orbit gizmo, PNG export, MP4 export) 14/14 passed; code health unchanged (only the known orbit-handler spread finding). No measured performance, no full suite.
- Risks: Risk: the auto-fit uses a conservative extent estimate, so very lumpy settings can still leave extra margin; Distance below 1 can crop by design.

## Decisions

### Renderer

- Decision: Custom Three.js WebGL renderer (preview canvas + retained offscreen export renderer), registered as pipeline `ferrofluid-lab-three-v1` with passes preview-scene, preview-render, export-scene, export-render.
- Reason: Glossy displaced 3D surface with physically based reflections needs a GPU mesh renderer; all passes are stateless render passes, so WebGL/Three is sufficient.
- Evidence: `src/app/ferro/ferro-scene.ts`, `ferro-shader.ts`, `ferro-pipeline.ts`, `app-performance.ts` rendererTechnique (gpu provider `three`).

### View Interaction

- Decision: orbit on target `view.orbit`.
- Reason: the user asked for 3D control; the object is a visible editable 3D scene.
- Evidence: `appProductReadiness.viewInteraction`, `useToolcraftModelOrbitInteraction` on the canvas host with a projected-radius hit test.
- Mode: orbit. Source: user request. Alternatives: fixed camera rejected (no authority). Targets: `view.orbit`.

### Interaction Ownership

- Decision: canvas owns orbit, pan and zoom; panel owns properties.
- Reason: spatial gestures need direct feedback; numeric properties need precise, discoverable entry and must not clutter key-visual output.
- Evidence: `appProductReadiness.interactionOwnership`.

### Timeline

- Decision: playback timeline, default 4 s seamless forward loop.
- Reason: product animation (morph, droplets, beat, spin) and video export require the top timeline; every motion uses whole cycles per loop.
- Evidence: `timelineModule({ mode: "playback", defaultDurationSeconds: 4 })`, `getToolcraftTimelineLoopProgress`.

### Layers

- Decision: no Layers.
- Reason: no layer workflow was requested.
- Evidence: no `layersModule()`.

### Controls

- Decision: sections Ferrofluid (Form + presets), Shape, Droplets (blob only), Spikes, Audio, Camera (gizmo, distance, field of view, preview quality, auto-rotate, turns per loop), Look (fluid colour, gloss, softbox, rim colour/intensity, grain, backdrop presets), Background source pair.
- Reason: grouped by edited entity and reset scope; conditional controls follow Form, Reactive, Source and Auto-rotate.
- Evidence: `src/app/ferro/ferro-sections.ts`, `src/app/app-control-inventory.ts`.

### Export

- Decision: image (toolcraft-default) + video (user-requested); SVG not requested.
- Reason: stills to composite around people; motion loops. Video evidence quotes the user message "Like even in motion, probably we can animate some of that." The explicit "Video export" wording came from the orchestrating agent's brief; the user's own words ask for motion rather than naming a file format. This interpretation is recorded as a risk.
- Evidence: `appProductReadiness.exportIntent`, `imageExportModule()`, `videoExportModule()`.

### Performance

- Decision: workload dimensions preview-pixels (runtime state), export-long-edge and export-pixels; every control is `responsiveness`. Preview renders only when values, time, size or audio change; rendering coalesces during viewport interaction and stops in hidden tabs (rAF).
- Reason: laptop budget; the user asked to avoid heavy work.
- Evidence: `src/app/ferro/ferro-workload.ts`, `app-performance.ts`. No measured performance was run (first delivery is functional only; the user explicitly asked not to run full performance matrices).
- Workload: preview backing = CSS x min(DPR, 2) x quality scale. Lifecycle: retained preview/export scenes, disposed on unmount. Assessment: structural validation through the performance gate tests. Paths: derived by `deriveToolcraftPerformancePaths`.

Canonical control values and selected-entity isolation must follow runtime representations and the declared selection owner. Render-scale-enabled products record functional `renderScaleCoverage`; prose never substitutes for asserted backing-quality proof.

## Evidence

- Source reviewed: user reference stills, local Toolcraft docs, the e2e VGPU fixture product as structural example.
- Contract applied: product decisions above; framework files untouched.

## Verification

Verification tier: Tier 4
Reason: first product delivery with a custom renderer, timeline, media upload and export.
Run: focused Vitest product/contract tests, product Playwright spec, then bare `npm run verify:delivery` once.
Skip: `npm run verify:perf` and any measured performance (not authorised; user asked to protect laptop resources).

Results:
- Vitest `npx vitest run src`: 104 files passed, 761 tests passed (framework contract validators + product checks).
- Product Playwright specs (`e2e/product-ferro.spec.ts`, `e2e/product-stage.spec.ts`, `e2e/product-output.spec.ts`): 52/52 passed (headless Chromium, 8.8 min), covering every control's rendered-pixel change, audio upload lifecycle, orbit gizmo/model drag/undo/reset/miss-pan/export-clean, timeline scrub/loop seam/duration/pause-resume, viewport pan/zoom, PNG/JPG and MP4 export decoding, background semantics and Infinity continuity/export parity.
- Screenshots: real 2K Export PNG captures plus live UI captures in `docs/screenshots/` (calm-blob, droplets, half-spikes, full-spikes, spiky-pool). App cover: `public/toolcraft/cover.png` (Half Spikes export) with `app-cover.json` and `app-cover-state.json`.
- `npm run verify:delivery`: not passing. It fails at `ai:check` with one product-boundary violation: `{...orbit}` (handlers from the runtime `useToolcraftModelOrbitInteraction`, the documented way to bind direct model orbit) on the product canvas is reported as possible `dangerouslySetInnerHTML` injection; binding the handlers individually is instead reported as imperative host mutation. No product-side form passes; this needs a framework fix. No receipt was minted.
- `npm run test` (script chain) also stops before Vitest because 4 framework `scripts/*.test.mjs` tests fail on this machine even on the untouched starter (pnpm not installed, a 100 ms timing assertion, npm-vs-pnpm command expectation, an Infinity recipe fixture).
- Measured performance: not run (not authorised; first delivery is functional only).

## Risks

- Risk: Video export intent is inferred from the user's request for motion plus the orchestrating brief; confirm with the user.
- Risk: Microphone reactivity is preview-only; exports with Mic use the last live levels.
- Risk: Spike tip sharpness is bounded by mesh density; Draft quality shows softer tips in preview (exports are always High).
- Risk: Depth of field is not implemented.
- Risk: `verify:delivery` is blocked by the orbit-handler boundary conflict above; applicability-case and framework `app-browser-*` browser evidence were therefore not collected by the protected runner.
- Risk: The preview canvas carries `data-toolcraft-canvas-handle` so the boundary accepts pointer handlers on a canvas; it is excluded from nothing at export (export renders offscreen) but framework handle tooling may treat it as a handle.
