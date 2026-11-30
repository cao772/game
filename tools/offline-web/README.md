# Offline Godot web export

Run `python3 classic.py path/to/web-export path/to/edition/classic` with the single-threaded Godot 4.6 web export named `game`. Open the generated `classic/index.html` in a WebGL 2 browser. Put the edition's title at `edition/index.html` for the return link.

The adapter delivers the original pack and WebAssembly bytes through local scripts. It resolves audio worklets with blob URLs, keeps the engine loader's progress updates, and copies asset licenses when available. Keep the original export and the output in separate directories.

Browser storage is scoped to the browser and origin. Previously saved progress at an HTTP address remains accessible at that address.
