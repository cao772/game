# Three.js figure stage

`stageFigure({root, animate})` places the model on the ground plane and centres its horizontal footprint. Use the returned root in a scene and its size to frame a camera. The optional animation callback receives elapsed seconds and the selected mode.

The stage takes ownership of the supplied hierarchy and its mesh resources. Call `dispose()` when removing it. Geometry, materials, and textures shared between managed figures are released after their last owner leaves. Resources also used by unmanaged scene objects should be cloned before staging.

The ES module uses Three.js from the consuming project.

## Offline art export

`withArtStudio(entry, readyExpression, produce)` bundles a local art entry with esbuild and opens it in headless Chromium. The callback receives an asynchronous `evaluate(expression)` function and the value of the ready expression. The gallery uses this for model portraits, angle comparisons, and exports of animated GLB files. Install esbuild in the consuming project and set `PORTRAIT_CHROME` when Chromium uses a custom path.

## Framing, ink surfaces and portable meshes

A model may pass `focus: {object, point, radius}` to the stage. Supply a point and radius in the object's local space. The returned focus centre and radius are in stage space after ground alignment and scaling. A camera can frame a detail on a low or off-centre model as well as a tall one.

`surfaceGeometry` builds indexed parametric surfaces and joins the normals on a wrapped UV seam. `sweptBlade` builds a tapered solid ribbon with an outward-facing ridge along a curve.

`bakeRigidInk(root, moving)` batches newly constructed palette meshes on their rigid parents and bakes cel tones into vertex colours. Mark those local materials with `userData.inkPalette = true` and pass a Set of independently animated meshes. Texture-bearing signs should keep their own material. Source geometry is consumed during the bake, so use primitives owned by this instance.

`figureGLB(figure)` exports a binary glTF from a newly staged figure. It samples position, quaternion and scale for its idle, gesture and walk callbacks, including independently animated mesh leaves. Fixed exhibits produce a static file. Create a private instance before calling and release it after the export resolves.
