# 028: Street life and recognizable places

The modern street keeps its original workshop, shelf, yard and terrace. The workshop resident still walks the authored graph and dwells for 25, 12, 20 and 24 active seconds respectively. The change is the order of visits and clearer identification of existing places.

## Announced intentions

The first valid update at the workbench chooses the first destination from the restored layout without a random draw. Each completed dwell then departs for the announced destination and chooses its following stop. During travel, `status().goal` is the current destination; during a dwell, it is the committed next stop. Existing dialogue, work qualification and close-door occupancy prediction use this same answer.

Candidates must differ from the destination being planned from and be connected under the current doors. When alternatives exist, ordinary choices avoid the just-completed site. A toolbox in the yard takes priority when planning from the bench or terrace. Usable indoor tools (box on bench, light on) take priority when planning from the terrace. Remaining multiple candidates use a scene-owned RNG. This is conditional selection, with no guarantee of visiting every site in a fixed cycle.

Moving a box or changing the lamp immediately updates work presentation but preserves a destination already announced. New preferences can take effect one stop later. Closing doors after a commitment preserves that intention: existing routing can detour, retreat to the current side or wait. Residents do not open doors, move player objects or teleport around obstacles.

Conversation, UI modals, focus loss and pauses stop activity without new draws. Status, work-view refresh and position prediction do not select destinations. Layout saving keeps only the original five fields. Re-entering or successfully restoring starts again at the workbench. Failed, cancelled and absent saves preserve the current routine. Later random order is not restored from a save.

## Venue identity

`urban_street_art.gd` is constructed once by the normal `modern_street.gd` entry after venue shells. Ten textured quads and three backing boards provide three venue signs, three station labels and four static wear details. Eight original RGB textures contain readable Chinese lettering; no font files are bundled. `placements.json` supplies positions and resource IDs. There are no added collisions, lights, update callbacks or interactions. Static mineral marks do not report basin water state.

## Asset storage

Seven existing resources are repacked at the same paths: three paving JPEGs, two furniture PNGs and the explorer/counter GLBs. Source bytes decrease by 292,225. JPEG pixels, quantization and available metadata are identical; PNG pixels and non-IDAT chunks are identical. GLB bufferViews preserve their byte content and indices; all JSON except storage offsets and total buffer length is identical. Geometry, materials, skins and animations remain intact. No new compression extensions are required.

This is a storage reduction, with no measured FPS, GPU-memory or loading-time benefit. Engine import and appearance must still be checked before runtime acceptance.

## Verification limits and runtime acceptance

Offline review covers GDScript grammar, both entry chains, reference resolution, original save/control modules, random-selection boundaries, placement data and independent decoding of the seven optimized files. It does not compile or execute the game.

After engine execution is authorized, check repeated questions versus actual departure, pause/resume, mid-edge door closure, box/light changes, successful/failed restore, Chinese sign readability in both cameras, and unchanged materials and character animations. Godot import, game execution, actual save I/O and Windows export are NOT_RUN.
