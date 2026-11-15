# 029: Workshop clamp trial

The resident can test whether a fixed sample slips in a small clamp on the original indoor or yard workbench. Players can take the unique toolbox before tightening, or wait until the jaws close and borrow it while observation continues. There is no new input, item reward, material consumption or production economy. The existing player-operated salvage fixture remains separate and unchanged.

## Time and intent

Only a validated resident dwell starts a trial. The first workbench stay after scene creation or successful restore spends twelve active seconds in the original work/rest behavior before trying the clamp. Preparation consumes the existing 25-second dwell, including when tools or light are absent. It freezes with the original conversation/focus/modal pauses and does not depend on player distance. Normal walking to the workshop can expose the process; wandering players may see its latest result instead. Later stays have no preparation delay.

Tightening takes two active seconds and needs the original work qualification: box on that bench, real settled arrival, and indoor light when at the indoor bench. Losing the box or required light resets unfinished tightening immediately, without consuming another tick. The same stay can retry. Four active seconds of observation then require settled arrival and indoor light, but no toolbox. Turning the light off freezes observation while the original dwell continues.

The trial receives at most `min(remaining_dwell, delta, 0.1)` seconds. A stage transition passes only unused frame time to the next stage. It never extends a 25/20-second stay, changes the committed destination or consumes RNG. Departure ends the current trial before changing phase. Conversation, focus loss, modal pause and temporary failure to settle preserve trial time. One completed trial locks further attempts until another real stay.

## Results and presentation

Each bench keeps one latest record: empty, tightening, observing, unfastened, unchecked or secure. Reaching a bench alone does not erase its previous result. Starting a new eligible attempt replaces only that bench's record. Interrupted tightening leaves an open unfastened fixture; leaving during observation retains closed jaws and an unchecked result. A completed observation leaves secure jaws and a check mark.

`urban_clamp_trial.gd` owns this visit-local state. `urban_resident.gd` supplies true dwell boundaries; `clamp_snapshot()` returns a detached projection. Workshop props read `stations[bench|yard]` with `stage`, `tighten` and `observe`. They own no timers, input, collisions or state transitions. Observation/completion uses the idle proxy, closes the old toolbox lid even if the box remains, and bypasses old work-specific small talk. The optional third conversation argument preserves strict legacy six-field status, five-field layout and old private dialogue configurations.

Props use original geometry and share the workshop origin. The indoor trial sits at `(17.25, .9, 10.25)`, separate from the central box and right-hand salvage fixture. The yard trial sits on the existing board at `(26.365, .935, 20.48)` with a 3mm base clearance. The inherited interaction animation is a proxy; there is no verified hand contact or new reach animation.

## Persistence and verification

The original layout save remains unchanged. Success-only resident reset clears both results and starts first-stay preparation again, including recovery of an older valid save. Cancelled, failed and noninitial absent records preserve trials. Saving, archiving and failed scene transitions do not clear them. Scene unloading discards the visit; later entry starts fresh.

Offline grammar, source-contract, reference and independent timeline/geometry review can support source delivery. Godot semantic import, game execution, actual save I/O, dynamic contact, camera/readability and Windows builds remain NOT_RUN.
