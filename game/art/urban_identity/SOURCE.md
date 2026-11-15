# Urban identity, revision 028

Original project-authored graphics and meshes, 2026-11-15. No downloaded imagery,
AI imagery, external models or font files are included. Chinese lettering is
rasterized from the host's STHeiti system font; the font itself is not distributed.
The signs refer only to existing workshop, reading-room and wash-shelter actions.
The graphics follow the project's source license; no external CC0 claim is made.

Eight RGB PNGs, ten QuadMesh resources and ten StandardMaterial3D resources.
`placements.json` is the shared source for the build module and offline placement
review. A quad's local +Z is the readable front. The three boards have 35 mm
backing; all added geometry is non-colliding and does not cast shadows. No lights,
transparency, animation, scene state or save fields are added. Cosmetic mineral
marks are permanent wear, not a projection of the basin's water state.

Only call `world/urban_street_art.gd.setup(materials, font)` at construction, as a
sibling of the venue modules at the modern street origin. Both arguments are
optional, accepted for the existing setup convention, and deliberately unused.
Runtime engine/import, GPU cost and in-game readability remain unverified.
