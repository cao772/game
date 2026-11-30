# Three.js figure stage

`stageFigure({root, animate})` places the model on the ground plane and centres its horizontal footprint. Use the returned root in a scene and its size to frame a camera. The optional animation callback receives elapsed seconds and the selected mode.

The stage takes ownership of the supplied hierarchy and its mesh resources. Call `dispose()` when removing it. Geometry, materials, and textures shared between managed figures are released after their last owner leaves. Resources also used by unmanaged scene objects should be cloned before staging.

The ES module uses Three.js from the consuming project.
