"""Adapt a single-threaded Godot 4 web export named game for offline file launch."""
import argparse
import base64
import json
from pathlib import Path
import shutil
import tempfile

HERE = Path(__file__).resolve().parent


def replace_once(source, previous, replacement):
    if source.count(previous) != 1:
        raise ValueError("旧城导出的接口已改变，请对照 " + previous[:70])
    return source.replace(previous, replacement, 1)


def wrap_resource(source, output):
    with source.open("rb") as binary, output.open("wb") as script:
        prefix = ('streetClassic.append("' + source.name + '","').encode()
        for part in iter(lambda: binary.read(192 * 1024), b""):
            script.write(prefix + base64.b64encode(part) + b'");\n')


def build_classic(src, dest):
    source, target = src.resolve(), dest.resolve()
    if source == target or source in target.parents or target in source.parents:
        raise ValueError("Keep the export and its offline copy in separate directories.")
    dest.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest) as tmp:
        stage = Path(tmp)
        loader = (HERE / "classic-loader.js").read_text()
        engine = (src / "game.js").read_text()
        engine = replace_once(engine, "return fetch(file).then(function (response)",
                              "return window.streetClassic.read(file).then(function (response)")
        for ending in ["audio.worklet.js", "audio.position.worklet.js"]:
            name = "game." + ending
            loader += "\nstreetClassic.addWorklet(" + json.dumps(name) + "," + json.dumps((src / name).read_text()) + ");\n"
            expression = "return `${loadPath}." + ending + "`;"
            engine = replace_once(engine, expression, 'return window.streetClassic.audio("' + name + '");')
        (stage / "game.js").write_text(engine)
        (stage / "classic-loader.js").write_text(loader)
        for name in ["game.pck", "game.wasm"]:
            wrap_resource(src / name, stage / (name + ".js"))
        entry_path = src / "index.html"
        if not entry_path.exists():
            entry_path = src / "game.html"
        entry = entry_path.read_text()
        entry = replace_once(entry, '<script src="game.js"></script>',
            '<script src="classic-loader.js"></script>\n<script src="game.pck.js"></script>\n'
            '<script src="game.wasm.js"></script>\n<script src="game.js"></script>')
        entry = replace_once(entry, "</body>",
            '<a style="position:fixed;right:.6rem;top:.4rem;z-index:6;background:#192c2cde;'
            'border-radius:3px;color:#ffe4ae;padding:.22rem .7rem;font:14px/1.7 sans-serif" '
            'href="../index.html">回到标题</a></body>')
        (stage / "index.html").write_text(entry)
        if (src / "licenses.html").is_file():
            (stage / "licenses.html").write_text((src / "licenses.html").read_text().replace('href="./"', 'href="./index.html"'))
        if (src / "game.png").is_file():
            shutil.copyfile(src / "game.png", stage / "game.png")
        files = sorted(p.name for p in stage.iterdir())
        for name in files:
            (stage / name).replace(dest / name)
    licenses = []
    for license_file in sorted((src / "licenses").rglob("*")):
        if license_file.is_file() and not license_file.name.startswith("."):
            relative = license_file.relative_to(src)
            (dest / relative).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(license_file, dest / relative)
            licenses.append(relative.as_posix())
    return [*files, *licenses]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Godot web export with game.wasm and game.pck")
    parser.add_argument("destination", type=Path, help="classic subdirectory beside the title's index.html")
    args = parser.parse_args()
    build_classic(args.source, args.destination)
